/**
 * priority5b.cooldown-runagent.test.ts
 *
 * TDD tests for:
 *  1. isStepOnCooldown — per-step cooldown/deduplication logic
 *  2. filterByCooldown — batch cooldown filtering
 *  3. selectNextActionsWithCooldown — full pipeline with cooldown
 *  4. runAgentNow dry-run preview logic (unit-level, no DB)
 */

import { describe, it, expect } from "vitest";
import {
  isStepOnCooldown,
  filterByCooldown,
  selectNextActionsWithCooldown,
  selectNextAction,
  buildDefaultPlaybookSteps,
  type AgentPlaybook,
  type CollectionCaseSnapshot,
  type PriorExecution,
  type AgentAction,
} from "./services/collectionsAgentService";

// ── Fixtures ──────────────────────────────────────────────────────────────────

const NOW = new Date("2026-03-01T12:00:00Z");

function makePlaybook(overrides: Partial<AgentPlaybook> = {}): AgentPlaybook {
  return {
    id: 1,
    tenantId: 1,
    name: "Test Playbook",
    isActive: true,
    cooldownHours: 24,
    steps: buildDefaultPlaybookSteps(),
    ...overrides,
  };
}

function makeCase(overrides: Partial<CollectionCaseSnapshot> = {}): CollectionCaseSnapshot {
  return {
    id: 10,
    tenantId: 1,
    loanId: 100,
    currentDpd: 15,
    status: "open",
    currentStage: "soft_reminder",
    borrowerName: "Alice Smith",
    loanNumber: "LN-001",
    borrowerPhone: "+15551234567",
    borrowerEmail: "alice@example.com",
    totalOwed: 5000,
    ...overrides,
  };
}

function makeExecution(overrides: Partial<PriorExecution> = {}): PriorExecution {
  return {
    caseId: 10,
    stepIndex: 2,
    executedAt: new Date("2026-02-29T10:00:00Z"), // 26 hours before NOW
    ...overrides,
  };
}

// ── isStepOnCooldown ──────────────────────────────────────────────────────────

describe("isStepOnCooldown", () => {
  it("returns false when there are no prior executions", () => {
    expect(isStepOnCooldown(10, 2, 24, [], NOW)).toBe(false);
  });

  it("returns true when the same step was executed within the cooldown window", () => {
    const recent: PriorExecution = {
      caseId: 10,
      stepIndex: 2,
      executedAt: new Date(NOW.getTime() - 12 * 60 * 60 * 1000), // 12h ago
    };
    expect(isStepOnCooldown(10, 2, 24, [recent], NOW)).toBe(true);
  });

  it("returns false when the execution is older than the cooldown window", () => {
    const old: PriorExecution = {
      caseId: 10,
      stepIndex: 2,
      executedAt: new Date(NOW.getTime() - 26 * 60 * 60 * 1000), // 26h ago
    };
    expect(isStepOnCooldown(10, 2, 24, [old], NOW)).toBe(false);
  });

  it("returns false when the caseId does not match", () => {
    const recent: PriorExecution = {
      caseId: 99, // different case
      stepIndex: 2,
      executedAt: new Date(NOW.getTime() - 1 * 60 * 60 * 1000),
    };
    expect(isStepOnCooldown(10, 2, 24, [recent], NOW)).toBe(false);
  });

  it("returns false when the stepIndex does not match", () => {
    const recent: PriorExecution = {
      caseId: 10,
      stepIndex: 3, // different step
      executedAt: new Date(NOW.getTime() - 1 * 60 * 60 * 1000),
    };
    expect(isStepOnCooldown(10, 2, 24, [recent], NOW)).toBe(false);
  });

  it("respects a 1-hour cooldown window", () => {
    const recent: PriorExecution = {
      caseId: 10,
      stepIndex: 1,
      executedAt: new Date(NOW.getTime() - 30 * 60 * 1000), // 30 min ago
    };
    expect(isStepOnCooldown(10, 1, 1, [recent], NOW)).toBe(true);
  });

  it("respects a 168-hour (1 week) cooldown window", () => {
    const recent: PriorExecution = {
      caseId: 10,
      stepIndex: 1,
      executedAt: new Date(NOW.getTime() - 100 * 60 * 60 * 1000), // 100h ago
    };
    expect(isStepOnCooldown(10, 1, 168, [recent], NOW)).toBe(true);
  });

  it("handles exactly at the cooldown boundary (inclusive — still on cooldown)", () => {
    // Executed exactly 24h ago — the cutoff is NOW - 24h, so executedAt === cutoff
    // The service uses >= (inclusive), so this is still within the cooldown window
    const boundary: PriorExecution = {
      caseId: 10,
      stepIndex: 2,
      executedAt: new Date(NOW.getTime() - 24 * 60 * 60 * 1000),
    };
    expect(isStepOnCooldown(10, 2, 24, [boundary], NOW)).toBe(true);
  });

  it("handles 1ms past the cooldown boundary (not on cooldown)", () => {
    // Executed 24h + 1ms ago — just outside the window
    const justOutside: PriorExecution = {
      caseId: 10,
      stepIndex: 2,
      executedAt: new Date(NOW.getTime() - 24 * 60 * 60 * 1000 - 1),
    };
    expect(isStepOnCooldown(10, 2, 24, [justOutside], NOW)).toBe(false);
  });

  it("handles multiple prior executions — returns true if any is within window", () => {
    const executions: PriorExecution[] = [
      { caseId: 10, stepIndex: 2, executedAt: new Date(NOW.getTime() - 48 * 60 * 60 * 1000) }, // old
      { caseId: 10, stepIndex: 2, executedAt: new Date(NOW.getTime() - 6 * 60 * 60 * 1000) },  // recent
    ];
    expect(isStepOnCooldown(10, 2, 24, executions, NOW)).toBe(true);
  });
});

// ── filterByCooldown ──────────────────────────────────────────────────────────

describe("filterByCooldown", () => {
  const playbook = makePlaybook({ cooldownHours: 24 });

  function makeAction(caseId: number, stepIndex: number): AgentAction {
    return {
      caseId,
      loanId: caseId * 10,
      tenantId: 1,
      playbookId: 1,
      stepIndex,
      action: "send_sms",
      dpdAtExecution: 15,
      messageBody: "Test message",
    };
  }

  it("returns all actions when no prior executions", () => {
    const actions = [makeAction(10, 2), makeAction(11, 2)];
    const result = filterByCooldown(actions, 24, [], NOW);
    expect(result).toHaveLength(2);
  });

  it("filters out actions on cooldown", () => {
    const actions = [makeAction(10, 2), makeAction(11, 2)];
    const priorExecutions: PriorExecution[] = [
      { caseId: 10, stepIndex: 2, executedAt: new Date(NOW.getTime() - 6 * 60 * 60 * 1000) },
    ];
    const result = filterByCooldown(actions, 24, priorExecutions, NOW);
    expect(result).toHaveLength(1);
    expect(result[0].caseId).toBe(11);
  });

  it("keeps actions where cooldown has expired", () => {
    const actions = [makeAction(10, 2)];
    const priorExecutions: PriorExecution[] = [
      { caseId: 10, stepIndex: 2, executedAt: new Date(NOW.getTime() - 26 * 60 * 60 * 1000) },
    ];
    const result = filterByCooldown(actions, 24, priorExecutions, NOW);
    expect(result).toHaveLength(1);
  });

  it("returns empty array when all actions are on cooldown", () => {
    const actions = [makeAction(10, 2), makeAction(11, 2)];
    const priorExecutions: PriorExecution[] = [
      { caseId: 10, stepIndex: 2, executedAt: new Date(NOW.getTime() - 1 * 60 * 60 * 1000) },
      { caseId: 11, stepIndex: 2, executedAt: new Date(NOW.getTime() - 2 * 60 * 60 * 1000) },
    ];
    const result = filterByCooldown(actions, 24, priorExecutions, NOW);
    expect(result).toHaveLength(0);
  });

  it("does not filter actions with different stepIndex", () => {
    const actions = [makeAction(10, 3)]; // step 3, not step 2
    const priorExecutions: PriorExecution[] = [
      { caseId: 10, stepIndex: 2, executedAt: new Date(NOW.getTime() - 1 * 60 * 60 * 1000) },
    ];
    const result = filterByCooldown(actions, 24, priorExecutions, NOW);
    expect(result).toHaveLength(1);
  });
});

// ── selectNextActionsWithCooldown ─────────────────────────────────────────────

describe("selectNextActionsWithCooldown", () => {
  it("returns actions for all eligible cases when no prior executions", () => {
    const playbook = makePlaybook();
    const cases = [
      makeCase({ id: 10, currentDpd: 15 }),
      makeCase({ id: 11, currentDpd: 35 }),
    ];
    const result = selectNextActionsWithCooldown(cases, playbook, [], NOW);
    expect(result).toHaveLength(2);
  });

  it("skips cases where the triggered step is on cooldown", () => {
    const playbook = makePlaybook({ cooldownHours: 24 });
    const cases = [
      makeCase({ id: 10, currentDpd: 15 }),
      makeCase({ id: 11, currentDpd: 15 }),
    ];
    // Case 10's step 2 (triggerDpd=10) was executed 6h ago
    const priorExecutions: PriorExecution[] = [
      { caseId: 10, stepIndex: 2, executedAt: new Date(NOW.getTime() - 6 * 60 * 60 * 1000) },
    ];
    const result = selectNextActionsWithCooldown(cases, playbook, priorExecutions, NOW);
    expect(result).toHaveLength(1);
    expect(result[0].caseId).toBe(11);
  });

  it("includes cases where the cooldown has expired", () => {
    const playbook = makePlaybook({ cooldownHours: 24 });
    const cases = [makeCase({ id: 10, currentDpd: 15 })];
    const priorExecutions: PriorExecution[] = [
      { caseId: 10, stepIndex: 2, executedAt: new Date(NOW.getTime() - 30 * 60 * 60 * 1000) },
    ];
    const result = selectNextActionsWithCooldown(cases, playbook, priorExecutions, NOW);
    expect(result).toHaveLength(1);
  });

  it("skips closed/resolved cases regardless of cooldown", () => {
    const playbook = makePlaybook();
    const cases = [
      makeCase({ id: 10, status: "closed", currentDpd: 15 }),
      makeCase({ id: 11, status: "resolved", currentDpd: 15 }),
      makeCase({ id: 12, status: "open", currentDpd: 15 }),
    ];
    const result = selectNextActionsWithCooldown(cases, playbook, [], NOW);
    expect(result).toHaveLength(1);
    expect(result[0].caseId).toBe(12);
  });

  it("returns empty array when all cases are on cooldown", () => {
    const playbook = makePlaybook({ cooldownHours: 48 });
    const cases = [makeCase({ id: 10, currentDpd: 15 })];
    const priorExecutions: PriorExecution[] = [
      { caseId: 10, stepIndex: 2, executedAt: new Date(NOW.getTime() - 12 * 60 * 60 * 1000) },
    ];
    const result = selectNextActionsWithCooldown(cases, playbook, priorExecutions, NOW);
    expect(result).toHaveLength(0);
  });

  it("handles large batches correctly", () => {
    const playbook = makePlaybook({ cooldownHours: 24 });
    const cases: CollectionCaseSnapshot[] = Array.from({ length: 100 }, (_, i) =>
      makeCase({ id: i + 1, loanId: (i + 1) * 10, currentDpd: 15 })
    );
    // Put half on cooldown
    const priorExecutions: PriorExecution[] = cases
      .filter((_, i) => i % 2 === 0)
      .map(c => ({
        caseId: c.id,
        stepIndex: 2, // step 2 triggers at DPD 10
        executedAt: new Date(NOW.getTime() - 6 * 60 * 60 * 1000),
      }));
    const result = selectNextActionsWithCooldown(cases, playbook, priorExecutions, NOW);
    expect(result).toHaveLength(50);
  });

  it("uses the playbook's cooldownHours, not a hardcoded value", () => {
    const shortCooldownPlaybook = makePlaybook({ cooldownHours: 1 });
    const cases = [makeCase({ id: 10, currentDpd: 15 })];
    // Executed 2h ago — outside 1h cooldown
    const priorExecutions: PriorExecution[] = [
      { caseId: 10, stepIndex: 2, executedAt: new Date(NOW.getTime() - 2 * 60 * 60 * 1000) },
    ];
    const result = selectNextActionsWithCooldown(cases, shortCooldownPlaybook, priorExecutions, NOW);
    expect(result).toHaveLength(1); // should NOT be filtered
  });
});

// ── Dry-run preview logic (unit-level) ────────────────────────────────────────

describe("dry-run preview logic", () => {
  it("correctly computes actionsPlanned and actionsSkipped counts", () => {
    const playbook = makePlaybook({ cooldownHours: 24 });
    const cases: CollectionCaseSnapshot[] = [
      makeCase({ id: 1, currentDpd: 15 }),  // eligible
      makeCase({ id: 2, currentDpd: 15 }),  // on cooldown
      makeCase({ id: 3, status: "closed", currentDpd: 15 }), // inactive status
      makeCase({ id: 4, currentDpd: 0 }),   // no step triggers at DPD 0 (step 1 triggers at 1)
    ];
    const priorExecutions: PriorExecution[] = [
      { caseId: 2, stepIndex: 2, executedAt: new Date(NOW.getTime() - 6 * 60 * 60 * 1000) },
    ];

    const actions = selectNextActionsWithCooldown(cases, playbook, priorExecutions, NOW);
    const totalCases = cases.length;
    const actionsPlanned = actions.length;
    const actionsSkipped = totalCases - actionsPlanned;

    expect(actionsPlanned).toBe(1); // only case 1 is eligible
    expect(actionsSkipped).toBe(3); // cases 2, 3, 4 are skipped
  });

  it("preview rows contain expected fields", () => {
    const playbook = makePlaybook();
    const caseSnap = makeCase({ id: 10, currentDpd: 15 });
    const action = selectNextAction(caseSnap, playbook);

    expect(action).not.toBeNull();
    expect(action!.caseId).toBe(10);
    expect(action!.stepIndex).toBeGreaterThan(0);
    expect(action!.action).toBeTruthy();
    expect(action!.dpdAtExecution).toBe(15);
  });

  it("SMS preview rows include rendered messageBody", () => {
    const playbook = makePlaybook({
      steps: [{
        stepIndex: 1,
        triggerDpd: 1,
        action: "send_sms",
        smsTemplate: "Hi {{borrower_name}}, loan {{loan_number}} is {{days_past_due}} DPD",
      }],
    });
    const caseSnap = makeCase({ id: 10, currentDpd: 5, borrowerName: "Bob Jones", loanNumber: "LN-999" });
    const action = selectNextAction(caseSnap, playbook);

    expect(action!.messageBody).toBe("Hi Bob Jones, loan LN-999 is 5 DPD");
  });

  it("email preview rows include rendered emailSubject", () => {
    const playbook = makePlaybook({
      steps: [{
        stepIndex: 1,
        triggerDpd: 1,
        action: "send_email",
        emailSubject: "Overdue: {{loan_number}}",
        emailBody: "Dear {{borrower_name}}, you owe {{amount_due}}",
      }],
    });
    const caseSnap = makeCase({ id: 10, currentDpd: 5, loanNumber: "LN-42", borrowerName: "Carol", totalOwed: 1500 });
    const action = selectNextAction(caseSnap, playbook);

    expect(action!.emailSubject).toBe("Overdue: LN-42");
    expect(action!.messageBody).toBe("Dear Carol, you owe $1500.00");
  });
});
