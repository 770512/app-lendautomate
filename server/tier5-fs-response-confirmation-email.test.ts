/**
 * Feature S: Investor Capital Call Response Confirmation Email
 * TDD tests for capitalCallResponseEmailService
 */
import { describe, it, expect } from "vitest";
import {
  buildCapitalCallResponseHtml,
  buildCapitalCallResponseEmailNotice,
  type CapitalCallResponseEmailInput,
} from "./services/capitalCallResponseEmailService";

const BASE: CapitalCallResponseEmailInput = {
  investorName: "Jane Smith",
  investorEmail: "jane@example.com",
  trancheName: "Tranche A",
  loanNumber: "LN-2024-001",
  referenceCode: "CC-2024-0042",
  responseType: "accepted",
  committedAmount: 250_000,
  amountCalled: 250_000,
  dueDate: "2024-08-15",
  tenantName: "Acme Lending",
};

describe("buildCapitalCallResponseHtml", () => {
  it("returns a valid HTML string with doctype", () => {
    const html = buildCapitalCallResponseHtml(BASE);
    expect(html).toContain("<!DOCTYPE html>");
  });

  it("includes the investor name", () => {
    const html = buildCapitalCallResponseHtml(BASE);
    expect(html).toContain("Jane Smith");
  });

  it("includes the reference code", () => {
    const html = buildCapitalCallResponseHtml(BASE);
    expect(html).toContain("CC-2024-0042");
  });

  it("includes the tranche name", () => {
    const html = buildCapitalCallResponseHtml(BASE);
    expect(html).toContain("Tranche A");
  });

  it("includes the loan number", () => {
    const html = buildCapitalCallResponseHtml(BASE);
    expect(html).toContain("LN-2024-001");
  });

  it("includes the tenant name", () => {
    const html = buildCapitalCallResponseHtml(BASE);
    expect(html).toContain("Acme Lending");
  });

  it("shows 'Accepted in Full' label for accepted response", () => {
    const html = buildCapitalCallResponseHtml({ ...BASE, responseType: "accepted" });
    expect(html).toContain("Accepted in Full");
  });

  it("shows 'Declined' label for declined response", () => {
    const html = buildCapitalCallResponseHtml({ ...BASE, responseType: "declined", committedAmount: null });
    expect(html).toContain("Declined");
  });

  it("shows 'Partially Accepted' label for partial response", () => {
    const html = buildCapitalCallResponseHtml({ ...BASE, responseType: "partial", committedAmount: 100_000 });
    expect(html).toContain("Partially Accepted");
  });

  it("includes committed amount row when committedAmount is provided", () => {
    const html = buildCapitalCallResponseHtml({ ...BASE, committedAmount: 250_000 });
    expect(html).toContain("Your Committed Amount");
    expect(html).toContain("250,000.00");
  });

  it("omits committed amount row when committedAmount is null", () => {
    const html = buildCapitalCallResponseHtml({ ...BASE, responseType: "declined", committedAmount: null });
    expect(html).not.toContain("Your Committed Amount");
  });

  it("formats large amounts with commas", () => {
    const html = buildCapitalCallResponseHtml({ ...BASE, amountCalled: 1_500_000, committedAmount: 1_500_000 });
    expect(html).toContain("1,500,000.00");
  });

  it("includes the due date", () => {
    const html = buildCapitalCallResponseHtml(BASE);
    expect(html).toContain("2024-08-15");
  });

  it("uses green color scheme for accepted response", () => {
    const html = buildCapitalCallResponseHtml({ ...BASE, responseType: "accepted" });
    expect(html).toContain("#166534"); // green text
  });

  it("uses red color scheme for declined response", () => {
    const html = buildCapitalCallResponseHtml({ ...BASE, responseType: "declined", committedAmount: null });
    expect(html).toContain("#991b1b"); // red text
  });

  it("uses amber color scheme for partial response", () => {
    const html = buildCapitalCallResponseHtml({ ...BASE, responseType: "partial", committedAmount: 100_000 });
    expect(html).toContain("#92400e"); // amber text
  });
});

describe("buildCapitalCallResponseEmailNotice", () => {
  it("sets the correct recipient email", () => {
    const notice = buildCapitalCallResponseEmailNotice(BASE);
    expect(notice.to).toBe("jane@example.com");
  });

  it("includes reference code in subject", () => {
    const notice = buildCapitalCallResponseEmailNotice(BASE);
    expect(notice.subject).toContain("CC-2024-0042");
  });

  it("includes tenant name in subject", () => {
    const notice = buildCapitalCallResponseEmailNotice(BASE);
    expect(notice.subject).toContain("Acme Lending");
  });

  it("includes 'Confirmed' in subject", () => {
    const notice = buildCapitalCallResponseEmailNotice(BASE);
    expect(notice.subject).toContain("Confirmed");
  });

  it("html field contains the full HTML", () => {
    const notice = buildCapitalCallResponseEmailNotice(BASE);
    expect(notice.html).toContain("<!DOCTYPE html>");
    expect(notice.html).toContain("Jane Smith");
  });

  it("returns correct notice for declined response", () => {
    const notice = buildCapitalCallResponseEmailNotice({
      ...BASE,
      responseType: "declined",
      committedAmount: null,
    });
    expect(notice.html).toContain("Declined");
    expect(notice.html).not.toContain("Your Committed Amount");
  });

  it("returns correct notice for partial response with amount", () => {
    const notice = buildCapitalCallResponseEmailNotice({
      ...BASE,
      responseType: "partial",
      committedAmount: 75_000,
    });
    expect(notice.html).toContain("Partially Accepted");
    expect(notice.html).toContain("75,000.00");
  });
});
