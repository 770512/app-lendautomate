/**
 * SLA Escalation Cron
 *
 * Runs nightly at 07:30 AM. For each tenant:
 *  1. Load all active (non-terminal) POS cases with stageEnteredAt
 *  2. Run scanOverduePOSCases() to identify breaches
 *  3. Send a digest notifyOwner() and optionally email admin users
 */
import cron from "node-cron";
import { getDb } from "./db";
import { posCases, loans, users, tenants, tenantSettings } from "../../drizzle/schema";
import { eq, and, notInArray, isNotNull } from "drizzle-orm";
import { notifyOwner } from "./_core/notification";
import { sendEmail } from "./_core/email";
import {
  scanOverduePOSCases,
  buildSlaDigest,
  buildOfficerSlaEmail,
  formatDigestSummary,
  type RawPosCase,
} from "./services/slaEscalationCronService";

const TERMINAL_STAGES = ["sold", "redeemed", "dismissed"];

// ── Main runner ───────────────────────────────────────────────────────────────

async function runSlaEscalationCron(): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.error("[SlaEscalationCron] DB unavailable, skipping run.");
    return;
  }

  // Load all active tenants
  const activeTenants = await db
    .select({ id: tenants.id, name: tenants.name })
    .from(tenants)
    .where(eq(tenants.status, "active"));

  let totalOverdue = 0;

  for (const tenant of activeTenants) {
    try {
      // Load all non-terminal POS cases for this tenant with stageEnteredAt set
      // alias users as officers to avoid name collision
      const officerAlias = users;
      const rawCases = await db
        .select({
          id: posCases.id,
          stage: posCases.stage,
          stageEnteredAt: posCases.stageEnteredAt,
          slaConfigJson: posCases.slaConfigJson,
          assignedToId: posCases.assignedTo,
          loanNumber: loans.loanNumber,
          borrowerFirstName: loans.borrowerFirstName,
          borrowerLastName: loans.borrowerLastName,
          officerName: officerAlias.name,
          officerEmail: officerAlias.email,
        })
        .from(posCases)
        .leftJoin(loans, eq(posCases.loanId, loans.id))
        .leftJoin(officerAlias, eq(posCases.assignedTo, officerAlias.id))
        .where(
          and(
            eq(posCases.tenantId, tenant.id),
            notInArray(posCases.stage, TERMINAL_STAGES),
            isNotNull(posCases.stageEnteredAt)
          )
        );

      // Load per-tenant SLA config overrides from tenant_settings.settings.posSlaConfig
      let tenantSlaOverrides: Record<string, number> = {};
      try {
        const tsRows = await db
          .select({ settings: tenantSettings.settings })
          .from(tenantSettings)
          .where(eq(tenantSettings.tenantId, tenant.id))
          .limit(1);
        const stored = (tsRows[0]?.settings as Record<string, unknown> | null)?.posSlaConfig;
        if (stored && typeof stored === "object") {
          tenantSlaOverrides = stored as Record<string, number>;
        }
      } catch {
        // Non-fatal: fall back to defaults
      }

      const mapped: (RawPosCase & { assignedToId: number | null; officerName: string | null; officerEmail: string | null })[] = rawCases.map(r => ({
        id: r.id,
        stage: r.stage,
        stageEnteredAt: r.stageEnteredAt ?? null,
        slaConfigJson: r.slaConfigJson ?? null,
        loanNumber: r.loanNumber ?? null,
        borrowerName: [r.borrowerFirstName, r.borrowerLastName].filter(Boolean).join(" ") || null,
        assignedToName: r.officerName ?? null,
        assignedToId: r.assignedToId ?? null,
        officerName: r.officerName ?? null,
        officerEmail: r.officerEmail ?? null,
      }));

      // Merge per-case slaConfigJson with tenant-level overrides (per-case takes precedence)
      const mappedWithTenantConfig: RawPosCase[] = mapped.map(c => {
        const perCase = c.slaConfigJson ? JSON.parse(c.slaConfigJson) : {};
        const merged = { ...tenantSlaOverrides, ...perCase };
        return { ...c, slaConfigJson: Object.keys(merged).length > 0 ? JSON.stringify(merged) : null };
      });
      const overdueCases = scanOverduePOSCases(mappedWithTenantConfig);
      const digest = buildSlaDigest(overdueCases, tenant.name ?? "Your Lender");

      console.log(formatDigestSummary(digest, tenant.id));

      if (overdueCases.length === 0) continue;

      totalOverdue += overdueCases.length;

      // Notify owner
      void notifyOwner({
        title: digest.notifyOwnerTitle,
        content: digest.notifyOwnerContent,
      });

      // Email all admin users of this tenant (full digest)
      try {
        const admins = await db
          .select({ email: users.email, name: users.name })
          .from(users)
          .where(
            and(
              eq(users.tenantId, tenant.id),
              eq(users.role, "admin")
            )
          );

        for (const admin of admins) {
          if (!admin.email) continue;
          void sendEmail({
            to: admin.email,
            subject: digest.emailSubject,
            html: digest.emailHtml,
          });
        }
      } catch (emailErr) {
        console.error(`[SlaEscalationCron] Failed to email admins for tenant ${tenant.id}:`, emailErr);
      }

      // Email each assigned officer their personalised breach list
      try {
        // Build a map: officerId → { name, email, cases[] }
        const officerMap = new Map<number, { name: string; email: string; cases: typeof overdueCases }>();
        for (const rawCase of mapped) {
          if (!rawCase.assignedToId || !rawCase.officerEmail) continue;
          const key = rawCase.assignedToId;
          if (!officerMap.has(key)) {
            officerMap.set(key, { name: rawCase.officerName ?? "Officer", email: rawCase.officerEmail, cases: [] });
          }
          // Find the matching overdue case (same id)
          const overdueCase = overdueCases.find(oc => oc.id === rawCase.id);
          if (overdueCase) officerMap.get(key)!.cases.push(overdueCase);
        }

        for (const [, officer] of officerMap) {
          if (officer.cases.length === 0) continue;
          const officerEmail = buildOfficerSlaEmail(officer.name, officer.cases, tenant.name ?? "Your Lender");
          void sendEmail({
            to: officer.email,
            subject: officerEmail.subject,
            html: officerEmail.html,
          });
          console.log(`[SlaEscalationCron] Sent officer SLA email to ${officer.email} (${officer.cases.length} case(s))`);
        }
      } catch (officerEmailErr) {
        console.error(`[SlaEscalationCron] Failed to send officer emails for tenant ${tenant.id}:`, officerEmailErr);
      }
    } catch (err) {
      console.error(`[SlaEscalationCron] Error for tenant ${tenant.id}:`, err);
    }
  }

  console.log(`[SlaEscalationCron] Done — ${totalOverdue} total overdue cases across ${activeTenants.length} tenant(s)`);
}

// ── Cron schedule: nightly at 07:30 AM ───────────────────────────────────────

export function startSlaEscalationCron(): void {
  cron.schedule("0 30 7 * * *", async () => {
    console.log(`[SlaEscalationCron] Starting nightly SLA scan at ${new Date().toISOString()}`);
    try {
      await runSlaEscalationCron();
    } catch (err) {
      console.error("[SlaEscalationCron] Fatal error:", err);
      void notifyOwner({
        title: "SLA Escalation Cron Failed",
        content: `Error: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  });
  console.log("[SlaEscalationCron] Scheduled — runs nightly at 07:30 AM to scan overdue POS cases.");
}
