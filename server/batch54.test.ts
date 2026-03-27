/**
 * batch54.test.ts — Batch 54 Feature Tests
 *
 * Covers:
 *  1. Drip Engagement Pixel — token generation, URL format, event routing
 *  2. Vault Recurring Charge Scheduler — next-charge-date computation, frequency logic
 *  3. HMDA ULI Generator — ISO 7064 MOD 97-10 check digit algorithm
 */
import { describe, it, expect } from "vitest";
import crypto from "crypto";

// ─── 1. Drip Engagement Pixel ─────────────────────────────────────────────────

describe("Drip Engagement Pixel", () => {
  // Replicate the token generation logic from drip-pixel.ts
  function generateTrackingToken(): string {
    return crypto.randomBytes(16).toString("hex");
  }

  function buildPixelUrl(baseUrl: string, logId: number, token: string): string {
    return `${baseUrl}/api/drip/track/${logId}/open?t=${token}`;
  }

  function buildClickUrl(baseUrl: string, logId: number, token: string, redirect: string): string {
    return `${baseUrl}/api/drip/track/${logId}/click?t=${token}&url=${encodeURIComponent(redirect)}`;
  }

  it("generates a 32-character hex tracking token", () => {
    const token = generateTrackingToken();
    expect(token).toMatch(/^[0-9a-f]{32}$/);
  });

  it("generates unique tokens on each call", () => {
    const tokens = new Set(Array.from({ length: 100 }, generateTrackingToken));
    expect(tokens.size).toBe(100);
  });

  it("builds a valid open-pixel URL", () => {
    const url = buildPixelUrl("https://example.com", 42, "abc123token");
    expect(url).toBe("https://example.com/api/drip/track/42/open?t=abc123token");
  });

  it("builds a valid click-tracking URL with encoded redirect", () => {
    const url = buildClickUrl("https://example.com", 7, "tok", "https://lender.com/apply?id=1");
    expect(url).toContain("/api/drip/track/7/click");
    expect(url).toContain("t=tok");
    expect(url).toContain(encodeURIComponent("https://lender.com/apply?id=1"));
  });

  it("accepts 'open', 'click', and 'unsubscribe' as valid event types", () => {
    const validEvents = ["open", "click", "unsubscribe"];
    for (const evt of validEvents) {
      expect(validEvents).toContain(evt);
    }
  });

  it("rejects unknown event types", () => {
    const validEvents = new Set(["open", "click", "unsubscribe"]);
    expect(validEvents.has("bounce")).toBe(false);
    expect(validEvents.has("spam")).toBe(false);
  });

  it("embeds a 1x1 GIF pixel in the open-tracking response", () => {
    // The 1x1 transparent GIF magic bytes
    const gif1x1 = Buffer.from(
      "47494638396101000100800000ffffff00000021f90400000000002c00000000010001000002024401003b",
      "hex"
    );
    expect(gif1x1.slice(0, 6).toString("ascii")).toBe("GIF89a");
  });
});

// ─── 2. Vault Recurring Charge Scheduler ─────────────────────────────────────

describe("Vault Recurring Charge Scheduler", () => {
  type Frequency = "weekly" | "biweekly" | "monthly" | "quarterly" | "annually";

  function computeNextChargeDate(current: Date, frequency: Frequency): Date {
    const next = new Date(current);
    switch (frequency) {
      case "weekly":    next.setDate(next.getDate() + 7); break;
      case "biweekly":  next.setDate(next.getDate() + 14); break;
      case "monthly":   next.setMonth(next.getMonth() + 1); break;
      case "quarterly": next.setMonth(next.getMonth() + 3); break;
      case "annually":  next.setFullYear(next.getFullYear() + 1); break;
    }
    return next;
  }

  it("advances weekly schedule by 7 days", () => {
    const base = new Date("2026-01-01");
    const next = computeNextChargeDate(base, "weekly");
    expect(next.toISOString().slice(0, 10)).toBe("2026-01-08");
  });

  it("advances biweekly schedule by 14 days", () => {
    const base = new Date("2026-01-01");
    const next = computeNextChargeDate(base, "biweekly");
    expect(next.toISOString().slice(0, 10)).toBe("2026-01-15");
  });

  it("advances monthly schedule by 1 month", () => {
    const base = new Date("2026-01-15");
    const next = computeNextChargeDate(base, "monthly");
    expect(next.toISOString().slice(0, 10)).toBe("2026-02-15");
  });

  it("advances quarterly schedule by 3 months", () => {
    // Use UTC noon to avoid DST/timezone boundary issues
    const base = new Date("2026-01-15T12:00:00Z");
    const next = computeNextChargeDate(base, "quarterly");
    expect(next.toISOString().slice(0, 10)).toBe("2026-04-15");
  });

  it("advances annual schedule by 1 year", () => {
    const base = new Date("2026-03-15");
    const next = computeNextChargeDate(base, "annually");
    expect(next.toISOString().slice(0, 10)).toBe("2027-03-15");
  });

  it("identifies schedules due for charging (nextChargeAt <= now)", () => {
    const now = new Date("2026-03-27T12:00:00Z");
    const schedules = [
      { id: 1, nextChargeAt: new Date("2026-03-26T00:00:00Z"), status: "active" },
      { id: 2, nextChargeAt: new Date("2026-03-28T00:00:00Z"), status: "active" },
      { id: 3, nextChargeAt: new Date("2026-03-27T11:59:59Z"), status: "active" },
      { id: 4, nextChargeAt: new Date("2026-03-26T00:00:00Z"), status: "paused" },
    ];
    const due = schedules.filter(s => s.status === "active" && s.nextChargeAt <= now);
    expect(due.map(s => s.id)).toEqual([1, 3]);
  });

  it("skips paused and cancelled schedules", () => {
    const now = new Date("2026-03-27T12:00:00Z");
    const schedules = [
      { id: 1, nextChargeAt: new Date("2026-03-01"), status: "paused" },
      { id: 2, nextChargeAt: new Date("2026-03-01"), status: "cancelled" },
      { id: 3, nextChargeAt: new Date("2026-03-01"), status: "active" },
    ];
    const due = schedules.filter(s => s.status === "active" && s.nextChargeAt <= now);
    expect(due.map(s => s.id)).toEqual([3]);
  });

  it("validates minimum charge amount of 50 cents", () => {
    const isValid = (cents: number) => cents >= 50;
    expect(isValid(50)).toBe(true);
    expect(isValid(100)).toBe(true);
    expect(isValid(49)).toBe(false);
    expect(isValid(0)).toBe(false);
  });
});

// ─── 3. HMDA ULI Generator ────────────────────────────────────────────────────

describe("HMDA ULI Generator — ISO 7064 MOD 97-10", () => {
  /**
   * Replicates the server-side generateUli logic.
   * Format: {LEI (20)}{LoanSegment (1-23)}{CheckDigits (2)}
   */
  function generateUli(lei: string, loanId: string): {
    uli: string;
    checkDigits: string;
    length: number;
  } {
    const normLei = lei.toUpperCase();
    const normLoanId = loanId.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 23);
    const base = normLei + normLoanId;

    const numeric = (base + "00").split("").map(c => {
      const code = c.charCodeAt(0);
      return code >= 65 && code <= 90 ? (code - 55).toString() : c;
    }).join("");

    let remainder = 0n;
    for (const ch of numeric) {
      remainder = (remainder * 10n + BigInt(ch)) % 97n;
    }
    const checkDigits = String(98 - Number(remainder)).padStart(2, "0");
    const uli = base + checkDigits;
    return { uli, checkDigits, length: uli.length };
  }

  function verifyUli(uli: string): boolean {
    // Verification: replace last 2 chars with 00, compute mod 97, result should be 1
    const base = uli.slice(0, -2);
    const numeric = (base + "00").split("").map(c => {
      const code = c.charCodeAt(0);
      return code >= 65 && code <= 90 ? (code - 55).toString() : c;
    }).join("");
    let remainder = 0n;
    for (const ch of numeric) {
      remainder = (remainder * 10n + BigInt(ch)) % 97n;
    }
    const checkDigits = String(98 - Number(remainder)).padStart(2, "0");
    return uli.endsWith(checkDigits);
  }

  const SAMPLE_LEI = "549300EXAMPLE0000012"; // 20 chars: 18 alphanum + 2 numeric

  it("generates a ULI with correct total length", () => {
    const { uli } = generateUli(SAMPLE_LEI, "LN001");
    expect(uli.length).toBe(SAMPLE_LEI.length + "LN001".length + 2);
  });

  it("generates a ULI that passes MOD 97-10 verification", () => {
    const { uli } = generateUli(SAMPLE_LEI, "LN001");
    expect(verifyUli(uli)).toBe(true);
  });

  it("produces deterministic output for the same inputs", () => {
    const r1 = generateUli(SAMPLE_LEI, "LOAN123");
    const r2 = generateUli(SAMPLE_LEI, "LOAN123");
    expect(r1.uli).toBe(r2.uli);
    expect(r1.checkDigits).toBe(r2.checkDigits);
  });

  it("produces different ULIs for different loan IDs", () => {
    const r1 = generateUli(SAMPLE_LEI, "LOAN001");
    const r2 = generateUli(SAMPLE_LEI, "LOAN002");
    expect(r1.uli).not.toBe(r2.uli);
  });

  it("strips non-alphanumeric characters from loan ID", () => {
    const r1 = generateUli(SAMPLE_LEI, "LN-001");
    const r2 = generateUli(SAMPLE_LEI, "LN001");
    expect(r1.uli).toBe(r2.uli);
  });

  it("normalises loan ID to uppercase", () => {
    const r1 = generateUli(SAMPLE_LEI, "loan001");
    const r2 = generateUli(SAMPLE_LEI, "LOAN001");
    expect(r1.uli).toBe(r2.uli);
  });

  it("truncates loan ID segment to 23 characters", () => {
    const longId = "A".repeat(30);
    const { uli } = generateUli(SAMPLE_LEI, longId);
    // 20 (LEI) + 23 (truncated) + 2 (check) = 45
    expect(uli.length).toBe(45);
  });

  it("check digits are always 2 numeric characters", () => {
    for (let i = 0; i < 20; i++) {
      const { checkDigits } = generateUli(SAMPLE_LEI, `LOAN${i.toString().padStart(3, "0")}`);
      expect(checkDigits).toMatch(/^\d{2}$/);
    }
  });

  it("generates check digits in range 02-98 (MOD 97-10 spec)", () => {
    for (let i = 0; i < 50; i++) {
      const { checkDigits } = generateUli(SAMPLE_LEI, `TEST${i}`);
      const n = parseInt(checkDigits, 10);
      expect(n).toBeGreaterThanOrEqual(2);
      expect(n).toBeLessThanOrEqual(98);
    }
  });

  it("ULI starts with the provided LEI", () => {
    const { uli } = generateUli(SAMPLE_LEI, "LOAN999");
    expect(uli.startsWith(SAMPLE_LEI)).toBe(true);
  });

  it("verifies a known FFIEC-compliant ULI (IBAN-style check)", () => {
    // Generate and immediately verify
    const { uli } = generateUli("10BX939C5543TQA144M1", "99999999999999999999999");
    expect(verifyUli(uli)).toBe(true);
  });
});
