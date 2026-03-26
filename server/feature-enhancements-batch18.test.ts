/**
 * Batch 18 Tests — Borrower Portal Full Audit Fixes
 * BP-1: downloadStatement procedure
 * BP-2: submitSupportRequest + getMySupportRequests procedures
 * BP-3: Send Portal Link button in BorrowerPortalTab
 * BP-4: Bulk Send Portal Links in BorrowerPortalBranding + bulkSendPortalLinks procedure
 * BP-5: Mobile-responsive classes in BorrowerLogin
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const BASE = path.resolve(__dirname, "..");

function readFile(rel: string) {
  return fs.readFileSync(path.join(BASE, rel), "utf-8");
}

// ─── BP-1: downloadStatement ──────────────────────────────────────────────────
describe("BP-1: downloadStatement procedure", () => {
  it("procedure is defined in borrower router", () => {
    const router = readFile("server/routers/borrower.ts");
    expect(router).toContain("downloadStatement:");
  });

  it("procedure returns pdfBase64 and loanNumber fields", () => {
    const router = readFile("server/routers/borrower.ts");
    const idx = router.indexOf("downloadStatement");
    const slice = router.slice(idx, idx + 15000);
    expect(slice).toContain("pdfBase64");
    expect(slice).toContain("loanNumber");
  });

  it("statement HTML includes payment schedule section", () => {
    const router = readFile("server/routers/borrower.ts");
    const idx = router.indexOf("downloadStatement:");
    const slice = router.slice(idx, idx + 9000);
    expect(slice).toContain("Payment Schedule");
    expect(slice).toContain("Payment History");
  });

  it("Download Statement button is in BorrowerPortal.tsx Payments tab", () => {
    const portal = readFile("client/src/pages/BorrowerPortal.tsx");
    expect(portal).toContain("Download Statement");
    expect(portal).toContain("downloadStatement.query");
  });

  it("statement download triggers a PDF file download with correct filename", () => {
    const portal = readFile("client/src/pages/BorrowerPortal.tsx");
    expect(portal).toContain("loan-statement-");
    expect(portal).toContain(".pdf");
    expect(portal).toContain("URL.createObjectURL");
  });
});

// ─── BP-2: submitSupportRequest + getMySupportRequests ───────────────────────
describe("BP-2: Support / Callback Request flow", () => {
  it("borrower_support_requests table is defined in schema", () => {
    const schema = readFile("drizzle/schema.ts");
    expect(schema).toContain("borrower_support_requests");
    expect(schema).toContain("borrowerSupportRequests");
  });

  it("schema has all required columns", () => {
    const schema = readFile("drizzle/schema.ts");
    const idx = schema.indexOf("borrower_support_requests");
    const slice = schema.slice(idx, idx + 1500);
    expect(slice).toContain("requestType");
    expect(slice).toContain("subject");
    expect(slice).toContain("message");
    expect(slice).toContain("status");
    expect(slice).toContain("preferredCallbackTime");
    expect(slice).toContain("preferredCallbackPhone");
    expect(slice).toContain("resolutionNote");
  });

  it("submitSupportRequest procedure is defined in borrower router", () => {
    const router = readFile("server/routers/borrower.ts");
    expect(router).toContain("submitSupportRequest:");
  });

  it("submitSupportRequest validates requestType as enum", () => {
    const router = readFile("server/routers/borrower.ts");
    const idx = router.indexOf("submitSupportRequest:");
    const slice = router.slice(idx, idx + 600);
    expect(slice).toContain("z.enum");
    expect(slice).toContain("callback");
    expect(slice).toContain("payment_issue");
  });

  it("submitSupportRequest notifies owner on submission", () => {
    const router = readFile("server/routers/borrower.ts");
    const idx2 = router.indexOf("submitSupportRequest");
    const slice2 = router.slice(idx2, idx2 + 2500);
    expect(slice2).toContain("notifyOwner");
    expect(slice2).toContain("Support Request");
  });

  it("getMySupportRequests procedure is defined in borrower router", () => {
    const router = readFile("server/routers/borrower.ts");
    expect(router).toContain("getMySupportRequests:");
  });

  it("SupportTab component is in BorrowerPortal.tsx", () => {
    const portal = readFile("client/src/pages/BorrowerPortal.tsx");
    expect(portal).toContain("function SupportTab");
    expect(portal).toContain("getMySupportRequests");
    expect(portal).toContain("submitSupportRequest");
  });

  it("Support tab trigger is in BorrowerPortal.tsx", () => {
    const portal = readFile("client/src/pages/BorrowerPortal.tsx");
    expect(portal).toContain('value="support"');
    expect(portal).toContain("<SupportTab");
    expect(portal).toContain("token={token}");
  });

  it("SupportTab shows callback fields when requestType is callback", () => {
    const portal = readFile("client/src/pages/BorrowerPortal.tsx");
    expect(portal).toContain("preferredCallbackTime");
    expect(portal).toContain("preferredCallbackPhone");
    expect(portal).toContain('form.requestType === "callback"');
  });
});

// ─── BP-3: Send Portal Link button in BorrowerPortalTab ──────────────────────
describe("BP-3: Send Portal Link email button", () => {
  it("Email Link button is in BorrowerPortalTab.tsx", () => {
    const tab = readFile("client/src/components/BorrowerPortalTab.tsx");
    expect(tab).toContain("Email Link");
    expect(tab).toContain("handleSendLink");
  });

  it("sendLinkMutation uses trpc.borrower.sendPortalLink", () => {
    const tab = readFile("client/src/components/BorrowerPortalTab.tsx");
    expect(tab).toContain("trpc.borrower.sendPortalLink.useMutation");
  });

  it("button shows loading state while sending", () => {
    const tab = readFile("client/src/components/BorrowerPortalTab.tsx");
    expect(tab).toContain("Sending…");
    expect(tab).toContain("sendLinkMutation.isPending");
  });
});

// ─── BP-4: Bulk Send Portal Links ────────────────────────────────────────────
describe("BP-4: Bulk Send Portal Links", () => {
  it("bulkSendPortalLinks procedure is defined in borrower router", () => {
    const router = readFile("server/routers/borrower.ts");
    expect(router).toContain("bulkSendPortalLinks:");
  });

  it("bulkSendPortalLinks accepts loanIds array and origin", () => {
    const router = readFile("server/routers/borrower.ts");
    const idx = router.indexOf("bulkSendPortalLinks:");
    const slice = router.slice(idx, idx + 500);
    expect(slice).toContain("loanIds");
    expect(slice).toContain("origin");
    expect(slice).toContain("z.array");
  });

  it("bulkSendPortalLinks returns sent/skipped/failed counts", () => {
    const router = readFile("server/routers/borrower.ts");
    const idx = router.indexOf("bulkSendPortalLinks:");
    const slice = router.slice(idx, idx + 2000);
    expect(slice).toContain("sent");
    expect(slice).toContain("skipped");
    expect(slice).toContain("failed");
  });

  it("Bulk Send Portal Links card is in BorrowerPortalBranding.tsx", () => {
    const branding = readFile("client/src/pages/BorrowerPortalBranding.tsx");
    expect(branding).toContain("Bulk Send Portal Links");
    expect(branding).toContain("bulkSendPortalLinks");
  });

  it("Bulk send button shows active loan count", () => {
    const branding = readFile("client/src/pages/BorrowerPortalBranding.tsx");
    expect(branding).toContain("allLoans.length");
    expect(branding).toContain("Send to All Active Borrowers");
  });

  it("Bulk send result shows sent/skipped/failed breakdown", () => {
    const branding = readFile("client/src/pages/BorrowerPortalBranding.tsx");
    expect(branding).toContain("bulkResult");
    expect(branding).toContain("bulkResult.sent");
    expect(branding).toContain("bulkResult.skipped");
  });
});

// ─── BP-5: Mobile-responsive polish ──────────────────────────────────────────
describe("BP-5: Mobile-responsive BorrowerLogin", () => {
  it("BorrowerLogin has responsive padding classes", () => {
    const login = readFile("client/src/pages/BorrowerLogin.tsx");
    expect(login).toContain("sm:px-6");
  });

  it("BorrowerLogin card is centered with mx-auto", () => {
    const login = readFile("client/src/pages/BorrowerLogin.tsx");
    expect(login).toContain("mx-auto");
  });
});
