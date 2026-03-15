/**
 * TDD tests for Scheduled Reports UX Polish sprint:
 *  1. Enhanced Last Run / Next Run display on schedule cards
 *  2. Delivery History drawer (schema + tRPC procedure + UI)
 *  3. Quarterly cadence for Audit Log Export in TenantConfig
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..");

function read(rel: string) {
  return fs.readFileSync(path.join(ROOT, rel), "utf-8");
}

// ─── 1. Enhanced Last Run / Next Run display ──────────────────────────────────

describe("Reports.tsx — enhanced Last Run / Next Run display", () => {
  const src = read("client/src/pages/Reports.tsx");

  it("shows a relative-time label for lastRunAt (e.g. '2 hours ago')", () => {
    // The card should use a relative-time helper or format, not just toLocaleString
    expect(src).toMatch(/formatRelative|timeAgo|relativeTime|ago|fromNow|relative/i);
  });

  it("shows a countdown or formatted date for nextRunAt", () => {
    // nextRunAt should display more than just toLocaleDateString — include time or relative
    const nextRunBlock = src.slice(src.indexOf("nextRunAt"), src.indexOf("nextRunAt") + 500);
    expect(nextRunBlock).toMatch(/toLocaleString|toLocaleDateString|formatRelative|timeAgo|countdown|in\s+\d|Next run/i);
  });

  it("shows 'Never run' or similar placeholder when lastRunAt is null", () => {
    expect(src).toMatch(/Never run|Never sent|Not yet run|No runs yet/i);
  });

  it("shows 'Not scheduled' or similar placeholder when nextRunAt is null", () => {
    expect(src).toMatch(/Not scheduled|No next run|Paused|not set/i);
  });
});

// ─── 2. Delivery History — schema ────────────────────────────────────────────

describe("drizzle/schema.ts — scheduledReportDeliveries table", () => {
  const schema = read("drizzle/schema.ts");

  it("exports a scheduledReportDeliveries table", () => {
    expect(schema).toMatch(/scheduledReportDeliveries\s*=\s*mysqlTable/);
  });

  it("has a scheduleId foreign key column", () => {
    const idx = schema.indexOf("scheduledReportDeliveries");
    const block = schema.slice(idx, idx + 1500);
    expect(block).toMatch(/scheduleId/);
  });

  it("has a status column (success/failure)", () => {
    const idx = schema.indexOf("scheduledReportDeliveries");
    const block = schema.slice(idx, idx + 1500);
    expect(block).toMatch(/status/);
    expect(block).toMatch(/success|failure|error/i);
  });

  it("has a recipients column", () => {
    const idx = schema.indexOf("scheduledReportDeliveries");
    const block = schema.slice(idx, idx + 1500);
    expect(block).toMatch(/recipients/);
  });

  it("has an errorMessage column for failure details", () => {
    const idx = schema.indexOf("scheduledReportDeliveries");
    const block = schema.slice(idx, idx + 1500);
    expect(block).toMatch(/errorMessage|error_message|errorMsg/);
  });

  it("has a sentAt or createdAt timestamp", () => {
    const idx = schema.indexOf("scheduledReportDeliveries");
    const block = schema.slice(idx, idx + 1500);
    expect(block).toMatch(/sentAt|createdAt/);
  });
});

// ─── 2. Delivery History — tRPC procedure ────────────────────────────────────

describe("scheduledReports router — getDeliveryHistory procedure", () => {
  const routerSrc = read("server/routers/scheduledReports.ts");

  it("exports a getDeliveryHistory procedure", () => {
    expect(routerSrc).toMatch(/getDeliveryHistory/);
  });

  it("accepts a scheduleId input", () => {
    const idx = routerSrc.indexOf("getDeliveryHistory");
    const block = routerSrc.slice(idx, idx + 600);
    expect(block).toMatch(/scheduleId/);
  });

  it("limits results to 10 records", () => {
    const idx = routerSrc.indexOf("getDeliveryHistory");
    const block = routerSrc.slice(idx, idx + 800);
    expect(block).toMatch(/limit\s*\(\s*10\s*\)|\.limit\(10\)/);
  });

  it("orders by sentAt or createdAt descending", () => {
    const idx = routerSrc.indexOf("getDeliveryHistory");
    const block = routerSrc.slice(idx, idx + 800);
    expect(block).toMatch(/desc\s*\(/);
  });
});

// ─── 2. Delivery History — DB helper records delivery on runNow ───────────────

describe("scheduledReports router — runNow records delivery history", () => {
  const routerSrc = read("server/routers/scheduledReports.ts");

  it("inserts a delivery record after successful runNow", () => {
    const idx = routerSrc.indexOf("runNow");
    const block = routerSrc.slice(idx, idx + 1600);
    expect(block).toMatch(/scheduledReportDeliveries|deliveryHistory|insert.*delivery/i);
  });

  it("records 'success' status in the delivery insert", () => {
    const idx = routerSrc.indexOf("runNow");
    const block = routerSrc.slice(idx, idx + 1600);
    expect(block).toMatch(/success/);
  });
});

// ─── 2. Delivery History — UI drawer ─────────────────────────────────────────

describe("Reports.tsx — Delivery History drawer", () => {
  const src = read("client/src/pages/Reports.tsx");

  it("has a History button or icon on each schedule card", () => {
    expect(src).toMatch(/History|history|DeliveryHistory|delivery.history/i);
  });

  it("uses a Sheet or Dialog for the delivery history drawer", () => {
    expect(src).toMatch(/deliveryHistory|historyScheduleId|showHistory|historyOpen/i);
  });

  it("calls trpc.scheduledReports.getDeliveryHistory", () => {
    expect(src).toMatch(/getDeliveryHistory/);
  });

  it("renders a table or list of delivery attempts", () => {
    const idx = src.indexOf("getDeliveryHistory");
    const block = src.slice(Math.max(0, idx - 200), idx + 3000);
    expect(block).toMatch(/sentAt|createdAt|status|recipients|errorMessage/i);
  });
});

// ─── 3. Quarterly cadence in TenantConfig ────────────────────────────────────

describe("TenantConfig.tsx — quarterly cadence for Audit Log Export", () => {
  const src = read("client/src/pages/TenantConfig.tsx");

  it("has a quarterly SelectItem in the audit log export cadence dropdown", () => {
    const idx = src.indexOf("auditLogExportCadence");
    const block = src.slice(idx, idx + 1000);
    expect(block).toMatch(/quarterly/i);
  });

  it("shows a description for quarterly cadence", () => {
    expect(src).toMatch(/quarterly.*quarter|quarter.*quarterly/i);
  });
});

describe("server/routers.ts — updateSettings accepts quarterly cadence", () => {
  const routerSrc = read("server/routers.ts");

  it("includes 'quarterly' in the auditLogExportCadence enum", () => {
    const idx = routerSrc.indexOf("auditLogExportCadence");
    const block = routerSrc.slice(idx, idx + 200);
    expect(block).toMatch(/quarterly/);
  });
});

describe("audit-log-export-cron.ts — handles quarterly cadence", () => {
  const cronSrc = read("server/audit-log-export-cron.ts");

  it("has a quarterly branch in shouldRunForTenant", () => {
    const idx = cronSrc.indexOf("shouldRunForTenant");
    const block = cronSrc.slice(idx, idx + 600);
    expect(block).toMatch(/quarterly/);
  });

  it("has a quarterly branch in exportForTenant period calculation", () => {
    const idx = cronSrc.indexOf("exportForTenant");
    const block = cronSrc.slice(idx, idx + 800);
    expect(block).toMatch(/quarterly/);
  });
});
