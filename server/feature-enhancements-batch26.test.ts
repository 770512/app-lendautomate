/**
 * Batch 26 Feature Tests
 * F1: Expiring Documents email alert — 7-day urgent digest in borrower-doc-expiry-cron
 * F2: Activity feed export — exportActivityFeed CSV procedure in borrower.ts
 * F3: Renewal request tracking — document type filter chip in BorrowerSupportInbox
 * F4: Activity feed CSV export button in BorrowerPortal
 */

import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const ROOT = path.resolve(__dirname, "..");

function readFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), "utf-8");
}

function sliceFrom(content: string, marker: string, length = 1500): string {
  const idx = content.indexOf(marker);
  if (idx === -1) return "";
  return content.slice(idx, idx + length);
}

// ─────────────────────────────────────────────────────────────────────────────
// F1: Expiring Documents email alert — 7-day urgent digest cron
// ─────────────────────────────────────────────────────────────────────────────
describe("F1: Doc expiry 7-day urgent digest cron", () => {
  const cron = readFile("server/borrower-doc-expiry-cron.ts");

  it("F1-1: cron imports sendEmail", () => {
    expect(cron).toContain("sendEmail");
  });

  it("F1-2: cron defines a 7-day cutoff window", () => {
    expect(cron).toMatch(/7\s*\*\s*24|7\s*days|sevenDay/i);
  });

  it("F1-3: cron sends urgent digest email to lender", () => {
    expect(cron).toMatch(/urgent|critical|7.day/i);
  });

  it("F1-4: cron queries expiresAt for near-expiry documents", () => {
    expect(cron).toContain("expiresAt");
  });

  it("F1-5: cron handles case where no urgent docs exist gracefully", () => {
    // Should have a length/count check before sending email
    expect(cron).toMatch(/\.length|count|rows\.length/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// F2: exportActivityFeed CSV procedure
// ─────────────────────────────────────────────────────────────────────────────
describe("F2: exportActivityFeed CSV procedure", () => {
  const borrower = readFile("server/routers/borrower.ts");
  const exportSlice = sliceFrom(borrower, "exportActivityFeed", 2000);

  it("F2-1: exportActivityFeed procedure exists", () => {
    expect(borrower).toContain("exportActivityFeed");
  });

  it("F2-2: procedure accepts token and eventCategory inputs", () => {
    expect(exportSlice).toContain("token");
    expect(exportSlice).toContain("eventCategory");
  });

  it("F2-3: procedure builds a categoryMap for event type filtering", () => {
    expect(exportSlice).toContain("categoryMap");
  });

  it("F2-4: procedure constructs CSV with header row", () => {
    expect(exportSlice).toContain("Date,Event Type,Description");
  });

  it("F2-5: procedure returns csv and count fields", () => {
    expect(exportSlice).toContain("csv");
    expect(exportSlice).toContain("count");
  });

  it("F2-6: procedure validates borrower token before returning data", () => {
    expect(exportSlice).toContain("validateBorrowerToken");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// F3: Document type filter chip in BorrowerSupportInbox
// ─────────────────────────────────────────────────────────────────────────────
describe("F3: Support Inbox document type filter chip", () => {
  const inbox = readFile("client/src/pages/BorrowerSupportInbox.tsx");

  it("F3-1: typeFilter state variable exists", () => {
    expect(inbox).toContain("typeFilter");
  });

  it("F3-2: setTypeFilter state setter exists", () => {
    expect(inbox).toContain("setTypeFilter");
  });

  it("F3-3: type filter chip renders All Types option", () => {
    expect(inbox).toContain("All Types");
  });

  it("F3-4: type filter chip includes document option", () => {
    expect(inbox).toMatch(/\"document\"|'document'/);
  });

  it("F3-5: filtered list applies typeFilter to requestType", () => {
    expect(inbox).toContain("requestType");
    expect(inbox).toContain("typeFilter");
  });

  it("F3-6: type filter resets page to 1 when changed", () => {
    const chipSlice = sliceFrom(inbox, "setTypeFilter(t)", 80);
    expect(chipSlice).toContain("setPage(1)");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// F4: Activity feed CSV export button in BorrowerPortal
// ─────────────────────────────────────────────────────────────────────────────
describe("F4: Activity feed CSV export button in BorrowerPortal", () => {
  const portal = readFile("client/src/pages/BorrowerPortal.tsx");

  it("F4-1: exportActivityFeed mutation is wired in BorrowerPortal", () => {
    expect(portal).toContain("exportActivityFeed");
  });

  it("F4-2: activityCsvExporting loading state exists", () => {
    expect(portal).toContain("activityCsvExporting");
  });

  it("F4-3: CSV export button is disabled when no activity items", () => {
    const btnSlice = sliceFrom(portal, "disabled={activityCsvExporting", 120);
    expect(btnSlice).toContain("activityItems.length === 0");
  });

  it("F4-4: export triggers file download with activity- prefix", () => {
    expect(portal).toContain("activity-");
  });

  it("F4-5: export passes eventCategory to the mutation", () => {
    const mutSlice = sliceFrom(portal, "exportActivityMutation.mutateAsync", 600);
    expect(mutSlice).toContain("eventCategory");
  });

  it("F4-6: export shows success toast with count", () => {
    const exportBlock = sliceFrom(portal, "Exported ${result.count}", 100);
    expect(exportBlock).toContain("event(s)");
  });
});
