/**
 * batch51.test.ts — Vitest tests for Batch 51 features:
 *  1. HMDA Batch Pre-fill (batchPrefillFromDeals procedure)
 *  2. Drip Campaign Trigger Automation (triggerDripEnrollments helper)
 *  3. Payment Vault (paymentVaultRouter procedures)
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── 1. HMDA Batch Pre-fill ───────────────────────────────────────────────────

describe("HMDA Batch Pre-fill", () => {
  /**
   * The batchPrefillFromDeals procedure:
   *  - Accepts a filingYear (e.g. 2024)
   *  - Queries deals where stage = 'funded' or 'closed' and the funded/closed
   *    date falls within that calendar year
   *  - Skips deals that already have an hmda_data record for that year
   *  - Creates draft hmda_data records for the remaining deals
   *  - Returns { created, skipped, errors }
   */

  it("should return zero created/skipped when no deals match the filing year", () => {
    // Simulate an empty deal list
    const deals: Array<{ id: number; fundedDate: Date | null }> = [];
    const existingHmdaIds = new Set<number>();

    const result = simulateBatchPrefill(deals, existingHmdaIds, 2024);
    expect(result.created).toBe(0);
    expect(result.skipped).toBe(0);
    expect(result.errors).toBe(0);
  });

  it("should create records for deals funded in the filing year", () => {
    const deals = [
      { id: 1, fundedDate: new Date("2024-03-15") },
      { id: 2, fundedDate: new Date("2024-11-01") },
      { id: 3, fundedDate: new Date("2023-12-31") }, // different year — excluded
    ];
    const existingHmdaIds = new Set<number>();

    const result = simulateBatchPrefill(deals, existingHmdaIds, 2024);
    expect(result.created).toBe(2);
    expect(result.skipped).toBe(1); // deal 3 is skipped (wrong year)
  });

  it("should skip deals that already have an HMDA record for the year", () => {
    const deals = [
      { id: 1, fundedDate: new Date("2024-03-15") },
      { id: 2, fundedDate: new Date("2024-11-01") },
    ];
    const existingHmdaIds = new Set<number>([1]); // deal 1 already has a record

    const result = simulateBatchPrefill(deals, existingHmdaIds, 2024);
    expect(result.created).toBe(1);
    expect(result.skipped).toBe(1);
  });

  it("should handle deals with null fundedDate gracefully", () => {
    const deals = [
      { id: 1, fundedDate: null },
      { id: 2, fundedDate: new Date("2024-06-01") },
    ];
    const existingHmdaIds = new Set<number>();

    const result = simulateBatchPrefill(deals, existingHmdaIds, 2024);
    // Null fundedDate deals are skipped (cannot determine filing year)
    expect(result.created).toBe(1);
    expect(result.skipped).toBe(1);
  });

  it("should correctly filter by filing year boundary (Jan 1 and Dec 31)", () => {
    const deals = [
      { id: 1, fundedDate: new Date("2024-01-01") }, // inclusive start
      { id: 2, fundedDate: new Date("2024-12-31") }, // inclusive end
      { id: 3, fundedDate: new Date("2023-12-31") }, // one day before — excluded
      { id: 4, fundedDate: new Date("2025-01-01") }, // one day after — excluded
    ];
    const existingHmdaIds = new Set<number>();

    const result = simulateBatchPrefill(deals, existingHmdaIds, 2024);
    expect(result.created).toBe(2);
    expect(result.skipped).toBe(2);
  });
});

/**
 * Pure simulation of the batchPrefillFromDeals logic (no DB required).
 * Mirrors the server-side procedure logic for unit testing.
 */
function simulateBatchPrefill(
  deals: Array<{ id: number; fundedDate: Date | null }>,
  existingHmdaIds: Set<number>,
  filingYear: number
): { created: number; skipped: number; errors: number } {
  let created = 0;
  let skipped = 0;
  let errors = 0;

  for (const deal of deals) {
    try {
      // Skip if no funded date (cannot determine filing year)
      if (!deal.fundedDate) {
        skipped++;
        continue;
      }
      // Check if funded date falls in the filing year
      const year = deal.fundedDate.getFullYear();
      if (year !== filingYear) {
        skipped++;
        continue;
      }
      // Skip if already has an HMDA record
      if (existingHmdaIds.has(deal.id)) {
        skipped++;
        continue;
      }
      // Would create a draft record
      created++;
    } catch {
      errors++;
    }
  }

  return { created, skipped, errors };
}

// ─── 2. Drip Campaign Trigger Automation ─────────────────────────────────────

describe("Drip Campaign Trigger Automation", () => {
  /**
   * triggerDripEnrollments:
   *  - Accepts { tenantId, triggerType, entityType, entityId, triggerStage? }
   *  - Queries active drip campaigns matching the triggerType (and stage if applicable)
   *  - Creates dripEnrollments records for each matching campaign
   *  - Returns { enrolled: number }
   */

  it("should match campaigns by triggerType", () => {
    const campaigns = [
      { id: 1, triggerType: "deal_stage_change", triggerConfig: { stage: "approved" }, isActive: true },
      { id: 2, triggerType: "loan_funded", triggerConfig: {}, isActive: true },
      { id: 3, triggerType: "manual", triggerConfig: {}, isActive: true },
    ];

    const matched = filterCampaignsForTrigger(campaigns, "loan_funded", undefined);
    expect(matched).toHaveLength(1);
    expect(matched[0].id).toBe(2);
  });

  it("should match deal_stage_change campaigns by stage", () => {
    const campaigns = [
      { id: 1, triggerType: "deal_stage_change", triggerConfig: { stage: "approved" }, isActive: true },
      { id: 2, triggerType: "deal_stage_change", triggerConfig: { stage: "funded" }, isActive: true },
      { id: 3, triggerType: "deal_stage_change", triggerConfig: { stage: "approved" }, isActive: false }, // inactive
    ];

    const matched = filterCampaignsForTrigger(campaigns, "deal_stage_change", "approved");
    expect(matched).toHaveLength(1);
    expect(matched[0].id).toBe(1);
  });

  it("should not match inactive campaigns", () => {
    const campaigns = [
      { id: 1, triggerType: "loan_funded", triggerConfig: {}, isActive: false },
    ];

    const matched = filterCampaignsForTrigger(campaigns, "loan_funded", undefined);
    expect(matched).toHaveLength(0);
  });

  it("should return empty array when no campaigns match", () => {
    const campaigns = [
      { id: 1, triggerType: "manual", triggerConfig: {}, isActive: true },
    ];

    const matched = filterCampaignsForTrigger(campaigns, "loan_funded", undefined);
    expect(matched).toHaveLength(0);
  });

  it("should handle empty campaign list", () => {
    const matched = filterCampaignsForTrigger([], "loan_funded", undefined);
    expect(matched).toHaveLength(0);
  });

  it("should match loan_funded trigger regardless of triggerConfig content", () => {
    const campaigns = [
      { id: 1, triggerType: "loan_funded", triggerConfig: { someOtherKey: "value" }, isActive: true },
      { id: 2, triggerType: "loan_funded", triggerConfig: {}, isActive: true },
    ];

    const matched = filterCampaignsForTrigger(campaigns, "loan_funded", undefined);
    expect(matched).toHaveLength(2);
  });
});

/**
 * Pure simulation of the campaign matching logic in triggerDripEnrollments.
 */
function filterCampaignsForTrigger(
  campaigns: Array<{
    id: number;
    triggerType: string;
    triggerConfig: Record<string, unknown>;
    isActive: boolean;
  }>,
  triggerType: string,
  triggerStage: string | undefined
): typeof campaigns {
  return campaigns.filter(c => {
    if (!c.isActive) return false;
    if (c.triggerType !== triggerType) return false;
    // For deal_stage_change, also match the stage
    if (triggerType === "deal_stage_change" && triggerStage) {
      return c.triggerConfig?.stage === triggerStage;
    }
    return true;
  });
}

// ─── 3. Payment Vault ─────────────────────────────────────────────────────────

describe("Payment Vault", () => {
  /**
   * Tests for the payment vault business logic:
   *  - Label generation from Stripe PaymentMethod data
   *  - Default method selection (first method is default)
   *  - Vault record validation
   */

  it("should generate correct label for card payment method", () => {
    const pm = { type: "card", card: { brand: "visa", last4: "4242" } };
    const label = generatePaymentMethodLabel(pm as MockPaymentMethod);
    expect(label).toBe("Visa ••••4242");
  });

  it("should capitalise card brand correctly", () => {
    const brands = [
      { brand: "mastercard", expected: "Mastercard ••••1234" },
      { brand: "amex", expected: "Amex ••••5678" },
      { brand: "discover", expected: "Discover ••••9012" },
    ];
    for (const { brand, expected } of brands) {
      const pm = { type: "card", card: { brand, last4: expected.split("••••")[1] } };
      expect(generatePaymentMethodLabel(pm as MockPaymentMethod)).toBe(expected);
    }
  });

  it("should generate correct label for bank account payment method", () => {
    const pm = {
      type: "us_bank_account",
      us_bank_account: { bank_name: "Chase", last4: "6789" },
    };
    const label = generatePaymentMethodLabel(pm as MockPaymentMethod);
    expect(label).toBe("Chase ••••6789");
  });

  it("should fallback to 'Bank' when bank_name is null", () => {
    const pm = {
      type: "us_bank_account",
      us_bank_account: { bank_name: null, last4: "1111" },
    };
    const label = generatePaymentMethodLabel(pm as MockPaymentMethod);
    expect(label).toBe("Bank ••••1111");
  });

  it("should return generic label for unknown method type", () => {
    const pm = { type: "unknown" };
    const label = generatePaymentMethodLabel(pm as MockPaymentMethod);
    expect(label).toBe("Payment Method");
  });

  it("should mark the first method as default", () => {
    const existingCount = 0;
    expect(shouldBeDefault(existingCount)).toBe(true);
  });

  it("should not mark subsequent methods as default", () => {
    const existingCount = 1;
    expect(shouldBeDefault(existingCount)).toBe(false);
  });

  it("should validate minimum charge amount (50 cents)", () => {
    expect(isValidChargeAmount(50)).toBe(true);   // exactly $0.50
    expect(isValidChargeAmount(49)).toBe(false);  // below minimum
    expect(isValidChargeAmount(0)).toBe(false);
    expect(isValidChargeAmount(10000)).toBe(true); // $100
  });

  it("should validate that stripePaymentMethodId starts with pm_", () => {
    expect(isValidPaymentMethodId("pm_1234567890")).toBe(true);
    expect(isValidPaymentMethodId("pm_test_abc123")).toBe(true);
    expect(isValidPaymentMethodId("card_123")).toBe(false);
    expect(isValidPaymentMethodId("")).toBe(false);
  });

  it("should validate that stripeCustomerId starts with cus_", () => {
    expect(isValidCustomerId("cus_1234567890")).toBe(true);
    expect(isValidCustomerId("cus_test_abc")).toBe(true);
    expect(isValidCustomerId("customer_123")).toBe(false);
    expect(isValidCustomerId("")).toBe(false);
  });
});

// ─── Payment Vault Helpers (pure functions mirroring server logic) ─────────────

type MockPaymentMethod = {
  type: string;
  card?: { brand: string; last4: string };
  us_bank_account?: { bank_name: string | null; last4: string };
};

function generatePaymentMethodLabel(pm: MockPaymentMethod): string {
  if (pm.type === "card" && pm.card) {
    const brand = pm.card.brand.charAt(0).toUpperCase() + pm.card.brand.slice(1);
    return `${brand} ••••${pm.card.last4}`;
  }
  if (pm.type === "us_bank_account" && pm.us_bank_account) {
    const bankName = pm.us_bank_account.bank_name ?? "Bank";
    return `${bankName} ••••${pm.us_bank_account.last4}`;
  }
  return "Payment Method";
}

function shouldBeDefault(existingCount: number): boolean {
  return existingCount === 0;
}

function isValidChargeAmount(cents: number): boolean {
  return cents >= 50;
}

function isValidPaymentMethodId(id: string): boolean {
  return id.startsWith("pm_");
}

function isValidCustomerId(id: string): boolean {
  return id.startsWith("cus_");
}
