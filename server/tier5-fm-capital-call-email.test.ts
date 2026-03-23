/**
 * Tier 5 — Feature M: Capital Call Email Notifications
 * TDD tests for capitalCallEmailService
 */
import { describe, it, expect } from "vitest";
import {
  buildCapitalCallNotice,
  buildCapitalCallNotices,
  type CapitalCallNoticeInput,
} from "./services/capitalCallEmailService";

const BASE: CapitalCallNoticeInput = {
  investorName: "Alice Nguyen",
  investorEmail: "alice@example.com",
  trancheName: "A-Piece",
  loanNumber: "LN-2025-001",
  referenceCode: "CC-42-ABC123-XY99",
  amountCalled: 250000,
  dueDate: "2025-04-30",
  notes: null,
  tenantName: "Acme Lending",
};

describe("buildCapitalCallNotice", () => {
  it("returns correct to address", () => {
    const notice = buildCapitalCallNotice(BASE);
    expect(notice.to).toBe("alice@example.com");
  });

  it("subject includes reference code", () => {
    const notice = buildCapitalCallNotice(BASE);
    expect(notice.subject).toContain("CC-42-ABC123-XY99");
  });

  it("subject includes loan number", () => {
    const notice = buildCapitalCallNotice(BASE);
    expect(notice.subject).toContain("LN-2025-001");
  });

  it("subject includes tranche name", () => {
    const notice = buildCapitalCallNotice(BASE);
    expect(notice.subject).toContain("A-Piece");
  });

  it("html contains investor name", () => {
    const notice = buildCapitalCallNotice(BASE);
    expect(notice.html).toContain("Alice Nguyen");
  });

  it("html contains reference code", () => {
    const notice = buildCapitalCallNotice(BASE);
    expect(notice.html).toContain("CC-42-ABC123-XY99");
  });

  it("html contains formatted amount", () => {
    const notice = buildCapitalCallNotice(BASE);
    expect(notice.html).toContain("250,000.00");
  });

  it("html contains due date", () => {
    const notice = buildCapitalCallNotice(BASE);
    expect(notice.html).toContain("2025-04-30");
  });

  it("html contains tenant name", () => {
    const notice = buildCapitalCallNotice(BASE);
    expect(notice.html).toContain("Acme Lending");
  });

  it("html contains tranche name", () => {
    const notice = buildCapitalCallNotice(BASE);
    expect(notice.html).toContain("A-Piece");
  });

  it("html contains loan number", () => {
    const notice = buildCapitalCallNotice(BASE);
    expect(notice.html).toContain("LN-2025-001");
  });

  it("html does NOT include notes section when notes is null", () => {
    const notice = buildCapitalCallNotice(BASE);
    expect(notice.html).not.toContain("Note from lender");
  });

  it("html includes notes section when notes provided", () => {
    const notice = buildCapitalCallNotice({ ...BASE, notes: "Please wire by end of month." });
    expect(notice.html).toContain("Note from lender");
    expect(notice.html).toContain("Please wire by end of month.");
  });

  it("html is valid HTML string (contains doctype)", () => {
    const notice = buildCapitalCallNotice(BASE);
    expect(notice.html.toLowerCase()).toContain("<!doctype html>");
  });

  it("formats large amounts with commas", () => {
    const notice = buildCapitalCallNotice({ ...BASE, amountCalled: 1500000 });
    expect(notice.html).toContain("1,500,000.00");
  });

  it("formats small amounts correctly", () => {
    const notice = buildCapitalCallNotice({ ...BASE, amountCalled: 500.5 });
    expect(notice.html).toContain("500.50");
  });
});

describe("buildCapitalCallNotices", () => {
  const investors = [
    { investorName: "Alice Nguyen", investorEmail: "alice@example.com" },
    { investorName: "Bob Smith", investorEmail: "bob@example.com" },
    { investorName: "Carol Jones", investorEmail: null }, // no email — should be skipped
  ];

  const shared = {
    trancheName: "A-Piece",
    loanNumber: "LN-2025-001",
    referenceCode: "CC-42-ABC123-XY99",
    amountCalled: 250000,
    dueDate: "2025-04-30",
    notes: null,
    tenantName: "Acme Lending",
  };

  it("returns one notice per investor with a valid email", () => {
    const notices = buildCapitalCallNotices(investors, shared);
    expect(notices).toHaveLength(2);
  });

  it("skips investors with null email", () => {
    const notices = buildCapitalCallNotices(investors, shared);
    const tos = notices.map(n => n.to);
    expect(tos).not.toContain(null);
    expect(tos).not.toContain(undefined);
  });

  it("each notice has the correct recipient", () => {
    const notices = buildCapitalCallNotices(investors, shared);
    expect(notices[0].to).toBe("alice@example.com");
    expect(notices[1].to).toBe("bob@example.com");
  });

  it("each notice html contains the correct investor name", () => {
    const notices = buildCapitalCallNotices(investors, shared);
    expect(notices[0].html).toContain("Alice Nguyen");
    expect(notices[1].html).toContain("Bob Smith");
  });

  it("returns empty array when all investors have no email", () => {
    const noEmail = [
      { investorName: "Ghost", investorEmail: null },
    ];
    const notices = buildCapitalCallNotices(noEmail, shared);
    expect(notices).toHaveLength(0);
  });

  it("returns empty array for empty investor list", () => {
    const notices = buildCapitalCallNotices([], shared);
    expect(notices).toHaveLength(0);
  });
});
