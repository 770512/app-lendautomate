/**
 * Collections Engine Cron
 *
 * Runs daily at 7:00 AM to:
 *  1. Find all active loans with overdue payments
 *  2. Calculate DPD for each loan
 *  3. Open new collection cases for loans that crossed DPD threshold
 *  4. Update DPD and escalate stages on existing open cases
 *  5. Auto-close cases where DPD dropped to 0
 *  6. Mark broken promises-to-pay (past due and still pending)
 *  7. POS escalation — auto-open POS cases for qualifying collection cases
 *  8. Send owner notification with daily summary
 */

import cron from "node-cron";
import { getDb } from "./db";
import {
  loans,
  collectionCases,
  collectionStrategies,
  collectionActivities,
  promiseToPay,
  posCases,
} from "../../drizzle/schema";
import { eq, and, inArray, isNotNull, not } from "drizzle-orm";
import { notifyOwner } from "./_core/notification";
import {
  calculateDpd,
  determineCollectionStage,
  shouldEscalateStage,
  shouldOpenCase,
  shouldCloseCase,
  isPromiseBroken,
  formatCollectionActivity,
  type CollectionStage,
} from "./services/collectionsService";
import {
  evaluateEscalationRule,
  buildPosEscalationPayload,
  isEscalationDue,
} from "./services/collectionsEscalationService";

// ── Cron schedule: daily at 7:00 AM ──────────────────────────────────────────

export function startCollectionsEngineCron(): void {
  cron.schedule("0 7 * * *", async () => {
    console.log("[CollectionsCron] Starting daily collections engine run...");
    try {
      await runCollectionsEngine();
    } catch (err) {
      console.error("[CollectionsCron] Fatal error:", err);
    }
  });
  console.log("[CollectionsCron] Scheduled daily at 07:00");
}

// ── Main Engine ───────────────────────────────────────────────────────────────

export async function runCollectionsEngine(): Promise<{
  casesOpened: number;
  casesUpdated: number;
  casesClosed: number;
  promisesBroken: number;
  posEscalated: number;
  errors: number;
}> {
  const db = await getDb();
  if (!db) {
    console.error("[CollectionsCron] Database unavailable");
    return { casesOpened: 0, casesUpdated: 0, casesClosed: 0, promisesBroken: 0, posEscalated: 0, errors: 1 };
  }

  const today = new Date();
  let casesOpened = 0;
  let casesUpdated = 0;
  let casesClosed = 0;
  let promisesBroken = 0;
  let posEscalated = 0;
  let errors = 0;

  // ── Step 1: Get all active loans with a next payment date ──
  const activeLoans = await db
    .select({
      id: loans.id,
      tenantId: loans.tenantId,
      loanNumber: loans.loanNumber,
      nextPaymentDate: loans.nextPaymentDate,
      principalBalance: loans.principalBalance,
      interestDue: loans.interestDue,
    })
    .from(loans)
    .where(
      and(
        inArray(loans.status, ["active", "delinquent"]),
        isNotNull(loans.nextPaymentDate),
      )
    );

  // ── Step 2: Get existing open collection cases ──
  const openCases = await db
    .select({
      id: collectionCases.id,
      loanId: collectionCases.loanId,
      tenantId: collectionCases.tenantId,
      status: collectionCases.status,
      currentStage: collectionCases.currentStage,
      currentDpd: collectionCases.currentDpd,
      strategyId: collectionCases.strategyId,
    })
    .from(collectionCases)
    .where(
      inArray(collectionCases.status, ["open", "in_progress", "promise_to_pay"])
    );

  const openCaseLoanIds = new Set(openCases.map(c => c.loanId));

  // ── Step 3: Get all tenant strategies (keyed by tenantId) ──
  const strategies = await db
    .select()
    .from(collectionStrategies)
    .where(eq(collectionStrategies.isActive, true));

  const strategyByTenant = new Map<number, typeof strategies[0]>();
  for (const s of strategies) {
    if (!strategyByTenant.has(s.tenantId)) {
      strategyByTenant.set(s.tenantId, s);
    }
  }

  // ── Step 4: Process each active loan ──
  for (const loan of activeLoans) {
    try {
      if (!loan.nextPaymentDate) continue;
      const dpd = calculateDpd(new Date(loan.nextPaymentDate), today);
      const strategy = strategyByTenant.get(loan.tenantId) ?? {
        triggerDpd: 1,
        softReminderDpd: 1,
        formalNoticeDpd: 15,
        legalReferralDpd: 60,
        chargeOffDpd: 120,
      };

      const hasCaseOpen = openCaseLoanIds.has(loan.id);

      // Open new case if needed
      if (shouldOpenCase({ dpd, hasCaseOpen })) {
        const stage = determineCollectionStage(dpd, strategy) ?? "soft_reminder";
        const totalOwed = (
          parseFloat(loan.principalBalance ?? "0") + parseFloat(loan.interestDue ?? "0")
        ).toFixed(2);

        const [newCase] = await db.insert(collectionCases).values({
          tenantId: loan.tenantId,
          loanId: loan.id,
          strategyId: strategyByTenant.get(loan.tenantId)?.id ?? null,
          status: "open",
          currentDpd: dpd,
          currentStage: stage,
          totalOwed,
          openedAt: today,
          updatedAt: today,
        }).$returningId();

        await db.insert(collectionActivities).values({
          tenantId: loan.tenantId,
          caseId: newCase.id,
          activityType: "case_opened",
          description: `Collection case auto-opened by daily engine. DPD: ${dpd}. Stage: ${stage}. Amount owed: $${totalOwed}.`,
          createdAt: today,
        });

        casesOpened++;
      }
    } catch (err) {
      console.error(`[CollectionsCron] Error processing loan ${loan.id}:`, err);
      errors++;
    }
  }

  // ── Step 5: Update DPD and escalate stages on existing open cases ──
  const loanMap = new Map(activeLoans.map(l => [l.id, l]));

  for (const openCase of openCases) {
    try {
      const loan = loanMap.get(openCase.loanId);
      if (!loan?.nextPaymentDate) continue;

      const dpd = calculateDpd(new Date(loan.nextPaymentDate), today);
      const strategy = strategyByTenant.get(openCase.tenantId) ?? {
        triggerDpd: 1,
        softReminderDpd: 1,
        formalNoticeDpd: 15,
        legalReferralDpd: 60,
        chargeOffDpd: 120,
      };

      // Auto-close if DPD dropped to 0
      if (shouldCloseCase({ dpd, caseStatus: openCase.status })) {
        await db
          .update(collectionCases)
          .set({ status: "resolved", currentDpd: 0, resolvedAt: today, updatedAt: today })
          .where(eq(collectionCases.id, openCase.id));

        await db.insert(collectionActivities).values({
          tenantId: openCase.tenantId,
          caseId: openCase.id,
          activityType: "case_closed",
          description: "Collection case auto-resolved: DPD dropped to 0.",
          createdAt: today,
        });

        casesClosed++;
        continue;
      }

      // Check for stage escalation
      const currentStage = openCase.currentStage as CollectionStage;
      const needsEscalation = shouldEscalateStage(currentStage, dpd, strategy);
      const newStage = needsEscalation ? determineCollectionStage(dpd, strategy) : null;

      const updateData: Record<string, unknown> = { currentDpd: dpd, updatedAt: today };
      if (newStage && newStage !== currentStage) {
        updateData.currentStage = newStage;
      }

      await db
        .update(collectionCases)
        .set(updateData)
        .where(eq(collectionCases.id, openCase.id));

      if (newStage && newStage !== currentStage) {
        const activity = formatCollectionActivity("stage_change", "", {
          fromStage: currentStage,
          toStage: newStage,
        });
        await db.insert(collectionActivities).values({
          tenantId: openCase.tenantId,
          caseId: openCase.id,
          activityType: activity.activityType,
          description: activity.description,
          createdAt: today,
        });
      }

      casesUpdated++;
    } catch (err) {
      console.error(`[CollectionsCron] Error updating case ${openCase.id}:`, err);
      errors++;
    }
  }

  // ── Step 6: Mark broken promises-to-pay ──
  const pendingPtps = await db
    .select({
      id: promiseToPay.id,
      caseId: promiseToPay.caseId,
      tenantId: promiseToPay.tenantId,
      promisedDate: promiseToPay.promisedDate,
      status: promiseToPay.status,
    })
    .from(promiseToPay)
    .where(eq(promiseToPay.status, "pending"));

  for (const ptp of pendingPtps) {
    try {
      const broken = isPromiseBroken({
        status: ptp.status as "pending" | "kept" | "broken" | "partial",
        promisedDate: new Date(ptp.promisedDate),
      });
      if (broken) {
        await db
          .update(promiseToPay)
          .set({ status: "broken", updatedAt: today })
          .where(eq(promiseToPay.id, ptp.id));

        await db.insert(collectionActivities).values({
          tenantId: ptp.tenantId,
          caseId: ptp.caseId,
          activityType: "note",
          description: "Promise-to-pay automatically marked broken: past due date with no payment recorded.",
          createdAt: today,
        });

        promisesBroken++;
      }
    } catch (err) {
      console.error(`[CollectionsCron] Error processing PTP ${ptp.id}:`, err);
      errors++;
    }
  }

  // ── Step 7: POS Escalation — auto-open POS cases for qualifying collection cases ──
  const openCollectionCases = await db
    .select({
      id: collectionCases.id,
      loanId: collectionCases.loanId,
      tenantId: collectionCases.tenantId,
      currentDpd: collectionCases.currentDpd,
      currentStage: collectionCases.currentStage,
      status: collectionCases.status,
      totalOwed: collectionCases.totalOwed,
      notes: collectionCases.notes,
      lastEscalatedAt: collectionCases.lastEscalatedAt,
      strategyId: collectionCases.strategyId,
    })
    .from(collectionCases)
    .where(and(
      inArray(collectionCases.status, ["open", "in_progress", "promise_to_pay", "legal"]),
      isNotNull(collectionCases.strategyId),
    ));

  // Load strategies that have POS escalation enabled
  const escalationStrategies = await db
    .select({
      id: collectionStrategies.id,
      posEscalationEnabled: collectionStrategies.posEscalationEnabled,
      posEscalationDpd: collectionStrategies.posEscalationDpd,
      requireNoActivePtp: collectionStrategies.requireNoActivePtp,
      requireLegalStage: collectionStrategies.requireLegalStage,
    })
    .from(collectionStrategies)
    .where(eq(collectionStrategies.posEscalationEnabled, true));

  const escalationStrategyMap = new Map(escalationStrategies.map(s => [s.id, s]));

  // Load existing POS case loanIds to avoid duplicates
  const existingPosLoanIds = new Set(
    (await db.select({ loanId: posCases.loanId }).from(posCases)
      .where(not(inArray(posCases.stage, ["sold", "redeemed", "dismissed"])))
    ).map(r => r.loanId)
  );

  // Load active PTPs for PTP guard
  const activePtpCaseIds = new Set(
    (await db.select({ caseId: promiseToPay.caseId }).from(promiseToPay)
      .where(eq(promiseToPay.status, "pending"))
    ).map(r => r.caseId)
  );

  for (const cc of openCollectionCases) {
    try {
      if (!cc.strategyId) continue;
      const strategy = escalationStrategyMap.get(cc.strategyId);
      if (!strategy) continue;
      if (!isEscalationDue(cc.lastEscalatedAt ? new Date(cc.lastEscalatedAt) : null)) continue;

      const evalResult = evaluateEscalationRule(
        {
          posEscalationEnabled: strategy.posEscalationEnabled ?? false,
          posEscalationDpd: strategy.posEscalationDpd ?? null,
          requireNoActivePtp: strategy.requireNoActivePtp ?? false,
          requireLegalStage: strategy.requireLegalStage ?? false,
        },
        {
          currentDpd: cc.currentDpd,
          hasActivePtp: activePtpCaseIds.has(cc.id),
          currentStage: cc.currentStage,
          existingPosCase: existingPosLoanIds.has(cc.loanId),
        },
      );

      if (!evalResult.shouldEscalate) continue;

      // Build and insert the POS case
      const payload = buildPosEscalationPayload({
        id: cc.id,
        loanId: cc.loanId,
        tenantId: cc.tenantId,
        currentDpd: cc.currentDpd,
        totalOwed: cc.totalOwed,
        notes: cc.notes,
      });

      await db.insert(posCases).values({
        tenantId: cc.tenantId,
        loanId: payload.loanId,
        caseType: payload.caseType,
        jurisdiction: payload.jurisdiction,
        stage: "notice_of_default",
        noticeOfDefaultDate: payload.noticeOfDefaultDate,
        redemptionPeriodDays: payload.redemptionPeriodDays,
        totalOutstanding: payload.totalOutstanding ? String(payload.totalOutstanding) : null,
        notes: payload.notes,
        createdAt: today,
        updatedAt: today,
      });

      // Mark collection case as escalated
      await db.update(collectionCases)
        .set({ lastEscalatedAt: today, updatedAt: today })
        .where(eq(collectionCases.id, cc.id));

      await db.insert(collectionActivities).values({
        tenantId: cc.tenantId,
        caseId: cc.id,
        activityType: "note",
        description: `Auto-escalated to Power of Sale. ${evalResult.reason}`,
        createdAt: today,
      });

      existingPosLoanIds.add(cc.loanId); // prevent duplicate in same run
      posEscalated++;
    } catch (err) {
      console.error(`[CollectionsCron] Error escalating case ${cc.id} to POS:`, err);
      errors++;
    }
  }

  // ── Step 8: Notify owner with summary ──
  if (casesOpened > 0 || casesClosed > 0 || promisesBroken > 0 || posEscalated > 0) {
    await notifyOwner({
      title: "Daily Collections Engine Summary",
      content: [
        `Cases opened: ${casesOpened}`,
        `Cases updated: ${casesUpdated}`,
        `Cases auto-resolved: ${casesClosed}`,
        `Promises broken: ${promisesBroken}`,
        posEscalated > 0 ? `POS escalations: ${posEscalated}` : null,
        errors > 0 ? `Errors: ${errors}` : null,
      ].filter(Boolean).join(" | "),
    });
  }

  console.log(`[CollectionsCron] Done — opened:${casesOpened} updated:${casesUpdated} closed:${casesClosed} ptpBroken:${promisesBroken} posEscalated:${posEscalated} errors:${errors}`);
  return { casesOpened, casesUpdated, casesClosed, promisesBroken, posEscalated, errors };
}
