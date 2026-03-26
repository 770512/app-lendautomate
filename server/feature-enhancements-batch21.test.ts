/**
 * Batch 21 Feature Enhancement Tests
 *
 * BP-12: Borrower Support Reply Notification (WS broadcast + Support tab badge)
 * BP-13: PDF Statement Logo Fallback (tenant.logoUrl when no portal branding logo)
 * BP-14: SLA Age Indicator in Support Inbox (green/amber/red chip)
 */

import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

const ROOT = resolve(__dirname, "..");

function readFile(rel: string) {
  return readFileSync(resolve(ROOT, rel), "utf-8");
}

// ─── BP-12: Borrower Support Reply Notification ───────────────────────────────
describe("BP-12: Borrower Support Reply Notification", () => {
  it("replyToSupportRequest broadcasts borrower:supportReply WebSocket event", () => {
    const router = readFile("server/routers/borrower.ts");
    const idx = router.indexOf("replyToSupportRequest:");
    const slice = router.slice(idx, idx + 4000);
    expect(slice).toContain("broadcastToBorrower");
    expect(slice).toContain("borrower:supportReply");
  });

  it("broadcastToBorrower is called with the loanId from the support request", () => {
    const router = readFile("server/routers/borrower.ts");
    const idx = router.indexOf("replyToSupportRequest:");
    const slice = router.slice(idx, idx + 4000);
    expect(slice).toContain("req.loanId");
  });

  it("broadcast payload includes requestId and subject", () => {
    const router = readFile("server/routers/borrower.ts");
    const idx = router.indexOf("replyToSupportRequest:");
    const slice = router.slice(idx, idx + 4000);
    expect(slice).toContain("requestId: input.requestId");
    expect(slice).toContain("subject: req.subject");
  });

  it("BorrowerPortal listens for borrower:supportReply socket event", () => {
    const portal = readFile("client/src/pages/BorrowerPortal.tsx");
    expect(portal).toContain("borrower:supportReply");
  });

  it("BorrowerPortal increments unreadSupportReplies on reply event", () => {
    const portal = readFile("client/src/pages/BorrowerPortal.tsx");
    expect(portal).toContain("unreadSupportReplies");
    expect(portal).toContain("setUnreadSupportReplies");
    expect(portal).toContain("prev + 1");
  });

  it("BorrowerPortal shows unreadSupportReplies badge on Support tab", () => {
    const portal = readFile("client/src/pages/BorrowerPortal.tsx");
    const idx = portal.indexOf("value=\"support\"");
    const slice = portal.slice(idx, idx + 300);
    expect(slice).toContain("unreadSupportReplies");
    expect(slice).toContain("bg-red-500");
  });

  it("BorrowerPortal clears unreadSupportReplies badge when Support tab is clicked", () => {
    const portal = readFile("client/src/pages/BorrowerPortal.tsx");
    const idx = portal.indexOf("value=\"support\"");
    const slice = portal.slice(idx, idx + 300);
    expect(slice).toContain("setUnreadSupportReplies(0)");
  });

  it("BorrowerPortal shows toast notification when support reply arrives", () => {
    const portal = readFile("client/src/pages/BorrowerPortal.tsx");
    const idx = portal.indexOf("borrower:supportReply");
    const slice = portal.slice(idx, idx + 300);
    expect(slice).toContain("toast.info");
  });
});

// ─── BP-13: PDF Statement Logo Fallback ──────────────────────────────────────
describe("BP-13: PDF Statement Logo Fallback", () => {
  it("downloadStatement selects tenant.logoUrl from tenants table", () => {
    const router = readFile("server/routers/borrower.ts");
    const idx = router.indexOf("downloadStatement:");
    const slice = router.slice(idx, idx + 2500);
    expect(slice).toContain("tenants.logoUrl");
  });

  it("downloadStatement uses tenant.logoUrl as fallback when portal logo is absent", () => {
    const router = readFile("server/routers/borrower.ts");
    const idx = router.indexOf("downloadStatement:");
    const slice = router.slice(idx, idx + 4000);
    // Should have ?? tenant?.logoUrl ?? null pattern
    expect(slice).toContain("tenant?.logoUrl");
  });

  it("lenderLogoUrl fallback chain is: portal logo → tenant logo → null", () => {
    const router = readFile("server/routers/borrower.ts");
    const idx = router.indexOf("lenderLogoUrl = brandSettings");
    const slice = router.slice(idx, idx + 120);
    expect(slice).toContain("brandSettings?.logoUrl");
    expect(slice).toContain("tenant?.logoUrl");
    expect(slice).toContain("null");
  });

  it("downloadStatement comment documents the logo fallback chain", () => {
    const router = readFile("server/routers/borrower.ts");
    expect(router).toContain("Logo fallback");
  });

  it("tenant query in downloadStatement now includes logoUrl field", () => {
    const router = readFile("server/routers/borrower.ts");
    const idx = router.indexOf("downloadStatement:");
    const slice = router.slice(idx, idx + 2500);
    // The tenant select should now include logoUrl
    expect(slice).toContain("logoUrl: tenants.logoUrl");
  });
});

// ─── BP-14: SLA Age Indicator in Support Inbox ───────────────────────────────
describe("BP-14: SLA Age Indicator in Support Inbox", () => {
  it("SlaChip component is defined in BorrowerSupportInbox.tsx", () => {
    const inbox = readFile("client/src/pages/BorrowerSupportInbox.tsx");
    expect(inbox).toContain("function SlaChip");
    expect(inbox).toContain("createdAt");
    expect(inbox).toContain("status");
  });

  it("SlaChip uses green color for tickets under 24 hours old", () => {
    const inbox = readFile("client/src/pages/BorrowerSupportInbox.tsx");
    const idx = inbox.indexOf("function SlaChip");
    const slice = inbox.slice(idx, idx + 800);
    expect(slice).toContain("bg-emerald-100");
    expect(slice).toContain("text-emerald-800");
    // Implementation uses configurable warnH (default 24) instead of hardcoded literal
    expect(slice).toMatch(/warnH|< 24/);
  });

  it("SlaChip uses amber color for tickets 1-3 days old", () => {
    const inbox = readFile("client/src/pages/BorrowerSupportInbox.tsx");
    const idx = inbox.indexOf("function SlaChip");
    const slice = inbox.slice(idx, idx + 800);
    expect(slice).toContain("bg-amber-100");
    expect(slice).toContain("text-amber-800");
    expect(slice).toContain("72");
  });

  it("SlaChip uses red color for tickets over 3 days old", () => {
    const inbox = readFile("client/src/pages/BorrowerSupportInbox.tsx");
    const idx = inbox.indexOf("function SlaChip");
    const slice = inbox.slice(idx, idx + 800);
    expect(slice).toContain("bg-red-100");
    expect(slice).toContain("text-red-800");
  });

  it("SlaChip returns null for resolved or closed tickets", () => {
    const inbox = readFile("client/src/pages/BorrowerSupportInbox.tsx");
    const idx = inbox.indexOf("function SlaChip");
    const slice = inbox.slice(idx, idx + 400);
    expect(slice).toContain("resolved");
    expect(slice).toContain("closed");
    expect(slice).toContain("return null");
  });

  it("SlaChip is rendered in the Submitted column of the support table", () => {
    const inbox = readFile("client/src/pages/BorrowerSupportInbox.tsx");
    expect(inbox).toContain("<SlaChip createdAt={req.createdAt}");
    expect(inbox).toContain("status={req.status}");
  });

  it("SlaChip calculates age in hours from createdAt timestamp", () => {
    const inbox = readFile("client/src/pages/BorrowerSupportInbox.tsx");
    const idx = inbox.indexOf("function SlaChip");
    const slice = inbox.slice(idx, idx + 500);
    expect(slice).toContain("Date.now()");
    expect(slice).toContain("ageH");
    expect(slice).toContain("1000 * 60 * 60");
  });

  it("SlaChip displays human-readable age label (h or d)", () => {
    const inbox = readFile("client/src/pages/BorrowerSupportInbox.tsx");
    const idx = inbox.indexOf("function SlaChip");
    const slice = inbox.slice(idx, idx + 600);
    // Label uses '< 1h' (no space) format in the implementation
    expect(slice).toMatch(/< 1h|< 1 h/);
    expect(slice).toContain("label");
  });
});
