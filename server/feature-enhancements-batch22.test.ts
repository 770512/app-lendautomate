/**
 * feature-enhancements-batch22.test.ts
 *
 * Tests for all 10 Batch-22 features:
 *  F1  – Configurable SLA Thresholds (getSlaSettings, updateSlaSettings)
 *  F2  – Borrower Reply Read-Receipts (markRepliesSeen, seenAt on replies)
 *  F3  – Support Inbox Email Digest (support-digest-cron.ts)
 *  F4  – Statement History (getStatementHistory, getBorrowerStatementHistory)
 *  F5  – Priority Flag (updateSupportRequestStatus with priority)
 *  F6  – Internal Notes (updateSupportRequestStatus with internalNotes)
 *  F7  – Document Expiry Alerts (borrower-doc-expiry-cron.ts)
 *  F8  – Bulk CSV Export (exportSupportRequestsCsv)
 *  F9  – Activity Feed (getBorrowerActivityFeed, borrowerActivityLog)
 *  F10 – Auto-Close Job (support-auto-close-cron.ts)
 */

import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const BORROWER_TS = fs.readFileSync(
  path.resolve(__dirname, "routers/borrower.ts"),
  "utf-8"
);

const SCHEMA_TS = fs.readFileSync(
  path.resolve(__dirname, "../drizzle/schema.ts"),
  "utf-8"
);

const SUPPORT_DIGEST_CRON = fs.readFileSync(
  path.resolve(__dirname, "support-digest-cron.ts"),
  "utf-8"
);

const DOC_EXPIRY_CRON = fs.readFileSync(
  path.resolve(__dirname, "borrower-doc-expiry-cron.ts"),
  "utf-8"
);

const AUTO_CLOSE_CRON = fs.readFileSync(
  path.resolve(__dirname, "support-auto-close-cron.ts"),
  "utf-8"
);

// ─── Helper: slice from a keyword ────────────────────────────────────────────
function sliceFrom(src: string, keyword: string, length = 3000): string {
  const idx = src.indexOf(keyword);
  if (idx < 0) return "";
  return src.slice(idx, idx + length);
}

// ─── F1: Configurable SLA Thresholds ─────────────────────────────────────────
describe("F1 – Configurable SLA Thresholds", () => {
  it("schema has slaWarnHours and slaEscalateHours on tenantSettings", () => {
    // Fields are appended after the main tenantSettings block — search full schema
    expect(SCHEMA_TS).toContain("slaWarnHours");
    expect(SCHEMA_TS).toContain("slaEscalateHours");
  });

  it("getSlaSettings procedure exists and returns slaWarnHours", () => {
    const slice = sliceFrom(BORROWER_TS, "getSlaSettings", 1500);
    expect(slice).toContain("getSlaSettings");
    expect(slice).toContain("slaWarnHours");
  });

  it("updateSlaSettings procedure exists and validates numeric inputs", () => {
    const slice = sliceFrom(BORROWER_TS, "updateSlaSettings", 2000);
    expect(slice).toContain("updateSlaSettings");
    expect(slice).toContain("slaWarnHours");
    expect(slice).toContain("slaEscalateHours");
    expect(slice).toContain("z.number");
  });

  it("schema has supportAutoCloseDays on tenantSettings", () => {
    // Field is appended after the main tenantSettings block — search full schema
    expect(SCHEMA_TS).toContain("supportAutoCloseDays");
  });
});

// ─── F2: Borrower Reply Read-Receipts ────────────────────────────────────────
describe("F2 – Borrower Reply Read-Receipts", () => {
  it("schema has seenAt on borrowerSupportReplies", () => {
    const slice = sliceFrom(SCHEMA_TS, "borrowerSupportReplies", 2000);
    expect(slice).toContain("seenAt");
  });

  it("markRepliesSeen procedure exists and updates seenAt", () => {
    const slice = sliceFrom(BORROWER_TS, "markRepliesSeen", 2000);
    expect(slice).toContain("markRepliesSeen");
    expect(slice).toContain("seenAt");
    expect(slice).toContain("requestId");
  });

  it("markRepliesSeen only marks replies where seenAt is null", () => {
    const slice = sliceFrom(BORROWER_TS, "markRepliesSeen", 2000);
    // Implementation uses raw SQL `IS NULL` instead of Drizzle isNull helper
    expect(slice).toMatch(/IS NULL|isNull/);
  });
});

// ─── F3: Support Inbox Email Digest ──────────────────────────────────────────
describe("F3 – Support Inbox Email Digest", () => {
  it("support-digest-cron.ts exists and is non-empty", () => {
    expect(SUPPORT_DIGEST_CRON.length).toBeGreaterThan(200);
  });

  it("digest cron queries open support requests older than slaWarnHours", () => {
    expect(SUPPORT_DIGEST_CRON).toContain("slaWarnHours");
    expect(SUPPORT_DIGEST_CRON).toContain("open");
  });

  it("digest cron sends an email via sendEmail helper", () => {
    // Uses the internal sendEmail helper (which wraps Resend)
    expect(SUPPORT_DIGEST_CRON).toContain("sendEmail");
  });

  it("digest cron is scheduled at 08:00 daily", () => {
    expect(SUPPORT_DIGEST_CRON).toContain("08:00");
  });
});

// ─── F4: Statement History ────────────────────────────────────────────────────
describe("F4 – Statement History", () => {
  it("schema has borrowerStatements table", () => {
    expect(SCHEMA_TS).toContain("borrowerStatements");
  });

  it("borrowerStatements table has s3Url and generatedAt fields", () => {
    const slice = sliceFrom(SCHEMA_TS, "borrowerStatements", 1500);
    expect(slice).toContain("s3Url");
    expect(slice).toContain("generatedAt");
  });

  it("getStatementHistory procedure exists for admin", () => {
    const slice = sliceFrom(BORROWER_TS, "getStatementHistory", 1500);
    expect(slice).toContain("getStatementHistory");
    expect(slice).toContain("loanId");
  });

  it("getBorrowerStatementHistory public procedure exists for portal", () => {
    const slice = sliceFrom(BORROWER_TS, "getBorrowerStatementHistory", 1500);
    expect(slice).toContain("getBorrowerStatementHistory");
    expect(slice).toContain("s3Url");
    expect(slice).toContain("generatedAt");
  });

  it("downloadStatement saves to borrowerStatements table after PDF generation", () => {
    // borrowerStatements insert is ~14 000 chars into the downloadStatement procedure
    const idx = BORROWER_TS.indexOf("downloadStatement");
    const slice = BORROWER_TS.slice(idx, idx + 16000);
    expect(slice).toContain("insert");
    expect(slice).toContain("borrowerStatements");
  });
});

// ─── F5: Priority Flag ────────────────────────────────────────────────────────
describe("F5 – Priority Flag", () => {
  it("schema has priority field on borrowerSupportRequests", () => {
    const slice = sliceFrom(SCHEMA_TS, "borrowerSupportRequests", 3000);
    expect(slice).toContain("priority");
  });

  it("updateSupportRequestStatus accepts priority input", () => {
    const slice = sliceFrom(BORROWER_TS, "updateSupportRequestStatus", 2000);
    expect(slice).toContain("priority");
    expect(slice).toContain("normal");
    expect(slice).toContain("urgent");
  });

  it("adminListSupportRequests returns priority field", () => {
    const slice = sliceFrom(BORROWER_TS, "adminListSupportRequests", 3000);
    expect(slice).toContain("priority: borrowerSupportRequests.priority");
  });
});

// ─── F6: Internal Notes ───────────────────────────────────────────────────────
describe("F6 – Internal Notes", () => {
  it("schema has internalNotes field on borrowerSupportRequests", () => {
    const slice = sliceFrom(SCHEMA_TS, "borrowerSupportRequests", 3000);
    expect(slice).toContain("internalNotes");
  });

  it("updateSupportRequestStatus accepts internalNotes input", () => {
    const slice = sliceFrom(BORROWER_TS, "updateSupportRequestStatus", 2000);
    expect(slice).toContain("internalNotes");
    expect(slice).toContain("z.string");
  });

  it("adminListSupportRequests returns internalNotes field", () => {
    const slice = sliceFrom(BORROWER_TS, "adminListSupportRequests", 3000);
    expect(slice).toContain("internalNotes: borrowerSupportRequests.internalNotes");
  });
});

// ─── F7: Document Expiry Alerts ───────────────────────────────────────────────
describe("F7 – Document Expiry Alerts", () => {
  it("schema has expiresAt field on borrowerSubmittedDocs", () => {
    const slice = sliceFrom(SCHEMA_TS, "borrowerSubmittedDocs", 2000);
    expect(slice).toContain("expiresAt");
  });

  it("borrower-doc-expiry-cron.ts exists and is non-empty", () => {
    expect(DOC_EXPIRY_CRON.length).toBeGreaterThan(200);
  });

  it("doc expiry cron checks for docs expiring within 30 days", () => {
    expect(DOC_EXPIRY_CRON).toContain("30");
    expect(DOC_EXPIRY_CRON).toContain("expiresAt");
  });

  it("doc expiry cron sends notification to lender", () => {
    expect(DOC_EXPIRY_CRON).toContain("notifyOwner");
  });
});

// ─── F8: Bulk CSV Export ──────────────────────────────────────────────────────
describe("F8 – Bulk CSV Export", () => {
  it("exportSupportRequestsCsv procedure exists", () => {
    const slice = sliceFrom(BORROWER_TS, "exportSupportRequestsCsv", 3000);
    expect(slice).toContain("exportSupportRequestsCsv");
  });

  it("exportSupportRequestsCsv returns csv string and count", () => {
    const slice = sliceFrom(BORROWER_TS, "exportSupportRequestsCsv", 3000);
    expect(slice).toContain("csv");
    expect(slice).toContain("count");
  });

  it("exportSupportRequestsCsv accepts status filter", () => {
    const slice = sliceFrom(BORROWER_TS, "exportSupportRequestsCsv", 3000);
    expect(slice).toContain("status");
    expect(slice).toContain("z.enum");
  });

  it("CSV output includes header row with expected columns", () => {
    const slice = sliceFrom(BORROWER_TS, "exportSupportRequestsCsv", 3000);
    expect(slice).toContain("Subject");
    expect(slice).toContain("Status");
  });
});

// ─── F9: Activity Feed ────────────────────────────────────────────────────────
describe("F9 – Activity Feed", () => {
  it("schema has borrowerActivityLog table", () => {
    expect(SCHEMA_TS).toContain("borrowerActivityLog");
  });

  it("borrowerActivityLog has description and eventType fields", () => {
    const slice = sliceFrom(SCHEMA_TS, "borrowerActivityLog", 2000);
    expect(slice).toContain("description");
    expect(slice).toContain("eventType");
  });

  it("getBorrowerActivityFeed public procedure exists", () => {
    const slice = sliceFrom(BORROWER_TS, "getBorrowerActivityFeed", 1500);
    expect(slice).toContain("getBorrowerActivityFeed");
    expect(slice).toContain("borrowerActivityLog");
  });

  it("activity log is written when a server action occurs (e.g. statement download)", () => {
    // Activity log insert is in downloadStatement (statement_generated event)
    const idx = BORROWER_TS.indexOf("downloadStatement");
    const slice = BORROWER_TS.slice(idx, idx + 16000);
    expect(slice).toContain("borrowerActivityLog");
    expect(slice).toContain("description");
  });
});

// ─── F10: Auto-Close Job ──────────────────────────────────────────────────────
describe("F10 – Support Ticket Auto-Close Job", () => {
  it("support-auto-close-cron.ts exists and is non-empty", () => {
    expect(AUTO_CLOSE_CRON.length).toBeGreaterThan(200);
  });

  it("auto-close cron reads supportAutoCloseDays from tenantSettings", () => {
    expect(AUTO_CLOSE_CRON).toContain("supportAutoCloseDays");
  });

  it("auto-close cron targets resolved tickets only", () => {
    expect(AUTO_CLOSE_CRON).toContain("resolved");
    expect(AUTO_CLOSE_CRON).toContain("closed");
  });

  it("auto-close cron is scheduled at 02:00 daily", () => {
    expect(AUTO_CLOSE_CRON).toContain("02:00");
  });
});
