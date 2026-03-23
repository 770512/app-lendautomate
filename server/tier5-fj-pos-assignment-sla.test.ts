/**
 * Feature J — POS Case Assignment & SLA Tracking
 * TDD tests for posAssignmentSlaService
 *
 * Covers:
 *  J1-J5:  assignCase — validation, idempotency, reassignment
 *  J6-J10: computeSlaStatus — overdue detection, days-in-stage calc
 *  J11-J15: getSlaConfig — defaults, per-stage overrides, tenant config
 *  J16-J20: listOverdueCases — filtering, sorting, badge logic
 *  J21-J25: formatSlaAlert — email content, subject line
 */

import { describe, it, expect } from "vitest";
import {
  computeSlaStatus,
  getSlaConfig,
  isOverdue,
  daysInStage,
  formatSlaAlertSubject,
  formatSlaAlertBody,
  sortCasesByOverdueSeverity,
  buildAssignmentAuditEntry,
  validateAssignment,
  DEFAULT_SLA_DAYS,
} from "./services/posAssignmentSlaService";

// ── J1-J5: Assignment validation ──────────────────────────────────────────────

describe("validateAssignment", () => {
  it("J1: accepts valid assignment with assigneeId and caseId", () => {
    const result = validateAssignment({ caseId: 1, assigneeId: 42, tenantId: 1 });
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("J2: rejects missing assigneeId", () => {
    const result = validateAssignment({ caseId: 1, assigneeId: 0, tenantId: 1 });
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("assigneeId is required");
  });

  it("J3: rejects missing caseId", () => {
    const result = validateAssignment({ caseId: 0, assigneeId: 42, tenantId: 1 });
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("caseId is required");
  });

  it("J4: accepts reassignment (same assignee) without error", () => {
    const result = validateAssignment({ caseId: 1, assigneeId: 42, tenantId: 1, currentAssigneeId: 42 });
    expect(result.valid).toBe(true);
    expect(result.isReassignment).toBe(true);
  });

  it("J5: flags cross-tenant assignment as invalid", () => {
    const result = validateAssignment({ caseId: 1, assigneeId: 42, tenantId: 1, assigneeTenantId: 2 });
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("assignee belongs to a different tenant");
  });
});

// ── J6-J10: SLA status computation ───────────────────────────────────────────

describe("computeSlaStatus", () => {
  const now = Date.now();
  const DAY = 86_400_000;

  it("J6: returns 'ok' when days in stage is below threshold", () => {
    const stageEnteredAt = now - 5 * DAY;
    const status = computeSlaStatus({ stage: "demand_letter", stageEnteredAt, slaConfig: { demand_letter: 14 } });
    expect(status.status).toBe("ok");
    expect(status.daysInStage).toBe(5);
    expect(status.daysRemaining).toBe(9);
  });

  it("J7: returns 'warning' when within 3 days of SLA deadline", () => {
    const stageEnteredAt = now - 12 * DAY;
    const status = computeSlaStatus({ stage: "demand_letter", stageEnteredAt, slaConfig: { demand_letter: 14 } });
    expect(status.status).toBe("warning");
    expect(status.daysRemaining).toBe(2);
  });

  it("J8: returns 'overdue' when days in stage exceeds threshold", () => {
    const stageEnteredAt = now - 20 * DAY;
    const status = computeSlaStatus({ stage: "demand_letter", stageEnteredAt, slaConfig: { demand_letter: 14 } });
    expect(status.status).toBe("overdue");
    expect(status.daysOverdue).toBe(6);
  });

  it("J9: uses DEFAULT_SLA_DAYS when stage not in config", () => {
    const stageEnteredAt = now - 40 * DAY;
    const status = computeSlaStatus({ stage: "legal_filing", stageEnteredAt, slaConfig: {} });
    expect(status.slaDays).toBe(DEFAULT_SLA_DAYS);
  });

  it("J10: returns 'ok' for terminal stages (sold, redeemed, dismissed)", () => {
    const stageEnteredAt = now - 100 * DAY;
    const status = computeSlaStatus({ stage: "sold", stageEnteredAt, slaConfig: {} });
    expect(status.status).toBe("ok");
  });
});

// ── J11-J15: SLA configuration ────────────────────────────────────────────────

describe("getSlaConfig", () => {
  it("J11: returns default config when no overrides provided", () => {
    const config = getSlaConfig({});
    expect(config.notice_of_default).toBeGreaterThan(0);
    expect(config.demand_letter).toBeGreaterThan(0);
    expect(config.legal_filing).toBeGreaterThan(0);
  });

  it("J12: merges tenant overrides with defaults", () => {
    const config = getSlaConfig({ demand_letter: 7 });
    expect(config.demand_letter).toBe(7);
    expect(config.notice_of_default).toBeGreaterThan(0); // default preserved
  });

  it("J13: all standard POS stages have a default SLA", () => {
    const config = getSlaConfig({});
    const stages = ["notice_of_default", "demand_letter", "legal_filing", "court_proceedings", "sale_scheduled"];
    stages.forEach(stage => {
      expect(config[stage]).toBeGreaterThan(0);
    });
  });

  it("J14: override of 0 is treated as 'no SLA' (returns Infinity)", () => {
    const config = getSlaConfig({ demand_letter: 0 });
    expect(config.demand_letter).toBe(Infinity);
  });

  it("J15: negative override is rejected and default is used", () => {
    const config = getSlaConfig({ demand_letter: -5 });
    expect(config.demand_letter).toBeGreaterThan(0);
  });
});

// ── J16-J20: Overdue case listing ─────────────────────────────────────────────

describe("isOverdue + daysInStage + sortCasesByOverdueSeverity", () => {
  const now = Date.now();
  const DAY = 86_400_000;

  it("J16: isOverdue returns true when daysInStage > slaDays", () => {
    expect(isOverdue(20, 14)).toBe(true);
  });

  it("J17: isOverdue returns false when daysInStage <= slaDays", () => {
    expect(isOverdue(14, 14)).toBe(false);
    expect(isOverdue(13, 14)).toBe(false);
  });

  it("J18: daysInStage calculates correctly from epoch ms", () => {
    const stageEnteredAt = now - 7 * DAY;
    expect(daysInStage(stageEnteredAt)).toBe(7);
  });

  it("J19: sortCasesByOverdueSeverity puts most overdue first", () => {
    const cases = [
      { id: 1, daysOverdue: 3 },
      { id: 2, daysOverdue: 10 },
      { id: 3, daysOverdue: 1 },
    ];
    const sorted = sortCasesByOverdueSeverity(cases);
    expect(sorted[0].id).toBe(2);
    expect(sorted[2].id).toBe(3);
  });

  it("J20: sortCasesByOverdueSeverity handles zero daysOverdue", () => {
    const cases = [
      { id: 1, daysOverdue: 0 },
      { id: 2, daysOverdue: 5 },
    ];
    const sorted = sortCasesByOverdueSeverity(cases);
    expect(sorted[0].id).toBe(2);
  });
});

// ── J21-J25: SLA alert formatting ────────────────────────────────────────────

describe("formatSlaAlert", () => {
  const overdueCases = [
    { id: 1, loanNumber: "LN-001", borrowerName: "Alice Smith", stage: "demand_letter", daysOverdue: 6 },
    { id: 2, loanNumber: "LN-002", borrowerName: "Bob Jones", stage: "legal_filing", daysOverdue: 2 },
  ];

  it("J21: subject line includes overdue count", () => {
    const subject = formatSlaAlertSubject(overdueCases.length, "Acme Lending");
    expect(subject).toContain("2");
    expect(subject).toContain("Acme Lending");
  });

  it("J22: body contains each loan number", () => {
    const body = formatSlaAlertBody(overdueCases, "Acme Lending");
    expect(body).toContain("LN-001");
    expect(body).toContain("LN-002");
  });

  it("J23: body contains days overdue for each case", () => {
    const body = formatSlaAlertBody(overdueCases, "Acme Lending");
    expect(body).toContain("6");
    expect(body).toContain("2");
  });

  it("J24: subject uses singular when count is 1", () => {
    const subject = formatSlaAlertSubject(1, "Acme Lending");
    expect(subject).toMatch(/1 overdue case/i);
    expect(subject).not.toMatch(/cases|loans/i);
  });

  it("J25: buildAssignmentAuditEntry includes assignee and actor info", () => {
    const entry = buildAssignmentAuditEntry({
      caseId: 1,
      assigneeId: 42,
      assigneeName: "Jane Doe",
      actorId: 1,
      actorName: "Admin",
      previousAssigneeId: 10,
      previousAssigneeName: "Old User",
    });
    expect(entry.action).toBe("reassigned");
    expect(entry.assigneeName).toBe("Jane Doe");
    expect(entry.previousAssigneeName).toBe("Old User");
    expect(entry.actorName).toBe("Admin");
  });
});
