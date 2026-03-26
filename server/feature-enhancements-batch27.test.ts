/**
 * Batch 27 Feature Tests
 * F1: Expiry digest email branding — BorrowerPortalBranding applied to 7-day urgent digest
 * F2: Support Inbox saved filters — localStorage persistence for statusFilter and typeFilter
 * F3: Activity feed empty-state illustration — shown when no activity items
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
// F1: Expiry digest email branding
// ─────────────────────────────────────────────────────────────────────────────
describe("F1: Expiry digest email branding (BorrowerPortalBranding)", () => {
  const cron = readFile("server/borrower-doc-expiry-cron.ts");

  it("F1-1: cron file references branding in the 7-day urgent digest section", () => {
    expect(cron).toContain("branding");
  });

  it("F1-2: cron fetches portalCompanyName from tenant/branding data", () => {
    expect(cron).toContain("portalCompanyName");
  });

  it("F1-3: cron fetches portalLogoUrl from tenant/branding data", () => {
    expect(cron).toContain("portalLogoUrl");
  });

  it("F1-4: companyName falls back to tenantName if portal branding is absent", () => {
    const brandingBlock = sliceFrom(cron, "companyName", 400);
    expect(brandingBlock).toContain("tenantName");
  });

  it("F1-5: logoUrl falls back to tenantLogoUrl if portal branding logo is absent", () => {
    const logoBlock = sliceFrom(cron, "const logoUrl", 400);
    expect(logoBlock).toContain("tenantLogoUrl");
  });

  it("F1-6: email subject includes companyName for branding", () => {
    const subjectBlock = sliceFrom(cron, "subject:", 300);
    expect(subjectBlock).toContain("companyName");
  });

  it("F1-7: email HTML body includes an img tag for the logo", () => {
    expect(cron).toContain("<img src=");
  });

  it("F1-8: email HTML body includes a text fallback when no logo is available", () => {
    const logoFallback = sliceFrom(cron, "logoBlock", 400);
    expect(logoFallback).toContain("font-weight:700");
  });

  it("F1-9: email footer includes companyName", () => {
    // companyName appears just before the footer text in the template literal
    const footerBlock = sliceFrom(cron, "Branded footer", 300);
    expect(footerBlock).toContain("companyName");
  });

  it("F1-10: urgent digest email is sent via sendEmail helper", () => {
    // The cron uses the shared sendEmail helper (wraps Resend)
    const sendBlock = sliceFrom(cron, "await sendEmail", 300);
    expect(sendBlock).toContain("subject");
    expect(sendBlock).toContain("html");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// F2: Support Inbox saved filters (localStorage)
// ─────────────────────────────────────────────────────────────────────────────
describe("F2: Support Inbox saved filters (localStorage)", () => {
  const inbox = readFile("client/src/pages/BorrowerSupportInbox.tsx");

  it("F2-1: statusFilter initialises from localStorage key supportInbox_statusFilter", () => {
    const initBlock = sliceFrom(inbox, "localStorage.getItem(\"supportInbox_statusFilter", 200);
    expect(initBlock).toContain("supportInbox_statusFilter");
  });

  it("F2-2: typeFilter initialises from localStorage key supportInbox_typeFilter", () => {
    const initBlock = sliceFrom(inbox, "localStorage.getItem(\"supportInbox_typeFilter", 200);
    expect(initBlock).toContain("supportInbox_typeFilter");
  });

  it("F2-3: clicking a status tab persists the value to localStorage", () => {
    const clickBlock = sliceFrom(inbox, "setStatusFilter(s)", 200);
    expect(clickBlock).toContain("localStorage.setItem");
    expect(clickBlock).toContain("supportInbox_statusFilter");
  });

  it("F2-4: clicking a type chip persists the value to localStorage", () => {
    const clickBlock = sliceFrom(inbox, "setTypeFilter(t)", 200);
    expect(clickBlock).toContain("localStorage.setItem");
    expect(clickBlock).toContain("supportInbox_typeFilter");
  });

  it("F2-5: statusFilter defaults to 'open' when localStorage has no value", () => {
    const initBlock = sliceFrom(inbox, "supportInbox_statusFilter", 300);
    expect(initBlock).toContain("\"open\"");
  });

  it("F2-6: typeFilter defaults to 'all' when localStorage has no value", () => {
    const initBlock = sliceFrom(inbox, "supportInbox_typeFilter", 300);
    expect(initBlock).toContain("\"all\"");
  });

  it("F2-7: page is reset to 1 when status filter changes", () => {
    const clickBlock = sliceFrom(inbox, "setStatusFilter(s)", 200);
    expect(clickBlock).toContain("setPage(1)");
  });

  it("F2-8: page is reset to 1 when type filter changes", () => {
    const clickBlock = sliceFrom(inbox, "setTypeFilter(t)", 200);
    expect(clickBlock).toContain("setPage(1)");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// F3: Activity feed empty-state illustration
// ─────────────────────────────────────────────────────────────────────────────
describe("F3: Activity feed empty-state illustration", () => {
  const portal = readFile("client/src/pages/BorrowerPortal.tsx");

  it("F3-1: empty state is shown when activityItems is empty and not loading", () => {
    const emptyBlock = sliceFrom(portal, "Empty state illustration", 600);
    expect(emptyBlock).toContain("activityItems.length === 0");
    expect(emptyBlock).toContain("!activityLoading");
  });

  it("F3-2: empty state uses the Activity icon", () => {
    const emptyBlock = sliceFrom(portal, "Empty state illustration", 600);
    expect(emptyBlock).toContain("Activity");
  });

  it("F3-3: empty state shows a descriptive headline for 'all' category", () => {
    const emptyBlock = sliceFrom(portal, "No activity yet", 300);
    expect(emptyBlock).toContain("No activity yet");
  });

  it("F3-4: empty state shows category-specific headline when a filter is active", () => {
    const emptyBlock = sliceFrom(portal, "No ${activityCategory} events yet", 200);
    expect(emptyBlock).toContain("activityCategory");
  });

  it("F3-5: empty state shows a descriptive subtitle explaining what will appear", () => {
    const subtitleBlock = sliceFrom(portal, "Your loan activity will appear here", 200);
    expect(subtitleBlock).toContain("payments");
  });

  it("F3-6: empty state shows a 'View all events' CTA when a category filter is active", () => {
    // setActivityCategory appears in the onClick before the button label
    const ctaBlock = sliceFrom(portal, "setActivityCategory(\"all\")", 200);
    expect(ctaBlock).toContain("View all events");
  });

  it("F3-7: loading state shows a spinner when activityItems is empty and loading", () => {
    // Loader2 appears just before the 'Loading activity' text
    const loadingBlock = sliceFrom(portal, "Loader2 className=\"h-6 w-6 text-teal-400 animate-spin\"", 200);
    expect(loadingBlock).toContain("Loading activity");
  });

  it("F3-8: activity feed card is always rendered (not conditionally hidden)", () => {
    // The condition was changed from "(activityItems.length > 0 || activityCategory !== 'all')" to always show
    expect(portal).not.toContain("activityItems.length > 0 || activityCategory");
  });

  it("F3-9: Zap icon is used as accent decoration in the empty state", () => {
    // Zap appears ~700 chars after the comment marker
    const emptyBlock = sliceFrom(portal, "Empty state illustration", 800);
    expect(emptyBlock).toContain("Zap");
  });
});
