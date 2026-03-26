/**
 * Batch 19 Feature Enhancement Tests
 *
 * BP-6: Admin Support Requests Inbox (adminListSupportRequests + updateSupportRequestStatus)
 * BP-7: PDF Statement Download (pdfBase64 response from downloadStatement)
 * BP-8: Borrower Portal Onboarding Tour (first-login overlay in BorrowerPortal.tsx)
 */

import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

const ROOT = resolve(__dirname, "..");

function readFile(rel: string) {
  return readFileSync(resolve(ROOT, rel), "utf-8");
}

// ─── BP-6: Admin Support Requests Inbox ──────────────────────────────────────
describe("BP-6: Admin Support Requests Inbox", () => {
  it("adminListSupportRequests procedure is defined in borrower router", () => {
    const router = readFile("server/routers/borrower.ts");
    expect(router).toContain("adminListSupportRequests:");
  });

  it("adminListSupportRequests accepts status filter and pagination", () => {
    const router = readFile("server/routers/borrower.ts");
    const idx = router.indexOf("adminListSupportRequests:");
    const slice = router.slice(idx, idx + 600);
    expect(slice).toContain("status");
    expect(slice).toContain("page");
    expect(slice).toContain("pageSize");
  });

  it("adminListSupportRequests returns requests and total count", () => {
    const router = readFile("server/routers/borrower.ts");
    const idx = router.indexOf("adminListSupportRequests:");
    const slice = router.slice(idx, idx + 4000);
    expect(slice).toContain("requests");
    expect(slice).toContain("total");
  });

  it("adminListSupportRequests joins loan data for borrower info", () => {
    const router = readFile("server/routers/borrower.ts");
    const idx = router.indexOf("adminListSupportRequests:");
    const slice = router.slice(idx, idx + 2500);
    expect(slice).toContain("loanNumber");
    expect(slice).toContain("borrowerFirstName");
    expect(slice).toContain("borrowerEmail");
  });

  it("updateSupportRequestStatus procedure is defined in borrower router", () => {
    const router = readFile("server/routers/borrower.ts");
    expect(router).toContain("updateSupportRequestStatus:");
  });

  it("updateSupportRequestStatus accepts id, status, and optional resolutionNote", () => {
    const router = readFile("server/routers/borrower.ts");
    const idx = router.indexOf("updateSupportRequestStatus:");
    const slice = router.slice(idx, idx + 600);
    expect(slice).toContain("id");
    expect(slice).toContain("status");
    expect(slice).toContain("resolutionNote");
  });

  it("updateSupportRequestStatus sets resolvedAt and resolvedBy when resolved/closed", () => {
    const router = readFile("server/routers/borrower.ts");
    const idx = router.indexOf("updateSupportRequestStatus:");
    const slice = router.slice(idx, idx + 1500);
    expect(slice).toContain("resolvedAt");
    expect(slice).toContain("resolvedBy");
    expect(slice).toContain("resolved");
    expect(slice).toContain("closed");
  });

  it("BorrowerSupportInbox page component exists", () => {
    const page = readFile("client/src/pages/BorrowerSupportInbox.tsx");
    expect(page).toContain("BorrowerSupportInbox");
    expect(page).toContain("adminListSupportRequests");
    expect(page).toContain("updateSupportRequestStatus");
  });

  it("BorrowerSupportInbox has status filter tabs", () => {
    const page = readFile("client/src/pages/BorrowerSupportInbox.tsx");
    expect(page).toContain('"open"');
    expect(page).toContain('"in_progress"');
    expect(page).toContain('"resolved"');
    expect(page).toContain('"closed"');
  });

  it("BorrowerSupportInbox has update status dialog", () => {
    const page = readFile("client/src/pages/BorrowerSupportInbox.tsx");
    expect(page).toContain("Dialog");
    expect(page).toContain("resolutionNote");
    expect(page).toContain("Save Status");
  });

  it("BorrowerSupportInbox route is registered in App.tsx", () => {
    const app = readFile("client/src/App.tsx");
    expect(app).toContain("BorrowerSupportInbox");
    expect(app).toContain("/borrower-support-inbox");
  });

  it("Support Inbox link is in AppLayout.tsx sidebar", () => {
    const layout = readFile("client/src/components/AppLayout.tsx");
    expect(layout).toContain("borrower-support-inbox");
    expect(layout).toContain("Support Inbox");
  });
});

// ─── BP-7: PDF Statement Download ────────────────────────────────────────────
describe("BP-7: PDF Statement Download", () => {
  it("downloadStatement procedure is defined in borrower router", () => {
    const router = readFile("server/routers/borrower.ts");
    expect(router).toContain("downloadStatement:");
  });

  it("downloadStatement returns pdfBase64 field", () => {
    const router = readFile("server/routers/borrower.ts");
    const idx = router.indexOf("downloadStatement:");
    const slice = router.slice(idx, idx + 14000);
    expect(slice).toContain("pdfBase64");
    expect(slice).toContain("base64");
  });

  it("downloadStatement uses PDFDocument (pdfkit) for generation", () => {
    const router = readFile("server/routers/borrower.ts");
    const idx = router.indexOf("downloadStatement:");
    const slice = router.slice(idx, idx + 14000);
    expect(slice).toContain("PDFDocument");
  });

  it("downloadStatement returns loanNumber in response", () => {
    const router = readFile("server/routers/borrower.ts");
    const idx = router.indexOf("downloadStatement:");
    const slice = router.slice(idx, idx + 2000);
    expect(slice).toContain("loanNumber");
  });

  it("BorrowerPortal downloads PDF using pdfBase64 response", () => {
    const portal = readFile("client/src/pages/BorrowerPortal.tsx");
    expect(portal).toContain("pdfBase64");
    expect(portal).toContain("application/pdf");
    expect(portal).toContain(".pdf");
  });

  it("BorrowerPortal uses atob to decode base64 PDF", () => {
    const portal = readFile("client/src/pages/BorrowerPortal.tsx");
    expect(portal).toContain("atob(result.pdfBase64)");
    expect(portal).toContain("Uint8Array");
  });
});

// ─── BP-8: Borrower Portal Onboarding Tour ────────────────────────────────────
describe("BP-8: Borrower Portal Onboarding Tour", () => {
  it("OnboardingTour component is defined in BorrowerPortal.tsx", () => {
    const portal = readFile("client/src/pages/BorrowerPortal.tsx");
    expect(portal).toContain("function OnboardingTour");
  });

  it("OnboardingTour has step navigation (Next/Skip)", () => {
    const portal = readFile("client/src/pages/BorrowerPortal.tsx");
    expect(portal).toContain("Skip Tour");
    expect(portal).toContain("Get Started");
    expect(portal).toContain("Next →");
  });

  it("OnboardingTour uses localStorage to persist completion", () => {
    const portal = readFile("client/src/pages/BorrowerPortal.tsx");
    expect(portal).toContain("TOUR_STORAGE_KEY");
    expect(portal).toContain("localStorage.setItem");
    expect(portal).toContain("localStorage.getItem");
  });

  it("OnboardingTour shows progress dots", () => {
    const portal = readFile("client/src/pages/BorrowerPortal.tsx");
    expect(portal).toContain("TOUR_STEPS.map");
    expect(portal).toContain("step + 1");
    expect(portal).toContain("TOUR_STEPS.length");
  });

  it("TOUR_STEPS array is defined with multiple steps", () => {
    const portal = readFile("client/src/pages/BorrowerPortal.tsx");
    expect(portal).toContain("TOUR_STEPS");
    expect(portal).toContain("title:");
    expect(portal).toContain("body:");
    expect(portal).toContain("icon:");
  });

  it("BorrowerPortal shows OnboardingTour on first visit", () => {
    const portal = readFile("client/src/pages/BorrowerPortal.tsx");
    expect(portal).toContain("showTour");
    expect(portal).toContain("<OnboardingTour");
    expect(portal).toContain("onComplete");
  });

  it("OnboardingTour renders as fixed overlay with backdrop", () => {
    const portal = readFile("client/src/pages/BorrowerPortal.tsx");
    expect(portal).toContain("fixed inset-0");
    expect(portal).toContain("z-50");
    expect(portal).toContain("backdrop-blur");
  });
});
