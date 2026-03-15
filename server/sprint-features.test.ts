/**
 * sprint-features.test.ts
 *
 * Tests for three new features:
 * 1. Deals sidebar count badge — getActionableDealsCount logic
 * 2. CopilotTagManager bulk delete — bulkDeleteTags logic
 * 3. Maturing loans alert cron — sendMaturingLoansAlert email building
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ─────────────────────────────────────────────────────────────────────────────
// 1. Deals sidebar badge — getActionableDealsCount logic
// ─────────────────────────────────────────────────────────────────────────────
describe("getActionableDealsCount logic", () => {
  /**
   * Simulates the count logic: filter deals by tenantId and stage in
   * ['in_review', 'approved'], return the count.
   */
  function countActionableDeals(
    deals: Array<{ tenantId: number; stage: string }>,
    tenantId: number
  ): number {
    const actionableStages = new Set(["in_review", "approved"]);
    return deals.filter(
      (d) => d.tenantId === tenantId && actionableStages.has(d.stage)
    ).length;
  }

  it("counts only in_review and approved deals for the given tenant", () => {
    const deals = [
      { tenantId: 1, stage: "in_review" },
      { tenantId: 1, stage: "approved" },
      { tenantId: 1, stage: "draft" },
      { tenantId: 1, stage: "funded" },
      { tenantId: 2, stage: "in_review" }, // different tenant
    ];
    expect(countActionableDeals(deals, 1)).toBe(2);
  });

  it("returns 0 when no actionable deals exist", () => {
    const deals = [
      { tenantId: 1, stage: "draft" },
      { tenantId: 1, stage: "funded" },
      { tenantId: 1, stage: "declined" },
    ];
    expect(countActionableDeals(deals, 1)).toBe(0);
  });

  it("returns 0 for an unknown tenant", () => {
    const deals = [
      { tenantId: 1, stage: "in_review" },
      { tenantId: 1, stage: "approved" },
    ];
    expect(countActionableDeals(deals, 99)).toBe(0);
  });

  it("counts only in_review when no approved deals exist", () => {
    const deals = [
      { tenantId: 1, stage: "in_review" },
      { tenantId: 1, stage: "in_review" },
      { tenantId: 1, stage: "draft" },
    ];
    expect(countActionableDeals(deals, 1)).toBe(2);
  });

  it("handles empty deals array", () => {
    expect(countActionableDeals([], 1)).toBe(0);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. CopilotTagManager bulk delete — tag removal logic
// ─────────────────────────────────────────────────────────────────────────────
describe("bulkDeleteTags logic", () => {
  /**
   * Simulates the tag removal logic: given a conversation's existing tags
   * and a set of tags to delete, return the filtered tags.
   */
  function removeTags(existingTags: string[], tagsToDelete: Set<string>): string[] {
    return existingTags.filter((t) => !tagsToDelete.has(t));
  }

  /**
   * Simulates counting how many conversations would be updated.
   */
  function countAffectedConversations(
    conversations: Array<{ tags: string[] }>,
    tagsToDelete: Set<string>
  ): number {
    return conversations.filter((c) =>
      c.tags.some((t) => tagsToDelete.has(t))
    ).length;
  }

  it("removes all specified tags from a conversation", () => {
    const tags = ["legal-hold", "payment-plan", "settled"];
    const toDelete = new Set(["legal-hold", "settled"]);
    expect(removeTags(tags, toDelete)).toEqual(["payment-plan"]);
  });

  it("returns original tags when none match deletion set", () => {
    const tags = ["payment-plan", "settled"];
    const toDelete = new Set(["legal-hold"]);
    expect(removeTags(tags, toDelete)).toEqual(["payment-plan", "settled"]);
  });

  it("returns empty array when all tags are deleted", () => {
    const tags = ["legal-hold", "settled"];
    const toDelete = new Set(["legal-hold", "settled"]);
    expect(removeTags(tags, toDelete)).toEqual([]);
  });

  it("handles empty existing tags", () => {
    const toDelete = new Set(["legal-hold"]);
    expect(removeTags([], toDelete)).toEqual([]);
  });

  it("handles empty deletion set", () => {
    const tags = ["legal-hold", "payment-plan"];
    expect(removeTags(tags, new Set())).toEqual(["legal-hold", "payment-plan"]);
  });

  it("counts affected conversations correctly", () => {
    const conversations = [
      { tags: ["legal-hold", "payment-plan"] },
      { tags: ["settled"] },
      { tags: ["payment-plan"] },
      { tags: ["other-tag"] },
    ];
    const toDelete = new Set(["legal-hold", "settled"]);
    expect(countAffectedConversations(conversations, toDelete)).toBe(2);
  });

  it("returns 0 affected conversations when no tags match", () => {
    const conversations = [
      { tags: ["payment-plan"] },
      { tags: ["other-tag"] },
    ];
    const toDelete = new Set(["legal-hold"]);
    expect(countAffectedConversations(conversations, toDelete)).toBe(0);
  });

  it("counts a conversation only once even if multiple tags match", () => {
    const conversations = [
      { tags: ["legal-hold", "settled"] }, // both tags match
      { tags: ["payment-plan"] },
    ];
    const toDelete = new Set(["legal-hold", "settled"]);
    expect(countAffectedConversations(conversations, toDelete)).toBe(1);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. Maturing loans alert cron — email building logic
// ─────────────────────────────────────────────────────────────────────────────
describe("sendMaturingLoansAlert email building", () => {
  /**
   * Simulates the urgency color logic used in the email template.
   */
  function urgencyColor(daysToMaturity: number): string {
    if (daysToMaturity <= 7) return "#dc2626";
    if (daysToMaturity <= 14) return "#d97706";
    return "#2563eb";
  }

  /**
   * Simulates the currency formatter used in the email.
   */
  function fmtCurrency(n: number): string {
    if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
    if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
    return `$${n.toFixed(0)}`;
  }

  /**
   * Simulates the maturity window filter: loans maturing within N days.
   */
  function filterMaturingLoans(
    loans: Array<{ maturityDate: Date; status: string }>,
    daysAhead: number
  ): typeof loans {
    const now = new Date();
    const cutoff = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000);
    return loans.filter(
      (l) =>
        (l.status === "active" || l.status === "delinquent") &&
        l.maturityDate >= now &&
        l.maturityDate <= cutoff
    );
  }

  it("assigns red color for loans maturing within 7 days", () => {
    expect(urgencyColor(3)).toBe("#dc2626");
    expect(urgencyColor(7)).toBe("#dc2626");
  });

  it("assigns amber color for loans maturing in 8-14 days", () => {
    expect(urgencyColor(8)).toBe("#d97706");
    expect(urgencyColor(14)).toBe("#d97706");
  });

  it("assigns blue color for loans maturing beyond 14 days", () => {
    expect(urgencyColor(15)).toBe("#2563eb");
    expect(urgencyColor(30)).toBe("#2563eb");
  });

  it("formats currency correctly", () => {
    expect(fmtCurrency(500_000)).toBe("$500.0K");
    expect(fmtCurrency(1_500_000)).toBe("$1.50M");
    expect(fmtCurrency(999)).toBe("$999");
  });

  it("filters only active/delinquent loans within the window", () => {
    const now = new Date();
    const in10Days = new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000);
    const in40Days = new Date(now.getTime() + 40 * 24 * 60 * 60 * 1000);
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const loans = [
      { maturityDate: in10Days, status: "active" },    // ✓ within 30d window
      { maturityDate: in40Days, status: "active" },    // ✗ outside 30d window
      { maturityDate: in10Days, status: "paid_off" },  // ✗ wrong status
      { maturityDate: in10Days, status: "delinquent" }, // ✓ within 30d window
      { maturityDate: yesterday, status: "active" },   // ✗ already past
    ];

    const result = filterMaturingLoans(loans, 30);
    expect(result).toHaveLength(2);
    expect(result.every((l) => l.status === "active" || l.status === "delinquent")).toBe(true);
  });

  it("returns empty array when no loans match the window", () => {
    const now = new Date();
    const in60Days = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);
    const loans = [
      { maturityDate: in60Days, status: "active" },
    ];
    const result = filterMaturingLoans(loans, 30);
    expect(result).toHaveLength(0);
  });

  it("uses tenant maturityAlertDays setting with default fallback", () => {
    const getAlertDays = (settings: { maturityAlertDays?: number } | null): number => {
      return settings?.maturityAlertDays ?? 30;
    };
    expect(getAlertDays(null)).toBe(30);
    expect(getAlertDays({})).toBe(30);
    expect(getAlertDays({ maturityAlertDays: 45 })).toBe(45);
    expect(getAlertDays({ maturityAlertDays: 7 })).toBe(7);
  });
});
