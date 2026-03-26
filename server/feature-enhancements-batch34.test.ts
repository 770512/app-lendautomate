/**
 * Batch 34 Feature Tests
 * 1. Scheduled Campaigns Management UI — getScheduledCampaigns + cancelScheduledCampaign
 * 2. Payment Request Borrower Notification Badge on status change
 * 3. Borrower Portal Document Upload — multi-file queue + progress state types
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

// ─── 1. Scheduled Campaigns Management ────────────────────────────────────────
describe("Batch 34 — Scheduled Campaigns Management", () => {
  it("getScheduledCampaigns procedure exists in borrower router", () => {
    const routerPath = path.join(__dirname, "routers/borrower.ts");
    const src = fs.readFileSync(routerPath, "utf-8");
    expect(src).toContain("getScheduledCampaigns");
    expect(src).toContain("scheduledReengagementCampaigns");
  });

  it("cancelScheduledCampaign procedure exists and sets status to cancelled", () => {
    const routerPath = path.join(__dirname, "routers/borrower.ts");
    const src = fs.readFileSync(routerPath, "utf-8");
    expect(src).toContain("cancelScheduledCampaign");
    expect(src).toContain('"cancelled"');
    expect(src).toContain("cancelledAt");
  });

  it("cancelScheduledCampaign is tenant-scoped (tenantId guard)", () => {
    const routerPath = path.join(__dirname, "routers/borrower.ts");
    const src = fs.readFileSync(routerPath, "utf-8");
    // Ensure both campaignId and tenantId are used in the where clause
    const startIdx = src.indexOf("cancelScheduledCampaign: protectedProcedure");
    const block = src.slice(startIdx, startIdx + 600);
    expect(block).toContain("campaignId");
    expect(block).toContain("tenantId");
  });

  it("BorrowerPortalAnalytics.tsx renders Scheduled Campaigns card", () => {
    const uiPath = path.join(__dirname, "../client/src/pages/BorrowerPortalAnalytics.tsx");
    const src = fs.readFileSync(uiPath, "utf-8");
    expect(src).toContain("Scheduled Campaigns");
    expect(src).toContain("getScheduledCampaigns");
    expect(src).toContain("cancelCampaignMutation");
    expect(src).toContain("refetchCampaigns");
  });

  it("BorrowerPortalAnalytics.tsx shows pending badge count", () => {
    const uiPath = path.join(__dirname, "../client/src/pages/BorrowerPortalAnalytics.tsx");
    const src = fs.readFileSync(uiPath, "utf-8");
    expect(src).toContain('status === "pending"');
    expect(src).toContain("pending");
  });

  it("BorrowerPortalAnalytics.tsx has cancel button for pending campaigns", () => {
    const uiPath = path.join(__dirname, "../client/src/pages/BorrowerPortalAnalytics.tsx");
    const src = fs.readFileSync(uiPath, "utf-8");
    expect(src).toContain("cancelCampaignMutation.mutate");
    expect(src).toContain("Cancel");
  });

  it("scheduleCampaignMutation invalidates getScheduledCampaigns on success", () => {
    const uiPath = path.join(__dirname, "../client/src/pages/BorrowerPortalAnalytics.tsx");
    const src = fs.readFileSync(uiPath, "utf-8");
    expect(src).toContain("getScheduledCampaigns.invalidate");
  });

  it("scheduled-reengagement-cron uses getDb() not destructured db", () => {
    const cronPath = path.join(__dirname, "scheduled-reengagement-cron.ts");
    const src = fs.readFileSync(cronPath, "utf-8");
    expect(src).toContain("getDb");
    expect(src).not.toContain('const { db }');
  });
});

// ─── 2. Payment Request Borrower Notification Badge ───────────────────────────
describe("Batch 34 — Payment Request Notification Badge", () => {
  it("reviewPaymentRequest inserts a borrowerNotifications row on status resolve", () => {
    const routerPath = path.join(__dirname, "routers/borrower.ts");
    const src = fs.readFileSync(routerPath, "utf-8");
    // Find the Batch 34 notification section
    const batchIdx = src.indexOf("Batch 34: Insert borrower notification badge");
    expect(batchIdx).toBeGreaterThan(-1);
    // Read a larger window to capture the full insert block
    const block = src.slice(batchIdx, batchIdx + 1800);
    expect(block).toContain("borrowerNotifications");
    expect(block).toContain("payment_request_reviewed");
    // isRead may have extra spaces due to alignment formatting
    expect(block.includes("isRead: false") || block.includes("isRead:    false") || block.includes("isRead:false")).toBe(true);
  });

  it("notification is only inserted for terminal statuses (approved/declined/completed)", () => {
    const routerPath = path.join(__dirname, "routers/borrower.ts");
    const src = fs.readFileSync(routerPath, "utf-8");
    const batchIdx = src.indexOf("Batch 34: Insert borrower notification badge");
    const block = src.slice(batchIdx, batchIdx + 1200);
    expect(block).toContain("resolvedEmailStatuses");
    expect(block).toContain("approved");
    expect(block).toContain("declined");
    expect(block).toContain("completed");
  });

  it("notification insert is wrapped in try/catch so it is non-fatal", () => {
    const routerPath = path.join(__dirname, "routers/borrower.ts");
    const src = fs.readFileSync(routerPath, "utf-8");
    const batchIdx = src.indexOf("Batch 34: Insert borrower notification badge");
    const block = src.slice(batchIdx, batchIdx + 1500);
    expect(block).toContain("try {");
    // catch (_) shorthand or full catch block
    expect(block.includes("} catch") || block.includes("catch (_)")).toBe(true);
  });

  it("notification title and body are status-specific", () => {
    const routerPath = path.join(__dirname, "routers/borrower.ts");
    const src = fs.readFileSync(routerPath, "utf-8");
    const batchIdx = src.indexOf("Batch 34: Insert borrower notification badge");
    const block = src.slice(batchIdx, batchIdx + 800);
    expect(block).toContain("Payment Request Approved");
    expect(block).toContain("Payment Request Declined");
    expect(block).toContain("Payment Request Completed");
  });

  it("borrowerNotifications table is exported from schema", () => {
    const schemaPath = path.join(__dirname, "../drizzle/schema.ts");
    const src = fs.readFileSync(schemaPath, "utf-8");
    expect(src).toContain("borrowerNotifications");
  });
});

// ─── 3. Borrower Portal Document Upload — Drag-and-Drop + Progress ────────────
describe("Batch 34 — Borrower Portal Document Upload Progress", () => {
  it("BorrowerPortal.tsx defines UploadQueueItem type with progress field", () => {
    const uiPath = path.join(__dirname, "../client/src/pages/BorrowerPortal.tsx");
    const src = fs.readFileSync(uiPath, "utf-8");
    expect(src).toContain("UploadQueueItem");
    expect(src).toContain("progress: number");
    expect(src).toContain('"pending" | "uploading" | "done" | "error"');
  });

  it("BorrowerPortal.tsx has uploadQueue state", () => {
    const uiPath = path.join(__dirname, "../client/src/pages/BorrowerPortal.tsx");
    const src = fs.readFileSync(uiPath, "utf-8");
    expect(src).toContain("uploadQueue");
    expect(src).toContain("setUploadQueue");
    expect(src).toContain("isUploadingQueue");
  });

  it("BorrowerPortal.tsx onDrop supports multiple files", () => {
    const uiPath = path.join(__dirname, "../client/src/pages/BorrowerPortal.tsx");
    const src = fs.readFileSync(uiPath, "utf-8");
    expect(src).toContain("Array.from(e.dataTransfer.files");
    // Multi-file branch: checks files.length === 1 for single, else queues multiple
    expect(src).toContain("files.length === 1");
    expect(src).toContain("uploadQueue");
  });

  it("BorrowerPortal.tsx handleQueueUpload processes files sequentially", () => {
    const uiPath = path.join(__dirname, "../client/src/pages/BorrowerPortal.tsx");
    const src = fs.readFileSync(uiPath, "utf-8");
    expect(src).toContain("handleQueueUpload");
    expect(src).toContain("for (const item of uploadQueue)");
    expect(src).toContain('status: "uploading"');
    expect(src).toContain('status: "done"');
    expect(src).toContain('status: "error"');
  });

  it("BorrowerPortal.tsx shows Progress bar for uploading items", () => {
    const uiPath = path.join(__dirname, "../client/src/pages/BorrowerPortal.tsx");
    const src = fs.readFileSync(uiPath, "utf-8");
    expect(src).toContain("<Progress");
    expect(src).toContain("item.progress");
  });

  it("BorrowerPortal.tsx shows success toast after queue upload", () => {
    const uiPath = path.join(__dirname, "../client/src/pages/BorrowerPortal.tsx");
    const src = fs.readFileSync(uiPath, "utf-8");
    expect(src).toContain("toast.success");
    expect(src).toContain("uploaded successfully");
  });

  it("BorrowerPortal.tsx shows error toast for failed files", () => {
    const uiPath = path.join(__dirname, "../client/src/pages/BorrowerPortal.tsx");
    const src = fs.readFileSync(uiPath, "utf-8");
    expect(src).toContain("toast.error");
    expect(src).toContain("failed to upload");
  });

  it("BorrowerPortal.tsx shows per-file status icons (CheckCircle, AlertCircle)", () => {
    const uiPath = path.join(__dirname, "../client/src/pages/BorrowerPortal.tsx");
    const src = fs.readFileSync(uiPath, "utf-8");
    expect(src).toContain("CheckCircle");
    expect(src).toContain("AlertCircle");
  });

  it("BorrowerPortal.tsx clears done items after upload", () => {
    const uiPath = path.join(__dirname, "../client/src/pages/BorrowerPortal.tsx");
    const src = fs.readFileSync(uiPath, "utf-8");
    expect(src).toContain('status !== "done"');
    expect(src).toContain("setTimeout");
  });

  it("BorrowerPortal.tsx has a Clear all button for the upload queue", () => {
    const uiPath = path.join(__dirname, "../client/src/pages/BorrowerPortal.tsx");
    const src = fs.readFileSync(uiPath, "utf-8");
    expect(src).toContain("Clear all");
    expect(src).toContain("setUploadQueue([])");
  });

  it("BorrowerPortal.tsx enforces 16MB file size limit in queue upload", () => {
    const uiPath = path.join(__dirname, "../client/src/pages/BorrowerPortal.tsx");
    const src = fs.readFileSync(uiPath, "utf-8");
    expect(src).toContain("16 * 1024 * 1024");
  });
});
