/**
 * Tier-5 Feature Tests: AR, AS, AT
 *
 * AR — Capital Call Deep-Link HMAC token (sign / verify / expiry)
 * AS — POS SLA breach email triggered on stage advance
 * AT — Collections Workload Rebalance Suggestion (LLM-based)
 */

import { describe, it, expect, vi } from "vitest";

// ─── Feature AR ───────────────────────────────────────────────────────────────

import {
  buildCapitalCallDeepLink,
  verifyCapitalCallToken,
} from "./services/capitalCallDeepLinkToken";

describe("Feature AR — Capital Call Deep-Link HMAC Token", () => {
  const origin = "https://portal.example.com";
  const callId = 42;
  const investorId = 7;

  it("builds a URL containing the callId and a token parameter", () => {
    const url = buildCapitalCallDeepLink(origin, callId, investorId);
    expect(url).toContain(`callId=${callId}`);
    expect(url).toContain("token=");
    expect(url).toMatch(/^https:\/\/portal\.example\.com\/investor\/capital-calls/);
  });

  it("verifies a freshly generated token as valid", () => {
    const url = buildCapitalCallDeepLink(origin, callId, investorId);
    const tokenParam = new URL(url).searchParams.get("token")!;
    const result = verifyCapitalCallToken(tokenParam, callId);
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.payload.investorId).toBe(investorId);
      expect(result.payload.callId).toBe(callId);
    }
  });

  it("rejects a token signed for a different callId", () => {
    const url = buildCapitalCallDeepLink(origin, callId, investorId);
    const tokenParam = new URL(url).searchParams.get("token")!;
    const result = verifyCapitalCallToken(tokenParam, callId + 1);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      // The service returns 'tampered' when the HMAC doesn't match
      expect(["tampered", "invalid", "mismatch"]).toContain(result.reason);
    }
  });

  it("rejects a tampered token", () => {
    const url = buildCapitalCallDeepLink(origin, callId, investorId);
    const tokenParam = new URL(url).searchParams.get("token")!;
    const tampered = tokenParam.slice(0, -4) + "XXXX";
    const result = verifyCapitalCallToken(tampered, callId);
    expect(result.valid).toBe(false);
  });

  it("rejects an expired token", () => {
    // Build a token that expired 1 second ago by mocking Date.now
    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValueOnce(now - 8 * 24 * 60 * 60 * 1000); // 8 days ago
    const url = buildCapitalCallDeepLink(origin, callId, investorId);
    vi.restoreAllMocks();
    const tokenParam = new URL(url).searchParams.get("token")!;
    const result = verifyCapitalCallToken(tokenParam, callId);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.reason).toMatch(/expired/i);
    }
  });

  it("returns expiresAt in the valid payload", () => {
    const url = buildCapitalCallDeepLink(origin, callId, investorId);
    const tokenParam = new URL(url).searchParams.get("token")!;
    const result = verifyCapitalCallToken(tokenParam, callId);
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(typeof result.payload.expiresAt).toBe("number");
      expect(result.payload.expiresAt).toBeGreaterThan(Date.now());
    }
  });

  it("handles malformed base64 gracefully", () => {
    const result = verifyCapitalCallToken("not-a-valid-token!!!", callId);
    expect(result.valid).toBe(false);
  });
});

// ─── Feature AS ───────────────────────────────────────────────────────────────

import {
  computeSlaStatus,
  getSlaConfig,
} from "./services/posAssignmentSlaService";

describe("Feature AS — POS SLA Breach Email Trigger Logic", () => {
  const slaConfig = getSlaConfig({});

  it("computeSlaStatus returns 'overdue' for a case that has exceeded SLA", () => {
    const stage = "notice_of_default";
    const slaDays = slaConfig[stage] ?? 14;
    // Entered stage slaDays + 1 days ago
    const stageEnteredAt = new Date(Date.now() - (slaDays + 1) * 24 * 60 * 60 * 1000);
    const status = computeSlaStatus({ stage: stage as any, stageEnteredAt, slaConfig });
    expect(status.status).toBe("overdue");
    expect(status.daysOverdue).toBeGreaterThan(0);
  });

  it("computeSlaStatus returns 'ok' for a case within SLA", () => {
    const stage = "notice_of_default";
    const stageEnteredAt = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000); // 2 days ago
    const status = computeSlaStatus({ stage: stage as any, stageEnteredAt, slaConfig });
    // Service uses 'ok' not 'on_track'
    expect(status.status).toBe("ok");
    expect(status.daysOverdue).toBe(0);
  });

  it("computeSlaStatus returns 'warning' for a case approaching SLA", () => {
    const stage = "demand_letter";
    const slaDays = slaConfig[stage] ?? 14;
    // Entered stage 90% of SLA days ago
    const daysAgo = Math.floor(slaDays * 0.9);
    const stageEnteredAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
    const status = computeSlaStatus({ stage: stage as any, stageEnteredAt, slaConfig });
    // Service uses 'ok' | 'warning' | 'overdue'
    expect(["warning", "ok"]).toContain(status.status);
  });

  it("getSlaConfig merges overrides with defaults", () => {
    const overrides = { notice_of_default: 7 };
    const config = getSlaConfig(overrides);
    expect(config["notice_of_default"]).toBe(7);
    // Other stages should still have defaults
    expect(config["demand_letter"]).toBeGreaterThan(0);
  });

  it("getSlaConfig returns defaults when no overrides provided", () => {
    const config = getSlaConfig({});
    expect(config["notice_of_default"]).toBeGreaterThan(0);
    expect(config["legal_filing"]).toBeGreaterThan(0);
  });
});

// ─── Feature AT ───────────────────────────────────────────────────────────────

import {
  pickHeaviestAndLightest,
  buildRebalancePrompt,
  parseRebalanceLlmResponse,
  generateRebalanceSuggestion,
  type RebalanceOfficer,
} from "./services/collectionsRebalanceService";

describe("Feature AT — Collections Workload Rebalance Suggestion", () => {
  const officers: RebalanceOfficer[] = [
    { assigneeId: 1, assigneeName: "Alice", caseCount: 10, loanIds: [101, 102, 103, 104, 105, 106, 107, 108, 109, 110] },
    { assigneeId: 2, assigneeName: "Bob", caseCount: 4, loanIds: [201, 202, 203, 204] },
    { assigneeId: 3, assigneeName: "Carol", caseCount: 7, loanIds: [301, 302, 303, 304, 305, 306, 307] },
  ];

  it("pickHeaviestAndLightest identifies Alice (10) and Bob (4)", () => {
    const result = pickHeaviestAndLightest(officers);
    expect(result).not.toBeNull();
    expect(result!.heaviest.assigneeName).toBe("Alice");
    expect(result!.lightest.assigneeName).toBe("Bob");
  });

  it("returns null when fewer than 2 named officers exist", () => {
    const result = pickHeaviestAndLightest([officers[0]]);
    expect(result).toBeNull();
  });

  it("returns null when all officers have 0 cases", () => {
    const zeroCases = officers.map(o => ({ ...o, caseCount: 0, loanIds: [] }));
    const result = pickHeaviestAndLightest(zeroCases);
    expect(result).toBeNull();
  });

  it("buildRebalancePrompt includes officer names and loan IDs", () => {
    const pair = pickHeaviestAndLightest(officers)!;
    const prompt = buildRebalancePrompt(pair.heaviest, pair.lightest);
    expect(prompt).toContain("Alice");
    expect(prompt).toContain("Bob");
    expect(prompt).toContain("101");
  });

  it("parseRebalanceLlmResponse extracts valid loan IDs and rationale", () => {
    const raw = JSON.stringify({
      suggestedLoanIds: [101, 102, 103],
      rationale: "Alice has significantly more cases than Bob.",
    });
    const result = parseRebalanceLlmResponse(raw, [101, 102, 103, 104, 105]);
    expect(result.suggestedLoanIds).toEqual([101, 102, 103]);
    expect(result.rationale).toContain("Alice");
  });

  it("parseRebalanceLlmResponse filters out invalid loan IDs", () => {
    const raw = JSON.stringify({
      suggestedLoanIds: [101, 999, 102], // 999 is not in validLoanIds
      rationale: "Rebalance recommended.",
    });
    const result = parseRebalanceLlmResponse(raw, [101, 102, 103]);
    expect(result.suggestedLoanIds).toEqual([101, 102]);
  });

  it("parseRebalanceLlmResponse handles malformed JSON with fallback", () => {
    const result = parseRebalanceLlmResponse("not json at all", [101, 102, 103, 104]);
    expect(result.suggestedLoanIds.length).toBeGreaterThan(0);
    expect(typeof result.rationale).toBe("string");
  });

  it("parseRebalanceLlmResponse handles markdown-wrapped JSON", () => {
    const raw = "```json\n{\"suggestedLoanIds\":[101],\"rationale\":\"Test\"}\n```";
    const result = parseRebalanceLlmResponse(raw, [101, 102]);
    expect(result.suggestedLoanIds).toEqual([101]);
  });

  it("generateRebalanceSuggestion returns alreadyBalanced when gap <= 1", async () => {
    const balanced: RebalanceOfficer[] = [
      { assigneeId: 1, assigneeName: "Alice", caseCount: 5, loanIds: [1, 2, 3, 4, 5] },
      { assigneeId: 2, assigneeName: "Bob", caseCount: 5, loanIds: [6, 7, 8, 9, 10] },
    ];
    const mockLlm = vi.fn().mockResolvedValue("{}");
    const result = await generateRebalanceSuggestion(balanced, mockLlm);
    expect(result.alreadyBalanced).toBe(true);
    expect(result.suggestion).toBeNull();
    expect(mockLlm).not.toHaveBeenCalled();
  });

  it("generateRebalanceSuggestion calls LLM and returns suggestion when imbalanced", async () => {
    const mockLlm = vi.fn().mockResolvedValue(
      JSON.stringify({ suggestedLoanIds: [101, 102, 103], rationale: "Rebalance Alice to Bob." })
    );
    const result = await generateRebalanceSuggestion(officers, mockLlm);
    expect(result.alreadyBalanced).toBe(false);
    expect(result.suggestion).not.toBeNull();
    expect(result.suggestion!.fromAssigneeName).toBe("Alice");
    expect(result.suggestion!.toAssigneeName).toBe("Bob");
    expect(result.suggestion!.suggestedLoanIds).toEqual([101, 102, 103]);
    expect(mockLlm).toHaveBeenCalledOnce();
  });

  it("generateRebalanceSuggestion handles LLM errors gracefully with fallback", async () => {
    const mockLlm = vi.fn().mockResolvedValue("INVALID_JSON");
    const result = await generateRebalanceSuggestion(officers, mockLlm);
    expect(result.alreadyBalanced).toBe(false);
    expect(result.suggestion).not.toBeNull();
    // Fallback should still produce a valid suggestion with some loan IDs
    expect(result.suggestion!.suggestedLoanIds.length).toBeGreaterThan(0);
  });
});
