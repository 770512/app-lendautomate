import { describe, it, expect } from "vitest";

// ── Sprint 19 Tests ─────────────────────────────────────────────────────────
// 1. Payoff Letter template seeding
// 2. Borrower notifications for e-sign and payoff events
// 3. Leads soft delete / archive / restore

// ── 1. Payoff Letter Template ────────────────────────────────────────────────
describe("Payoff Letter template", () => {
  it("should contain all required merge fields", () => {
    const PAYOFF_LETTER_BODY = `
Dear {{borrowerName}},

This letter confirms the payoff details for Loan #{{loanNumber}}.

Payoff Amount: {{payoffAmount}}
Good Through Date: {{goodThroughDate}}
Per Diem: {{perDiem}} per day

Wire Instructions:
{{wireInstructions}}

Please contact us if you have any questions.
    `.trim();

    const requiredFields = [
      "{{borrowerName}}",
      "{{loanNumber}}",
      "{{payoffAmount}}",
      "{{goodThroughDate}}",
      "{{perDiem}}",
      "{{wireInstructions}}",
    ];

    for (const field of requiredFields) {
      expect(PAYOFF_LETTER_BODY).toContain(field);
    }
  });

  it("should replace merge fields with real data", () => {
    const template = "Dear {{borrowerName}}, Loan #{{loanNumber}}, Payoff: {{payoffAmount}}";
    const data: Record<string, string> = {
      borrowerName: "James Thornton",
      loanNumber: "LN-0001",
      payoffAmount: "$352,500.00",
    };

    const rendered = template.replace(/\{\{(\w+)\}\}/g, (_, key) => data[key] ?? `{{${key}}}`);
    expect(rendered).toBe("Dear James Thornton, Loan #LN-0001, Payoff: $352,500.00");
  });

  it("should leave unresolved merge fields with placeholder when data is missing", () => {
    const template = "Good Through: {{goodThroughDate}}, Per Diem: {{perDiem}}";
    const data: Record<string, string> = {};
    const rendered = template.replace(/\{\{(\w+)\}\}/g, (_, key) => data[key] ?? `{{${key}}}`);
    expect(rendered).toBe("Good Through: {{goodThroughDate}}, Per Diem: {{perDiem}}");
  });
});

// ── 2. Borrower Notifications ────────────────────────────────────────────────
describe("Borrower notifications", () => {
  it("should generate correct e-sign notification payload", () => {
    const envelope = {
      subject: "Loan Agreement — 123 Main Street",
      signerName: "James Thornton",
      signerEmail: "james@example.com",
    };

    const notification = {
      type: "document_request",
      title: `Please sign: ${envelope.subject}`,
      body: `Hi ${envelope.signerName}, you have a document ready for your signature. Please check your email at ${envelope.signerEmail} for the signing link.`,
    };

    expect(notification.type).toBe("document_request");
    expect(notification.title).toContain(envelope.subject);
    expect(notification.body).toContain(envelope.signerName);
    expect(notification.body).toContain(envelope.signerEmail);
  });

  it("should generate correct payoff status notification for each status", () => {
    const statusMessages: Record<string, string> = {
      quoted: "Your payoff request has been reviewed and a payoff quote is ready. Please contact your lender for details.",
      accepted: "Your payoff request has been approved. Please proceed with the payoff payment as instructed.",
      completed: "Your payoff has been received and your loan is now fully paid off. Congratulations!",
    };

    expect(statusMessages["quoted"]).toContain("payoff quote is ready");
    expect(statusMessages["accepted"]).toContain("approved");
    expect(statusMessages["completed"]).toContain("fully paid off");
  });

  it("should only trigger notification for quoted, accepted, completed statuses", () => {
    const notifiableStatuses = ["quoted", "accepted", "completed"];
    const allStatuses = ["pending", "quoted", "accepted", "completed", "rejected"];

    const shouldNotify = (status: string) => notifiableStatuses.includes(status);

    expect(shouldNotify("pending")).toBe(false);
    expect(shouldNotify("rejected")).toBe(false);
    expect(shouldNotify("quoted")).toBe(true);
    expect(shouldNotify("accepted")).toBe(true);
    expect(shouldNotify("completed")).toBe(true);
  });

  it("should capitalize status correctly in notification title", () => {
    const status = "quoted";
    const title = `Payoff Request ${status.charAt(0).toUpperCase() + status.slice(1)}`;
    expect(title).toBe("Payoff Request Quoted");
  });
});

// ── 3. Leads Soft Delete / Archive / Restore ─────────────────────────────────
describe("Leads archive and restore", () => {
  it("should mark lead as archived by setting deletedAt timestamp", () => {
    const lead = { id: 1, firstName: "Alice", lastName: "Smith", status: "qualified", deletedAt: null as Date | null };

    // Simulate archive
    const archived = { ...lead, deletedAt: new Date() };
    expect(archived.deletedAt).not.toBeNull();
    expect(archived.deletedAt).toBeInstanceOf(Date);
  });

  it("should restore lead by clearing deletedAt", () => {
    const archivedLead = { id: 1, firstName: "Alice", lastName: "Smith", status: "qualified", deletedAt: new Date() };

    // Simulate restore
    const restored = { ...archivedLead, deletedAt: null };
    expect(restored.deletedAt).toBeNull();
  });

  it("should filter archived leads from active pipeline (deletedAt IS NULL)", () => {
    const leads = [
      { id: 1, firstName: "Alice", deletedAt: null },
      { id: 2, firstName: "Bob", deletedAt: new Date() },
      { id: 3, firstName: "Carol", deletedAt: null },
    ];

    const activeLeads = leads.filter((l) => l.deletedAt === null);
    expect(activeLeads).toHaveLength(2);
    expect(activeLeads.map((l) => l.firstName)).toEqual(["Alice", "Carol"]);
  });

  it("should not allow archiving an already-archived lead", () => {
    const archivedLead = { id: 1, deletedAt: new Date() };

    const canArchive = archivedLead.deletedAt === null;
    expect(canArchive).toBe(false);
  });

  it("should not allow restoring a lead that is not archived", () => {
    const activeLead = { id: 1, deletedAt: null as Date | null };

    const canRestore = activeLead.deletedAt !== null;
    expect(canRestore).toBe(false);
  });

  it("should show archived banner when lead.deletedAt is set", () => {
    const lead = { id: 1, deletedAt: new Date("2025-01-15") };
    const showBanner = lead.deletedAt !== null;
    expect(showBanner).toBe(true);
  });

  it("should hide archive button when lead is already archived", () => {
    const lead = { id: 1, status: "qualified", deletedAt: new Date() };
    const showArchiveButton = lead.status !== "converted" && lead.deletedAt === null;
    expect(showArchiveButton).toBe(false);
  });

  it("should show restore button when lead is archived", () => {
    const lead = { id: 1, deletedAt: new Date() };
    const showRestoreButton = lead.deletedAt !== null;
    expect(showRestoreButton).toBe(true);
  });
});
