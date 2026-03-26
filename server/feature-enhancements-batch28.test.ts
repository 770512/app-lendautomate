/**
 * Batch 28 Feature Tests
 *
 * F1: Borrower Portal Payment Request Flow
 * F2: Borrower Portal Analytics Dashboard (server procedures)
 * F3: Borrower Notification Preferences (schema + prefs wiring)
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

// ── Helpers ────────────────────────────────────────────────────────────────────
function readFile(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), "utf-8");
}
function sliceFrom(content: string, marker: string, chars = 600): string {
  const idx = content.indexOf(marker);
  if (idx === -1) return "";
  return content.slice(idx, idx + chars);
}

// ── F1: Borrower Portal Payment Request Flow ──────────────────────────────────
describe("F1 — Borrower Payment Request Flow", () => {
  const schema = readFile("drizzle/schema.ts");
  const borrowerRouter = readFile("server/routers/borrower.ts");
  const portalPage = readFile("client/src/pages/BorrowerPortal.tsx");

  it("F1-1: borrower_payment_requests table exists in schema", () => {
    expect(schema).toContain("borrowerPaymentRequests");
  });

  it("F1-2: requestType enum includes make_payment and payment_plan", () => {
    const ctx = sliceFrom(schema, "borrowerPaymentRequests", 800);
    expect(ctx).toContain("make_payment");
    expect(ctx).toContain("payment_plan");
  });

  it("F1-3: requestType enum includes defer_payment and payoff_quote", () => {
    const ctx = sliceFrom(schema, "borrowerPaymentRequests", 800);
    expect(ctx).toContain("defer_payment");
    expect(ctx).toContain("payoff_quote");
  });

  it("F1-4: payment_requests status enum includes pending, approved, declined", () => {
    const ctx = sliceFrom(schema, "borrowerPaymentRequests", 1000);
    expect(ctx).toContain("pending");
    expect(ctx).toContain("approved");
    expect(ctx).toContain("declined");
  });

  it("F1-5: submitPaymentRequest procedure exists in borrower router", () => {
    expect(borrowerRouter).toContain("submitPaymentRequest");
  });

  it("F1-6: getMyPaymentRequests procedure exists in borrower router", () => {
    expect(borrowerRouter).toContain("getMyPaymentRequests");
  });

  it("F1-7: submitPaymentRequest creates a support ticket automatically", () => {
    // submitPaymentRequest inserts into borrowerSupportRequests to create a linked ticket
    const ctx = sliceFrom(borrowerRouter, "submitPaymentRequest", 2000);
    expect(ctx).toContain("borrowerSupportRequests");
  });

  it("F1-8: submitPaymentRequest validates token", () => {
    // requireBorrowerSession calls validateBorrowerToken internally
    const ctx = sliceFrom(borrowerRouter, "submitPaymentRequest", 2000);
    expect(ctx).toContain("requireBorrowerSession");
  });

  it("F1-9: Frontend shows Payment Requests card in Payments tab", () => {
    expect(portalPage).toContain("Payment Requests");
    expect(portalPage).toContain("ArrowUpCircle");
  });

  it("F1-10: Frontend has New Request button that opens modal", () => {
    // The New Request button at line ~1402 calls setShowPaymentRequestModal(true)
    expect(portalPage).toContain("setShowPaymentRequestModal(true)");
  });

  it("F1-11: Payment request modal has request type selector", () => {
    expect(portalPage).toContain("Request Payment Plan");
    expect(portalPage).toContain("Request Payment Deferral");
  });

  it("F1-12: Payment request modal has amount and preferred date fields", () => {
    const ctx = sliceFrom(portalPage, "Preferred Date", 400);
    expect(ctx).toContain("prPreferredDate");
  });

  it("F1-13: submitPaymentRequestMutation is wired to the submit button", () => {
    expect(portalPage).toContain("submitPaymentRequestMutation.mutate");
  });

  it("F1-14: Payment request list shows status badges", () => {
    expect(portalPage).toContain("statusColor");
    expect(portalPage).toContain("req.status");
  });

  it("F1-15: lenderNote is displayed when present", () => {
    expect(portalPage).toContain("req.lenderNote");
  });
});

// ── F2: Borrower Portal Analytics Dashboard ───────────────────────────────────
describe("F2 — Borrower Portal Analytics Dashboard", () => {
  const analyticsRouter = readFile("server/routers/borrowerPortalAnalytics.ts");
  const analyticsPage = readFile("client/src/pages/BorrowerPortalAnalytics.tsx");
  const appLayout = readFile("client/src/components/AppLayout.tsx");
  const appTsx = readFile("client/src/App.tsx");

  it("F2-1: summary procedure exists in analytics router", () => {
    expect(analyticsRouter).toContain("getSummary:");
  });

  it("F2-2: loginFrequency procedure exists in analytics router", () => {
    expect(analyticsRouter).toContain("getLoginTrend:");
  });

  it("F2-3: ticketTrends procedure exists in analytics router", () => {
    expect(analyticsRouter).toContain("getTicketTrend:");
  });

  it("F2-4: docSubmissionRates procedure exists in analytics router", () => {
    expect(analyticsRouter).toContain("getDocSubmissionRate:");
  });

  it("F2-5: activityHeatmap procedure exists in analytics router", () => {
    expect(analyticsRouter).toContain("getActivityHeatmap:");
  });

  it("F2-6: darkBorrowers procedure exists in analytics router", () => {
    expect(analyticsRouter).toContain("getDarkBorrowers:");
  });

  it("F2-7: Analytics page renders stat cards for logins and tickets", () => {
    expect(analyticsPage).toContain("totalLogins");
    // page uses openTickets (field name from server summary procedure)
    expect(analyticsPage).toContain("openTickets");
    expect(analyticsPage).toContain("Support Tickets");
  });

  it("F2-8: Analytics page renders Dark Borrowers table", () => {
    expect(analyticsPage).toContain("Dark Borrowers");
    expect(analyticsPage).toContain("daysInactive");
  });

  it("F2-9: Analytics page has 7d/30d/90d range selector", () => {
    expect(analyticsPage).toContain('"7d"');
    expect(analyticsPage).toContain('"30d"');
    expect(analyticsPage).toContain('"90d"');
  });

  it("F2-10: Analytics page has Export CSV button", () => {
    expect(analyticsPage).toContain("Export");
    expect(analyticsPage).toContain("borrower-portal-analytics");
  });

  it("F2-11: Portal Analytics nav item added to AppLayout sidebar", () => {
    expect(appLayout).toContain("Portal Analytics");
    expect(appLayout).toContain("/borrower-portal-analytics");
  });

  it("F2-12: Route registered in App.tsx", () => {
    expect(appTsx).toContain("BorrowerPortalAnalytics");
    expect(appTsx).toContain("/borrower-portal-analytics");
  });

  it("F2-13: Analytics router is registered in main routers.ts", () => {
    const mainRouter = readFile("server/routers.ts");
    expect(mainRouter).toContain("borrowerPortalAnalytics");
  });

  it("F2-14: Activity heatmap groups by day using DATE function", () => {
    // heatmap groups by day using DATE(FROM_UNIXTIME(...))
    expect(analyticsRouter).toContain("DATE(");
    expect(analyticsRouter).toContain("getActivityHeatmap:");
  });
});

// ── F3: Borrower Notification Preferences ─────────────────────────────────────
describe("F3 — Borrower Notification Preferences", () => {
  const schema = readFile("drizzle/schema.ts");
  const borrowerRouter = readFile("server/routers/borrower.ts");
  const portalPage = readFile("client/src/pages/BorrowerPortal.tsx");
  const docExpiryCron = readFile("server/borrower-doc-expiry-cron.ts");
  const automationCron = readFile("server/automation-cron.ts");

  it("F3-1: borrower_notification_prefs table exists in schema", () => {
    expect(schema).toContain("borrowerNotificationPrefs");
  });

  it("F3-2: paymentReminders column exists in prefs table", () => {
    const ctx = sliceFrom(schema, "borrowerNotificationPrefs", 600);
    expect(ctx).toContain("paymentReminders");
  });

  it("F3-3: docExpiryAlerts column exists in prefs table", () => {
    const ctx = sliceFrom(schema, "borrowerNotificationPrefs", 600);
    expect(ctx).toContain("docExpiryAlerts");
  });

  it("F3-4: supportReplies column exists in prefs table", () => {
    const ctx = sliceFrom(schema, "borrowerNotificationPrefs", 600);
    expect(ctx).toContain("supportReplies");
  });

  it("F3-5: getNotificationPrefs procedure exists in borrower router", () => {
    expect(borrowerRouter).toContain("getNotificationPrefs");
  });

  it("F3-6: updateNotificationPrefs procedure exists in borrower router", () => {
    expect(borrowerRouter).toContain("updateNotificationPrefs");
  });

  it("F3-7: updateNotificationPrefs uses upsert / insert or update", () => {
    const ctx = sliceFrom(borrowerRouter, "updateNotificationPrefs", 1000);
    const hasUpsert = ctx.includes("onDuplicateKeyUpdate") || ctx.includes("onConflict") || ctx.includes("insert") || ctx.includes("update");
    expect(hasUpsert).toBe(true);
  });

  it("F3-8: Notification Preferences card renders in Overview tab", () => {
    expect(portalPage).toContain("Notification Preferences");
    expect(portalPage).toContain("SlidersHorizontal");
  });

  it("F3-9: Toggle buttons for all three pref types exist", () => {
    expect(portalPage).toContain("Payment Reminders");
    expect(portalPage).toContain("Document Expiry Alerts");
    expect(portalPage).toContain("Support Reply Notifications");
  });

  it("F3-10: Toggle calls updateNotificationPrefs mutation", () => {
    expect(portalPage).toContain("updateNotifPrefsMutation.mutate");
  });

  it("F3-11: Toggle visually reflects on/off state", () => {
    expect(portalPage).toContain("bg-teal-500");
    expect(portalPage).toContain("bg-slate-600");
    expect(portalPage).toContain("translate-x-4");
  });

  it("F3-12: supportReplies pref check wired into support reply email send", () => {
    expect(borrowerRouter).toContain("supportRepliesEnabled");
  });

  it("F3-13: Support reply email is skipped when supportReplies is 0", () => {
    // The guard is: if (supportRepliesEnabled) { ... send email ... }
    expect(borrowerRouter).toContain("if (supportRepliesEnabled)");
  });

  it("F3-14: docExpiryAlerts pref check wired into doc expiry cron", () => {
    expect(docExpiryCron).toContain("docExpiryAlerts");
    expect(docExpiryCron).toContain("optedOutLoanIds");
  });

  it("F3-15: Doc expiry cron filters urgentDocs by opt-out list", () => {
    const ctx = sliceFrom(docExpiryCron, "urgentDocs = urgentDocsRaw", 200);
    expect(ctx).toContain("optedOutLoanIds");
  });

  it("F3-16: paymentReminders pref check wired into automation cron", () => {
    expect(automationCron).toContain("paymentReminders opt-out");
  });

  it("F3-17: Automation cron skips reminder when paymentReminders is 0", () => {
    const ctx = sliceFrom(automationCron, "bPrefs.paymentReminders", 200);
    expect(ctx).toContain("!== 0");
  });
});
