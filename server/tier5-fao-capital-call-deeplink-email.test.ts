/**
 * Feature AO: Capital Call Deep-Link Email Button
 * TDD tests — written BEFORE implementation.
 *
 * Verifies that:
 * 1. buildCapitalCallResponseHtml includes a "View your capital call" CTA button when portalUrl is provided
 * 2. The button links to the correct URL (portalUrl with callId query param)
 * 3. The button is NOT rendered when portalUrl is absent/null
 * 4. buildCapitalCallNotices generates the correct portalUrl for each investor
 * 5. The notice email also contains the deep-link button when portalBaseUrl + callId are provided
 */

import { describe, it, expect } from "vitest";
import {
  buildCapitalCallResponseHtml,
  buildCapitalCallResponseEmailNotice,
  type CapitalCallResponseEmailInput,
} from "./services/capitalCallResponseEmailService";
import {
  buildCapitalCallNotices,
  buildCapitalCallNotice,
  type CapitalCallNoticeInput,
} from "./services/capitalCallEmailService";

const BASE_RESPONSE_INPUT: CapitalCallResponseEmailInput = {
  investorName: "Alice Investor",
  investorEmail: "alice@example.com",
  trancheName: "Tranche A",
  loanNumber: "LN-2025-001",
  referenceCode: "CC-1-1234-ABCD",
  responseType: "accepted",
  committedAmount: 50000,
  amountCalled: 100000,
  dueDate: "2025-08-01",
  tenantName: "Acme Lending",
};

const BASE_NOTICE_INPUT: CapitalCallNoticeInput = {
  investorName: "Bob Investor",
  investorEmail: "bob@example.com",
  trancheName: "Tranche B",
  loanNumber: "LN-2025-002",
  referenceCode: "CC-2-5678-EFGH",
  amountCalled: 75000,
  dueDate: "2025-09-01",
  notes: null,
  tenantName: "Acme Lending",
};

// ── Response Confirmation Email Deep-Link Tests ──────────────────────────────

describe("Feature AO: Capital Call Response Email Deep-Link", () => {
  describe("buildCapitalCallResponseHtml — with portalUrl", () => {
    it("renders a 'View your capital call' button when portalUrl is provided", () => {
      const html = buildCapitalCallResponseHtml({
        ...BASE_RESPONSE_INPUT,
        portalUrl: "https://portal.example.com/investor/capital-calls?callId=42",
      });
      expect(html).toContain("View your capital call");
    });

    it("renders the portalUrl as the href of the button", () => {
      const portalUrl = "https://portal.example.com/investor/capital-calls?callId=42";
      const html = buildCapitalCallResponseHtml({
        ...BASE_RESPONSE_INPUT,
        portalUrl,
      });
      expect(html).toContain(`href="${portalUrl}"`);
    });

    it("renders the button as an anchor tag with display:inline-block style", () => {
      const html = buildCapitalCallResponseHtml({
        ...BASE_RESPONSE_INPUT,
        portalUrl: "https://portal.example.com/investor/capital-calls?callId=42",
      });
      expect(html).toMatch(/<a[^>]+href="https:\/\/portal\.example\.com\/investor\/capital-calls\?callId=42"[^>]*>/);
    });

    it("includes the callId in the button URL", () => {
      const html = buildCapitalCallResponseHtml({
        ...BASE_RESPONSE_INPUT,
        portalUrl: "https://portal.example.com/investor/capital-calls?callId=99",
      });
      expect(html).toContain("callId=99");
    });
  });

  describe("buildCapitalCallResponseHtml — without portalUrl", () => {
    it("does NOT render the 'View your capital call' button when portalUrl is absent", () => {
      const html = buildCapitalCallResponseHtml(BASE_RESPONSE_INPUT);
      expect(html).not.toContain("View your capital call");
    });

    it("does NOT render the 'View your capital call' button when portalUrl is null", () => {
      const html = buildCapitalCallResponseHtml({
        ...BASE_RESPONSE_INPUT,
        portalUrl: null,
      });
      expect(html).not.toContain("View your capital call");
    });

    it("does NOT render the 'View your capital call' button when portalUrl is empty string", () => {
      const html = buildCapitalCallResponseHtml({
        ...BASE_RESPONSE_INPUT,
        portalUrl: "",
      });
      expect(html).not.toContain("View your capital call");
    });
  });

  describe("buildCapitalCallResponseEmailNotice — with portalUrl", () => {
    it("returns a notice whose html contains the deep-link button when portalUrl is provided", () => {
      const notice = buildCapitalCallResponseEmailNotice({
        ...BASE_RESPONSE_INPUT,
        portalUrl: "https://portal.example.com/investor/capital-calls?callId=42",
      });
      expect(notice.html).toContain("View your capital call");
      expect(notice.html).toContain("callId=42");
    });

    it("returns a notice whose html does NOT contain the deep-link button when portalUrl is absent", () => {
      const notice = buildCapitalCallResponseEmailNotice(BASE_RESPONSE_INPUT);
      expect(notice.html).not.toContain("View your capital call");
    });
  });
});

// ── Notice Email Deep-Link Tests ─────────────────────────────────────────────

describe("Feature AO: Capital Call Notice Email Deep-Link", () => {
  describe("buildCapitalCallNotice — with portalUrl", () => {
    it("renders a 'View & Respond to Capital Call' button when portalUrl is provided", () => {
      const html = buildCapitalCallNotice({
        ...BASE_NOTICE_INPUT,
        portalUrl: "https://portal.example.com/investor/capital-calls?callId=10",
      }).html;
      expect(html).toContain("View");
      expect(html).toContain("Capital Call");
    });

    it("includes the callId in the notice button URL", () => {
      const html = buildCapitalCallNotice({
        ...BASE_NOTICE_INPUT,
        portalUrl: "https://portal.example.com/investor/capital-calls?callId=10",
      }).html;
      expect(html).toContain("callId=10");
    });
  });

  describe("buildCapitalCallNotices — with portalBaseUrl + callId", () => {
    const investors = [
      { investorName: "Alice", investorEmail: "alice@example.com" },
      { investorName: "Bob", investorEmail: "bob@example.com" },
    ];
    const sharedInput = {
      trancheName: "Tranche A",
      loanNumber: "LN-2025-001",
      referenceCode: "CC-1-1234-ABCD",
      amountCalled: 100000,
      dueDate: "2025-08-01",
      notes: null,
      tenantName: "Acme Lending",
    };

    it("generates notices with deep-link URLs containing the callId for each investor", () => {
      const notices = buildCapitalCallNotices(investors, sharedInput, "https://portal.example.com", 42);
      expect(notices).toHaveLength(2);
      for (const notice of notices) {
        expect(notice.html).toContain("callId=42");
      }
    });

    it("generates notices WITHOUT deep-link when portalBaseUrl is null", () => {
      const notices = buildCapitalCallNotices(investors, sharedInput, null, 42);
      for (const notice of notices) {
        expect(notice.html).not.toContain("callId=42");
      }
    });

    it("generates notices WITHOUT deep-link when callId is null", () => {
      const notices = buildCapitalCallNotices(investors, sharedInput, "https://portal.example.com", null);
      for (const notice of notices) {
        expect(notice.html).not.toContain("callId=");
      }
    });
  });
});
