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
  /**
   * A/B testing split percentage (0-100). When two playbooks are both isActive,
   * the agent assigns each case proportionally by splitPercent.
   */
  splitPercent: number;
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
  /** When set, the agent skips this case until this timestamp */
  agentSkipUntil?: Date | null;
  /** Reason the collector provided when setting the skip */
  agentSkipReason?: string | null;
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

/** Reason a case was skipped by the agent */
export type SkipReason = "cooldown" | "override" | "no_dpd_match" | "inactive_status";

export interface SkippedCase {
  caseId: number;
  reason: SkipReason;
}

/** Summary of a single agent run for the run history dashboard */
export interface AgentRunStats {
  casesEvaluated: number;
  casesSkippedCooldown: number;
  casesSkippedOverride: number;
  casesSkippedNoDpd: number;
  actionsSuccess: number;
  actionsFailed: number;
  smsSent: number;
  emailsSent: number;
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

// ── Skip Case override ────────────────────────────────────────────────────────

/**
 * Check whether a case has an active agent skip override.
 * Returns true (skip) if agentSkipUntil is set and is in the future.
 *
 * @param caseSnapshot  The collection case
 * @param now           Reference "now" timestamp (injectable for testing)
 */
export function isCaseSkipped(
  caseSnapshot: CollectionCaseSnapshot,
  now: Date = new Date()
): boolean {
  if (!caseSnapshot.agentSkipUntil) return false;
  return caseSnapshot.agentSkipUntil > now;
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

// ── A/B Playbook assignment ───────────────────────────────────────────────────

/**
 * Assign a case to one of the active playbooks using weighted random selection
 * based on each playbook's splitPercent.
 *
 * Rules:
 * - If only one playbook is active, it always wins.
 * - splitPercent values are normalised to sum to 100 before selection.
 * - A deterministic seed (caseId) can be used for reproducible assignment.
 *
 * @param caseId    The case ID (used as seed for deterministic assignment)
 * @param playbooks Active playbooks with splitPercent values
 * @param random    Optional random value in [0, 1) for testing (default: Math.random())
 */
export function assignPlaybook(
  caseId: number,
  playbooks: AgentPlaybook[],
  random?: number
): AgentPlaybook | null {
  const active = playbooks.filter((p) => p.isActive);
  if (active.length === 0) return null;
  if (active.length === 1) return active[0];

  const totalWeight = active.reduce((sum, p) => sum + Math.max(0, p.splitPercent), 0);
  if (totalWeight === 0) return active[0]; // fallback: first active

  // Use caseId-seeded pseudo-random if no explicit random provided
  const r = random ?? ((caseId * 2654435761) % 2147483648) / 2147483648;
  const threshold = r * totalWeight;

  let cumulative = 0;
  for (const p of active) {
    cumulative += Math.max(0, p.splitPercent);
    if (threshold < cumulative) return p;
  }
  return active[active.length - 1];
}

/**
 * Assign playbooks to a batch of cases.
 * Returns a Map<caseId, AgentPlaybook>.
 */
export function assignPlaybooksToCases(
  cases: CollectionCaseSnapshot[],
  playbooks: AgentPlaybook[]
): Map<number, AgentPlaybook> {
  const assignments = new Map<number, AgentPlaybook>();
  for (const c of cases) {
    const pb = assignPlaybook(c.id, playbooks);
    if (pb) assignments.set(c.id, pb);
  }
  return assignments;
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

// ── Full pipeline with skip + A/B + cooldown ──────────────────────────────────

export interface PipelineResult {
  actions: AgentAction[];
  skipped: SkippedCase[];
}

/**
 * Full multi-playbook pipeline:
 * 1. Filter out inactive-status cases
 * 2. Filter out cases with active agentSkipUntil override
 * 3. Assign each remaining case to a playbook via A/B split
 * 4. Select the triggered step for each case
 * 5. Apply cooldown deduplication
 *
 * Returns both the planned actions and the list of skipped cases with reasons.
 */
export function runAgentPipeline(
  cases: CollectionCaseSnapshot[],
  playbooks: AgentPlaybook[],
  priorExecutions: PriorExecution[],
  now: Date = new Date()
): PipelineResult {
  const actions: AgentAction[] = [];
  const skipped: SkippedCase[] = [];

  const inactiveStatuses = ["closed", "resolved", "charge_off"];

  for (const c of cases) {
    // 1. Skip inactive statuses
    if (inactiveStatuses.includes(c.status)) {
      skipped.push({ caseId: c.id, reason: "inactive_status" });
      continue;
    }

    // 2. Skip if collector has set an override
    if (isCaseSkipped(c, now)) {
      skipped.push({ caseId: c.id, reason: "override" });
      continue;
    }

    // 3. Assign playbook via A/B split
    const playbook = assignPlaybook(c.id, playbooks);
    if (!playbook) {
      skipped.push({ caseId: c.id, reason: "no_dpd_match" });
      continue;
    }

    // 4. Select triggered step
    const action = selectNextAction(c, playbook);
    if (!action) {
      skipped.push({ caseId: c.id, reason: "no_dpd_match" });
      continue;
    }

    // 5. Cooldown check
    if (isStepOnCooldown(c.id, action.stepIndex, playbook.cooldownHours, priorExecutions, now)) {
      skipped.push({ caseId: c.id, reason: "cooldown" });
      continue;
    }

    actions.push(action);
  }

  return { actions, skipped };
}

/**
 * Compute run statistics from a pipeline result and action outcomes.
 */
export function computeRunStats(
  result: PipelineResult,
  outcomes: Array<{ action: AgentAction; outcome: "success" | "failed" }>
): AgentRunStats {
  const casesEvaluated = result.actions.length + result.skipped.length;
  const casesSkippedCooldown = result.skipped.filter((s) => s.reason === "cooldown").length;
  const casesSkippedOverride = result.skipped.filter((s) => s.reason === "override").length;
  const casesSkippedNoDpd = result.skipped.filter(
    (s) => s.reason === "no_dpd_match" || s.reason === "inactive_status"
  ).length;

  let actionsSuccess = 0;
  let actionsFailed = 0;
  let smsSent = 0;
  let emailsSent = 0;

  for (const { action, outcome } of outcomes) {
    if (outcome === "success") {
      actionsSuccess++;
      if (action.action === "send_sms") smsSent++;
      if (action.action === "send_email") emailsSent++;
    } else {
      actionsFailed++;
    }
  }

  return {
    casesEvaluated,
    casesSkippedCooldown,
    casesSkippedOverride,
    casesSkippedNoDpd,
    actionsSuccess,
    actionsFailed,
    smsSent,
    emailsSent,
  };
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

/**
 * Validate that a set of active playbooks have splitPercent values that sum to 100.
 * Returns a list of validation errors (empty = valid).
 */
export function validateSplitPercents(playbooks: AgentPlaybook[]): string[] {
  const active = playbooks.filter((p) => p.isActive);
  if (active.length <= 1) return []; // no validation needed for single playbook
  const total = active.reduce((sum, p) => sum + p.splitPercent, 0);
  if (total !== 100) {
    return [`Active playbook splitPercent values must sum to 100 (currently ${total})`];
  }
  return [];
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
