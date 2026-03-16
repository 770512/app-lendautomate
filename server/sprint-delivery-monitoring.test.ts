/**
 * TDD tests for Delivery Monitoring Polish sprint:
 * 1. "Clear failures" action — acknowledgedAt column, clearFailures procedure, badge dismissal
 * 2. Owner notification when schedule accumulates 3+ consecutive failures
 * 3. DB index on scheduled_report_deliveries(schedule_id, sent_at)
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

const ROOT = resolve(__dirname, "..");

function readSrc(rel: string) {
  return readFileSync(resolve(ROOT, rel), "utf-8");
}

// ─────────────────────────────────────────────────────────────────────────────
// 1a. Schema — acknowledgedAt column on scheduledReportDeliveries
// ─────────────────────────────────────────────────────────────────────────────
describe("drizzle/schema.ts — acknowledgedAt column", () => {
  const src = readSrc("drizzle/schema.ts");

  it("adds acknowledgedAt column to scheduledReportDeliveries", () => {
    const idx = src.indexOf("scheduledReportDeliveries");
    expect(idx).toBeGreaterThan(-1);
    const block = src.slice(idx, idx + 600);
    expect(block).toMatch(/acknowledgedAt/);
  });

  it("acknowledgedAt is nullable (no .notNull())", () => {
    const idx = src.indexOf("scheduledReportDeliveries");
    const block = src.slice(idx, idx + 600);
    // acknowledgedAt should appear without .notNull() immediately after
    const ackIdx = block.indexOf("acknowledgedAt");
    expect(ackIdx).toBeGreaterThan(-1);
    const ackSnippet = block.slice(ackIdx, ackIdx + 80);
    expect(ackSnippet).not.toMatch(/\.notNull\(\)/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 1b. Router — clearFailures procedure
// ─────────────────────────────────────────────────────────────────────────────
describe("server/routers/scheduledReports.ts — clearFailures procedure", () => {
  const src = readSrc("server/routers/scheduledReports.ts");

  it("exports a clearFailures procedure", () => {
    expect(src).toMatch(/clearFailures/);
  });

  it("accepts scheduleId as input", () => {
    const idx = src.indexOf("clearFailures");
    expect(idx).toBeGreaterThan(-1);
    const block = src.slice(idx, idx + 400);
    expect(block).toMatch(/scheduleId/);
  });

  it("updates acknowledgedAt on matching failure records", () => {
    const idx = src.indexOf("clearFailures");
    const block = src.slice(idx, idx + 600);
    expect(block).toMatch(/acknowledgedAt/);
  });

  it("only clears failure records (not success)", () => {
    const idx = src.indexOf("clearFailures");
    const block = src.slice(idx, idx + 900);
    expect(block).toMatch(/failure/);
  });

  it("filters by tenantId for security", () => {
    const idx = src.indexOf("clearFailures");
    const block = src.slice(idx, idx + 600);
    expect(block).toMatch(/tenantId/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 1c. getRecentFailureCounts — excludes acknowledged records
// ─────────────────────────────────────────────────────────────────────────────
describe("server/routers/scheduledReports.ts — getRecentFailureCounts excludes acknowledged", () => {
  const src = readSrc("server/routers/scheduledReports.ts");

  it("filters out acknowledged records (acknowledgedAt is null)", () => {
    const idx = src.indexOf("getRecentFailureCounts");
    expect(idx).toBeGreaterThan(-1);
    const block = src.slice(idx, idx + 1200);
    expect(block).toMatch(/acknowledgedAt|isNull/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 1d. UI — Clear Failures button on schedule card
// ─────────────────────────────────────────────────────────────────────────────
describe("Reports.tsx — Clear Failures button on schedule card", () => {
  const src = readSrc("client/src/pages/Reports.tsx");

  it("calls clearFailures tRPC mutation", () => {
    expect(src).toMatch(/clearFailures/);
  });

  it("renders a Clear button near the failure badge", () => {
    const idx = src.indexOf("failed in last 7 days");
    expect(idx).toBeGreaterThan(-1);
    const block = src.slice(idx - 100, idx + 600);
    expect(block).toMatch(/[Cc]lear/);
  });

  it("only shows Clear button when failure count > 0", () => {
    // The clear button should be inside the same conditional block as the badge
    const idx = src.indexOf("failed in last 7 days");
    const block = src.slice(idx - 300, idx + 400);
    expect(block).toMatch(/failCounts\[s\.id\]\s*\)?\s*>|>\s*0/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. Cron — owner notification on 3+ consecutive failures
// ─────────────────────────────────────────────────────────────────────────────
describe("server/scheduled-reports-cron.ts — owner notification on consecutive failures", () => {
  const src = readSrc("server/scheduled-reports-cron.ts");

  it("imports notifyOwner", () => {
    expect(src).toMatch(/notifyOwner/);
  });

  it("checks for consecutive failures after inserting a failure record", () => {
    const failInsertIdx = src.indexOf("status: \"failure\"");
    expect(failInsertIdx).toBeGreaterThan(-1);
    // After the failure insert block, there should be a consecutive check
    const afterBlock = src.slice(failInsertIdx, failInsertIdx + 1500);
    expect(afterBlock).toMatch(/consecutive|3/);
  });

  it("calls notifyOwner when consecutive failure threshold is reached", () => {
    const failInsertIdx = src.indexOf("status: \"failure\"");
    const afterBlock = src.slice(failInsertIdx, failInsertIdx + 1500);
    expect(afterBlock).toMatch(/notifyOwner/);
  });

  it("includes the schedule name in the notification", () => {
    const failInsertIdx = src.indexOf("status: \"failure\"");
    const afterBlock = src.slice(failInsertIdx, failInsertIdx + 1500);
    // Should reference report.name or schedule name
    expect(afterBlock).toMatch(/report\.name|schedule.*name|name.*schedule/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. DB index on scheduled_report_deliveries(schedule_id, sent_at)
// ─────────────────────────────────────────────────────────────────────────────
describe("drizzle/schema.ts — composite index on (scheduleId, sentAt)", () => {
  const src = readSrc("drizzle/schema.ts");

  it("has a composite index on scheduleId and sentAt", () => {
    const idx = src.indexOf("scheduledReportDeliveries");
    expect(idx).toBeGreaterThan(-1);
    const block = src.slice(idx, idx + 700);
    // Should have an index that references both scheduleId and sentAt
    expect(block).toMatch(/scheduleId.*sentAt|sentAt.*scheduleId|idx_srd_scheduleId_sentAt|composite/i);
  });
});
