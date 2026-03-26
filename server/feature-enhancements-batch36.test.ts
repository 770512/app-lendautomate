/**
 * Batch 36 Feature Tests
 * 1. borrowerNotifications enum — document_request_created and payment_due_reminder
 * 2. createDocRequest mutation — uses document_request_created type
 * 3. automation-cron payment_due — uses payment_due_reminder type (no `as any` cast)
 * 4. campaign:dispatched WebSocket event — onCampaignDispatched callback in hook
 * 5. NotificationBell — CAMPAIGN_TOAST_ID constant and onCampaignDispatched handler
 * 6. express-rate-limit — uploadRateLimiter in borrower-upload-route.ts
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..");

function readFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), "utf-8");
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. Schema enum values
// ─────────────────────────────────────────────────────────────────────────────
describe("Batch 36 — borrowerNotifications enum", () => {
  const schema = readFile("drizzle/schema.ts");

  it("includes document_request_created enum value", () => {
    expect(schema).toContain('"document_request_created"');
  });

  it("includes payment_due_reminder enum value", () => {
    expect(schema).toContain('"payment_due_reminder"');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. createDocRequest mutation — document_request_created type
// ─────────────────────────────────────────────────────────────────────────────
describe("Batch 36 — createDocRequest notification type", () => {
  const borrowerRouter = readFile("server/routers/borrower.ts");

  it("inserts document_request_created (not the old document_requested) in createDocRequest", () => {
    // Find the createDocRequest block
    const createDocIdx = borrowerRouter.indexOf("createDocRequest:");
    expect(createDocIdx).toBeGreaterThan(-1);
    // Grab a window after the procedure definition (1500 chars covers the full mutation)
    const block = borrowerRouter.slice(createDocIdx, createDocIdx + 1500);
    expect(block).toContain('"document_request_created"');
  });

  it("includes description and dueDate in the notification body", () => {
    const createDocIdx = borrowerRouter.indexOf("createDocRequest:");
    const block = borrowerRouter.slice(createDocIdx, createDocIdx + 1500);
    expect(block).toContain("docReqBody");
    expect(block).toContain("input.description");
    expect(block).toContain("input.dueDate");
  });

  it("uses title 'New Document Request' for the notification", () => {
    const createDocIdx = borrowerRouter.indexOf("createDocRequest:");
    const block = borrowerRouter.slice(createDocIdx, createDocIdx + 1500);
    expect(block).toContain('"New Document Request"');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. automation-cron — payment_due_reminder (no `as any` cast)
// ─────────────────────────────────────────────────────────────────────────────
describe("Batch 36 — automation-cron payment_due_reminder", () => {
  const cron = readFile("server/automation-cron.ts");

  it("uses payment_due_reminder enum value in the send_borrower_reminder block", () => {
    expect(cron).toContain('"payment_due_reminder"');
  });

  it("does not use the old payment_reminder as any cast", () => {
    // The old code had: type: "payment_reminder" as any
    expect(cron).not.toContain('"payment_reminder" as any');
  });

  it("uses body field (not message) for the notification insert", () => {
    const idx = cron.indexOf('"payment_due_reminder"');
    const block = cron.slice(Math.max(0, idx - 200), idx + 400);
    expect(block).toContain("body:");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. useNotificationWebSocket hook — campaign:dispatched listener
// ─────────────────────────────────────────────────────────────────────────────
describe("Batch 36 — useNotificationWebSocket campaign:dispatched", () => {
  const hook = readFile("client/src/hooks/useNotificationWebSocket.ts");

  it("declares onCampaignDispatched in the options interface", () => {
    expect(hook).toContain("onCampaignDispatched?:");
  });

  it("registers a socket.on listener for campaign:dispatched", () => {
    expect(hook).toContain('socket.on("campaign:dispatched"');
  });

  it("calls onCampaignDispatched with the payload", () => {
    expect(hook).toContain("onCampaignDispatched?.(payload)");
  });

  it("includes onCampaignDispatched in the useCallback dependency array", () => {
    expect(hook).toContain("onCampaignDispatched]);");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 5. NotificationBell — CAMPAIGN_TOAST_ID and onCampaignDispatched handler
// ─────────────────────────────────────────────────────────────────────────────
describe("Batch 36 — NotificationBell campaign toast", () => {
  const bell = readFile("client/src/components/NotificationBell.tsx");

  it("defines CAMPAIGN_TOAST_ID constant", () => {
    expect(bell).toContain('CAMPAIGN_TOAST_ID = "campaign-dispatched"');
  });

  it("passes onCampaignDispatched to useNotificationWebSocket", () => {
    expect(bell).toContain("onCampaignDispatched:");
  });

  it("shows a success toast with campaign ID and email count", () => {
    const idx = bell.indexOf("onCampaignDispatched:");
    const block = bell.slice(idx, idx + 500);
    expect(block).toContain("toast.success");
    expect(block).toContain("payload.campaignId");
    expect(block).toContain("payload.emailsSent");
  });

  it("uses CAMPAIGN_TOAST_ID for deduplication", () => {
    const idx = bell.indexOf("onCampaignDispatched:");
    const block = bell.slice(idx, idx + 500);
    expect(block).toContain("CAMPAIGN_TOAST_ID");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 6. borrower-upload-route.ts — express-rate-limit integration
// ─────────────────────────────────────────────────────────────────────────────
describe("Batch 36 — upload endpoint rate limiting", () => {
  const uploadRoute = readFile("server/borrower-upload-route.ts");

  it("imports rateLimit from express-rate-limit", () => {
    // The import uses named + default: import rateLimit, { ipKeyGenerator } from ...
    expect(uploadRoute).toContain('from "express-rate-limit"');
    expect(uploadRoute).toContain('rateLimit');
  });

  it("creates uploadRateLimiter with windowMs of 10 minutes", () => {
    expect(uploadRoute).toContain("uploadRateLimiter = rateLimit(");
    expect(uploadRoute).toContain("10 * 60 * 1000");
  });

  it("sets max to 10 uploads per window", () => {
    const idx = uploadRoute.indexOf("uploadRateLimiter = rateLimit(");
    const block = uploadRoute.slice(idx, idx + 400);
    expect(block).toContain("max: 10");
  });

  it("keys the limiter on req.body.token (per-token keying)", () => {
    expect(uploadRoute).toContain("req.body?.token");
    // IPv6-safe fallback via ipKeyGenerator helper
    expect(uploadRoute).toContain("ipKeyGenerator");
  });

  it("returns 429 with a user-friendly message when limit exceeded", () => {
    expect(uploadRoute).toContain("res.status(429)");
    expect(uploadRoute).toContain("Too many uploads");
  });

  it("mounts uploadRateLimiter AFTER multer in the route chain", () => {
    // The constant is defined before the route, so we look for the usage inside app.post
    const appPostIdx = uploadRoute.indexOf('app.post(');
    expect(appPostIdx).toBeGreaterThan(-1);
    const routeBlock = uploadRoute.slice(appPostIdx);
    const multerInRoute = routeBlock.indexOf('upload.single("file")');
    const limiterInRoute = routeBlock.indexOf('uploadRateLimiter');
    expect(multerInRoute).toBeGreaterThan(-1);
    expect(limiterInRoute).toBeGreaterThan(multerInRoute);
  });
});
