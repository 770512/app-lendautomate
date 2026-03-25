/**
 * collectionsAgentService.ts — Priority 5: Agentic Collections Agent
 *
 * Pure business logic for evaluating playbook steps against collection cases.
 * All functions are stateless and testable without DB access.
 *
 * The nightly cron calls `selectNextActions()` to determine what the agent
 * should do for each open case, then `executeAction()` to carry out each action.
 */

// ── Types ─────────────────────────────────────────────────────────────────────

export type AgentActionType =
  | "send_sms"
  | "send_email"
  | "change_status"
  | "escalate"
  | "create_ptp_reminder"
  | "flag_legal";

export interface PlaybookStep {
  stepIndex: number;
  triggerDpd: number;
  action: AgentActionType;
  smsTemplate?: string;
  emailSubject?: string;
  emailBody?: string;
  newStatus?: string;
  escalateTo?: string;
  notes?: string;
}

export interface AgentPlaybook {
  id: number;
  tenantId: number;
  name: string;
  isActive: boolean;
  /** Minimum hours between re-running the same step for the same case */
  cooldownHours: number;
  steps: PlaybookStep[];
}

export interface CollectionCaseSnapshot {
  id: number;
  tenantId: number;
  loanId: number;
  currentDpd: number;
  status: string;
  currentStage: string;
  borrowerPhone?: string | null;
  borrowerEmail?: string | null;
  borrowerName?: string | null;
  loanNumber?: string | null;
  totalOwed?: number;
}

export interface AgentAction {
  caseId: number;
  loanId: number;
  tenantId: number;
  playbookId: number;
  stepIndex: number;
  action: AgentActionType;
  /** Rendered message body for SMS/email actions */
  messageBody?: string;
  emailSubject?: string;
  escalatedTo?: string;
  newStatus?: string;
  dpdAtExecution: number;
  notes?: string;
}

export interface AgentActionResult {
  action: AgentAction;
  outcome: "success" | "skipped" | "failed";
  detail?: string;
}

/**
 * A prior execution record used for cooldown checking.
 * Typically sourced from the collections_agent_log table.
 */
export interface PriorExecution {
  caseId: number;
  stepIndex: number;
  executedAt: Date;
}

// ── Merge tag renderer ────────────────────────────────────────────────────────

/**
 * Render a template string with case-level merge tags.
 * Supported tags: {{borrower_name}}, {{loan_number}}, {{amount_due}}, {{days_past_due}}, {{company_name}}
 */
export function renderTemplate(
  template: string,
  context: {
    borrowerName?: string | null;
    loanNumber?: string | null;
    amountDue?: number;
    daysPastDue?: number;
    companyName?: string;
  }
): string {
  return template
    .replace(/\{\{borrower_name\}\}/g, context.borrowerName ?? "Borrower")
    .replace(/\{\{loan_number\}\}/g, context.loanNumber ?? "N/A")
    .replace(/\{\{amount_due\}\}/g, context.amountDue != null ? `$${context.amountDue.toFixed(2)}` : "N/A")
    .replace(/\{\{days_past_due\}\}/g, String(context.daysPastDue ?? 0))
    .replace(/\{\{company_name\}\}/g, context.companyName ?? "LendAutomate");
}

// ── Cooldown / deduplication ──────────────────────────────────────────────────

/**
 * Check whether a step is still within its cooldown window.
 *
 * Returns true (is on cooldown → skip) if the same stepIndex was executed
 * for the same caseId within the last `cooldownHours` hours.
 *
 * @param caseId       The collection case ID
 * @param stepIndex    The step being evaluated
 * @param cooldownHours  Minimum hours between executions of the same step
 * @param priorExecutions  Recent execution records (from DB log)
 * @param now          Reference "now" timestamp (injectable for testing)
 */
export function isStepOnCooldown(
  caseId: number,
  stepIndex: number,
  cooldownHours: number,
  priorExecutions: PriorExecution[],
  now: Date = new Date()
): boolean {
  const cutoff = new Date(now.getTime() - cooldownHours * 60 * 60 * 1000);
  return priorExecutions.some(
    (e) =>
      e.caseId === caseId &&
      e.stepIndex === stepIndex &&
      e.executedAt >= cutoff
  );
}

/**
 * Filter a list of candidate actions against cooldown records.
 * Returns only actions whose step is NOT on cooldown.
 */
export function filterByCooldown(
  actions: AgentAction[],
  cooldownHours: number,
  priorExecutions: PriorExecution[],
  now: Date = new Date()
): AgentAction[] {
  return actions.filter(
    (a) => !isStepOnCooldown(a.caseId, a.stepIndex, cooldownHours, priorExecutions, now)
  );
}

// ── Step selection ────────────────────────────────────────────────────────────

/**
 * Given a playbook and a case DPD, return the highest-priority step
 * whose triggerDpd is <= currentDpd. Returns null if no step qualifies.
 *
 * Steps are evaluated in ascending triggerDpd order; the last qualifying
 * step wins (i.e. the most advanced step the case has reached).
 */
export function selectTriggeredStep(
  playbook: AgentPlaybook,
  currentDpd: number
): PlaybookStep | null {
  const sorted = [...playbook.steps].sort((a, b) => a.triggerDpd - b.triggerDpd);
  let triggered: PlaybookStep | null = null;
  for (const step of sorted) {
    if (currentDpd >= step.triggerDpd) {
      triggered = step;
    }
  }
  return triggered;
}

/**
 * Determine which action to execute for a case given the active playbook.
 * Returns null if the case is not eligible (e.g. status is closed/resolved,
 * or no step triggers at the current DPD).
 */
export function selectNextAction(
  caseSnapshot: CollectionCaseSnapshot,
  playbook: AgentPlaybook
): AgentAction | null {
  // Skip closed/resolved cases
  const inactiveStatuses = ["closed", "resolved", "charge_off"];
  if (inactiveStatuses.includes(caseSnapshot.status)) return null;

  const step = selectTriggeredStep(playbook, caseSnapshot.currentDpd);
  if (!step) return null;

  const action: AgentAction = {
    caseId: caseSnapshot.id,
    loanId: caseSnapshot.loanId,
    tenantId: caseSnapshot.tenantId,
    playbookId: playbook.id,
    stepIndex: step.stepIndex,
    action: step.action,
    dpdAtExecution: caseSnapshot.currentDpd,
    notes: step.notes,
  };

  // Render message body for SMS/email actions
  if (step.action === "send_sms" && step.smsTemplate) {
    action.messageBody = renderTemplate(step.smsTemplate, {
      borrowerName: caseSnapshot.borrowerName,
      loanNumber: caseSnapshot.loanNumber,
      amountDue: caseSnapshot.totalOwed,
      daysPastDue: caseSnapshot.currentDpd,
    });
  }

  if (step.action === "send_email") {
    action.emailSubject = step.emailSubject
      ? renderTemplate(step.emailSubject, {
          borrowerName: caseSnapshot.borrowerName,
          loanNumber: caseSnapshot.loanNumber,
          amountDue: caseSnapshot.totalOwed,
          daysPastDue: caseSnapshot.currentDpd,
        })
      : step.emailSubject;
    if (step.emailBody) {
      action.messageBody = renderTemplate(step.emailBody, {
        borrowerName: caseSnapshot.borrowerName,
        loanNumber: caseSnapshot.loanNumber,
        amountDue: caseSnapshot.totalOwed,
        daysPastDue: caseSnapshot.currentDpd,
      });
    }
  }

  if (step.action === "escalate") {
    action.escalatedTo = step.escalateTo;
  }

  if (step.action === "change_status") {
    action.newStatus = step.newStatus;
  }

  return action;
}

/**
 * Batch: select next actions for a list of cases against a single playbook.
 * Returns one action per case (null entries are filtered out).
 * Does NOT apply cooldown filtering — call filterByCooldown() separately.
 */
export function selectNextActions(
  cases: CollectionCaseSnapshot[],
  playbook: AgentPlaybook
): AgentAction[] {
  const actions: AgentAction[] = [];
  for (const c of cases) {
    const action = selectNextAction(c, playbook);
    if (action) actions.push(action);
  }
  return actions;
}

/**
 * Full pipeline: select actions AND apply cooldown filtering in one call.
 * This is the primary entry point for the nightly cron.
 */
export function selectNextActionsWithCooldown(
  cases: CollectionCaseSnapshot[],
  playbook: AgentPlaybook,
  priorExecutions: PriorExecution[],
  now: Date = new Date()
): AgentAction[] {
  const candidates = selectNextActions(cases, playbook);
  return filterByCooldown(candidates, playbook.cooldownHours, priorExecutions, now);
}

// ── Action validation ─────────────────────────────────────────────────────────

/**
 * Validate that an action has all required fields for execution.
 * Returns a list of validation errors (empty = valid).
 */
export function validateAction(action: AgentAction): string[] {
  const errors: string[] = [];
  if (!action.caseId) errors.push("caseId is required");
  if (!action.loanId) errors.push("loanId is required");
  if (!action.tenantId) errors.push("tenantId is required");
  if (!action.action) errors.push("action type is required");
  if (action.action === "send_sms" && !action.messageBody) {
    errors.push("messageBody is required for send_sms action");
  }
  if (action.action === "send_email" && !action.emailSubject) {
    errors.push("emailSubject is required for send_email action");
  }
  if (action.action === "change_status" && !action.newStatus) {
    errors.push("newStatus is required for change_status action");
  }
  if (action.action === "escalate" && !action.escalatedTo) {
    errors.push("escalateTo is required for escalate action");
  }
  return errors;
}

// ── Playbook validation ───────────────────────────────────────────────────────

/**
 * Validate a playbook's steps for consistency.
 * Returns a list of validation errors (empty = valid).
 */
export function validatePlaybook(steps: PlaybookStep[]): string[] {
  const errors: string[] = [];
  if (!steps || steps.length === 0) {
    errors.push("Playbook must have at least one step");
    return errors;
  }
  const indices = steps.map(s => s.stepIndex);
  const uniqueIndices = new Set(indices);
  if (uniqueIndices.size !== indices.length) {
    errors.push("Duplicate stepIndex values found");
  }
  for (const step of steps) {
    if (step.triggerDpd < 0) {
      errors.push(`Step ${step.stepIndex}: triggerDpd must be >= 0`);
    }
    if (step.action === "send_sms" && !step.smsTemplate) {
      errors.push(`Step ${step.stepIndex}: smsTemplate is required for send_sms action`);
    }
    if (step.action === "send_email" && !step.emailSubject) {
      errors.push(`Step ${step.stepIndex}: emailSubject is required for send_email action`);
    }
    if (step.action === "change_status" && !step.newStatus) {
      errors.push(`Step ${step.stepIndex}: newStatus is required for change_status action`);
    }
    if (step.action === "escalate" && !step.escalateTo) {
      errors.push(`Step ${step.stepIndex}: escalateTo is required for escalate action`);
    }
  }
  return errors;
}

// ── Default playbook factory ──────────────────────────────────────────────────

/**
 * Build a sensible default playbook for a new tenant.
 * Covers the standard 5-stage escalation path.
 */
export function buildDefaultPlaybookSteps(): PlaybookStep[] {
  return [
    {
      stepIndex: 1,
      triggerDpd: 1,
      action: "send_sms",
      smsTemplate: "Hi {{borrower_name}}, your loan {{loan_number}} payment is {{days_past_due}} day(s) past due. Amount owed: {{amount_due}}. Please contact us immediately. Reply STOP to opt out.",
      notes: "Initial soft reminder via SMS",
    },
    {
      stepIndex: 2,
      triggerDpd: 10,
      action: "send_email",
      emailSubject: "Urgent: Payment Overdue — Loan {{loan_number}}",
      emailBody: "Dear {{borrower_name}},\n\nYour loan {{loan_number}} is now {{days_past_due}} days past due. The outstanding amount is {{amount_due}}.\n\nPlease contact us immediately to arrange payment and avoid further action.\n\nRegards,\n{{company_name}}",
      notes: "Formal notice via email at 10 DPD",
    },
    {
      stepIndex: 3,
      triggerDpd: 30,
      action: "change_status",
      newStatus: "in_progress",
      notes: "Escalate case status at 30 DPD",
    },
    {
      stepIndex: 4,
      triggerDpd: 60,
      action: "escalate",
      escalateTo: "legal_team",
      notes: "Legal referral at 60 DPD",
    },
    {
      stepIndex: 5,
      triggerDpd: 90,
      action: "flag_legal",
      notes: "Flag for legal action at 90 DPD",
    },
  ];
}
