/**
 * Automation Cron Runner
 * Schedules a daily midnight job that evaluates all active automation rules
 * across every tenant in the system. This mirrors the logic in the
 * automation router's `runRules` procedure but operates without a user
 * session context, iterating over all tenants automatically.
 */
import cron from "node-cron";
import { getDb } from "./db";
import { automationRules, automationLogs, loans, loanSchedule, deals, capitalCalls, loanFees, tenants, borrowerNotifications, borrowerSessions, borrowerNotificationPrefs, smsLog } from "../../drizzle/schema";
import * as crypto from "crypto";
import { eq, and, lt, gte, desc, sql } from "drizzle-orm";
import { notifyOwner } from "./_core/notification";
import { sendSms } from "./_core/sms";
import { getIntegrationValue } from "./routers/integrations";
import { renderSmsTemplate, ensureTcpaFooter } from "./services/smsTemplateRenderer";

// ── Execution logger ──────────────────────────────────────────────────────────
async function logExecution(
  db: Awaited<ReturnType<typeof getDb>>,
  ruleId: number,
  tenantId: number,
  entityType: "loan" | "deal" | "capital_call",
  entityId: number,
  status: "success" | "failed",
  message?: string
) {
  if (!db) return;
  await db.insert(automationLogs).values({ ruleId, tenantId, entityType, entityId, status, message: message ?? null });
}

// ── Core engine: run all active rules for a single tenant ─────────────────────
export async function runAutomationEngineForTenant(tenantId: number): Promise<{ executed: number; rulesProcessed: number }> {
  const db = await getDb();
  if (!db) return { executed: 0, rulesProcessed: 0 };

  const rules = await db
    .select()
    .from(automationRules)
    .where(and(eq(automationRules.tenantId, tenantId), eq(automationRules.isActive, true)));

  let executed = 0;
  const now = new Date();

  for (const rule of rules) {
    try {
      const cfg = (rule.triggerConfig ?? {}) as Record<string, any>;
      const actionCfg = (rule.actionConfig ?? {}) as Record<string, any>;

      // ── TRIGGER: loan_overdue ───────────────────────────────────────────────
      if (rule.trigger === "loan_overdue") {
        const overdueItems = await db
          .select({ loanId: loanSchedule.loanId, id: loanSchedule.id })
          .from(loanSchedule)
          .where(and(
            eq(loanSchedule.tenantId, tenantId),
            sql`${loanSchedule.status} IN ('due','late')`,
            lt(loanSchedule.dueDate, now),
          ))
          .limit(100);

        for (const item of overdueItems) {
          if (rule.action === "notify_owner") {
            await notifyOwner({
              title: `Overdue Payment — Loan #${item.loanId}`,
              content: `Schedule item #${item.id} on Loan #${item.loanId} is overdue. Rule: "${rule.name}".`,
            });
            await logExecution(db, rule.id, tenantId, "loan", item.loanId, "success", `Notified owner for overdue item #${item.id}`);
            executed++;
          } else if (rule.action === "assess_late_fee") {
            const feeAmount = Number(actionCfg.feeAmount ?? 50);
            await db.insert(loanFees).values({
              loanId: item.loanId,
              tenantId,
              feeType: "late_fee",
              amount: feeAmount.toString(),
              description: `Auto late fee - rule "${rule.name}"`,
              status: "outstanding",
              assessedDate: now,
            } as any);
            await logExecution(db, rule.id, tenantId, "loan", item.loanId, "success", `Assessed late fee $${feeAmount} for overdue item #${item.id}`);
            executed++;
          } else if (rule.action === "send_borrower_alert") {
            await logExecution(db, rule.id, tenantId, "loan", item.loanId, "success", `Borrower alert logged for overdue item #${item.id}`);
            executed++;
          } else if (rule.action === "send_sms") {
            const loanRows = await db.select({ borrowerPhone: loans.borrowerPhone, borrowerFirstName: loans.borrowerFirstName, borrowerLastName: loans.borrowerLastName, loanNumber: loans.loanNumber, smsOptedOut: loans.smsOptedOut }).from(loans).where(eq(loans.id, item.loanId)).limit(1);
            const loanData = loanRows[0];
            if (loanData?.smsOptedOut) {
              await logExecution(db, rule.id, tenantId, "loan", item.loanId, "failed", `SMS skipped: borrower opted out on loan #${item.loanId}`);
            } else if (loanData?.borrowerPhone) {
              const tenantRows = await db.select({ name: tenants.name }).from(tenants).where(eq(tenants.id, tenantId)).limit(1);
              const [aSid, aTok, aFrom] = await Promise.all([getIntegrationValue(tenantId, "twilio", "account_sid"), getIntegrationValue(tenantId, "twilio", "auth_token"), getIntegrationValue(tenantId, "twilio", "from_number")]);
              if (aSid && aTok && aFrom && rule.smsTemplate) {
                const body = ensureTcpaFooter(renderSmsTemplate(rule.smsTemplate, { borrowerName: `${loanData.borrowerFirstName ?? ""} ${loanData.borrowerLastName ?? ""}`.trim(), loanNumber: loanData.loanNumber ?? undefined, companyName: tenantRows[0]?.name ?? undefined }));
                const result = await sendSms({ to: loanData.borrowerPhone, body, credentials: { accountSid: aSid, authToken: aTok, fromNumber: aFrom } });
                await db.insert(smsLog).values({ tenantId, loanId: item.loanId, to: loanData.borrowerPhone, body, status: result.success ? "sent" : "failed", twilioSid: result.sid ?? null, errorMessage: result.error ?? null });
                await logExecution(db, rule.id, tenantId, "loan", item.loanId, result.success ? "success" : "failed", result.success ? `SMS sent (SID: ${result.sid})` : `SMS failed: ${result.error}`);
                if (result.success) executed++;
              } else {
                await logExecution(db, rule.id, tenantId, "loan", item.loanId, "failed", "SMS skipped: Twilio not configured or template missing");
              }
            } else {
              await logExecution(db, rule.id, tenantId, "loan", item.loanId, "failed", `SMS skipped: no phone on loan #${item.loanId}`);
            }
          }
        }
      }

      // ── TRIGGER: payment_due (advance borrower payment reminder) ───────────
      if (rule.trigger === "payment_due") {
        const days = Number(cfg.daysBeforeDue ?? 7);
        const alertDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
        const upcomingPayments = await db
          .select({ id: loanSchedule.id, loanId: loanSchedule.loanId, dueDate: loanSchedule.dueDate, amount: loanSchedule.totalDue })
          .from(loanSchedule)
          .where(and(
            eq(loanSchedule.tenantId, tenantId),
            sql`${loanSchedule.status} IN ('due','scheduled')`,
            gte(loanSchedule.dueDate, now),
            lt(loanSchedule.dueDate, alertDate),
          ))
          .limit(100);
        for (const payment of upcomingPayments) {
          if (rule.action === "notify_owner") {
            const dueDateStr = payment.dueDate ? new Date(payment.dueDate).toLocaleDateString() : "upcoming";
            await notifyOwner({
              title: `Payment Due Soon — Loan #${payment.loanId}`,
              content: `A payment of $${payment.amount} on Loan #${payment.loanId} is due on ${dueDateStr} (within ${days} days). Rule: "${rule.name}".`,
            });
            await logExecution(db, rule.id, tenantId, "loan", payment.loanId, "success", `Payment reminder sent for schedule item #${payment.id} due ${payment.dueDate}`);
            executed++;
          } else if (rule.action === "send_borrower_reminder") {
            // Batch 28: Check borrower notification prefs — paymentReminders
            const [bPrefs] = await db.select({ paymentReminders: borrowerNotificationPrefs.paymentReminders })
              .from(borrowerNotificationPrefs).where(eq(borrowerNotificationPrefs.loanId, payment.loanId)).limit(1);
            if (bPrefs == null || bPrefs.paymentReminders !== 0) {
            // Batch 36: use proper payment_due_reminder enum (replaces payment_reminder cast)
            await db.insert(borrowerNotifications).values({
              loanId: payment.loanId,
              tenantId,
              type: "payment_due_reminder",
              title: `Payment Due in ${days} Days`,
              body: `Your payment of $${payment.amount} is due on ${payment.dueDate ? new Date(payment.dueDate).toLocaleDateString() : "soon"}. Please ensure funds are available.`,
              isRead: false,
            });
            await logExecution(db, rule.id, tenantId, "loan", payment.loanId, "success", `Borrower reminder created for schedule item #${payment.id}`);
            executed++;
            } else {
              await logExecution(db, rule.id, tenantId, "loan", payment.loanId, "success", `Borrower reminder skipped (paymentReminders opt-out) for schedule item #${payment.id}`);
            }
          } else if (rule.action === "send_sms") {
            const loanRows = await db.select({ borrowerPhone: loans.borrowerPhone, borrowerFirstName: loans.borrowerFirstName, borrowerLastName: loans.borrowerLastName, loanNumber: loans.loanNumber, maturityDate: loans.maturityDate, smsOptedOut: loans.smsOptedOut }).from(loans).where(eq(loans.id, payment.loanId)).limit(1);
            const loanData = loanRows[0];
            if (loanData?.smsOptedOut) {
              await logExecution(db, rule.id, tenantId, "loan", payment.loanId, "failed", `SMS skipped: borrower opted out on loan #${payment.loanId}`);
            } else if (loanData?.borrowerPhone) {
              const tenantRows = await db.select({ name: tenants.name }).from(tenants).where(eq(tenants.id, tenantId)).limit(1);
              const [aSid, aTok, aFrom] = await Promise.all([getIntegrationValue(tenantId, "twilio", "account_sid"), getIntegrationValue(tenantId, "twilio", "auth_token"), getIntegrationValue(tenantId, "twilio", "from_number")]);
              if (aSid && aTok && aFrom && rule.smsTemplate) {
                const body = ensureTcpaFooter(renderSmsTemplate(rule.smsTemplate, { borrowerName: `${loanData.borrowerFirstName ?? ""} ${loanData.borrowerLastName ?? ""}`.trim(), loanNumber: loanData.loanNumber ?? undefined, amountDue: payment.amount ? Number(payment.amount) : undefined, dueDate: payment.dueDate ? new Date(payment.dueDate) : undefined, companyName: tenantRows[0]?.name ?? undefined }));
                const result = await sendSms({ to: loanData.borrowerPhone, body, credentials: { accountSid: aSid, authToken: aTok, fromNumber: aFrom } });
                await db.insert(smsLog).values({ tenantId, loanId: payment.loanId, to: loanData.borrowerPhone, body, status: result.success ? "sent" : "failed", twilioSid: result.sid ?? null, errorMessage: result.error ?? null });
                await logExecution(db, rule.id, tenantId, "loan", payment.loanId, result.success ? "success" : "failed", result.success ? `SMS sent (SID: ${result.sid})` : `SMS failed: ${result.error}`);
                if (result.success) executed++;
              } else {
                await logExecution(db, rule.id, tenantId, "loan", payment.loanId, "failed", "SMS skipped: Twilio not configured or template missing");
              }
            } else {
              await logExecution(db, rule.id, tenantId, "loan", payment.loanId, "failed", `SMS skipped: no phone on loan #${payment.loanId}`);
            }
          }
        }
      }

      // ── TRIGGER: loan_maturity_alert ────────────────────────────────────────
      if (rule.trigger === "loan_maturity_alert") {
        const days = Number(cfg.daysBeforeMaturity ?? 30);
        const alertDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
        const maturingLoans = await db
          .select({ id: loans.id, loanNumber: loans.loanNumber })
          .from(loans)
          .where(and(
            eq(loans.tenantId, tenantId),
            sql`${loans.status} IN ('active','delinquent')`,
            lt(loans.maturityDate, alertDate),
            gte(loans.maturityDate, now),
          ))
          .limit(100);

        for (const loan of maturingLoans) {
          if (rule.action === "notify_owner") {
            await notifyOwner({
              title: `Loan Maturing Soon — ${loan.loanNumber}`,
              content: `Loan ${loan.loanNumber} matures within ${days} days. Rule: "${rule.name}".`,
            });
            await logExecution(db, rule.id, tenantId, "loan", loan.id, "success", `Maturity alert sent for ${loan.loanNumber}`);
            executed++;
          }
        }
      }

      // ── TRIGGER: deal_stage_change ──────────────────────────────────────────
      if (rule.trigger === "deal_stage_change") {
        const targetStage = cfg.stage as string | undefined;
        if (targetStage) {
          const matchingDeals = await db
            .select({ id: deals.id, borrowerFirstName: deals.borrowerFirstName, borrowerLastName: deals.borrowerLastName })
            .from(deals)
            .where(and(
              eq(deals.tenantId, tenantId),
              eq(deals.stage, targetStage as any),
            ))
            .limit(100);

          for (const deal of matchingDeals) {
            if (rule.action === "notify_owner") {
              await notifyOwner({
                title: `Deal Reached Stage: ${targetStage}`,
                content: `Deal for ${deal.borrowerFirstName} ${deal.borrowerLastName} is in the "${targetStage}" stage. Rule: "${rule.name}".`,
              });
              await logExecution(db, rule.id, tenantId, "deal", deal.id, "success", `Stage notification sent for deal #${deal.id}`);
              executed++;
            } else if (rule.action === "send_borrower_portal_invite") {
              const existingLoan = await db.select({ id: loans.id })
                .from(loans).where(and(eq(loans.dealId, deal.id), eq(loans.tenantId, tenantId))).limit(1);
              if (existingLoan.length > 0) {
                const loanId = existingLoan[0].id;
                const token = crypto.randomBytes(32).toString("hex");
                const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
                await db.insert(borrowerSessions).values({ loanId, tenantId, token, expiresAt, createdAt: new Date() } as any);
                await notifyOwner({ title: `Borrower Portal Invite Generated — ${deal.borrowerFirstName} ${deal.borrowerLastName}`, content: `Portal invite auto-generated for deal #${deal.id} at stage "${targetStage}". Rule: "${rule.name}".` });
                await logExecution(db, rule.id, tenantId, "deal", deal.id, "success", `Borrower portal invite generated for deal #${deal.id} (loan #${loanId})`);
                executed++;
              } else {
                await logExecution(db, rule.id, tenantId, "deal", deal.id, "failed", `No loan found for deal #${deal.id} — portal invite skipped`);
              }
            } else if (rule.action === "create_loan_from_deal") {
              const existingLoan = await db.select({ id: loans.id })
                .from(loans).where(and(eq(loans.dealId, deal.id), eq(loans.tenantId, tenantId))).limit(1);
              const dealFull = await db.select().from(deals).where(eq(deals.id, deal.id)).limit(1);
              const d = dealFull[0];
              if (existingLoan.length === 0 && d?.loanAmount && d?.interestRate && d?.termMonths) {
                const fundedDate = new Date();
                const maturityDate = new Date(fundedDate); maturityDate.setMonth(maturityDate.getMonth() + (d.termMonths ?? 12));
                const firstPaymentDate = new Date(fundedDate); firstPaymentDate.setMonth(firstPaymentDate.getMonth() + 1);
                await db.insert(loans).values({ dealId: deal.id, tenantId, loanNumber: d.loanNumber ?? `LN-AUTO-${deal.id}`, borrowerFirstName: d.borrowerFirstName, borrowerLastName: d.borrowerLastName, borrowerEmail: d.borrowerEmail ?? null, productType: d.productType ?? "bridge", paymentType: "interest_only", originalPrincipal: d.loanAmount, currentPrincipal: d.loanAmount, interestRate: d.interestRate, termMonths: d.termMonths, paymentFrequency: "monthly", fundedDate, firstPaymentDate, maturityDate, status: "active" } as any);
                await notifyOwner({ title: `Loan Auto-Created — ${d.borrowerFirstName} ${d.borrowerLastName}`, content: `Loan auto-created for deal #${deal.id} at stage "${targetStage}". Rule: "${rule.name}".` });
                await logExecution(db, rule.id, tenantId, "deal", deal.id, "success", `Loan auto-created from deal #${deal.id}`);
                executed++;
              } else if (existingLoan.length > 0) {
                await logExecution(db, rule.id, tenantId, "deal", deal.id, "failed", `Loan already exists for deal #${deal.id} — skipped`);
              } else {
                await logExecution(db, rule.id, tenantId, "deal", deal.id, "failed", `Deal #${deal.id} missing required fields — loan creation skipped`);
              }
            }
          }
        }
      }

      // ── TRIGGER: capital_call_due ───────────────────────────────────────────
      if (rule.trigger === "capital_call_due") {
        const days = Number(cfg.daysBeforeDue ?? 7);
        const alertDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
        const dueCalls = await db
          .select({ id: capitalCalls.id, fundId: capitalCalls.fundId, callNumber: capitalCalls.callNumber })
          .from(capitalCalls)
          .where(and(
            eq(capitalCalls.tenantId, tenantId),
            sql`${capitalCalls.status} IN ('issued','partially_funded')`,
            lt(capitalCalls.dueDate, alertDate),
            gte(capitalCalls.dueDate, now),
          ))
          .limit(100);

        for (const call of dueCalls) {
          if (rule.action === "notify_owner") {
            await notifyOwner({
              title: `Capital Call Due Soon — Call #${call.callNumber}`,
              content: `Capital Call #${call.callNumber} for Fund #${call.fundId} is due within ${days} days. Rule: "${rule.name}".`,
            });
            await logExecution(db, rule.id, tenantId, "capital_call", call.id, "success", `Capital call due alert sent for call #${call.id}`);
            executed++;
          }
        }
      }
    } catch (err: any) {
      await logExecution(db, rule.id, tenantId, "loan", 0, "failed", err?.message ?? "Unknown error");
    }
  }

  return { executed, rulesProcessed: rules.length };
}

// ── Run engine across ALL tenants ─────────────────────────────────────────────
export async function runAutomationEngineAllTenants(): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.warn("[AutomationCron] Database unavailable, skipping run.");
    return;
  }

  const allTenants = await db.select({ id: tenants.id, name: tenants.name }).from(tenants);
  let totalExecuted = 0;
  let totalRules = 0;

  for (const tenant of allTenants) {
    try {
      const result = await runAutomationEngineForTenant(tenant.id);
      totalExecuted += result.executed;
      totalRules += result.rulesProcessed;
    } catch (err: any) {
      console.error(`[AutomationCron] Error for tenant ${tenant.id} (${tenant.name}):`, err?.message);
    }
  }

  console.log(`[AutomationCron] Completed — ${allTenants.length} tenants, ${totalRules} rules evaluated, ${totalExecuted} actions executed.`);
}

// ── Schedule: daily at midnight (server timezone) ─────────────────────────────
export function startAutomationCron(): void {
  // "0 0 0 * * *" = every day at 00:00:00
  cron.schedule("0 0 0 * * *", async () => {
    console.log(`[AutomationCron] Starting scheduled run at ${new Date().toISOString()}`);
    try {
      await runAutomationEngineAllTenants();
    } catch (err: any) {
      console.error("[AutomationCron] Unhandled error during scheduled run:", err?.message);
    }
  });

  console.log("[AutomationCron] Scheduled — runs daily at midnight.");
}
