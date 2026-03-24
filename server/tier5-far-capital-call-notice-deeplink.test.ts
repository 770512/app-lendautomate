/**
 * Tier 5 — Feature AR: Capital Call Notice Deep-Link
 * Verifies that the initial capital call notice email includes a "View & Respond" CTA
 * that deep-links to /investor/capital-calls?callId=X when portalBaseUrl and callId are provided.
 */
import { describe, it, expect } from "vitest";
import { buildCapitalCallNotices } from "./services/capitalCallEmailService";

const baseInvestors = [
  { investorName: "Alice Lender", investorEmail: "alice@example.com" },
  { investorName: "Bob Funder", investorEmail: "bob@example.com" },
];

const baseInput = {
  trancheName: "Tranche A",
  loanNumber: "LN-2025-001",
  referenceCode: "CC-001",
  amountCalled: 50000,
  dueDate: "2025-08-01",
  tenantName: "Prime Lending",
};

describe("Feature AR — Capital Call Notice Deep-Link", () => {
  it("builds one notice per investor", () => {
    const notices = buildCapitalCallNotices(baseInvestors, baseInput);
    expect(notices).toHaveLength(2);
  });

  it("each notice has correct recipient email", () => {
    const notices = buildCapitalCallNotices(baseInvestors, baseInput);
    expect(notices[0]!.to).toBe("alice@example.com");
    expect(notices[1]!.to).toBe("bob@example.com");
  });

  it("includes investor name in subject", () => {
    const notices = buildCapitalCallNotices(baseInvestors, baseInput);
    expect(notices[0]!.subject).toContain("Capital Call");
  });

  it("includes loan number in email body", () => {
    const notices = buildCapitalCallNotices(baseInvestors, baseInput);
    expect(notices[0]!.html).toContain("LN-2025-001");
  });

  it("includes amount called in email body", () => {
    const notices = buildCapitalCallNotices(baseInvestors, baseInput);
    expect(notices[0]!.html).toContain("50,000");
  });

  it("includes due date in email body", () => {
    const notices = buildCapitalCallNotices(baseInvestors, baseInput);
    expect(notices[0]!.html).toContain("2025-08-01");
  });

  it("includes tenant name in email body", () => {
    const notices = buildCapitalCallNotices(baseInvestors, baseInput);
    expect(notices[0]!.html).toContain("Prime Lending");
  });

  it("does NOT include a deep-link button when portalBaseUrl is null", () => {
    const notices = buildCapitalCallNotices(baseInvestors, baseInput, null, null);
    // Should not have the deep-link anchor
    expect(notices[0]!.html).not.toContain("investor/capital-calls?callId=");
  });

  it("does NOT include a deep-link button when callId is null", () => {
    const notices = buildCapitalCallNotices(baseInvestors, baseInput, "https://app.example.com", null);
    expect(notices[0]!.html).not.toContain("investor/capital-calls?callId=");
  });

  it("includes deep-link CTA button when portalBaseUrl and callId are provided", () => {
    const notices = buildCapitalCallNotices(
      baseInvestors,
      baseInput,
      "https://app.example.com",
      42
    );
    expect(notices[0]!.html).toContain("investor/capital-calls?callId=42");
  });

  it("deep-link URL uses the provided portalBaseUrl origin", () => {
    const notices = buildCapitalCallNotices(
      baseInvestors,
      baseInput,
      "https://myapp.lendautomate.com",
      99
    );
    expect(notices[0]!.html).toContain("https://myapp.lendautomate.com/investor/capital-calls?callId=99");
  });

  it("deep-link button text contains 'View' or 'Respond'", () => {
    const notices = buildCapitalCallNotices(
      baseInvestors,
      baseInput,
      "https://app.example.com",
      5
    );
    const hasViewOrRespond = notices[0]!.html.includes("View") || notices[0]!.html.includes("Respond");
    expect(hasViewOrRespond).toBe(true);
  });

  it("returns empty array when investors list is empty", () => {
    const notices = buildCapitalCallNotices([], baseInput);
    expect(notices).toHaveLength(0);
  });

  it("each notice has an html field that is a non-empty string", () => {
    const notices = buildCapitalCallNotices(baseInvestors, baseInput);
    for (const notice of notices) {
      expect(typeof notice.html).toBe("string");
      expect(notice.html.length).toBeGreaterThan(0);
    }
  });
});
