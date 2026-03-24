/**
 * Feature AC: Capital Call Bulk Reminder
 * TDD — write failing tests first, then implement.
 *
 * Tests cover:
 *  1. buildBulkReminderNotices — builds notices only for investors who have NOT responded
 *  2. buildBulkReminderNotices — skips investors with no email
 *  3. buildBulkReminderNotices — returns empty array when all investors have responded
 *  4. buildBulkReminderNotices — includes "Reminder" in subject line
 *  5. buildBulkReminderNotices — deep-link included when portalBaseUrl + callId provided
 *  6. buildBulkReminderNotices — deep-link absent when portalBaseUrl not provided
 *  7. buildBulkReminderNotices — html contains investor name
 *  8. buildBulkReminderNotices — html contains reference code
 *  9. buildBulkReminderNotices — html contains amount called formatted with commas
 * 10. buildBulkReminderNotices — html contains due date
 * 11. buildBulkReminderNotices — html contains tenant name
 * 12. buildBulkReminderNotices — handles partial responders (some responded, some not)
 * 13. buildBulkReminderNotices — investor with null email is skipped even if not responded
 * 14. buildBulkReminderNotices — returns correct count when multiple non-responders
 * 15. buildBulkReminderNotices — each notice has unique recipient
 * 16. buildBulkReminderNotices — html is valid HTML string (contains doctype)
 * 17. buildBulkReminderNotices — notes section included when notes provided
 * 18. buildBulkReminderNotices — notes section absent when notes is null
 * 19. buildBulkReminderNotices — respondedInvestorIds set is used to filter
 * 20. buildBulkReminderNotices — empty investor list returns empty array
 */

import { describe, it, expect } from "vitest";
import {
  buildBulkReminderNotices,
  type BulkReminderInput,
} from "./services/capitalCallBulkReminderService";

const BASE_SHARED: Omit<BulkReminderInput["shared"], never> = {
  trancheName: "A-Piece Tranche",
  loanNumber: "LN-2025-001",
  referenceCode: "CC-1-ABC123",
  amountCalled: 500000,
  dueDate: "2025-12-31",
  notes: null,
  tenantName: "Acme Lending",
};

const INVESTORS: BulkReminderInput["investors"] = [
  { id: 1, investorName: "Alice Smith", investorEmail: "alice@example.com" },
  { id: 2, investorName: "Bob Jones", investorEmail: "bob@example.com" },
  { id: 3, investorName: "Carol White", investorEmail: "carol@example.com" },
];

describe("buildBulkReminderNotices", () => {
  it("builds notices only for investors who have NOT responded", () => {
    const notices = buildBulkReminderNotices({
      investors: INVESTORS,
      respondedInvestorIds: new Set([1]),
      shared: BASE_SHARED,
    });
    expect(notices).toHaveLength(2);
    expect(notices.map(n => n.to)).toContain("bob@example.com");
    expect(notices.map(n => n.to)).toContain("carol@example.com");
    expect(notices.map(n => n.to)).not.toContain("alice@example.com");
  });

  it("skips investors with no email", () => {
    const investors = [
      { id: 1, investorName: "Alice", investorEmail: null },
      { id: 2, investorName: "Bob", investorEmail: "bob@example.com" },
    ];
    const notices = buildBulkReminderNotices({
      investors,
      respondedInvestorIds: new Set(),
      shared: BASE_SHARED,
    });
    expect(notices).toHaveLength(1);
    expect(notices[0]!.to).toBe("bob@example.com");
  });

  it("returns empty array when all investors have responded", () => {
    const notices = buildBulkReminderNotices({
      investors: INVESTORS,
      respondedInvestorIds: new Set([1, 2, 3]),
      shared: BASE_SHARED,
    });
    expect(notices).toHaveLength(0);
  });

  it("includes 'Reminder' in the subject line", () => {
    const notices = buildBulkReminderNotices({
      investors: INVESTORS,
      respondedInvestorIds: new Set(),
      shared: BASE_SHARED,
    });
    for (const notice of notices) {
      expect(notice.subject.toLowerCase()).toContain("reminder");
    }
  });

  it("includes deep-link when portalBaseUrl and callId are provided", () => {
    const notices = buildBulkReminderNotices({
      investors: INVESTORS,
      respondedInvestorIds: new Set(),
      shared: BASE_SHARED,
      portalBaseUrl: "https://app.example.com",
      callId: 42,
    });
    for (const notice of notices) {
      expect(notice.html).toContain("https://app.example.com");
      expect(notice.html).toContain("callId=42");
    }
  });

  it("omits deep-link when portalBaseUrl is not provided", () => {
    const notices = buildBulkReminderNotices({
      investors: INVESTORS,
      respondedInvestorIds: new Set(),
      shared: BASE_SHARED,
    });
    for (const notice of notices) {
      expect(notice.html).not.toContain("callId=");
    }
  });

  it("html contains investor name", () => {
    const notices = buildBulkReminderNotices({
      investors: [{ id: 1, investorName: "Alice Smith", investorEmail: "alice@example.com" }],
      respondedInvestorIds: new Set(),
      shared: BASE_SHARED,
    });
    expect(notices[0]!.html).toContain("Alice Smith");
  });

  it("html contains reference code", () => {
    const notices = buildBulkReminderNotices({
      investors: INVESTORS,
      respondedInvestorIds: new Set(),
      shared: BASE_SHARED,
    });
    for (const notice of notices) {
      expect(notice.html).toContain("CC-1-ABC123");
    }
  });

  it("html contains amount called formatted with commas", () => {
    const notices = buildBulkReminderNotices({
      investors: INVESTORS,
      respondedInvestorIds: new Set(),
      shared: { ...BASE_SHARED, amountCalled: 1500000 },
    });
    for (const notice of notices) {
      expect(notice.html).toMatch(/1[,.]500[,.]000/);
    }
  });

  it("html contains due date", () => {
    const notices = buildBulkReminderNotices({
      investors: INVESTORS,
      respondedInvestorIds: new Set(),
      shared: BASE_SHARED,
    });
    for (const notice of notices) {
      expect(notice.html).toContain("2025-12-31");
    }
  });

  it("html contains tenant name", () => {
    const notices = buildBulkReminderNotices({
      investors: INVESTORS,
      respondedInvestorIds: new Set(),
      shared: BASE_SHARED,
    });
    for (const notice of notices) {
      expect(notice.html).toContain("Acme Lending");
    }
  });

  it("handles partial responders — some responded, some not", () => {
    const notices = buildBulkReminderNotices({
      investors: INVESTORS,
      respondedInvestorIds: new Set([2]),
      shared: BASE_SHARED,
    });
    expect(notices).toHaveLength(2);
    const tos = notices.map(n => n.to);
    expect(tos).toContain("alice@example.com");
    expect(tos).toContain("carol@example.com");
    expect(tos).not.toContain("bob@example.com");
  });

  it("investor with null email is skipped even if not responded", () => {
    const investors = [
      { id: 1, investorName: "Alice", investorEmail: null },
      { id: 2, investorName: "Bob", investorEmail: "bob@example.com" },
    ];
    const notices = buildBulkReminderNotices({
      investors,
      respondedInvestorIds: new Set(),
      shared: BASE_SHARED,
    });
    expect(notices).toHaveLength(1);
  });

  it("returns correct count when multiple non-responders", () => {
    const notices = buildBulkReminderNotices({
      investors: INVESTORS,
      respondedInvestorIds: new Set(),
      shared: BASE_SHARED,
    });
    expect(notices).toHaveLength(3);
  });

  it("each notice has unique recipient", () => {
    const notices = buildBulkReminderNotices({
      investors: INVESTORS,
      respondedInvestorIds: new Set(),
      shared: BASE_SHARED,
    });
    const tos = notices.map(n => n.to);
    expect(new Set(tos).size).toBe(tos.length);
  });

  it("html is valid HTML string (contains doctype)", () => {
    const notices = buildBulkReminderNotices({
      investors: INVESTORS,
      respondedInvestorIds: new Set(),
      shared: BASE_SHARED,
    });
    for (const notice of notices) {
      expect(notice.html.toLowerCase()).toContain("<!doctype html>");
    }
  });

  it("notes section included when notes provided", () => {
    const notices = buildBulkReminderNotices({
      investors: [{ id: 1, investorName: "Alice", investorEmail: "alice@example.com" }],
      respondedInvestorIds: new Set(),
      shared: { ...BASE_SHARED, notes: "Please respond urgently." },
    });
    expect(notices[0]!.html).toContain("Please respond urgently.");
  });

  it("notes section absent when notes is null", () => {
    const notices = buildBulkReminderNotices({
      investors: [{ id: 1, investorName: "Alice", investorEmail: "alice@example.com" }],
      respondedInvestorIds: new Set(),
      shared: { ...BASE_SHARED, notes: null },
    });
    expect(notices[0]!.html).not.toContain("Note from lender:");
  });

  it("respondedInvestorIds set is used to filter — investor id 3 responded", () => {
    const notices = buildBulkReminderNotices({
      investors: INVESTORS,
      respondedInvestorIds: new Set([3]),
      shared: BASE_SHARED,
    });
    const tos = notices.map(n => n.to);
    expect(tos).not.toContain("carol@example.com");
    expect(tos).toContain("alice@example.com");
    expect(tos).toContain("bob@example.com");
  });

  it("empty investor list returns empty array", () => {
    const notices = buildBulkReminderNotices({
      investors: [],
      respondedInvestorIds: new Set(),
      shared: BASE_SHARED,
    });
    expect(notices).toHaveLength(0);
  });
});
