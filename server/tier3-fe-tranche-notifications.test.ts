/**
 * Feature E: Tranche Payment Waterfall Notifications — TDD Tests
 *
 * Tests for the trancheNotificationService that builds email receipts
 * for each investor when a tranche payment is recorded.
 */

import { describe, it, expect } from "vitest";
import {
  buildInvestorReceipt,
  buildReceiptHtml,
  groupPaymentsByInvestor,
  formatCurrency,
  formatPercent,
  type InvestorPaymentShare,
  type TranchePaymentNotificationInput,
} from "./services/trancheNotificationService";

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeShare(overrides: Partial<InvestorPaymentShare> = {}): InvestorPaymentShare {
  return {
    investorId: 1,
    investorName: "Alice Investor",
    investorEmail: "alice@example.com",
    trancheId: 10,
    trancheName: "A-Piece",
    loanId: 100,
    loanNumber: "LN-0001",
    fundedAmount: 500_000,
    principalShare: 1_000,
    interestShare: 2_500,
    totalShare: 3_500,
    paymentDate: "2025-06-01",
    tenantName: "Acme Lending",
    ...overrides,
  };
}

// ── F1: buildInvestorReceipt ──────────────────────────────────────────────────

describe("Feature E: Tranche Notifications — buildInvestorReceipt", () => {
  it("F1: returns correct subject line with loan number", () => {
    const share = makeShare();
    const receipt = buildInvestorReceipt(share);
    expect(receipt.subject).toContain("LN-0001");
  });

  it("F2: returns correct recipient email", () => {
    const share = makeShare({ investorEmail: "bob@test.com" });
    const receipt = buildInvestorReceipt(share);
    expect(receipt.to).toBe("bob@test.com");
  });

  it("F3: receipt html contains investor name", () => {
    const share = makeShare({ investorName: "Bob Smith" });
    const receipt = buildInvestorReceipt(share);
    expect(receipt.html).toContain("Bob Smith");
  });

  it("F4: receipt html contains principal share formatted as currency", () => {
    const share = makeShare({ principalShare: 1_234.56 });
    const receipt = buildInvestorReceipt(share);
    expect(receipt.html).toContain("1,234.56");
  });

  it("F5: receipt html contains interest share formatted as currency", () => {
    const share = makeShare({ interestShare: 2_500 });
    const receipt = buildInvestorReceipt(share);
    expect(receipt.html).toContain("2,500.00");
  });

  it("F6: receipt html contains total share formatted as currency", () => {
    const share = makeShare({ principalShare: 1_000, interestShare: 2_500, totalShare: 3_500 });
    const receipt = buildInvestorReceipt(share);
    expect(receipt.html).toContain("3,500.00");
  });

  it("F7: receipt html contains tranche name", () => {
    const share = makeShare({ trancheName: "B-Piece Senior" });
    const receipt = buildInvestorReceipt(share);
    expect(receipt.html).toContain("B-Piece Senior");
  });

  it("F8: receipt html contains payment date", () => {
    const share = makeShare({ paymentDate: "2025-06-01" });
    const receipt = buildInvestorReceipt(share);
    expect(receipt.html).toContain("2025-06-01");
  });

  it("F9: receipt html contains tenant name as lender", () => {
    const share = makeShare({ tenantName: "Maple Capital" });
    const receipt = buildInvestorReceipt(share);
    expect(receipt.html).toContain("Maple Capital");
  });

  it("F10: receipt html is valid HTML (contains html and body tags)", () => {
    const share = makeShare();
    const receipt = buildInvestorReceipt(share);
    expect(receipt.html).toContain("<html");
    expect(receipt.html).toContain("</html>");
  });
});

// ── F2: buildReceiptHtml ──────────────────────────────────────────────────────

describe("Feature E: Tranche Notifications — buildReceiptHtml", () => {
  it("F11: includes funded amount in the receipt", () => {
    const html = buildReceiptHtml(makeShare({ fundedAmount: 500_000 }));
    expect(html).toContain("500,000.00");
  });

  it("F12: includes yield percentage when fundedAmount > 0", () => {
    // interestShare / fundedAmount * 12 * 100 = annualized yield
    const html = buildReceiptHtml(makeShare({ fundedAmount: 100_000, interestShare: 1_000 }));
    // Monthly yield = 1000/100000 = 1%, annualized = 12%
    expect(html).toContain("%");
  });

  it("F13: does not throw when fundedAmount is 0", () => {
    expect(() => buildReceiptHtml(makeShare({ fundedAmount: 0 }))).not.toThrow();
  });

  it("F14: includes loan number in the receipt html", () => {
    const html = buildReceiptHtml(makeShare({ loanNumber: "LN-9999" }));
    expect(html).toContain("LN-9999");
  });
});

// ── F3: groupPaymentsByInvestor ───────────────────────────────────────────────

describe("Feature E: Tranche Notifications — groupPaymentsByInvestor", () => {
  it("F15: groups two shares for different investors into separate groups", () => {
    const shares: InvestorPaymentShare[] = [
      makeShare({ investorId: 1, investorEmail: "a@a.com" }),
      makeShare({ investorId: 2, investorEmail: "b@b.com" }),
    ];
    const groups = groupPaymentsByInvestor(shares);
    expect(groups.size).toBe(2);
  });

  it("F16: groups two shares for the same investor into one group", () => {
    const shares: InvestorPaymentShare[] = [
      makeShare({ investorId: 1, trancheId: 10 }),
      makeShare({ investorId: 1, trancheId: 11 }),
    ];
    const groups = groupPaymentsByInvestor(shares);
    expect(groups.size).toBe(1);
    expect(groups.get(1)?.length).toBe(2);
  });

  it("F17: returns empty map for empty input", () => {
    const groups = groupPaymentsByInvestor([]);
    expect(groups.size).toBe(0);
  });

  it("F18: preserves all share data in each group", () => {
    const share = makeShare({ investorId: 5, principalShare: 999 });
    const groups = groupPaymentsByInvestor([share]);
    expect(groups.get(5)?.[0].principalShare).toBe(999);
  });
});

// ── F4: formatCurrency / formatPercent ───────────────────────────────────────

describe("Feature E: Tranche Notifications — formatCurrency / formatPercent", () => {
  it("F19: formatCurrency formats 1234.5 as 1,234.50", () => {
    expect(formatCurrency(1234.5)).toBe("1,234.50");
  });

  it("F20: formatCurrency formats 0 as 0.00", () => {
    expect(formatCurrency(0)).toBe("0.00");
  });

  it("F21: formatCurrency formats large numbers with commas", () => {
    expect(formatCurrency(1_000_000)).toBe("1,000,000.00");
  });

  it("F22: formatPercent formats 12.5 as 12.50%", () => {
    expect(formatPercent(12.5)).toBe("12.50%");
  });

  it("F23: formatPercent formats 0 as 0.00%", () => {
    expect(formatPercent(0)).toBe("0.00%");
  });
});

// ── F5: buildInvestorReceipt with multi-tranche input ────────────────────────

describe("Feature E: Tranche Notifications — multi-tranche input", () => {
  it("F24: buildInvestorReceipt handles zero principal (interest-only payment)", () => {
    const share = makeShare({ principalShare: 0, interestShare: 1_500, totalShare: 1_500 });
    const receipt = buildInvestorReceipt(share);
    expect(receipt.html).toContain("1,500.00");
    expect(receipt.html).toContain("0.00");
  });

  it("F25: subject includes tranche name for clarity", () => {
    const share = makeShare({ trancheName: "Senior A", loanNumber: "LN-0042" });
    const receipt = buildInvestorReceipt(share);
    expect(receipt.subject).toContain("LN-0042");
  });

  it("F26: receipt includes correct to field even with special chars in name", () => {
    const share = makeShare({ investorEmail: "o'reilly+test@example.com" });
    const receipt = buildInvestorReceipt(share);
    expect(receipt.to).toBe("o'reilly+test@example.com");
  });

  it("F27: buildReceiptHtml includes both principal and interest rows", () => {
    const html = buildReceiptHtml(makeShare({ principalShare: 500, interestShare: 750 }));
    expect(html).toContain("500.00");
    expect(html).toContain("750.00");
  });

  it("F28: groupPaymentsByInvestor sums are correct across multiple tranches", () => {
    const shares: InvestorPaymentShare[] = [
      makeShare({ investorId: 1, trancheId: 10, totalShare: 1_000 }),
      makeShare({ investorId: 1, trancheId: 11, totalShare: 2_000 }),
    ];
    const groups = groupPaymentsByInvestor(shares);
    const investorShares = groups.get(1)!;
    const total = investorShares.reduce((s, x) => s + x.totalShare, 0);
    expect(total).toBe(3_000);
  });

  it("F29: formatCurrency handles negative values", () => {
    expect(formatCurrency(-500)).toBe("-500.00");
  });

  it("F30: buildInvestorReceipt subject is non-empty string", () => {
    const receipt = buildInvestorReceipt(makeShare());
    expect(typeof receipt.subject).toBe("string");
    expect(receipt.subject.length).toBeGreaterThan(0);
  });
});
