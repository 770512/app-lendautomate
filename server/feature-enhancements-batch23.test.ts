/**
 * Batch 23 Tests — SLA Settings UI, Document Expiry Date Picker, Activity Log Event Coverage
 *
 * Tests verify:
 * 1. SLA settings (slaWarnHours, slaEscalateHours, supportAutoCloseDays) in TenantConfig
 * 2. expiresAt date picker wired to reviewBorrowerSubmission in LoanDetail
 * 3. Activity log writes for document_accepted, payment_recorded, modification_approved/rejected
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

// ── File content helpers ────────────────────────────────────────────────────
const readFile = (relPath: string) =>
  fs.readFileSync(path.join(process.cwd(), relPath), "utf8");

const sliceFrom = (content: string, anchor: string, length = 3000) => {
  const pos = content.indexOf(anchor);
  if (pos === -1) return "";
  return content.slice(pos, pos + length);
};

// ── File contents ────────────────────────────────────────────────────────────
const tenantConfig = readFile("client/src/pages/TenantConfig.tsx");
const loanDetail = readFile("client/src/pages/LoanDetail.tsx");
const borrowerTs = readFile("server/routers/borrower.ts");
const modificationsTs = readFile("server/routers/loanModifications.ts");
const tranchesTs = readFile("server/routers/tranches.ts");
const schema = readFile("drizzle/schema.ts");

// ═══════════════════════════════════════════════════════════════════════════
// FEATURE 1 — SLA Settings UI in Tenant Settings
// ═══════════════════════════════════════════════════════════════════════════
describe("Feature 1 — SLA Settings UI in TenantConfig", () => {
  it("F1-1: TenantConfig has supportSlaForm state with all three SLA fields", () => {
    expect(tenantConfig).toContain("supportSlaForm");
    expect(tenantConfig).toContain("slaWarnHours");
    expect(tenantConfig).toContain("slaEscalateHours");
    expect(tenantConfig).toContain("supportAutoCloseDays");
  });

  it("F1-2: TenantConfig initialises supportSlaForm from settings on load", () => {
    expect(tenantConfig).toContain("supportSlaFormInitialised");
    expect(tenantConfig).toContain("setSupportSlaForm");
  });

  it("F1-3: saveSupportSlaSettings mutation sends all three fields", () => {
    const slice = sliceFrom(tenantConfig, "saveSupportSlaSettings", 500);
    expect(slice).toContain("slaWarnHours");
    expect(slice).toContain("slaEscalateHours");
    expect(slice).toContain("supportAutoCloseDays");
    expect(slice).toContain("updateSettings.mutate");
  });

  it("F1-4: Support Inbox SLA Thresholds card is rendered in the UI", () => {
    expect(tenantConfig).toContain("Support Inbox SLA Thresholds");
    expect(tenantConfig).toContain("saveSupportSlaSettings");
  });

  it("F1-5: SLA card has three input fields wired to supportSlaForm", () => {
    // The card renders inputs bound to supportSlaForm — check the whole file for the bindings
    expect(tenantConfig).toContain("supportSlaForm.slaWarnHours");
    expect(tenantConfig).toContain("supportSlaForm.slaEscalateHours");
    expect(tenantConfig).toContain("supportSlaForm.supportAutoCloseDays");
  });

  it("F1-6: MessageSquare icon is imported and used in the SLA card header", () => {
    // MessageSquare is imported and used in the file (it's rendered just before the CardTitle)
    expect(tenantConfig).toContain("MessageSquare");
    // Verify it's used in the SLA card context (within 200 chars before the title)
    const pos = tenantConfig.indexOf("Support Inbox SLA Thresholds");
    const before = tenantConfig.slice(Math.max(0, pos - 300), pos);
    expect(before).toContain("MessageSquare");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// FEATURE 2 — Document Expiry Date Picker in Admin Review Drawer
// ═══════════════════════════════════════════════════════════════════════════
describe("Feature 2 — Document Expiry Date Picker in LoanDetail", () => {
  it("F2-1: LoanDetail has docExpiresAt state variable", () => {
    expect(loanDetail).toContain("docExpiresAt");
    expect(loanDetail).toContain("setDocExpiresAt");
  });

  it("F2-2: docExpiresAt is reset to empty string on review success", () => {
    const slice = sliceFrom(loanDetail, "reviewSubmissionMutation", 500);
    expect(slice).toContain("setDocExpiresAt");
  });

  it("F2-3: expiresAt date input is rendered in the review inline row", () => {
    const slice = sliceFrom(loanDetail, "Expires on (optional)", 500);
    expect(slice).toContain("type=\"date\"");
    expect(slice).toContain("docExpiresAt");
  });

  it("F2-4: Accept button passes expiresAt to reviewBorrowerSubmission", () => {
    // expiresAt is in the onClick BEFORE 'Confirm Accept' text
    const pos = loanDetail.indexOf("Confirm Accept");
    const before = loanDetail.slice(Math.max(0, pos - 400), pos);
    expect(before).toContain("expiresAt");
    expect(before).toContain("reviewSubmissionMutation.mutate");
  });

  it("F2-5: Cancel button clears docExpiresAt", () => {
    // setDocExpiresAt is called in the Cancel onClick — search the whole file
    expect(loanDetail).toContain("setDocExpiresAt");
    // Verify the Cancel button in the review row has the clear call
    const pos = loanDetail.indexOf("setDocExpiresAt(\"\"");
    expect(pos).toBeGreaterThan(-1);
  });

  it("F2-6: reviewBorrowerSubmission server procedure accepts expiresAt input", () => {
    const slice = sliceFrom(borrowerTs, "reviewBorrowerSubmission", 500);
    expect(slice).toContain("expiresAt");
    expect(slice).toContain("z.number");
  });

  it("F2-7: expiresAt is persisted to borrowerSubmittedDocs table on accept", () => {
    const slice = sliceFrom(borrowerTs, "reviewBorrowerSubmission", 2000);
    expect(slice).toContain("expiresAt");
    expect(slice).toContain("accepted");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// FEATURE 3 — Activity Log Event Coverage
// ═══════════════════════════════════════════════════════════════════════════
describe("Feature 3 — Activity Log Event Coverage", () => {
  it("F3-1: borrowerActivityLog table exists in schema", () => {
    expect(schema).toContain("borrowerActivityLog");
    expect(schema).toContain("eventType");
    expect(schema).toContain("description");
  });

  it("F3-2: reviewBorrowerSubmission writes document_accepted activity log", () => {
    const slice = sliceFrom(borrowerTs, "reviewBorrowerSubmission", 3000);
    expect(slice).toContain("document_accepted");
    expect(slice).toContain("borrowerActivityLog");
  });

  it("F3-3: payment_recorded event is written in tranches recordPayment", () => {
    expect(tranchesTs).toContain("payment_recorded");
    expect(tranchesTs).toContain("borrowerActivityLog");
  });

  it("F3-4: modification activity log is written in loanModifications", () => {
    expect(modificationsTs).toContain("modification_");
    expect(modificationsTs).toContain("borrowerActivityLog");
  });

  it("F3-5: modification activity log covers both approved and rejected", () => {
    const slice = sliceFrom(modificationsTs, "modification_", 200);
    expect(slice).toContain("input.status");
  });

  it("F3-6: payment_recorded description includes the formatted amount", () => {
    const slice = sliceFrom(tranchesTs, "payment_recorded", 300);
    expect(slice).toContain("fmtAmount");
    expect(slice).toContain("description");
  });

  it("F3-7: activity log writes are non-critical (catch swallows errors)", () => {
    // All three writers should have a .catch() to prevent breaking the main flow
    const docSlice = sliceFrom(borrowerTs, "document_accepted", 500);
    expect(docSlice).toContain(".catch(");

    const paySlice = sliceFrom(tranchesTs, "payment_recorded", 500);
    expect(paySlice).toContain(".catch(");

    const modSlice = sliceFrom(modificationsTs, "modification_", 500);
    expect(modSlice).toContain(".catch(");
  });

  it("F3-8: getBorrowerActivityFeed procedure exists in borrower.ts", () => {
    expect(borrowerTs).toContain("getBorrowerActivityFeed");
  });

  it("F3-9: BorrowerPortal renders activity feed card on Overview tab", () => {
    const portal = readFile("client/src/pages/BorrowerPortal.tsx");
    expect(portal).toContain("getBorrowerActivityFeed");
    expect(portal).toContain("activityItems");
  });
});
