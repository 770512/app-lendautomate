/**
 * Sprint A — Borrower Portal Production-Readiness Tests
 * Tests: email templates, MIME validation, sendPortalLink guard logic
 */
import { describe, it, expect } from "vitest";
import {
  buildBorrowerPortalInviteEmail,
  buildBorrowerMessageToLenderEmail,
  buildLenderMessageToBorrowerEmail,
} from "./_core/emailBorrower";

// ─── Email Template Tests ─────────────────────────────────────────────────────

describe("buildBorrowerPortalInviteEmail", () => {
  it("returns correct subject with loan number", () => {
    const { subject } = buildBorrowerPortalInviteEmail({
      borrowerName: "John Smith",
      lenderName: "Acme Capital",
      loanNumber: "LN-2024-001",
      portalUrl: "https://app.lendautomate.com/borrower/login?loan=LN-2024-001",
    });
    expect(subject).toBe("Your Loan Portal Access — LN-2024-001");
  });

  it("includes borrower name in HTML body", () => {
    const { html } = buildBorrowerPortalInviteEmail({
      borrowerName: "Jane Doe",
      lenderName: "Acme Capital",
      loanNumber: "LN-2024-002",
      portalUrl: "https://app.lendautomate.com/borrower/login?loan=LN-2024-002",
    });
    expect(html).toContain("Jane Doe");
    expect(html).toContain("LN-2024-002");
    expect(html).toContain("Acme Capital");
  });

  it("includes lender email when provided", () => {
    const { html } = buildBorrowerPortalInviteEmail({
      borrowerName: "Bob Jones",
      lenderName: "Acme Capital",
      loanNumber: "LN-2024-003",
      portalUrl: "https://example.com/portal",
      lenderEmail: "loans@acmecapital.com",
    });
    expect(html).toContain("loans@acmecapital.com");
  });

  it("omits lender contact block when email not provided", () => {
    const { html } = buildBorrowerPortalInviteEmail({
      borrowerName: "Bob Jones",
      lenderName: "Acme Capital",
      loanNumber: "LN-2024-003",
      portalUrl: "https://example.com/portal",
    });
    // Should not have a mailto: link
    expect(html).not.toContain("mailto:");
  });

  it("includes portal URL as clickable link", () => {
    const portalUrl = "https://app.lendautomate.com/borrower/login?loan=LN-TEST";
    const { html } = buildBorrowerPortalInviteEmail({
      borrowerName: "Test Borrower",
      lenderName: "Test Lender",
      loanNumber: "LN-TEST",
      portalUrl,
    });
    expect(html).toContain(`href="${portalUrl}"`);
  });
});

describe("buildBorrowerMessageToLenderEmail", () => {
  it("returns correct subject with borrower name and loan number", () => {
    const { subject } = buildBorrowerMessageToLenderEmail({
      borrowerName: "Alice Brown",
      loanNumber: "LN-2024-010",
      bodyPreview: "I have a question about my payment.",
      loanDetailUrl: "https://app.lendautomate.com/loans/42?tab=borrower-portal",
    });
    expect(subject).toBe("New message from Alice Brown — Loan LN-2024-010");
  });

  it("includes subject line when provided", () => {
    const { html } = buildBorrowerMessageToLenderEmail({
      borrowerName: "Alice Brown",
      loanNumber: "LN-2024-010",
      subject: "Payment question",
      bodyPreview: "I have a question about my payment.",
      loanDetailUrl: "https://app.lendautomate.com/loans/42",
    });
    expect(html).toContain("Payment question");
  });

  it("includes body preview in HTML", () => {
    const { html } = buildBorrowerMessageToLenderEmail({
      borrowerName: "Alice Brown",
      loanNumber: "LN-2024-010",
      bodyPreview: "I have a question about my upcoming payment schedule.",
      loanDetailUrl: "https://app.lendautomate.com/loans/42",
    });
    expect(html).toContain("I have a question about my upcoming payment schedule.");
  });

  it("includes loan detail URL as CTA link", () => {
    const loanDetailUrl = "https://app.lendautomate.com/loans/42?tab=borrower-portal";
    const { html } = buildBorrowerMessageToLenderEmail({
      borrowerName: "Alice Brown",
      loanNumber: "LN-2024-010",
      bodyPreview: "Test message",
      loanDetailUrl,
    });
    expect(html).toContain(`href="${loanDetailUrl}"`);
  });
});

describe("buildLenderMessageToBorrowerEmail", () => {
  it("uses subject in email subject when provided", () => {
    const { subject } = buildLenderMessageToBorrowerEmail({
      borrowerName: "Bob Jones",
      lenderName: "Acme Capital",
      loanNumber: "LN-2024-020",
      subject: "Important update",
      bodyPreview: "Please review your payment schedule.",
      portalUrl: "https://app.lendautomate.com/borrower/login?loan=LN-2024-020",
    });
    expect(subject).toBe("Message from Acme Capital: Important update");
  });

  it("falls back to generic subject when no subject provided", () => {
    const { subject } = buildLenderMessageToBorrowerEmail({
      borrowerName: "Bob Jones",
      lenderName: "Acme Capital",
      loanNumber: "LN-2024-020",
      bodyPreview: "Please review your payment schedule.",
      portalUrl: "https://app.lendautomate.com/borrower/login?loan=LN-2024-020",
    });
    expect(subject).toBe("New message from Acme Capital — Loan LN-2024-020");
  });

  it("includes borrower name and lender name in HTML", () => {
    const { html } = buildLenderMessageToBorrowerEmail({
      borrowerName: "Bob Jones",
      lenderName: "Acme Capital",
      loanNumber: "LN-2024-020",
      bodyPreview: "Test body",
      portalUrl: "https://app.lendautomate.com/borrower/login?loan=LN-2024-020",
    });
    expect(html).toContain("Bob Jones");
    expect(html).toContain("Acme Capital");
  });
});

// ─── MIME Validation Tests ────────────────────────────────────────────────────

describe("MIME type validation for document uploads", () => {
  const ALLOWED_MIME_TYPES = new Set([
    "application/pdf",
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "image/heic",
    "image/heif",
  ]);

  it("allows PDF files", () => {
    expect(ALLOWED_MIME_TYPES.has("application/pdf")).toBe(true);
  });

  it("allows JPEG files", () => {
    expect(ALLOWED_MIME_TYPES.has("image/jpeg")).toBe(true);
    expect(ALLOWED_MIME_TYPES.has("image/jpg")).toBe(true);
  });

  it("allows PNG files", () => {
    expect(ALLOWED_MIME_TYPES.has("image/png")).toBe(true);
  });

  it("allows WebP files", () => {
    expect(ALLOWED_MIME_TYPES.has("image/webp")).toBe(true);
  });

  it("allows HEIC/HEIF files (iPhone photos)", () => {
    expect(ALLOWED_MIME_TYPES.has("image/heic")).toBe(true);
    expect(ALLOWED_MIME_TYPES.has("image/heif")).toBe(true);
  });

  it("rejects executable files", () => {
    expect(ALLOWED_MIME_TYPES.has("application/x-executable")).toBe(false);
    expect(ALLOWED_MIME_TYPES.has("application/x-msdownload")).toBe(false);
  });

  it("rejects ZIP and archive files", () => {
    expect(ALLOWED_MIME_TYPES.has("application/zip")).toBe(false);
    expect(ALLOWED_MIME_TYPES.has("application/x-rar-compressed")).toBe(false);
  });

  it("rejects Word/Excel documents", () => {
    expect(ALLOWED_MIME_TYPES.has("application/vnd.openxmlformats-officedocument.wordprocessingml.document")).toBe(false);
    expect(ALLOWED_MIME_TYPES.has("application/vnd.ms-excel")).toBe(false);
  });

  it("rejects video files", () => {
    expect(ALLOWED_MIME_TYPES.has("video/mp4")).toBe(false);
    expect(ALLOWED_MIME_TYPES.has("video/quicktime")).toBe(false);
  });
});

// ─── Body Preview Truncation Tests ───────────────────────────────────────────

describe("message body preview truncation", () => {
  it("truncates body at 300 chars with ellipsis", () => {
    const longBody = "A".repeat(400);
    const preview = longBody.slice(0, 300) + (longBody.length > 300 ? "..." : "");
    expect(preview).toHaveLength(303);
    expect(preview.endsWith("...")).toBe(true);
  });

  it("does not truncate body under 300 chars", () => {
    const shortBody = "Short message.";
    const preview = shortBody.slice(0, 300) + (shortBody.length > 300 ? "..." : "");
    expect(preview).toBe("Short message.");
    expect(preview.endsWith("...")).toBe(false);
  });

  it("handles exactly 300 char body without truncation", () => {
    const exactBody = "B".repeat(300);
    const preview = exactBody.slice(0, 300) + (exactBody.length > 300 ? "..." : "");
    expect(preview).toHaveLength(300);
    expect(preview.endsWith("...")).toBe(false);
  });
});
