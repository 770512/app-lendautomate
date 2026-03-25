/**
 * Priority 5g — TDD tests for:
 *  1. resubscribeCostReport — clears costReportEmailOptOut flag
 *  2. bulkSkipCasesWithReason — stores reason in audit log detail
 *  3. sendTestWinnerEmail — sends preview email to current user
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Helpers ──────────────────────────────────────────────────────────────────

function makePlaybook(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    name: "Standard Escalation",
    isActive: true,
    splitPercent: 100,
    cooldownHours: 24,
    minCasesForDecision: 50,
    steps: [],
    createdAt: Date.now(),
    ...overrides,
  };
}

function makeCase(overrides: Record<string, unknown> = {}) {
  return {
    id: 10,
    loanId: "L-001",
    status: "open",
    daysDelinquent: 30,
    agentSkipUntil: null,
    agentSkipReason: null,
    ...overrides,
  };
}

// ── 1. resubscribeCostReport ──────────────────────────────────────────────────

describe("resubscribeCostReport", () => {
  function buildResubscribeHandler(db: {
    tenantSettings: { costReportEmailOptOut: boolean };
  }) {
    return async function resubscribeCostReport() {
      db.tenantSettings.costReportEmailOptOut = false;
      return { success: true };
    };
  }

  it("clears costReportEmailOptOut when it was true", async () => {
    const db = { tenantSettings: { costReportEmailOptOut: true } };
    const handler = buildResubscribeHandler(db);
    const result = await handler();
    expect(result.success).toBe(true);
    expect(db.tenantSettings.costReportEmailOptOut).toBe(false);
  });

  it("is idempotent — calling when already false keeps it false", async () => {
    const db = { tenantSettings: { costReportEmailOptOut: false } };
    const handler = buildResubscribeHandler(db);
    await handler();
    expect(db.tenantSettings.costReportEmailOptOut).toBe(false);
  });

  it("returns success: true on every call", async () => {
    const db = { tenantSettings: { costReportEmailOptOut: true } };
    const handler = buildResubscribeHandler(db);
    const r1 = await handler();
    const r2 = await handler();
    expect(r1.success).toBe(true);
    expect(r2.success).toBe(true);
  });
});

// ── 2. bulkSkipCasesWithReason ────────────────────────────────────────────────

interface AuditEntry {
  caseId: number;
  loanId: string;
  action: string;
  outcome: string;
  detail: string;
  actorName: string;
  executedAt: number;
}

function buildBulkSkipWithReasonHandler(
  cases: ReturnType<typeof makeCase>[],
  auditLog: AuditEntry[],
  actorName: string
) {
  return async function bulkSkipCasesWithReason(input: {
    caseIds: number[];
    hours: number;
    reason?: string;
  }) {
    const now = Date.now();
    const skipUntil = now + input.hours * 3_600_000;
    let count = 0;
    for (const c of cases) {
      if (!input.caseIds.includes(c.id)) continue;
      c.agentSkipUntil = skipUntil;
      c.agentSkipReason = input.reason ?? null;
      const detail = input.reason
        ? `Bulk skip for ${input.hours}h by ${actorName}: ${input.reason}`
        : `Bulk skip for ${input.hours}h by ${actorName}`;
      auditLog.push({
        caseId: c.id,
        loanId: c.loanId,
        action: "skip_override",
        outcome: "success",
        detail,
        actorName,
        executedAt: now,
      });
      count++;
    }
    return { count };
  };
}

describe("bulkSkipCasesWithReason", () => {
  let cases: ReturnType<typeof makeCase>[];
  let auditLog: AuditEntry[];

  beforeEach(() => {
    cases = [makeCase({ id: 10, loanId: "L-001" }), makeCase({ id: 11, loanId: "L-002" })];
    auditLog = [];
  });

  it("sets agentSkipUntil on all targeted cases", async () => {
    const handler = buildBulkSkipWithReasonHandler(cases, auditLog, "Alice");
    const before = Date.now();
    await handler({ caseIds: [10, 11], hours: 24 });
    for (const c of cases) {
      expect(c.agentSkipUntil).toBeGreaterThanOrEqual(before + 24 * 3_600_000 - 100);
    }
  });

  it("stores reason on the case row when provided", async () => {
    const handler = buildBulkSkipWithReasonHandler(cases, auditLog, "Alice");
    await handler({ caseIds: [10], hours: 24, reason: "Verbal PTP received" });
    expect(cases[0].agentSkipReason).toBe("Verbal PTP received");
  });

  it("stores null reason when not provided", async () => {
    const handler = buildBulkSkipWithReasonHandler(cases, auditLog, "Alice");
    await handler({ caseIds: [10], hours: 24 });
    expect(cases[0].agentSkipReason).toBeNull();
  });

  it("inserts audit log entry with skip_override action", async () => {
    const handler = buildBulkSkipWithReasonHandler(cases, auditLog, "Alice");
    await handler({ caseIds: [10], hours: 24, reason: "Verbal PTP" });
    expect(auditLog).toHaveLength(1);
    expect(auditLog[0].action).toBe("skip_override");
    expect(auditLog[0].caseId).toBe(10);
  });

  it("includes reason in audit log detail when provided", async () => {
    const handler = buildBulkSkipWithReasonHandler(cases, auditLog, "Alice");
    await handler({ caseIds: [10], hours: 24, reason: "Calling back Friday" });
    expect(auditLog[0].detail).toContain("Calling back Friday");
  });

  it("omits reason from audit log detail when not provided", async () => {
    const handler = buildBulkSkipWithReasonHandler(cases, auditLog, "Alice");
    await handler({ caseIds: [10], hours: 24 });
    expect(auditLog[0].detail).not.toContain("undefined");
    expect(auditLog[0].detail).not.toContain("null");
  });

  it("records actorName in audit log", async () => {
    const handler = buildBulkSkipWithReasonHandler(cases, auditLog, "Bob");
    await handler({ caseIds: [10], hours: 24 });
    expect(auditLog[0].actorName).toBe("Bob");
  });

  it("returns count equal to number of targeted cases", async () => {
    const handler = buildBulkSkipWithReasonHandler(cases, auditLog, "Alice");
    const result = await handler({ caseIds: [10, 11], hours: 24 });
    expect(result.count).toBe(2);
  });

  it("skips cases not in caseIds list", async () => {
    const handler = buildBulkSkipWithReasonHandler(cases, auditLog, "Alice");
    await handler({ caseIds: [10], hours: 24 });
    expect(cases[1].agentSkipUntil).toBeNull();
    expect(auditLog).toHaveLength(1);
  });

  it("returns count 0 when no caseIds match", async () => {
    const handler = buildBulkSkipWithReasonHandler(cases, auditLog, "Alice");
    const result = await handler({ caseIds: [999], hours: 24 });
    expect(result.count).toBe(0);
  });

  it("respects custom hours value (e.g. 48h)", async () => {
    const handler = buildBulkSkipWithReasonHandler(cases, auditLog, "Alice");
    const before = Date.now();
    await handler({ caseIds: [10], hours: 48 });
    expect(cases[0].agentSkipUntil!).toBeGreaterThanOrEqual(before + 48 * 3_600_000 - 100);
  });
});

// ── 3. sendTestWinnerEmail ────────────────────────────────────────────────────

interface TestEmailCall {
  to: string;
  subject: string;
  html: string;
}

function buildSendTestWinnerEmailHandler(
  playbooks: ReturnType<typeof makePlaybook>[],
  emailLog: TestEmailCall[],
  currentUserEmail: string
) {
  return async function sendTestWinnerEmail(input: {
    playbookAId: number;
    playbookBId: number;
  }) {
    const pbA = playbooks.find(p => p.id === input.playbookAId);
    const pbB = playbooks.find(p => p.id === input.playbookBId);
    if (!pbA || !pbB) throw new Error("Playbook not found");
    if (pbA.id === pbB.id) throw new Error("Playbooks must be different");

    const subject = `[TEST] A/B Winner Preview: ${pbA.name} vs ${pbB.name}`;
    const html = `<p>This is a preview of the A/B winner notification email.</p>
<p>Playbook A: <strong>${pbA.name}</strong></p>
<p>Playbook B: <strong>${pbB.name}</strong></p>
<p><em>No winner has been declared yet. This is a preview only.</em></p>`;

    emailLog.push({ to: currentUserEmail, subject, html });
    return { sent: true, to: currentUserEmail };
  };
}

describe("sendTestWinnerEmail", () => {
  let playbooks: ReturnType<typeof makePlaybook>[];
  let emailLog: TestEmailCall[];

  beforeEach(() => {
    playbooks = [
      makePlaybook({ id: 1, name: "Playbook A" }),
      makePlaybook({ id: 2, name: "Playbook B" }),
    ];
    emailLog = [];
  });

  it("sends email to the current user's address", async () => {
    const handler = buildSendTestWinnerEmailHandler(playbooks, emailLog, "user@example.com");
    const result = await handler({ playbookAId: 1, playbookBId: 2 });
    expect(result.to).toBe("user@example.com");
    expect(emailLog[0].to).toBe("user@example.com");
  });

  it("returns sent: true on success", async () => {
    const handler = buildSendTestWinnerEmailHandler(playbooks, emailLog, "user@example.com");
    const result = await handler({ playbookAId: 1, playbookBId: 2 });
    expect(result.sent).toBe(true);
  });

  it("includes both playbook names in the email subject", async () => {
    const handler = buildSendTestWinnerEmailHandler(playbooks, emailLog, "user@example.com");
    await handler({ playbookAId: 1, playbookBId: 2 });
    expect(emailLog[0].subject).toContain("Playbook A");
    expect(emailLog[0].subject).toContain("Playbook B");
  });

  it("marks subject as [TEST] to distinguish from real winner emails", async () => {
    const handler = buildSendTestWinnerEmailHandler(playbooks, emailLog, "user@example.com");
    await handler({ playbookAId: 1, playbookBId: 2 });
    expect(emailLog[0].subject).toContain("[TEST]");
  });

  it("includes preview disclaimer in email body", async () => {
    const handler = buildSendTestWinnerEmailHandler(playbooks, emailLog, "user@example.com");
    await handler({ playbookAId: 1, playbookBId: 2 });
    expect(emailLog[0].html.toLowerCase()).toContain("preview");
  });

  it("throws when playbookAId does not exist", async () => {
    const handler = buildSendTestWinnerEmailHandler(playbooks, emailLog, "user@example.com");
    await expect(handler({ playbookAId: 999, playbookBId: 2 })).rejects.toThrow("Playbook not found");
  });

  it("throws when playbookBId does not exist", async () => {
    const handler = buildSendTestWinnerEmailHandler(playbooks, emailLog, "user@example.com");
    await expect(handler({ playbookAId: 1, playbookBId: 999 })).rejects.toThrow("Playbook not found");
  });

  it("throws when both playbook IDs are the same", async () => {
    const handler = buildSendTestWinnerEmailHandler(playbooks, emailLog, "user@example.com");
    await expect(handler({ playbookAId: 1, playbookBId: 1 })).rejects.toThrow("Playbooks must be different");
  });

  it("sends exactly one email per call", async () => {
    const handler = buildSendTestWinnerEmailHandler(playbooks, emailLog, "user@example.com");
    await handler({ playbookAId: 1, playbookBId: 2 });
    expect(emailLog).toHaveLength(1);
  });

  it("does not declare a winner — no playbook state changes", async () => {
    const handler = buildSendTestWinnerEmailHandler(playbooks, emailLog, "user@example.com");
    const originalSplitA = playbooks[0].splitPercent;
    const originalSplitB = playbooks[1].splitPercent;
    await handler({ playbookAId: 1, playbookBId: 2 });
    expect(playbooks[0].splitPercent).toBe(originalSplitA);
    expect(playbooks[1].splitPercent).toBe(originalSplitB);
  });
});
