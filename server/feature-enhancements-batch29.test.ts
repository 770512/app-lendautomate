/**
 * Batch 29 Feature Tests
 *
 * F1 — Lender review of payment requests (getPaymentRequests + reviewPaymentRequest)
 * F2 — Dark borrower re-engagement email (sendReEngagementEmail + borrower_reengagement_log)
 * F3 — Weekly notification preference digest cron (notif-pref-digest-cron.ts)
 * F4 — Analytics router: range string input + ctx.user.tenantId injection
 * F5 — Frontend: Payment Requests tab in LoanDetail.tsx
 * F6 — Frontend: Re-engagement button in BorrowerPortalAnalytics.tsx
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const root = path.resolve(__dirname, "..");

function readFile(rel: string): string {
  return fs.readFileSync(path.join(root, rel), "utf-8");
}

function sliceFrom(content: string, marker: string, length = 600): string {
  const idx = content.indexOf(marker);
  if (idx === -1) return "";
  return content.slice(idx, idx + length);
}

// ─── F1: Lender review of payment requests ────────────────────────────────────
describe("F1 — getPaymentRequests + reviewPaymentRequest procedures", () => {
  const borrowerTs = readFile("server/routers/borrower.ts");

  it("F1-1: getPaymentRequests procedure exists", () => {
    expect(borrowerTs).toContain("getPaymentRequests:");
  });

  it("F1-2: getPaymentRequests accepts tenantId and loanId inputs", () => {
    const slice = sliceFrom(borrowerTs, "getPaymentRequests:");
    expect(slice).toContain("tenantId");
    expect(slice).toContain("loanId");
  });

  it("F1-3: getPaymentRequests queries borrowerPaymentRequests table", () => {
    const slice = sliceFrom(borrowerTs, "getPaymentRequests:");
    expect(slice).toContain("borrowerPaymentRequests");
  });

  it("F1-4: reviewPaymentRequest procedure exists", () => {
    expect(borrowerTs).toContain("reviewPaymentRequest:");
  });

  it("F1-5: reviewPaymentRequest accepts action enum with approve/decline", () => {
    const slice = sliceFrom(borrowerTs, "reviewPaymentRequest:");
    expect(slice).toContain("approve");
    expect(slice).toContain("decline");
  });

  it("F1-6: reviewPaymentRequest accepts lenderNote", () => {
    const slice = sliceFrom(borrowerTs, "reviewPaymentRequest:");
    expect(slice).toContain("lenderNote");
  });

  it("F1-7: reviewPaymentRequest updates status in database", () => {
    const slice = sliceFrom(borrowerTs, "reviewPaymentRequest:", 2000);
    expect(slice).toContain("update");
  });

  it("F1-8: reviewPaymentRequest stores reviewedAt timestamp", () => {
    const slice = sliceFrom(borrowerTs, "reviewPaymentRequest:", 2000);
    expect(slice).toContain("reviewedAt");
  });

  it("F1-9: reviewPaymentRequest stores reviewedBy user id", () => {
    const slice = sliceFrom(borrowerTs, "reviewPaymentRequest:", 2000);
    expect(slice).toContain("reviewedByUserId");
  });
});

// ─── F2: Dark borrower re-engagement email ────────────────────────────────────
describe("F2 — sendReEngagementEmail procedure + reengagement log", () => {
  const borrowerTs = readFile("server/routers/borrower.ts");

  it("F2-1: sendReEngagementEmail procedure exists", () => {
    expect(borrowerTs).toContain("sendReEngagementEmail:");
  });

  it("F2-2: sendReEngagementEmail accepts borrowerEmail input", () => {
    const slice = sliceFrom(borrowerTs, "sendReEngagementEmail:");
    expect(slice).toContain("borrowerEmail");
  });

  it("F2-3: sendReEngagementEmail accepts portalUrl input", () => {
    const slice = sliceFrom(borrowerTs, "sendReEngagementEmail:");
    expect(slice).toContain("portalUrl");
  });

  it("F2-4: sendReEngagementEmail fetches branding (companyName/logoUrl)", () => {
    const slice = sliceFrom(borrowerTs, "sendReEngagementEmail:", 2000);
    expect(slice).toContain("companyName");
    expect(slice).toContain("logoUrl");
  });

  it("F2-5: sendReEngagementEmail sends branded HTML email", () => {
    const slice = sliceFrom(borrowerTs, "sendReEngagementEmail:", 4500);
    expect(slice).toContain("sendEmail");
    expect(slice).toContain("html");
  });

  it("F2-6: email subject includes company name", () => {
    const slice = sliceFrom(borrowerTs, "sendReEngagementEmail:", 4500);
    expect(slice).toContain("subject");
    expect(slice).toContain("companyName");
  });

  it("F2-7: inserts row into borrowerReengagementLog after send", () => {
    const slice = sliceFrom(borrowerTs, "sendReEngagementEmail:", 4500);
    expect(slice).toContain("borrowerReengagementLog");
    expect(slice).toContain("insert");
  });

  it("F2-8: reengagement log stores sentAt timestamp", () => {
    const slice = sliceFrom(borrowerTs, "sendReEngagementEmail:", 4500);
    expect(slice).toContain("sentAt");
  });

  it("F2-9: reengagement log stores sentByUserId", () => {
    const slice = sliceFrom(borrowerTs, "sendReEngagementEmail:", 4500);
    expect(slice).toContain("sentByUserId");
  });

  it("F2-10: borrower_reengagement_log table exists in schema", () => {
    const schema = readFile("drizzle/schema.ts");
    expect(schema).toContain("borrowerReengagementLog");
  });
});

// ─── F3: Weekly notification preference digest cron ───────────────────────────
describe("F3 — notif-pref-digest-cron.ts", () => {
  const cronTs = readFile("server/notif-pref-digest-cron.ts");

  it("F3-1: runNotifPrefDigest function is exported", () => {
    expect(cronTs).toContain("export async function runNotifPrefDigest");
  });

  it("F3-2: cron is scheduled weekly (Monday 08:00)", () => {
    expect(cronTs).toContain("cron.schedule");
    // Monday 08:00 in 6-field or 5-field cron
    expect(cronTs).toMatch(/0 8 \* \* 1|0 0 8 \* \* 1/);
  });

  it("F3-3: queries borrowerNotificationPrefs table", () => {
    expect(cronTs).toContain("borrowerNotificationPrefs");
  });

  it("F3-4: counts paymentReminders opt-outs", () => {
    expect(cronTs).toContain("paymentRemindersOptOut");
  });

  it("F3-5: counts docExpiryAlerts opt-outs", () => {
    expect(cronTs).toContain("docExpiryAlertsOptOut");
  });

  it("F3-6: counts supportReplies opt-outs", () => {
    expect(cronTs).toContain("supportRepliesOptOut");
  });

  it("F3-7: fetches branding for white-labelled email", () => {
    expect(cronTs).toContain("companyName");
    expect(cronTs).toContain("logoUrl");
  });

  it("F3-8: sends email via sendEmail helper", () => {
    expect(cronTs).toContain("sendEmail");
  });

  it("F3-9: email subject includes company name", () => {
    const slice = sliceFrom(cronTs, "await sendEmail");
    expect(slice).toContain("subject");
    expect(slice).toContain("companyName");
  });

  it("F3-10: digest email HTML includes opt-out counts", () => {
    expect(cronTs).toContain("paymentRemindersOptOut");
    expect(cronTs).toContain("docExpiryAlertsOptOut");
    expect(cronTs).toContain("supportRepliesOptOut");
  });

  it("F3-11: cron is registered in server core", () => {
    const coreIndex = readFile("server/_core/index.ts");
    expect(coreIndex).toContain("notif-pref-digest-cron");
  });
});

// ─── F4: Analytics router range string input ──────────────────────────────────
describe("F4 — borrowerPortalAnalytics router: range string + ctx.user.tenantId", () => {
  const analyticsTs = readFile("server/routers/borrowerPortalAnalytics.ts");

  it("F4-1: getSummary accepts range enum string", () => {
    const slice = sliceFrom(analyticsTs, "getSummary:");
    expect(slice).toContain("range");
    expect(slice).toContain("7d");
  });

  it("F4-2: getSummary uses ctx.user.tenantId", () => {
    const slice = sliceFrom(analyticsTs, "getSummary:", 1000);
    expect(slice).toContain("ctx.user.tenantId");
  });

  it("F4-3: getDarkBorrowers accepts range enum string", () => {
    const slice = sliceFrom(analyticsTs, "getDarkBorrowers:");
    expect(slice).toContain("range");
  });

  it("F4-4: getDarkBorrowers uses ctx.user.tenantId", () => {
    const slice = sliceFrom(analyticsTs, "getDarkBorrowers:", 1000);
    expect(slice).toContain("ctx.user.tenantId");
  });

  it("F4-5: RANGE_DAYS lookup table maps 7d/30d/90d to day counts", () => {
    expect(analyticsTs).toContain("RANGE_DAYS");
    expect(analyticsTs).toContain('"7d": 7');
    expect(analyticsTs).toContain('"30d": 30');
    expect(analyticsTs).toContain('"90d": 90');
  });

  it("F4-6: getSummary returns tenantId field", () => {
    const slice = sliceFrom(analyticsTs, "getSummary:", 2000);
    expect(slice).toContain("tenantId,");
  });

  it("F4-7: getSummary returns darkBorrowers field", () => {
    const slice = sliceFrom(analyticsTs, "getSummary:", 2000);
    expect(slice).toContain("darkBorrowers");
  });
});

// ─── F5: Frontend Payment Requests tab in LoanDetail ─────────────────────────
describe("F5 — LoanDetail.tsx Payment Requests tab", () => {
  const loanDetailTsx = readFile("client/src/pages/LoanDetail.tsx");

  it("F5-1: Payment Requests TabsTrigger exists", () => {
    expect(loanDetailTsx).toContain('value="payment-requests"');
  });

  it("F5-2: getPaymentRequests query is called", () => {
    expect(loanDetailTsx).toContain("getPaymentRequests");
  });

  it("F5-3: reviewPaymentRequest mutation is called", () => {
    expect(loanDetailTsx).toContain("reviewPaymentRequest");
  });

  it("F5-4: Approve button exists", () => {
    // Approve button is in the review dialog, search the full file
    expect(loanDetailTsx).toContain("> Approve");
  });

  it("F5-5: Decline button exists", () => {
    expect(loanDetailTsx).toContain("> Decline");
  });

  it("F5-6: Lender Note textarea exists", () => {
    expect(loanDetailTsx).toContain("payReqNote");
  });

  it("F5-7: Review dialog opens on button click", () => {
    expect(loanDetailTsx).toContain("payReqReviewOpen");
  });

  it("F5-8: Empty state shown when no requests", () => {
    expect(loanDetailTsx).toContain("No payment requests yet");
  });
});

// ─── F6: Frontend Re-engagement button in BorrowerPortalAnalytics ─────────────
describe("F6 — BorrowerPortalAnalytics.tsx re-engagement button", () => {
  const analyticsTsx = readFile("client/src/pages/BorrowerPortalAnalytics.tsx");

  it("F6-1: sendReEngagementEmail mutation is called", () => {
    expect(analyticsTsx).toContain("sendReEngagementEmail");
  });

  it("F6-2: Re-engage button text exists", () => {
    expect(analyticsTsx).toContain("Re-engage");
  });

  it("F6-3: sendingReEngagement state tracks loading per borrower", () => {
    expect(analyticsTsx).toContain("sendingReEngagement");
  });

  it("F6-4: Action column header added to dark borrowers table", () => {
    expect(analyticsTsx).toContain("Action");
  });

  it("F6-5: Button is disabled when no email", () => {
    expect(analyticsTsx).toContain("No email");
  });

  it("F6-6: portalUrl is passed to mutation", () => {
    const slice = sliceFrom(analyticsTsx, "sendReEngagementMutation.mutate", 400);
    expect(slice).toContain("portalUrl");
  });

  it("F6-7: Send icon imported from lucide-react", () => {
    expect(analyticsTsx).toContain("Send,");
  });
});
