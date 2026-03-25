/**
 * priority5.collections-agent.test.ts
 *
 * TDD tests for the Agentic Collections Agent (Priority 5).
 * Tests cover:
 *  - renderTemplate: merge tag substitution
 *  - selectTriggeredStep: DPD-based step selection
 *  - selectNextAction: action selection per case
 *  - selectNextActions: batch processing
 *  - validateAction: field-level validation
 *  - validatePlaybook: step-level validation
 *  - buildDefaultPlaybookSteps: factory output
 */

import { describe, it, expect } from "vitest";
import {
  renderTemplate,
  selectTriggeredStep,
  selectNextAction,
  selectNextActions,
  validateAction,
  validatePlaybook,
  buildDefaultPlaybookSteps,
  type PlaybookStep,
  type AgentPlaybook,
  type CollectionCaseSnapshot,
} from "./services/collectionsAgentService";

// ── Fixtures ──────────────────────────────────────────────────────────────────

const SMS_STEP: PlaybookStep = {
  stepIndex: 1,
  triggerDpd: 1,
  action: "send_sms",
  smsTemplate: "Hi {{borrower_name}}, loan {{loan_number}} is {{days_past_due}} DPD. Owed: {{amount_due}}.",
};

const EMAIL_STEP: PlaybookStep = {
  stepIndex: 2,
  triggerDpd: 10,
  action: "send_email",
  emailSubject: "Overdue: Loan {{loan_number}}",
  emailBody: "Dear {{borrower_name}}, your loan is {{days_past_due}} DPD.",
};

const STATUS_STEP: PlaybookStep = {
  stepIndex: 3,
  triggerDpd: 30,
  action: "change_status",
  newStatus: "in_progress",
};

const ESCALATE_STEP: PlaybookStep = {
  stepIndex: 4,
  triggerDpd: 60,
  action: "escalate",
  escalateTo: "legal_team",
};

const FLAG_STEP: PlaybookStep = {
  stepIndex: 5,
  triggerDpd: 90,
  action: "flag_legal",
};

const FULL_PLAYBOOK: AgentPlaybook = {
  id: 1,
  tenantId: 10,
  name: "Standard Playbook",
  isActive: true,
  steps: [SMS_STEP, EMAIL_STEP, STATUS_STEP, ESCALATE_STEP, FLAG_STEP],
};

function makeCase(overrides: Partial<CollectionCaseSnapshot> = {}): CollectionCaseSnapshot {
  return {
    id: 100,
    tenantId: 10,
    loanId: 200,
    currentDpd: 5,
    status: "open",
    currentStage: "soft_reminder",
    borrowerName: "Alice Smith",
    loanNumber: "LN-001",
    borrowerPhone: "+15551234567",
    borrowerEmail: "alice@example.com",
    totalOwed: 12500,
    ...overrides,
  };
}

// ── renderTemplate ────────────────────────────────────────────────────────────

describe("renderTemplate", () => {
  it("substitutes all merge tags", () => {
    const result = renderTemplate(
      "Hi {{borrower_name}}, loan {{loan_number}} is {{days_past_due}} DPD. Owed: {{amount_due}}. From {{company_name}}.",
      { borrowerName: "Alice", loanNumber: "LN-001", daysPastDue: 5, amountDue: 12500, companyName: "LendCo" }
    );
    expect(result).toBe("Hi Alice, loan LN-001 is 5 DPD. Owed: $12500.00. From LendCo.");
  });

  it("uses fallbacks when values are missing", () => {
    const result = renderTemplate(
      "Hi {{borrower_name}}, loan {{loan_number}}, DPD {{days_past_due}}, owed {{amount_due}}.",
      {}
    );
    expect(result).toBe("Hi Borrower, loan N/A, DPD 0, owed N/A.");
  });

  it("replaces multiple occurrences of the same tag", () => {
    const result = renderTemplate(
      "{{borrower_name}} owes {{amount_due}}. Contact {{borrower_name}} immediately.",
      { borrowerName: "Bob", amountDue: 5000 }
    );
    expect(result).toBe("Bob owes $5000.00. Contact Bob immediately.");
  });

  it("handles null borrowerName gracefully", () => {
    const result = renderTemplate("Hi {{borrower_name}}", { borrowerName: null });
    expect(result).toBe("Hi Borrower");
  });

  it("formats amountDue with 2 decimal places", () => {
    const result = renderTemplate("{{amount_due}}", { amountDue: 1234.5 });
    expect(result).toBe("$1234.50");
  });
});

// ── selectTriggeredStep ───────────────────────────────────────────────────────

describe("selectTriggeredStep", () => {
  it("returns null when DPD is below all step thresholds", () => {
    const result = selectTriggeredStep(FULL_PLAYBOOK, 0);
    expect(result).toBeNull();
  });

  it("returns the first step when DPD equals triggerDpd", () => {
    const result = selectTriggeredStep(FULL_PLAYBOOK, 1);
    expect(result?.stepIndex).toBe(1);
    expect(result?.action).toBe("send_sms");
  });

  it("returns the highest qualifying step at DPD 10", () => {
    const result = selectTriggeredStep(FULL_PLAYBOOK, 10);
    expect(result?.stepIndex).toBe(2);
    expect(result?.action).toBe("send_email");
  });

  it("returns the highest qualifying step at DPD 35", () => {
    const result = selectTriggeredStep(FULL_PLAYBOOK, 35);
    expect(result?.stepIndex).toBe(3);
    expect(result?.action).toBe("change_status");
  });

  it("returns flag_legal step at DPD 90", () => {
    const result = selectTriggeredStep(FULL_PLAYBOOK, 90);
    expect(result?.action).toBe("flag_legal");
  });

  it("returns flag_legal step at DPD 200 (above all thresholds)", () => {
    const result = selectTriggeredStep(FULL_PLAYBOOK, 200);
    expect(result?.action).toBe("flag_legal");
  });

  it("returns null for empty steps", () => {
    const emptyPlaybook = { ...FULL_PLAYBOOK, steps: [] };
    expect(selectTriggeredStep(emptyPlaybook, 50)).toBeNull();
  });

  it("handles unsorted steps correctly", () => {
    const shuffled: AgentPlaybook = {
      ...FULL_PLAYBOOK,
      steps: [FLAG_STEP, SMS_STEP, STATUS_STEP, EMAIL_STEP, ESCALATE_STEP],
    };
    const result = selectTriggeredStep(shuffled, 35);
    expect(result?.action).toBe("change_status");
  });
});

// ── selectNextAction ──────────────────────────────────────────────────────────

describe("selectNextAction", () => {
  it("returns null for closed cases", () => {
    const c = makeCase({ status: "closed", currentDpd: 100 });
    expect(selectNextAction(c, FULL_PLAYBOOK)).toBeNull();
  });

  it("returns null for resolved cases", () => {
    const c = makeCase({ status: "resolved", currentDpd: 100 });
    expect(selectNextAction(c, FULL_PLAYBOOK)).toBeNull();
  });

  it("returns null for charge_off cases", () => {
    const c = makeCase({ status: "charge_off", currentDpd: 100 });
    expect(selectNextAction(c, FULL_PLAYBOOK)).toBeNull();
  });

  it("returns null when DPD is 0 (no step triggers)", () => {
    const c = makeCase({ currentDpd: 0 });
    expect(selectNextAction(c, FULL_PLAYBOOK)).toBeNull();
  });

  it("returns send_sms action at DPD 5", () => {
    const c = makeCase({ currentDpd: 5 });
    const action = selectNextAction(c, FULL_PLAYBOOK);
    expect(action).not.toBeNull();
    expect(action?.action).toBe("send_sms");
    expect(action?.caseId).toBe(100);
    expect(action?.loanId).toBe(200);
    expect(action?.tenantId).toBe(10);
    expect(action?.playbookId).toBe(1);
    expect(action?.dpdAtExecution).toBe(5);
  });

  it("renders SMS message body with merge tags", () => {
    const c = makeCase({ currentDpd: 5 });
    const action = selectNextAction(c, FULL_PLAYBOOK);
    expect(action?.messageBody).toContain("Alice Smith");
    expect(action?.messageBody).toContain("LN-001");
    expect(action?.messageBody).toContain("5 DPD");
    expect(action?.messageBody).toContain("$12500.00");
  });

  it("returns send_email action at DPD 15 with subject and body", () => {
    const c = makeCase({ currentDpd: 15 });
    const action = selectNextAction(c, FULL_PLAYBOOK);
    expect(action?.action).toBe("send_email");
    expect(action?.emailSubject).toContain("LN-001");
    expect(action?.messageBody).toContain("Alice Smith");
  });

  it("returns change_status action at DPD 30 with newStatus", () => {
    const c = makeCase({ currentDpd: 30 });
    const action = selectNextAction(c, FULL_PLAYBOOK);
    expect(action?.action).toBe("change_status");
    expect(action?.newStatus).toBe("in_progress");
  });

  it("returns escalate action at DPD 60 with escalatedTo", () => {
    const c = makeCase({ currentDpd: 60 });
    const action = selectNextAction(c, FULL_PLAYBOOK);
    expect(action?.action).toBe("escalate");
    expect(action?.escalatedTo).toBe("legal_team");
  });

  it("returns flag_legal action at DPD 90", () => {
    const c = makeCase({ currentDpd: 90 });
    const action = selectNextAction(c, FULL_PLAYBOOK);
    expect(action?.action).toBe("flag_legal");
  });
});

// ── selectNextActions (batch) ─────────────────────────────────────────────────

describe("selectNextActions", () => {
  it("processes multiple cases and returns one action per eligible case", () => {
    const cases: CollectionCaseSnapshot[] = [
      makeCase({ id: 1, loanId: 101, currentDpd: 5, status: "open" }),
      makeCase({ id: 2, loanId: 102, currentDpd: 0, status: "open" }),   // no trigger
      makeCase({ id: 3, loanId: 103, currentDpd: 15, status: "open" }),
      makeCase({ id: 4, loanId: 104, currentDpd: 50, status: "closed" }), // inactive
    ];
    const actions = selectNextActions(cases, FULL_PLAYBOOK);
    expect(actions).toHaveLength(2);
    expect(actions.map(a => a.caseId)).toContain(1);
    expect(actions.map(a => a.caseId)).toContain(3);
  });

  it("returns empty array when no cases are eligible", () => {
    const cases: CollectionCaseSnapshot[] = [
      makeCase({ currentDpd: 0, status: "open" }),
      makeCase({ currentDpd: 100, status: "closed" }),
    ];
    expect(selectNextActions(cases, FULL_PLAYBOOK)).toHaveLength(0);
  });

  it("returns empty array for empty input", () => {
    expect(selectNextActions([], FULL_PLAYBOOK)).toHaveLength(0);
  });
});

// ── validateAction ────────────────────────────────────────────────────────────

describe("validateAction", () => {
  it("returns no errors for a valid send_sms action", () => {
    const errors = validateAction({
      caseId: 1, loanId: 1, tenantId: 1, playbookId: 1, stepIndex: 1,
      action: "send_sms", messageBody: "Hi there", dpdAtExecution: 5,
    });
    expect(errors).toHaveLength(0);
  });

  it("returns error when caseId is missing", () => {
    const errors = validateAction({
      caseId: 0, loanId: 1, tenantId: 1, playbookId: 1, stepIndex: 1,
      action: "send_sms", messageBody: "Hi", dpdAtExecution: 5,
    });
    expect(errors.some(e => e.includes("caseId"))).toBe(true);
  });

  it("returns error for send_sms without messageBody", () => {
    const errors = validateAction({
      caseId: 1, loanId: 1, tenantId: 1, playbookId: 1, stepIndex: 1,
      action: "send_sms", dpdAtExecution: 5,
    });
    expect(errors.some(e => e.includes("messageBody"))).toBe(true);
  });

  it("returns error for send_email without emailSubject", () => {
    const errors = validateAction({
      caseId: 1, loanId: 1, tenantId: 1, playbookId: 1, stepIndex: 1,
      action: "send_email", messageBody: "Body", dpdAtExecution: 5,
    });
    expect(errors.some(e => e.includes("emailSubject"))).toBe(true);
  });

  it("returns error for change_status without newStatus", () => {
    const errors = validateAction({
      caseId: 1, loanId: 1, tenantId: 1, playbookId: 1, stepIndex: 1,
      action: "change_status", dpdAtExecution: 5,
    });
    expect(errors.some(e => e.includes("newStatus"))).toBe(true);
  });

  it("returns error for escalate without escalateTo", () => {
    const errors = validateAction({
      caseId: 1, loanId: 1, tenantId: 1, playbookId: 1, stepIndex: 1,
      action: "escalate", dpdAtExecution: 5,
    });
    expect(errors.some(e => e.includes("escalateTo"))).toBe(true);
  });

  it("returns no errors for a valid flag_legal action", () => {
    const errors = validateAction({
      caseId: 1, loanId: 1, tenantId: 1, playbookId: 1, stepIndex: 1,
      action: "flag_legal", dpdAtExecution: 90,
    });
    expect(errors).toHaveLength(0);
  });
});

// ── validatePlaybook ──────────────────────────────────────────────────────────

describe("validatePlaybook", () => {
  it("returns no errors for a valid playbook", () => {
    const errors = validatePlaybook([SMS_STEP, EMAIL_STEP, STATUS_STEP]);
    expect(errors).toHaveLength(0);
  });

  it("returns error for empty steps array", () => {
    const errors = validatePlaybook([]);
    expect(errors.length).toBeGreaterThan(0);
  });

  it("returns error for duplicate stepIndex values", () => {
    const steps: PlaybookStep[] = [
      { ...SMS_STEP, stepIndex: 1 },
      { ...EMAIL_STEP, stepIndex: 1 }, // duplicate
    ];
    const errors = validatePlaybook(steps);
    expect(errors.some(e => e.includes("Duplicate"))).toBe(true);
  });

  it("returns error for negative triggerDpd", () => {
    const steps: PlaybookStep[] = [{ ...SMS_STEP, triggerDpd: -1 }];
    const errors = validatePlaybook(steps);
    expect(errors.some(e => e.includes("triggerDpd"))).toBe(true);
  });

  it("returns error for send_sms step missing smsTemplate", () => {
    const steps: PlaybookStep[] = [{ ...SMS_STEP, smsTemplate: undefined }];
    const errors = validatePlaybook(steps);
    expect(errors.some(e => e.includes("smsTemplate"))).toBe(true);
  });

  it("returns error for send_email step missing emailSubject", () => {
    const steps: PlaybookStep[] = [{ ...EMAIL_STEP, emailSubject: undefined }];
    const errors = validatePlaybook(steps);
    expect(errors.some(e => e.includes("emailSubject"))).toBe(true);
  });

  it("returns error for change_status step missing newStatus", () => {
    const steps: PlaybookStep[] = [{ ...STATUS_STEP, newStatus: undefined }];
    const errors = validatePlaybook(steps);
    expect(errors.some(e => e.includes("newStatus"))).toBe(true);
  });

  it("returns error for escalate step missing escalateTo", () => {
    const steps: PlaybookStep[] = [{ ...ESCALATE_STEP, escalateTo: undefined }];
    const errors = validatePlaybook(steps);
    expect(errors.some(e => e.includes("escalateTo"))).toBe(true);
  });
});

// ── buildDefaultPlaybookSteps ─────────────────────────────────────────────────

describe("buildDefaultPlaybookSteps", () => {
  it("returns 5 steps", () => {
    const steps = buildDefaultPlaybookSteps();
    expect(steps).toHaveLength(5);
  });

  it("first step triggers at DPD 1 with send_sms", () => {
    const steps = buildDefaultPlaybookSteps();
    const first = steps.find(s => s.stepIndex === 1);
    expect(first?.triggerDpd).toBe(1);
    expect(first?.action).toBe("send_sms");
    expect(first?.smsTemplate).toBeTruthy();
  });

  it("second step triggers at DPD 10 with send_email", () => {
    const steps = buildDefaultPlaybookSteps();
    const second = steps.find(s => s.stepIndex === 2);
    expect(second?.triggerDpd).toBe(10);
    expect(second?.action).toBe("send_email");
    expect(second?.emailSubject).toBeTruthy();
  });

  it("last step triggers at DPD 90 with flag_legal", () => {
    const steps = buildDefaultPlaybookSteps();
    const last = steps.find(s => s.stepIndex === 5);
    expect(last?.triggerDpd).toBe(90);
    expect(last?.action).toBe("flag_legal");
  });

  it("passes validatePlaybook with no errors", () => {
    const steps = buildDefaultPlaybookSteps();
    const errors = validatePlaybook(steps);
    expect(errors).toHaveLength(0);
  });

  it("steps are in ascending DPD order", () => {
    const steps = buildDefaultPlaybookSteps();
    const sorted = [...steps].sort((a, b) => a.triggerDpd - b.triggerDpd);
    expect(steps.map(s => s.triggerDpd)).toEqual(sorted.map(s => s.triggerDpd));
  });
});
