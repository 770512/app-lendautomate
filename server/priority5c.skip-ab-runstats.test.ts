/**
 * Priority 5c — TDD Tests for:
 *   1. Skip Case override (isCaseSkipped)
 *   2. A/B playbook assignment (assignPlaybook, assignPlaybooksToCases)
 *   3. Run stats computation (computeRunStats)
 *   4. Split percent validation (validateSplitPercents)
 */
import { describe, it, expect } from "vitest";
import {
  isCaseSkipped,
  assignPlaybook,
  assignPlaybooksToCases,
  computeRunStats,
  validateSplitPercents,
} from "./services/collectionsAgentService";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const makeCase = (id: number, agentSkipUntil: Date | null = null) => ({
  id,
  loanId: id,
  tenantId: 1,
  status: "open" as const,
  currentDpd: 30,
  totalOwed: "10000",
  agentSkipUntil,
  borrowerFirstName: "Test",
  borrowerLastName: "User",
  borrowerPhone: null,
  borrowerEmail: null,
  assignedTo: null,
  currentStage: "soft_reminder" as const,
  notes: null,
  createdAt: new Date(),
  updatedAt: new Date(),
});

const makePlaybook = (id: number, splitPercent: number, isActive = true) => ({
  id,
  name: `Playbook ${id}`,
  isActive,
  splitPercent,
  cooldownHours: 24,
  steps: [],
  createdBy: 1,
  tenantId: 1,
  createdAt: new Date(),
  updatedAt: new Date(),
  description: null,
});

const makeAction = (action: string, caseId: number) => ({
  caseId,
  loanId: caseId,
  playbookId: 1,
  stepIndex: 0,
  action,
  dpdAtExecution: 30,
  messageBody: action === "send_sms" ? "Test SMS" : undefined,
  emailSubject: action === "send_email" ? "Test Email" : undefined,
  escalatedTo: undefined,
  newStatus: undefined,
  notes: undefined,
});

const makePipelineResult = (
  actions: any[],
  skipped: Array<{ caseId: number; reason: string }>
) => ({
  cases: [] as any[],
  actions,
  skipped,
  playbooks: [] as any[],
});

// ─── 1. Skip Case Override ────────────────────────────────────────────────────

describe("isCaseSkipped", () => {
  it("returns false when agentSkipUntil is null", () => {
    const c = makeCase(1, null);
    expect(isCaseSkipped(c)).toBe(false);
  });

  it("returns false when agentSkipUntil is in the past", () => {
    const past = new Date(Date.now() - 60_000);
    const c = makeCase(1, past);
    expect(isCaseSkipped(c)).toBe(false);
  });

  it("returns true when agentSkipUntil is in the future", () => {
    const future = new Date(Date.now() + 3_600_000);
    const c = makeCase(1, future);
    expect(isCaseSkipped(c)).toBe(true);
  });

  it("uses injectable 'now' for deterministic testing", () => {
    const skipUntil = new Date("2030-01-01T12:00:00Z");
    const c = makeCase(1, skipUntil);
    // Before skipUntil → skipped
    expect(isCaseSkipped(c, new Date("2030-01-01T11:59:59Z"))).toBe(true);
    // After skipUntil → not skipped
    expect(isCaseSkipped(c, new Date("2030-01-01T12:00:01Z"))).toBe(false);
  });

  it("returns false when agentSkipUntil is exactly now (boundary — not active)", () => {
    const now = new Date();
    const c = makeCase(1, now);
    // skipUntil > now is false when equal, so not skipped
    expect(isCaseSkipped(c, now)).toBe(false);
  });

  it("returns true when agentSkipUntil is 1ms in the future", () => {
    const now = new Date();
    const justFuture = new Date(now.getTime() + 1);
    const c = makeCase(1, justFuture);
    expect(isCaseSkipped(c, now)).toBe(true);
  });
});

// ─── 2. A/B Playbook Assignment ───────────────────────────────────────────────

describe("assignPlaybook", () => {
  it("returns null when no playbooks provided", () => {
    expect(assignPlaybook(42, [])).toBeNull();
  });

  it("returns null when all playbooks are inactive", () => {
    const playbooks = [makePlaybook(1, 100, false), makePlaybook(2, 100, false)];
    expect(assignPlaybook(42, playbooks)).toBeNull();
  });

  it("returns the only active playbook regardless of caseId", () => {
    const playbooks = [makePlaybook(1, 100)];
    expect(assignPlaybook(1, playbooks)?.id).toBe(1);
    expect(assignPlaybook(999, playbooks)?.id).toBe(1);
  });

  it("deterministically assigns the same playbook for the same caseId (no explicit random)", () => {
    const playbooks = [makePlaybook(1, 50), makePlaybook(2, 50)];
    const first = assignPlaybook(100, playbooks);
    const second = assignPlaybook(100, playbooks);
    expect(first?.id).toBe(second?.id);
  });

  it("assigns to playbook 1 when random=0.0 (first bucket)", () => {
    const playbooks = [makePlaybook(1, 50), makePlaybook(2, 50)];
    expect(assignPlaybook(1, playbooks, 0.0)?.id).toBe(1);
  });

  it("assigns to playbook 2 when random=0.99 (last bucket)", () => {
    const playbooks = [makePlaybook(1, 50), makePlaybook(2, 50)];
    expect(assignPlaybook(1, playbooks, 0.99)?.id).toBe(2);
  });

  it("assigns to playbook 1 when random=0.49 (just below 50% threshold)", () => {
    const playbooks = [makePlaybook(1, 50), makePlaybook(2, 50)];
    expect(assignPlaybook(1, playbooks, 0.49)?.id).toBe(1);
  });

  it("assigns to playbook 2 when random=0.50 (at 50% threshold)", () => {
    const playbooks = [makePlaybook(1, 50), makePlaybook(2, 50)];
    expect(assignPlaybook(1, playbooks, 0.50)?.id).toBe(2);
  });

  it("assigns all to playbook 1 when playbook 2 has 0% split", () => {
    const playbooks = [makePlaybook(1, 100), makePlaybook(2, 0)];
    for (let r = 0; r < 1; r += 0.1) {
      expect(assignPlaybook(1, playbooks, r)?.id).toBe(1);
    }
  });

  it("distributes 1000 cases ~50/50 using caseId-seeded random", () => {
    const playbooks = [makePlaybook(1, 50), makePlaybook(2, 50)];
    const counts: Record<number, number> = { 1: 0, 2: 0 };
    for (let caseId = 1; caseId <= 1000; caseId++) {
      const pb = assignPlaybook(caseId, playbooks);
      if (pb) counts[pb.id]++;
    }
    expect(counts[1]).toBeGreaterThan(400);
    expect(counts[1]).toBeLessThan(600);
    expect(counts[2]).toBeGreaterThan(400);
    expect(counts[2]).toBeLessThan(600);
  });

  it("distributes 1000 cases ~70/30 with weighted split", () => {
    const playbooks = [makePlaybook(1, 70), makePlaybook(2, 30)];
    const counts: Record<number, number> = { 1: 0, 2: 0 };
    for (let caseId = 1; caseId <= 1000; caseId++) {
      const pb = assignPlaybook(caseId, playbooks);
      if (pb) counts[pb.id]++;
    }
    expect(counts[1]).toBeGreaterThan(600);
    expect(counts[1]).toBeLessThan(800);
    expect(counts[2]).toBeGreaterThan(200);
    expect(counts[2]).toBeLessThan(400);
  });

  it("ignores inactive playbooks in A/B split", () => {
    const playbooks = [makePlaybook(1, 50, false), makePlaybook(2, 50)];
    for (let caseId = 1; caseId <= 20; caseId++) {
      expect(assignPlaybook(caseId, playbooks)?.id).toBe(2);
    }
  });
});

describe("assignPlaybooksToCases", () => {
  it("returns empty map for empty cases", () => {
    const result = assignPlaybooksToCases([], [makePlaybook(1, 100)]);
    expect(result.size).toBe(0);
  });

  it("assigns a playbook to each case", () => {
    const cases = [makeCase(1), makeCase(2), makeCase(3)];
    const playbooks = [makePlaybook(1, 100)];
    const result = assignPlaybooksToCases(cases, playbooks);
    expect(result.size).toBe(3);
    expect(result.get(1)?.id).toBe(1);
    expect(result.get(2)?.id).toBe(1);
    expect(result.get(3)?.id).toBe(1);
  });

  it("does not assign a case if no active playbooks", () => {
    const cases = [makeCase(1)];
    const result = assignPlaybooksToCases(cases, [makePlaybook(1, 100, false)]);
    expect(result.size).toBe(0);
  });
});

// ─── 3. Run Stats Computation ─────────────────────────────────────────────────

describe("computeRunStats", () => {
  it("computes zero stats for empty pipeline", () => {
    const result = computeRunStats(makePipelineResult([], []), []);
    expect(result.actionsSuccess).toBe(0);
    expect(result.actionsFailed).toBe(0);
    expect(result.smsSent).toBe(0);
    expect(result.emailsSent).toBe(0);
    expect(result.casesSkippedCooldown).toBe(0);
    expect(result.casesSkippedOverride).toBe(0);
    expect(result.casesSkippedNoDpd).toBe(0);
    expect(result.casesEvaluated).toBe(0);
  });

  it("counts success and failed outcomes correctly", () => {
    const actions = [makeAction("send_sms", 1), makeAction("send_sms", 2), makeAction("send_email", 3)];
    const outcomes = [
      { action: actions[0], outcome: "success" as const },
      { action: actions[1], outcome: "failed" as const },
      { action: actions[2], outcome: "success" as const },
    ];
    const result = computeRunStats(makePipelineResult(actions, []), outcomes);
    expect(result.actionsSuccess).toBe(2);
    expect(result.actionsFailed).toBe(1);
  });

  it("counts SMS and email sent for successful actions only", () => {
    const actions = [
      makeAction("send_sms", 1),
      makeAction("send_sms", 2),
      makeAction("send_email", 3),
      makeAction("send_email", 4),
    ];
    const outcomes = [
      { action: actions[0], outcome: "success" as const },
      { action: actions[1], outcome: "failed" as const },
      { action: actions[2], outcome: "success" as const },
      { action: actions[3], outcome: "failed" as const },
    ];
    const result = computeRunStats(makePipelineResult(actions, []), outcomes);
    expect(result.smsSent).toBe(1);
    expect(result.emailsSent).toBe(1);
  });

  it("categorises skipped reasons correctly", () => {
    const skipped = [
      { caseId: 1, reason: "cooldown" },
      { caseId: 2, reason: "cooldown" },
      { caseId: 3, reason: "override" },
      { caseId: 4, reason: "no_dpd_match" },
      { caseId: 5, reason: "inactive_status" },
    ];
    const result = computeRunStats(makePipelineResult([], skipped), []);
    expect(result.casesSkippedCooldown).toBe(2);
    expect(result.casesSkippedOverride).toBe(1);
    expect(result.casesSkippedNoDpd).toBe(2);
  });

  it("computes casesEvaluated as actions + skipped", () => {
    const actions = [makeAction("send_sms", 1), makeAction("send_sms", 2)];
    const skipped = [{ caseId: 3, reason: "cooldown" }];
    const result = computeRunStats(makePipelineResult(actions, skipped), []);
    expect(result.casesEvaluated).toBe(3);
  });

  it("does not count non-sms/email actions as messages", () => {
    const actions = [
      makeAction("change_status", 1),
      makeAction("escalate", 2),
      makeAction("flag_legal", 3),
    ];
    const outcomes = actions.map(a => ({ action: a, outcome: "success" as const }));
    const result = computeRunStats(makePipelineResult(actions, []), outcomes);
    expect(result.smsSent).toBe(0);
    expect(result.emailsSent).toBe(0);
    expect(result.actionsSuccess).toBe(3);
  });
});

// ─── 4. Split Percent Validation ─────────────────────────────────────────────

describe("validateSplitPercents", () => {
  it("returns no errors for a single playbook with 100%", () => {
    const errors = validateSplitPercents([makePlaybook(1, 100)]);
    expect(errors).toHaveLength(0);
  });

  it("returns no errors for two playbooks summing to 100%", () => {
    const errors = validateSplitPercents([makePlaybook(1, 60), makePlaybook(2, 40)]);
    expect(errors).toHaveLength(0);
  });

  it("returns no errors for inactive playbooks (they don't participate)", () => {
    const errors = validateSplitPercents([makePlaybook(1, 100, false)]);
    expect(errors).toHaveLength(0);
  });

  it("returns an error when active playbooks sum to more than 100%", () => {
    const errors = validateSplitPercents([makePlaybook(1, 70), makePlaybook(2, 70)]);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]).toMatch(/sum to 100/i);
  });

  it("returns no errors when active playbooks sum to exactly 100%", () => {
    const errors = validateSplitPercents([makePlaybook(1, 50), makePlaybook(2, 50)]);
    expect(errors).toHaveLength(0);
  });
});
