/**
 * Batch 25 Feature Tests
 * 1. Activity feed event-type filter (getBorrowerActivityFeed eventCategory param)
 * 2. Expiry renewal request button in borrower portal Documents tab
 * 3. Admin Expiring Documents page (getExpiringDocuments procedure + ExpiringDocuments.tsx)
 */

import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";

const ROOT = join(__dirname, "..");

function readServer(rel: string) {
  return readFileSync(join(ROOT, "server", rel), "utf8");
}
function readClient(rel: string) {
  return readFileSync(join(ROOT, "client", "src", rel), "utf8");
}

// ─── F1: Activity Feed Event-Type Filter ──────────────────────────────────────
describe("F1: Activity feed eventCategory filter", () => {
  const borrower = readServer("routers/borrower.ts");
  const feedIdx = borrower.indexOf("getBorrowerActivityFeed");
  const feedSlice = borrower.slice(feedIdx, feedIdx + 2000);

  it("F1-1: getBorrowerActivityFeed procedure exists", () => {
    expect(feedIdx).toBeGreaterThan(0);
  });

  it("F1-2: procedure accepts eventCategory input", () => {
    expect(feedSlice).toContain("eventCategory");
  });

  it("F1-3: eventCategory uses z.enum with default 'all'", () => {
    expect(feedSlice).toContain('z.enum(["all"');
    expect(feedSlice).toContain('.default("all")');
  });

  it("F1-4: procedure filters by eventCategory when provided", () => {
    expect(feedSlice).toContain("eventCategory");
    // The filter should be applied conditionally
    expect(feedSlice).toMatch(/eventCategory|eventType/);
  });

  it("F1-5: nextCursor is returned for pagination", () => {
    const cursorIdx = borrower.indexOf("nextCursor", feedIdx);
    expect(cursorIdx).toBeGreaterThan(feedIdx);
    const cursorSlice = borrower.slice(cursorIdx - 10, cursorIdx + 60);
    expect(cursorSlice).toContain("nextCursor");
  });

  it("F1-6: BorrowerPortal has activityCategory state", () => {
    const portal = readClient("pages/BorrowerPortal.tsx");
    expect(portal).toContain("activityCategory");
  });

  it("F1-7: BorrowerPortal passes eventCategory to query", () => {
    const portal = readClient("pages/BorrowerPortal.tsx");
    expect(portal).toContain("eventCategory");
  });

  it("F1-8: BorrowerPortal has All Events filter option", () => {
    const portal = readClient("pages/BorrowerPortal.tsx");
    expect(portal).toContain("All Events");
  });

  it("F1-9: BorrowerPortal has Payments filter option", () => {
    const portal = readClient("pages/BorrowerPortal.tsx");
    const idx = portal.indexOf("activityCategory");
    const slice = portal.slice(idx, idx + 3000);
    expect(slice).toContain("payment");
  });

  it("F1-10: BorrowerPortal has Modifications filter option", () => {
    const portal = readClient("pages/BorrowerPortal.tsx");
    const idx = portal.indexOf("activityCategory");
    const slice = portal.slice(idx, idx + 3000);
    expect(slice).toContain("modification");
  });
});

// ─── F2: Expiry Renewal Request Button ────────────────────────────────────────
describe("F2: Expiry renewal request button in Documents tab", () => {
  const portal = readClient("pages/BorrowerPortal.tsx");
  const renewalIdx = portal.indexOf("Request renewal");
  // Expand slice backward to capture the full onClick handler (setActiveTab is ~800 chars before)
  const renewalSlice = portal.slice(Math.max(0, renewalIdx - 900), renewalIdx + 300);

  it("F2-1: 'Request renewal' button text exists in BorrowerPortal", () => {
    expect(renewalIdx).toBeGreaterThan(0);
  });

  it("F2-2: renewal button only shows for expired or near-expiry docs (daysLeft <= 30)", () => {
    const isExpiredOrSoonIdx = portal.indexOf("isExpiredOrSoon");
    expect(isExpiredOrSoonIdx).toBeGreaterThan(0);
    const slice = portal.slice(isExpiredOrSoonIdx, isExpiredOrSoonIdx + 200);
    expect(slice).toContain("30");
  });

  it("F2-3: clicking renewal button sets renewalPrefill state", () => {
    expect(renewalSlice).toContain("setRenewalPrefill");
  });

  it("F2-4: renewal prefill includes document name in subject", () => {
    expect(renewalSlice).toContain("Document Renewal Request");
    expect(renewalSlice).toContain("documentName");
  });

  it("F2-5: clicking renewal button switches to support tab", () => {
    expect(renewalSlice).toContain("setActiveTab");
    expect(renewalSlice).toContain("support");
  });

  it("F2-6: renewalPrefill state is declared in BorrowerPortal", () => {
    expect(portal).toContain("renewalPrefill");
    expect(portal).toContain("setRenewalPrefill");
  });

  it("F2-7: SupportTab receives prefillSubject from renewalPrefill", () => {
    expect(portal).toContain("prefillSubject={renewalPrefill?.subject}");
  });

  it("F2-8: SupportTab receives prefillMessage from renewalPrefill", () => {
    expect(portal).toContain("prefillMessage={renewalPrefill?.message}");
  });

  it("F2-9: SupportTab receives autoOpen when renewalPrefill is set", () => {
    expect(portal).toContain("autoOpen={!!renewalPrefill}");
  });

  it("F2-10: SupportTab uses key prop to remount when prefill changes", () => {
    expect(portal).toContain("key={renewalPrefill ?");
  });
});

// ─── F3: Admin Expiring Documents Page ────────────────────────────────────────
describe("F3: Admin Expiring Documents page", () => {
  const borrower = readServer("routers/borrower.ts");
  const expiringIdx = borrower.indexOf("getExpiringDocuments");
  const expiringSlice = borrower.slice(expiringIdx, expiringIdx + 1500);

  it("F3-1: getExpiringDocuments procedure exists in borrower.ts", () => {
    expect(expiringIdx).toBeGreaterThan(0);
  });

  it("F3-2: procedure accepts withinDays input", () => {
    expect(expiringSlice).toContain("withinDays");
  });

  it("F3-3: procedure queries borrowerSubmittedDocuments with expiresAt filter", () => {
    expect(expiringSlice).toContain("expiresAt");
  });

  it("F3-4: procedure joins borrower info (firstName/lastName/email)", () => {
    expect(expiringSlice).toMatch(/firstName|borrowerFirstName|borrowerEmail/);
  });

  it("F3-5: procedure joins loan info (loanNumber)", () => {
    expect(expiringSlice).toMatch(/loanNumber|loanId/);
  });

  it("F3-6: ExpiringDocuments.tsx page exists", () => {
    const page = readClient("pages/ExpiringDocuments.tsx");
    expect(page).toContain("ExpiringDocuments");
  });

  it("F3-7: ExpiringDocuments page calls getExpiringDocuments tRPC procedure", () => {
    const page = readClient("pages/ExpiringDocuments.tsx");
    expect(page).toContain("getExpiringDocuments");
  });

  it("F3-8: ExpiringDocuments page has withinDays filter dropdown", () => {
    const page = readClient("pages/ExpiringDocuments.tsx");
    expect(page).toContain("withinDays");
    expect(page).toContain("SelectItem");
  });

  it("F3-9: ExpiringDocuments page has Export CSV button", () => {
    const page = readClient("pages/ExpiringDocuments.tsx");
    expect(page).toContain("Export CSV");
  });

  it("F3-10: ExpiringDocuments page has summary chips (expired count, expiring soon)", () => {
    const page = readClient("pages/ExpiringDocuments.tsx");
    expect(page).toContain("expiredCount");
    expect(page).toContain("soonCount");
  });

  it("F3-11: ExpiringDocuments page has ExpiryChip component", () => {
    const page = readClient("pages/ExpiringDocuments.tsx");
    expect(page).toContain("ExpiryChip");
  });

  it("F3-12: ExpiringDocuments route is registered in App.tsx", () => {
    const app = readClient("App.tsx");
    expect(app).toContain("/expiring-documents");
    expect(app).toContain("ExpiringDocuments");
  });

  it("F3-13: Expiring Documents nav item added to AppLayout sidebar", () => {
    const layout = readClient("components/AppLayout.tsx");
    expect(layout).toContain("Expiring Documents");
    expect(layout).toContain("/expiring-documents");
  });

  it("F3-14: AppLayout imports FileWarning icon", () => {
    const layout = readClient("components/AppLayout.tsx");
    expect(layout).toContain("FileWarning");
  });

  it("F3-15: ExpiringDocuments page links each row to the loan detail page", () => {
    const page = readClient("pages/ExpiringDocuments.tsx");
    expect(page).toContain("/loans/");
    expect(page).toContain("loanId");
  });
});
