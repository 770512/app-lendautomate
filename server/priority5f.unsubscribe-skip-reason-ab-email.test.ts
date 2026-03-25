/**
 * Priority 5f — TDD Tests
 * Covers:
 *  1. Unsubscribe token generation and verification (HMAC-SHA256)
 *  2. Opt-out flag enforcement in cost report cron
 *  3. Skip override reason field in audit log
 *  4. A/B winner email notification content
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import crypto from "crypto";

// ─── 1. Unsubscribe Token Helpers ─────────────────────────────────────────────

const UNSUB_SECRET = "test-unsub-secret-32-chars-long!!";

function generateUnsubscribeToken(tenantId: number, secret: string): string {
  const payload = `unsub:${tenantId}:cost-report`;
  const hmac = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  return Buffer.from(`${tenantId}:${hmac}`).toString("base64url");
}

function verifyUnsubscribeToken(
  token: string,
  secret: string
): { valid: boolean; tenantId: number | null } {
  try {
    const decoded = Buffer.from(token, "base64url").toString("utf8");
    const [tenantIdStr, hmac] = decoded.split(":");
    const tenantId = parseInt(tenantIdStr);
    if (isNaN(tenantId)) return { valid: false, tenantId: null };
    const expected = crypto
      .createHmac("sha256", secret)
      .update(`unsub:${tenantId}:cost-report`)
      .digest("hex");
    const valid = crypto.timingSafeEqual(
      Buffer.from(hmac, "hex"),
      Buffer.from(expected, "hex")
    );
    return { valid, tenantId: valid ? tenantId : null };
  } catch {
    return { valid: false, tenantId: null };
  }
}

describe("Unsubscribe Token", () => {
  it("generates a base64url-encoded token for a given tenantId", () => {
    const token = generateUnsubscribeToken(42, UNSUB_SECRET);
    expect(typeof token).toBe("string");
    expect(token.length).toBeGreaterThan(10);
    // base64url should not contain +, /, or =
    expect(token).not.toMatch(/[+/=]/);
  });

  it("verifies a valid token and returns the correct tenantId", () => {
    const token = generateUnsubscribeToken(42, UNSUB_SECRET);
    const result = verifyUnsubscribeToken(token, UNSUB_SECRET);
    expect(result.valid).toBe(true);
    expect(result.tenantId).toBe(42);
  });

  it("rejects a token with a tampered tenantId", () => {
    const token = generateUnsubscribeToken(42, UNSUB_SECRET);
    // Decode, change tenantId, re-encode
    const decoded = Buffer.from(token, "base64url").toString("utf8");
    const parts = decoded.split(":");
    parts[0] = "99"; // tampered
    const tampered = Buffer.from(parts.join(":")).toString("base64url");
    const result = verifyUnsubscribeToken(tampered, UNSUB_SECRET);
    expect(result.valid).toBe(false);
    expect(result.tenantId).toBeNull();
  });

  it("rejects a token signed with a different secret", () => {
    const token = generateUnsubscribeToken(42, UNSUB_SECRET);
    const result = verifyUnsubscribeToken(token, "wrong-secret-32-chars-long!!!!!");
    expect(result.valid).toBe(false);
  });

  it("rejects a completely invalid token string", () => {
    const result = verifyUnsubscribeToken("not-a-valid-token", UNSUB_SECRET);
    expect(result.valid).toBe(false);
    expect(result.tenantId).toBeNull();
  });

  it("rejects an empty token string", () => {
    const result = verifyUnsubscribeToken("", UNSUB_SECRET);
    expect(result.valid).toBe(false);
  });

  it("generates different tokens for different tenantIds", () => {
    const t1 = generateUnsubscribeToken(1, UNSUB_SECRET);
    const t2 = generateUnsubscribeToken(2, UNSUB_SECRET);
    expect(t1).not.toBe(t2);
  });

  it("is deterministic — same inputs produce same token", () => {
    const t1 = generateUnsubscribeToken(42, UNSUB_SECRET);
    const t2 = generateUnsubscribeToken(42, UNSUB_SECRET);
    expect(t1).toBe(t2);
  });
});

// ─── 2. Opt-out Flag Enforcement ──────────────────────────────────────────────

interface TenantSettings {
  costReportEmailOptOut: boolean;
  agentSmsRateCents: number;
  agentEmailRateCents: number;
}

function shouldSendCostReport(settings: TenantSettings | null): boolean {
  if (!settings) return false;
  return !settings.costReportEmailOptOut;
}

describe("Cost Report Opt-out Enforcement", () => {
  it("sends report when opt-out is false", () => {
    expect(shouldSendCostReport({
      costReportEmailOptOut: false,
      agentSmsRateCents: 75,
      agentEmailRateCents: 10,
    })).toBe(true);
  });

  it("skips report when opt-out is true", () => {
    expect(shouldSendCostReport({
      costReportEmailOptOut: true,
      agentSmsRateCents: 75,
      agentEmailRateCents: 10,
    })).toBe(false);
  });

  it("skips report when settings are null (no tenant settings row)", () => {
    expect(shouldSendCostReport(null)).toBe(false);
  });
});

// ─── 3. Skip Override Reason in Audit Log ─────────────────────────────────────

interface AuditLogEntry {
  caseId: number;
  loanId: number;
  actionType: string;
  outcome: string;
  detail: string;
  performedBy: number;
  performedAt: Date;
}

function buildSkipAuditEntry(params: {
  caseId: number;
  loanId: number;
  userId: number;
  userName: string;
  durationHours: number;
  skipUntil: Date;
  reason?: string;
  action: "set" | "clear";
}): AuditLogEntry {
  const detail = params.action === "set"
    ? `Skip SET by ${params.userName} for ${params.durationHours}h until ${params.skipUntil.toISOString()}${params.reason ? `. Reason: ${params.reason}` : ""}.`
    : `Skip CLEARED by ${params.userName}.${params.reason ? ` Reason: ${params.reason}` : ""}`;

  return {
    caseId: params.caseId,
    loanId: params.loanId,
    actionType: "skip_override",
    outcome: params.action === "set" ? "skipped" : "cleared",
    detail,
    performedBy: params.userId,
    performedAt: new Date(),
  };
}

describe("Skip Override Audit Log Entry", () => {
  it("builds a SET entry with reason", () => {
    const skipUntil = new Date(Date.now() + 24 * 3600 * 1000);
    const entry = buildSkipAuditEntry({
      caseId: 10,
      loanId: 5,
      userId: 1,
      userName: "Alice",
      durationHours: 24,
      skipUntil,
      reason: "Verbal PTP received",
      action: "set",
    });
    expect(entry.actionType).toBe("skip_override");
    expect(entry.outcome).toBe("skipped");
    expect(entry.detail).toContain("Skip SET by Alice for 24h");
    expect(entry.detail).toContain("Reason: Verbal PTP received");
  });

  it("builds a SET entry without reason", () => {
    const skipUntil = new Date(Date.now() + 48 * 3600 * 1000);
    const entry = buildSkipAuditEntry({
      caseId: 10,
      loanId: 5,
      userId: 1,
      userName: "Bob",
      durationHours: 48,
      skipUntil,
      action: "set",
    });
    expect(entry.detail).toContain("Skip SET by Bob for 48h");
    expect(entry.detail).not.toContain("Reason:");
  });

  it("builds a CLEAR entry with reason", () => {
    const entry = buildSkipAuditEntry({
      caseId: 10,
      loanId: 5,
      userId: 2,
      userName: "Carol",
      durationHours: 0,
      skipUntil: new Date(),
      reason: "Resolved manually",
      action: "clear",
    });
    expect(entry.actionType).toBe("skip_override");
    expect(entry.outcome).toBe("cleared");
    expect(entry.detail).toContain("Skip CLEARED by Carol");
    expect(entry.detail).toContain("Reason: Resolved manually");
  });

  it("builds a CLEAR entry without reason", () => {
    const entry = buildSkipAuditEntry({
      caseId: 10,
      loanId: 5,
      userId: 2,
      userName: "Dave",
      durationHours: 0,
      skipUntil: new Date(),
      action: "clear",
    });
    expect(entry.detail).toContain("Skip CLEARED by Dave");
    expect(entry.detail).not.toContain("Reason:");
  });

  it("records the correct caseId and loanId", () => {
    const entry = buildSkipAuditEntry({
      caseId: 99,
      loanId: 77,
      userId: 1,
      userName: "Eve",
      durationHours: 12,
      skipUntil: new Date(Date.now() + 12 * 3600 * 1000),
      action: "set",
    });
    expect(entry.caseId).toBe(99);
    expect(entry.loanId).toBe(77);
  });
});

// ─── 4. A/B Winner Email Content ──────────────────────────────────────────────

interface AbWinnerEmailParams {
  winnerName: string;
  loserName: string;
  winnerRecoveryRate: number;
  loserRecoveryRate: number;
  winnerCases: number;
  loserCases: number;
  newSplitPercent: number;
  declaredBy: string;
}

function buildAbWinnerEmailHtml(params: AbWinnerEmailParams): string {
  const diff = (params.winnerRecoveryRate - params.loserRecoveryRate).toFixed(1);
  return `
    <h2>A/B Test Winner Declared</h2>
    <p><strong>${params.winnerName}</strong> has been declared the winner over <strong>${params.loserName}</strong>.</p>
    <ul>
      <li>Winner recovery rate: ${params.winnerRecoveryRate.toFixed(1)}% (${params.winnerCases} cases)</li>
      <li>Loser recovery rate: ${params.loserRecoveryRate.toFixed(1)}% (${params.loserCases} cases)</li>
      <li>Improvement: +${diff}%</li>
    </ul>
    <p>${params.winnerName} is now set to <strong>${params.newSplitPercent}%</strong> of all case assignments.</p>
    <p>Declared by: ${params.declaredBy}</p>
  `.trim();
}

describe("A/B Winner Email Content", () => {
  const baseParams: AbWinnerEmailParams = {
    winnerName: "Aggressive 30-Day",
    loserName: "Standard 60-Day",
    winnerRecoveryRate: 42.5,
    loserRecoveryRate: 31.2,
    winnerCases: 120,
    loserCases: 115,
    newSplitPercent: 100,
    declaredBy: "Alice Admin",
  };

  it("includes winner and loser names", () => {
    const html = buildAbWinnerEmailHtml(baseParams);
    expect(html).toContain("Aggressive 30-Day");
    expect(html).toContain("Standard 60-Day");
  });

  it("shows winner recovery rate", () => {
    const html = buildAbWinnerEmailHtml(baseParams);
    expect(html).toContain("42.5%");
  });

  it("shows loser recovery rate", () => {
    const html = buildAbWinnerEmailHtml(baseParams);
    expect(html).toContain("31.2%");
  });

  it("shows the improvement delta", () => {
    const html = buildAbWinnerEmailHtml(baseParams);
    expect(html).toContain("+11.3%");
  });

  it("shows the new split percent", () => {
    const html = buildAbWinnerEmailHtml(baseParams);
    expect(html).toContain("100%");
  });

  it("shows who declared the winner", () => {
    const html = buildAbWinnerEmailHtml(baseParams);
    expect(html).toContain("Alice Admin");
  });

  it("includes case counts for both playbooks", () => {
    const html = buildAbWinnerEmailHtml(baseParams);
    expect(html).toContain("120 cases");
    expect(html).toContain("115 cases");
  });

  it("handles zero improvement gracefully", () => {
    const html = buildAbWinnerEmailHtml({ ...baseParams, loserRecoveryRate: 42.5 });
    expect(html).toContain("+0.0%");
  });
});
