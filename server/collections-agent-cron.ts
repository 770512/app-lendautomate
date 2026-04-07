/**
 * collections-agent-cron.ts — Priority 5: Agentic Collections Agent
 *
 * Nightly cron that:
 *  1. Loads all active playbooks per tenant
 *  2. Fetches all open collection cases
 *  3. Calls selectNextActions() to determine what to do
 *  4. Executes each action (SMS, email, status change, escalation, flag)
 *  5. Writes an immutable log entry to collections_agent_log
 *
 * Runs nightly at 02:00 UTC (configurable via COLLECTIONS_AGENT_CRON_HOUR env).
 */

import { getDb } from "./db";
import {
  collectionsAgentPlaybooks,
  collectionsAgentLog,
  collectionCases,
  loans,
  users,
  tenants,
} from "../../drizzle/schema";
import { eq, and, inArray, notInArray } from "drizzle-orm";
import {
  selectNextActions,
  type AgentAction,
  type CollectionCaseSnapshot,
  type AgentPlaybook,
} from "./services/collectionsAgentService";
import { sendSms } from "./_core/sms";
import { sendEmail } from "./_core/email"; // sendEmail(options: {to, subject, html})

// ── Helpers ───────────────────────────────────────────────────────────────────

async function getTwilioCredentials(tenantId: number) {
  try {
    const db = await getDb();
    if (!db) return undefined;
    const { tenantSettings } = await import("../drizzle/schema");
    const [settings] = await db
      .select({
        twilioAccountSid: tenantSettings.twilioAccountSid,
        twilioAuthToken: tenantSettings.twilioAuthToken,
        twilioFromNumber: tenantSettings.twilioFromNumber,
      })
      .from(tenantSettings)
      .where(eq(tenantSettings.tenantId, tenantId))
      .limit(1);
    if (settings?.twilioAccountSid && settings?.twilioAuthToken && settings?.twilioFromNumber) {
      return {
        accountSid: settings.twilioAccountSid,
        authToken: settings.twilioAuthToken,
        fromNumber: settings.twilioFromNumber,
      };
    }
  } catch {}
  return undefined;
}

// ── Action executor ───────────────────────────────────────────────────────────

export async function executeAgentAction(
  action: AgentAction,
  caseSnapshot: CollectionCaseSnapshot
): Promise<{ outcome: "success" | "skipped" | "failed"; detail?: string }> {
  try {
    switch (action.action) {
      case "send_sms": {
        if (!caseSnapshot.borrowerPhone) {
          return { outcome: "skipped", detail: "No borrower phone number on file" };
        }
        if (!action.messageBody) {
          return { outcome: "skipped", detail: "No SMS template rendered" };
        }
        const credentials = await getTwilioCredentials(action.tenantId);
        const result = await sendSms({
          to: caseSnapshot.borrowerPhone,
          body: action.messageBody,
          credentials,
        });
        if (result.success) {
          return { outcome: "success", detail: `SMS sent (SID: ${result.sid ?? "unknown"})` };
        }
        return { outcome: "failed", detail: result.error ?? "SMS send failed" };
      }

      case "send_email": {
        if (!caseSnapshot.borrowerEmail) {
          return { outcome: "skipped", detail: "No borrower email address on file" };
        }
        if (!action.emailSubject || !action.messageBody) {
          return { outcome: "skipped", detail: "Email subject or body missing" };
        }
        await sendEmail({
          to: caseSnapshot.borrowerEmail,
          subject: action.emailSubject,
          html: `<pre style="font-family:sans-serif;white-space:pre-wrap">${action.messageBody}</pre>`,
        });
        return { outcome: "success", detail: `Email sent to ${caseSnapshot.borrowerEmail}` };
      }

      case "change_status": {
        if (!action.newStatus) {
          return { outcome: "skipped", detail: "No newStatus specified" };
        }
        const db = await getDb();
        if (!db) return { outcome: "failed", detail: "DB unavailable" };
        await db
          .update(collectionCases)
          .set({ status: action.newStatus as any, updatedAt: new Date() })
          .where(eq(collectionCases.id, action.caseId));
        return { outcome: "success", detail: `Status changed to ${action.newStatus}` };
      }

      case "escalate": {
        const db = await getDb();
        if (!db) return { outcome: "failed", detail: "DB unavailable" };
        await db
          .update(collectionCases)
          .set({ lastEscalatedAt: new Date(), updatedAt: new Date() })
          .where(eq(collectionCases.id, action.caseId));
        return { outcome: "success", detail: `Escalated to ${action.escalatedTo ?? "unspecified"}` };
      }

      case "create_ptp_reminder": {
        // Log the intent; actual PTP creation requires user interaction
        return { outcome: "success", detail: "PTP reminder flagged for manual follow-up" };
      }

      case "flag_legal": {
        const db = await getDb();
        if (!db) return { outcome: "failed", detail: "DB unavailable" };
        await db
          .update(collectionCases)
          .set({ status: "legal" as any, updatedAt: new Date() })
          .where(eq(collectionCases.id, action.caseId));
        return { outcome: "success", detail: "Case flagged for legal action" };
      }

      default:
        return { outcome: "skipped", detail: `Unknown action type: ${action.action}` };
    }
  } catch (err: any) {
    return { outcome: "failed", detail: err?.message ?? "Unknown error" };
  }
}

// ── Log writer ────────────────────────────────────────────────────────────────

async function writeAgentLog(
  action: AgentAction,
  outcome: "success" | "skipped" | "failed",
  detail?: string
) {
  try {
    const db = await getDb();
    if (!db) return;
    await db.insert(collectionsAgentLog).values({
      tenantId: action.tenantId,
      caseId: action.caseId,
      loanId: action.loanId,
      playbookId: action.playbookId,
      stepIndex: action.stepIndex,
      action: action.action,
      outcome,
      detail: detail ?? null,
      dpdAtExecution: action.dpdAtExecution,
      messageBody: action.messageBody ?? null,
      escalatedTo: action.escalatedTo ?? null,
      triggeredBy: "cron",
      executedAt: new Date(),
    });
  } catch (err: any) {
    console.error("[CollectionsAgent] Failed to write log entry:", err?.message);
  }
}

// ── Main cron runner ──────────────────────────────────────────────────────────

export async function runCollectionsAgentCron() {
  const startAt = Date.now();
  console.log(`[CollectionsAgent] Starting nightly run at ${new Date().toISOString()}`);

  try {
    const db = await getDb();
    if (!db) {
      console.error("[CollectionsAgent] DB unavailable, aborting");
      return;
    }

    // 1. Load all active playbooks
    const playbooks = await db
      .select()
      .from(collectionsAgentPlaybooks)
      .where(eq(collectionsAgentPlaybooks.isActive, true));

    if (!playbooks.length) {
      console.log("[CollectionsAgent] No active playbooks found, skipping");
      return;
    }

    // Group playbooks by tenant
    const playbooksByTenant = new Map<number, typeof playbooks[0][]>();
    for (const pb of playbooks) {
      const list = playbooksByTenant.get(pb.tenantId) ?? [];
      list.push(pb);
      playbooksByTenant.set(pb.tenantId, list);
    }

    // 2. For each tenant, load open cases and run the agent
    let totalActionsExecuted = 0;
    let totalActionsSkipped = 0;
    let totalActionsFailed = 0;

    for (const [tenantId, tenantPlaybooks] of playbooksByTenant.entries()) {
      // Use the first active playbook per tenant (future: support multiple)
      const playbook = tenantPlaybooks[0];

      // Load open cases with borrower contact info via loan join
      const openCases = await db
        .select({
          id: collectionCases.id,
          tenantId: collectionCases.tenantId,
          loanId: collectionCases.loanId,
          currentDpd: collectionCases.currentDpd,
          status: collectionCases.status,
          currentStage: collectionCases.currentStage,
          totalOwed: collectionCases.totalOwed,
          borrowerFirstName: loans.borrowerFirstName,
          borrowerLastName: loans.borrowerLastName,
          loanNumber: loans.loanNumber,
          borrowerPhone: loans.borrowerPhone,
          borrowerEmail: loans.borrowerEmail,
        })
        .from(collectionCases)
        .leftJoin(loans, eq(collectionCases.loanId, loans.id))
        .where(
          and(
            eq(collectionCases.tenantId, tenantId),
            notInArray(collectionCases.status, ["closed", "resolved", "charge_off"])
          )
        );

      if (!openCases.length) continue;

      // Build snapshots
      const snapshots: CollectionCaseSnapshot[] = openCases.map(c => ({
        id: c.id,
        tenantId: c.tenantId,
        loanId: c.loanId,
        currentDpd: c.currentDpd,
        status: c.status,
        currentStage: c.currentStage,
        borrowerName: c.borrowerFirstName && c.borrowerLastName ? `${c.borrowerFirstName} ${c.borrowerLastName}` : (c.borrowerFirstName ?? null),
        loanNumber: c.loanNumber ?? null,
        borrowerPhone: c.borrowerPhone ?? null,
        borrowerEmail: c.borrowerEmail ?? null,
        totalOwed: c.totalOwed ? parseFloat(String(c.totalOwed)) : undefined,
      }));

      // 3. Select actions
      const agentPlaybook: AgentPlaybook = {
        id: playbook.id,
        tenantId: playbook.tenantId,
        name: playbook.name,
        isActive: playbook.isActive,
        steps: (playbook.steps as any[]) ?? [],
      };
      const actions = selectNextActions(snapshots, agentPlaybook);

      // 4. Execute each action
      for (const action of actions) {
        const snapshot = snapshots.find(s => s.id === action.caseId)!;
        const { outcome, detail } = await executeAgentAction(action, snapshot);
        await writeAgentLog(action, outcome, detail);
        if (outcome === "success") totalActionsExecuted++;
        else if (outcome === "skipped") totalActionsSkipped++;
        else totalActionsFailed++;
      }
    }

    const elapsed = Date.now() - startAt;
    console.log(
      `[CollectionsAgent] Nightly run complete in ${elapsed}ms — ` +
      `executed: ${totalActionsExecuted}, skipped: ${totalActionsSkipped}, failed: ${totalActionsFailed}`
    );
  } catch (err: any) {
    console.error("[CollectionsAgent] Unhandled error during nightly run:", err?.message);
  }
}
