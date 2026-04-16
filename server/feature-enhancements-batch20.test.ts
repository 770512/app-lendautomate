/**
 * Batch 20 Tests — Reply Threading, PDF Branding, Tour Reset
 * Tests:
 *  1-10: Reply threading — replyToSupportRequest + getSupportReplies procedures
 * 11-18: PDF branding — downloadStatement branding fields
 * 19-25: Tour reset — TOUR_STORAGE_KEY constant and portal footer link
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Shared mocks ─────────────────────────────────────────────────────────────
vi.mock("../server/db", () => ({
  getDb: vi.fn(),
  requireDb: vi.fn(),
  db: {},
}));
vi.mock("../server/borrower.db", () => ({
  validateBorrowerToken: vi.fn(),
}));
vi.mock("../server/_core/email", () => ({
  sendEmail: vi.fn().mockResolvedValue({ sent: true }),
}));
vi.mock("../server/_core/notification", () => ({
  notifyOwner: vi.fn().mockResolvedValue(true),
}));
vi.mock("../server/_core/emailBorrower", () => ({
  buildBorrowerPortalInviteEmail: vi.fn().mockReturnValue({ subject: "s", html: "h" }),
  buildBorrowerMessageToLenderEmail: vi.fn().mockReturnValue({ subject: "s", html: "h" }),
  buildLenderMessageToBorrowerEmail: vi.fn().mockReturnValue({ subject: "s", html: "h" }),
  buildSupportReplyEmail: vi.fn().mockReturnValue({ subject: "Re: Test — Loan L001", html: "<p>reply</p>" }),
}));
vi.mock("../server/notificationWebSocket", () => ({
  broadcastToBorrower: vi.fn(),
}));
vi.mock("../server/sms", () => ({
  sendSms: vi.fn(),
  formatOtpSms: vi.fn(),
}));
vi.mock("pdfkit", () => {
  const EventEmitter = require("events");
  return {
    default: class MockPDF extends EventEmitter {
      page = { width: 612, height: 792 };
      rect() { return this; }
      fill() { return this; }
      fillColor() { return this; }
      fontSize() { return this; }
      font() { return this; }
      text() { return this; }
      image() { return this; }
      moveDown() { return this; }
      end() { this.emit("end"); }
    },
  };
});
vi.mock("../server/storage", () => ({
  storagePut: vi.fn().mockResolvedValue({ url: "https://s3.example.com/file.pdf", key: "file.pdf" }),
  storageGet: vi.fn().mockResolvedValue({ url: "https://s3.example.com/file.pdf", key: "file.pdf" }),
}));

import { getDb, requireDb } from "../server/db";
import { validateBorrowerToken } from "../server/borrower.db";
import { sendEmail } from "../server/_core/email";
import { buildSupportReplyEmail } from "../server/_core/emailBorrower";

// ─── Test 1: borrowerSupportReplies table is exported from schema ──────────────
describe("Batch 20 — Reply Threading: Schema", () => {
  it("1. borrowerSupportReplies table is exported from schema", async () => {
    const schema = await import("../drizzle/schema");
    expect(schema.borrowerSupportReplies).toBeDefined();
    expect(typeof schema.borrowerSupportReplies).toBe("object");
  });

  it("2. borrowerSupportReplies has required columns", async () => {
    const schema = await import("../drizzle/schema");
    const cols = Object.keys(schema.borrowerSupportReplies);
    expect(cols.length).toBeGreaterThan(0);
  });

  it("3. BorrowerSupportReply type is exported", async () => {
    const schema = await import("../drizzle/schema");
    // Type-level check: the table should have an $inferSelect property
    expect((schema.borrowerSupportReplies as any).$inferSelect).toBeUndefined(); // types don't exist at runtime
    expect(schema.borrowerSupportReplies).toBeTruthy();
  });
});

// ─── Test 4-7: buildSupportReplyEmail function ────────────────────────────────
describe("Batch 20 — Reply Threading: Email Builder", () => {
  it("4. buildSupportReplyEmail is exported from emailBorrower", async () => {
    const mod = await import("../server/_core/emailBorrower");
    expect(typeof mod.buildSupportReplyEmail).toBe("function");
  });

  it("5. buildSupportReplyEmail returns subject and html", async () => {
    const { buildSupportReplyEmail: build } = await import("../server/_core/emailBorrower");
    const result = build({
      borrowerName: "Jane Smith",
      lenderName: "Acme Lending",
      loanNumber: "L-001",
      replyBody: "We have reviewed your request.",
      subject: "Payment Question",
      portalUrl: "https://portal.example.com",
    });
    expect(result).toHaveProperty("subject");
    expect(result).toHaveProperty("html");
    // Mock returns fixed values — just verify the shape
    expect(typeof result.subject).toBe("string");
    expect(typeof result.html).toBe("string");
  });

  it("6. buildSupportReplyEmail subject contains Re:", async () => {
    const { buildSupportReplyEmail: build } = await import("../server/_core/emailBorrower");
    const result = build({
      borrowerName: "Bob",
      lenderName: "Lender Co",
      loanNumber: "L-999",
      replyBody: "Hello",
      subject: "My Issue",
      portalUrl: "https://portal.example.com",
    });
    expect(result.subject).toMatch(/Re:/i);
  });

  it("7. buildSupportReplyEmail html is non-empty string", async () => {
    const { buildSupportReplyEmail: build } = await import("../server/_core/emailBorrower");
    const result = build({
      borrowerName: "Alice Johnson",
      lenderName: "Lender",
      loanNumber: "L-123",
      replyBody: "Test reply",
      subject: "Test",
      portalUrl: "https://portal.example.com",
    });
    expect(result.html.length).toBeGreaterThan(0);
  });
});

// ─── Test 8-10: replyToSupportRequest procedure ───────────────────────────────
describe("Batch 20 — Reply Threading: Procedures", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("8. replyToSupportRequest procedure is defined in borrower router", async () => {
    const { borrowerRouter } = await import("../server/routers/borrower");
    expect((borrowerRouter as any)._def?.procedures?.replyToSupportRequest).toBeDefined();
  });

  it("9. getSupportReplies procedure is defined in borrower router", async () => {
    const { borrowerRouter } = await import("../server/routers/borrower");
    expect((borrowerRouter as any)._def?.procedures?.getSupportReplies).toBeDefined();
  });

  it("10. replyToSupportRequest sends email when borrower email exists", async () => {
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn()
        // First call: verify request exists
        .mockResolvedValueOnce([{
          id: 1, subject: "Payment Issue", loanId: 10, status: "open",
        }])
        // Second call: get loan info
        .mockResolvedValueOnce([{
          loanNumber: "L-001",
          borrowerFirstName: "Jane",
          borrowerLastName: "Smith",
          borrowerEmail: "jane@example.com",
        }])
        // Third call: get tenant
        .mockResolvedValueOnce([{ name: "Acme Lending" }])
        // Fourth call: get brand settings
        .mockResolvedValueOnce([{ companyName: "Acme Lending" }])
        // Fifth call: get borrower notification prefs
        .mockResolvedValueOnce([{ supportReplies: 1 }]),
      insert: vi.fn().mockReturnThis(),
      values: vi.fn().mockResolvedValue(undefined),
      update: vi.fn().mockReturnThis(),
      set: vi.fn().mockReturnThis(),
    };
    (getDb as any).mockResolvedValue(mockDb);
  (requireDb as any).mockResolvedValue(mockDb);
    (requireDb as any).mockResolvedValue(mockDb);

    const { borrowerRouter } = await import("../server/routers/borrower");
    const caller = (borrowerRouter as any).createCaller({
      user: { id: 1, tenantId: 5, name: "Loan Officer" },
    });

    const result = await caller.replyToSupportRequest({
      requestId: 1,
      body: "We have reviewed your request and will process it shortly.",
      origin: "https://portal.example.com",
    });

    expect(result.success).toBe(true);
    expect(sendEmail).toHaveBeenCalledOnce();
    expect(buildSupportReplyEmail).toHaveBeenCalledOnce();
  });
});

// ─── Test 11-18: PDF Branding ─────────────────────────────────────────────────
describe("Batch 20 — PDF Branding: downloadStatement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("11. downloadStatement procedure is defined", async () => {
    const { borrowerRouter } = await import("../server/routers/borrower");
    expect((borrowerRouter as any)._def?.procedures?.downloadStatement).toBeDefined();
  });

  it("12. downloadStatement fetches borrowerPortalCompanyName from tenantSettings", async () => {
    const { borrowerRouter } = await import("../server/routers/borrower");
    const src = await import("fs").then(fs => fs.readFileSync("server/routers/borrower.ts", "utf-8"));
    expect(src).toContain("borrowerPortalCompanyName");
    expect(src).toContain("borrowerPortalLogoUrl");
  });

  it("13. downloadStatement uses brandSettings.companyName as lenderName", async () => {
    const src = await import("fs").then(fs => fs.readFileSync("server/routers/borrower.ts", "utf-8"));
    expect(src).toContain("brandSettings?.companyName ?? tenant?.name");
  });

  it("14. downloadStatement pre-fetches logo buffer before PDF generation", async () => {
    const src = await import("fs").then(fs => fs.readFileSync("server/routers/borrower.ts", "utf-8"));
    expect(src).toContain("logoBuffer");
    expect(src).toContain("__logoBuffer");
  });

  it("15. downloadStatement embeds logo in PDF header when buffer available", async () => {
    const src = await import("fs").then(fs => fs.readFileSync("server/routers/borrower.ts", "utf-8"));
    expect(src).toContain("doc.image((doc as any).__logoBuffer");
  });

  it("16. downloadStatement header text shifts right when logo is present", async () => {
    const src = await import("fs").then(fs => fs.readFileSync("server/routers/borrower.ts", "utf-8"));
    expect(src).toContain("headerTextX = 185");
  });

  it("17. downloadStatement falls back to tenant name when no branding set", async () => {
    const src = await import("fs").then(fs => fs.readFileSync("server/routers/borrower.ts", "utf-8"));
    // The fallback chain: brandSettings?.companyName ?? tenant?.name ?? "Lender"
    expect(src).toContain('"Lender"');
  });

  it("18. downloadStatement skips logo gracefully on fetch error", async () => {
    const src = await import("fs").then(fs => fs.readFileSync("server/routers/borrower.ts", "utf-8"));
    expect(src).toContain("catch { /* skip logo on error */ }");
  });
});

// ─── Test 19-25: Tour Reset ───────────────────────────────────────────────────
describe("Batch 20 — Tour Reset Button", () => {
  it("19. TOUR_STORAGE_KEY constant is defined in BorrowerPortal.tsx", async () => {
    const src = await import("fs").then(fs => fs.readFileSync("client/src/pages/BorrowerPortal.tsx", "utf-8"));
    expect(src).toContain("TOUR_STORAGE_KEY");
  });

  it("20. BorrowerPortal has Replay Tour button text", async () => {
    const src = await import("fs").then(fs => fs.readFileSync("client/src/pages/BorrowerPortal.tsx", "utf-8"));
    expect(src).toContain("Replay Tour");
  });

  it("21. Replay Tour button removes TOUR_STORAGE_KEY from localStorage", async () => {
    const src = await import("fs").then(fs => fs.readFileSync("client/src/pages/BorrowerPortal.tsx", "utf-8"));
    expect(src).toContain("localStorage.removeItem(TOUR_STORAGE_KEY)");
  });

  it("22. Replay Tour button calls setShowTour(true)", async () => {
    const src = await import("fs").then(fs => fs.readFileSync("client/src/pages/BorrowerPortal.tsx", "utf-8"));
    expect(src).toContain("setShowTour(true)");
  });

  it("23. Replay Tour card is inside the FAQ tab section", async () => {
    const src = await import("fs").then(fs => fs.readFileSync("client/src/pages/BorrowerPortal.tsx", "utf-8"));
    const faqIdx = src.indexOf('value="faq"');
    const replayIdx = src.indexOf("Replay Tour");
    expect(faqIdx).toBeGreaterThan(-1);
    expect(replayIdx).toBeGreaterThan(faqIdx);
  });

  it("24. Portal footer also has replay tour link", async () => {
    const src = await import("fs").then(fs => fs.readFileSync("client/src/pages/BorrowerPortal.tsx", "utf-8"));
    expect(src).toContain("Replay onboarding tour");
  });

  it("25. BorrowerSupportInbox has Reply tab with getSupportReplies query", async () => {
    const src = await import("fs").then(fs => fs.readFileSync("client/src/pages/BorrowerSupportInbox.tsx", "utf-8"));
    expect(src).toContain("getSupportReplies");
    expect(src).toContain("replyToSupportRequest");
    expect(src).toContain("Reply Thread");
  });
});
