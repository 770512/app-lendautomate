/**
 * Batch 35 Feature Tests
 *
 * 1. WebSocket campaign:dispatched broadcast in scheduled-reengagement-cron
 * 2. getUnreadNotificationCount + markAllNotificationsRead procedures
 * 3. Borrower upload REST endpoint (borrower-upload-route.ts)
 * 4. XHR progress: uploadFileXhr helper structure in BorrowerPortal.tsx
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import fs from "fs";
import path from "path";

// ─── 1. WebSocket broadcast in scheduled-reengagement-cron ───────────────────
describe("Batch 35 – WebSocket campaign:dispatched broadcast", () => {
  it("imports broadcastNotificationToTenant in the cron file", () => {
    const cronPath = path.resolve(__dirname, "scheduled-reengagement-cron.ts");
    const src = fs.readFileSync(cronPath, "utf-8");
    expect(src).toContain("broadcastNotificationToTenant");
    expect(src).toContain("campaign:dispatched");
  });

  it("broadcast is wrapped in try/catch so it is non-fatal", () => {
    const cronPath = path.resolve(__dirname, "scheduled-reengagement-cron.ts");
    const src = fs.readFileSync(cronPath, "utf-8");
    // The try block must contain the broadcast call
    const tryIdx = src.indexOf("try {\n        broadcastNotificationToTenant");
    expect(tryIdx).toBeGreaterThan(-1);
    // There must be a catch after the try block
    const catchIdx = src.indexOf("} catch (_)", tryIdx);
    expect(catchIdx).toBeGreaterThan(tryIdx);
  });

  it("broadcast payload includes campaignId, sentCount, sentAt, and status", () => {
    const cronPath = path.resolve(__dirname, "scheduled-reengagement-cron.ts");
    const src = fs.readFileSync(cronPath, "utf-8");
    expect(src).toContain("campaignId");
    expect(src).toContain("sentCount");
    expect(src).toContain("sentAt");
    expect(src).toContain("status: \"sent\"");
  });

  it("BorrowerPortalAnalytics listens for campaign:dispatched and invalidates query", () => {
    const uiPath = path.resolve(
      __dirname,
      "../client/src/pages/BorrowerPortalAnalytics.tsx"
    );
    const src = fs.readFileSync(uiPath, "utf-8");
    expect(src).toContain("campaign:dispatched");
    expect(src).toContain("getScheduledCampaigns.invalidate");
    // Must subscribe via socket.emit
    expect(src).toContain("subscribe:notifications");
  });
});

// ─── 2. getUnreadNotificationCount + markAllNotificationsRead procedures ──────
describe("Batch 35 – Unread notification count & mark-all-read procedures", () => {
  it("getUnreadNotificationCount procedure is defined in borrower router", () => {
    const routerPath = path.resolve(__dirname, "routers/borrower.ts");
    const src = fs.readFileSync(routerPath, "utf-8");
    expect(src).toContain("getUnreadNotificationCount");
    expect(src).toContain("isRead, false");
  });

  it("getUnreadNotificationCount returns a count field", () => {
    const routerPath = path.resolve(__dirname, "routers/borrower.ts");
    const src = fs.readFileSync(routerPath, "utf-8");
    const block = src.slice(
      src.indexOf("getUnreadNotificationCount"),
      src.indexOf("markAllNotificationsRead")
    );
    expect(block).toContain("return { count:");
  });

  it("markAllNotificationsRead procedure is defined in borrower router", () => {
    const routerPath = path.resolve(__dirname, "routers/borrower.ts");
    const src = fs.readFileSync(routerPath, "utf-8");
    expect(src).toContain("markAllNotificationsRead");
    expect(src).toContain("isRead: true");
  });

  it("markAllNotificationsRead updates all unread records for the session", () => {
    const routerPath = path.resolve(__dirname, "routers/borrower.ts");
    const src = fs.readFileSync(routerPath, "utf-8");
    const block = src.slice(
      src.indexOf("markAllNotificationsRead"),
      src.indexOf("// ── LENDER-SIDE procedures")
    );
    // Must filter by loanId, tenantId, and isRead: false
    expect(block).toContain("borrowerNotifications.loanId");
    expect(block).toContain("borrowerNotifications.tenantId");
    expect(block).toContain("borrowerNotifications.isRead, false");
    expect(block).toContain("return { success: true }");
  });

  it("BorrowerPortal.tsx uses getUnreadNotificationCount with 30s polling interval", () => {
    const uiPath = path.resolve(__dirname, "../client/src/pages/BorrowerPortal.tsx");
    const src = fs.readFileSync(uiPath, "utf-8");
    expect(src).toContain("getUnreadNotificationCount");
    expect(src).toContain("refetchInterval: 30_000");
  });

  it("BorrowerPortal.tsx shows Mark all read button when unread count > 0", () => {
    const uiPath = path.resolve(__dirname, "../client/src/pages/BorrowerPortal.tsx");
    const src = fs.readFileSync(uiPath, "utf-8");
    expect(src).toContain("markAllReadMutation.mutate");
    expect(src).toContain("Mark all read");
  });

  it("Bell badge shows numeric count instead of just a dot", () => {
    const uiPath = path.resolve(__dirname, "../client/src/pages/BorrowerPortal.tsx");
    const src = fs.readFileSync(uiPath, "utf-8");
    // The badge should render the count value, not just a static dot
    expect(src).toContain("unreadNotifs > 99 ? \"99+\" : unreadNotifs");
  });
});

// ─── 3. Borrower upload REST endpoint ────────────────────────────────────────
describe("Batch 35 – Borrower upload REST endpoint", () => {
  it("borrower-upload-route.ts exists and exports registerBorrowerUploadRoute", () => {
    const routePath = path.resolve(__dirname, "borrower-upload-route.ts");
    expect(fs.existsSync(routePath)).toBe(true);
    const src = fs.readFileSync(routePath, "utf-8");
    expect(src).toContain("registerBorrowerUploadRoute");
    expect(src).toContain("/api/borrower/upload-doc");
  });

  it("upload endpoint uses multer with memoryStorage and 16 MB limit", () => {
    const routePath = path.resolve(__dirname, "borrower-upload-route.ts");
    const src = fs.readFileSync(routePath, "utf-8");
    expect(src).toContain("memoryStorage");
    expect(src).toContain("16 * 1024 * 1024");
  });

  it("upload endpoint validates session token before accepting the file", () => {
    const routePath = path.resolve(__dirname, "borrower-upload-route.ts");
    const src = fs.readFileSync(routePath, "utf-8");
    expect(src).toContain("validateBorrowerToken");
    expect(src).toContain("401");
  });

  it("upload endpoint calls storagePut and inserts into borrowerSubmittedDocs", () => {
    const routePath = path.resolve(__dirname, "borrower-upload-route.ts");
    const src = fs.readFileSync(routePath, "utf-8");
    expect(src).toContain("storagePut");
    expect(src).toContain("borrowerSubmittedDocs");
    expect(src).toContain("status: \"submitted\"");
  });

  it("upload endpoint handles multer LIMIT_FILE_SIZE with 413 response", () => {
    const routePath = path.resolve(__dirname, "borrower-upload-route.ts");
    const src = fs.readFileSync(routePath, "utf-8");
    expect(src).toContain("LIMIT_FILE_SIZE");
    expect(src).toContain("413");
  });

  it("registerBorrowerUploadRoute is imported and called in _core/index.ts", () => {
    const indexPath = path.resolve(__dirname, "_core/index.ts");
    const src = fs.readFileSync(indexPath, "utf-8");
    expect(src).toContain("registerBorrowerUploadRoute");
    expect(src).toContain("registerBorrowerUploadRoute(app)");
  });
});

// ─── 4. XHR progress in BorrowerPortal.tsx ────────────────────────────────────
describe("Batch 35 – XHR upload progress fidelity", () => {
  it("uploadFileXhr helper uses XMLHttpRequest instead of fetch/base64", () => {
    const uiPath = path.resolve(__dirname, "../client/src/pages/BorrowerPortal.tsx");
    const src = fs.readFileSync(uiPath, "utf-8");
    expect(src).toContain("new XMLHttpRequest()");
    expect(src).toContain("xhr.upload.onprogress");
    // Should NOT use base64 FileReader in the queue upload path
    const xhrBlock = src.slice(
      src.indexOf("uploadFileXhr"),
      src.indexOf("handleQueueUpload")
    );
    expect(xhrBlock).not.toContain("readAsDataURL");
  });

  it("progress is capped at 90% during upload and jumps to 100% on server confirm", () => {
    const uiPath = path.resolve(__dirname, "../client/src/pages/BorrowerPortal.tsx");
    const src = fs.readFileSync(uiPath, "utf-8");
    // Cap at 90 during upload
    expect(src).toContain("* 90)");
    // Set to 100 on server success
    expect(src).toContain("progress: 100");
  });

  it("XHR has a 2-minute timeout to handle slow connections gracefully", () => {
    const uiPath = path.resolve(__dirname, "../client/src/pages/BorrowerPortal.tsx");
    const src = fs.readFileSync(uiPath, "utf-8");
    expect(src).toContain("120_000");
    expect(src).toContain("xhr.ontimeout");
  });

  it("XHR posts to /api/borrower/upload-doc as multipart FormData", () => {
    const uiPath = path.resolve(__dirname, "../client/src/pages/BorrowerPortal.tsx");
    const src = fs.readFileSync(uiPath, "utf-8");
    expect(src).toContain("\"/api/borrower/upload-doc\"");
    expect(src).toContain("new FormData()");
    expect(src).toContain("formData.append(\"file\"");
  });

  it("handleQueueUpload starts progress at 1% immediately so the bar appears", () => {
    const uiPath = path.resolve(__dirname, "../client/src/pages/BorrowerPortal.tsx");
    const src = fs.readFileSync(uiPath, "utf-8");
    expect(src).toContain("progress: 1 }");
  });
});
