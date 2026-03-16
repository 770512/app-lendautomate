/**
 * TDD tests for Delivery Reliability Polish sprint:
 * 1. Cron failure path — wrap exportForTenant in try/catch, insert failure delivery record
 * 2. Resend button in Delivery History drawer
 * 3. Recent-failure badge on schedule card (count of failures in last 7 days)
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

const ROOT = resolve(__dirname, "..");

function readSrc(rel: string) {
  return readFileSync(resolve(ROOT, rel), "utf-8");
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. Cron failure path in scheduled-reports-cron.ts
// ─────────────────────────────────────────────────────────────────────────────
describe("scheduled-reports-cron.ts — failure delivery record on cron error", () => {
  const src = readSrc("server/scheduled-reports-cron.ts");

  it("imports scheduledReportDeliveries from schema", () => {
    expect(src).toMatch(/scheduledReportDeliveries/);
  });

  it("inserts a failure delivery record when runGenericReport throws", () => {
    // The catch block around runGenericReport/runBrokerReport/runConstructionDrawsReport
    // should insert a failure delivery record
    const catchIdx = src.indexOf("} catch (e) {");
    expect(catchIdx).toBeGreaterThan(-1);
    const catchBlock = src.slice(catchIdx, catchIdx + 600);
    expect(catchBlock).toMatch(/insert|scheduledReportDeliveries/);
  });

  it("sets status to 'failure' in the catch block delivery record", () => {
    const catchIdx = src.indexOf("} catch (e) {");
    const catchBlock = src.slice(catchIdx, catchIdx + 600);
    expect(catchBlock).toMatch(/failure/);
  });

  it("includes errorMessage in the failure delivery record", () => {
    const catchIdx = src.indexOf("} catch (e) {");
    const catchBlock = src.slice(catchIdx, catchIdx + 600);
    expect(catchBlock).toMatch(/errorMessage/);
  });

  it("includes scheduleId in the failure delivery record", () => {
    const catchIdx = src.indexOf("} catch (e) {");
    const catchBlock = src.slice(catchIdx, catchIdx + 600);
    expect(catchBlock).toMatch(/scheduleId/);
  });

  it("includes tenantId in the failure delivery record", () => {
    const catchIdx = src.indexOf("} catch (e) {");
    const catchBlock = src.slice(catchIdx, catchIdx + 600);
    expect(catchBlock).toMatch(/tenantId/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. getRecentFailureCounts procedure in scheduledReports router
// ─────────────────────────────────────────────────────────────────────────────
describe("server/routers/scheduledReports.ts — getRecentFailureCounts procedure", () => {
  const src = readSrc("server/routers/scheduledReports.ts");

  it("exports a getRecentFailureCounts procedure", () => {
    expect(src).toMatch(/getRecentFailureCounts/);
  });

  it("filters by tenantId", () => {
    const idx = src.indexOf("getRecentFailureCounts");
    expect(idx).toBeGreaterThan(-1);
    const block = src.slice(idx, idx + 600);
    expect(block).toMatch(/tenantId/);
  });

  it("filters by status = 'failure'", () => {
    const idx = src.indexOf("getRecentFailureCounts");
    const block = src.slice(idx, idx + 1100);
    expect(block).toMatch(/failure/);
  });

  it("filters by sentAt within the last 7 days", () => {
    const idx = src.indexOf("getRecentFailureCounts");
    const block = src.slice(idx, idx + 600);
    // Should reference 7 days or a date calculation
    expect(block).toMatch(/7\s*\*\s*24|7days|sevenDays|7 \* 24|604800/);
  });

  it("groups or counts by scheduleId", () => {
    const idx = src.indexOf("getRecentFailureCounts");
    const block = src.slice(idx, idx + 1300);
    expect(block).toMatch(/scheduleId/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. Resend button in Delivery History drawer (Reports.tsx)
// ─────────────────────────────────────────────────────────────────────────────
describe("Reports.tsx — Resend button in Delivery History drawer", () => {
  const src = readSrc("client/src/pages/Reports.tsx");

  it("has a Resend button or text inside the Delivery History Sheet", () => {
    const sheetIdx = src.indexOf("Delivery History Sheet");
    expect(sheetIdx).toBeGreaterThan(-1);
    const sheetBlock = src.slice(sheetIdx, sheetIdx + 3000);
    expect(sheetBlock).toMatch(/[Rr]esend/);
  });

  it("calls runNow mutation from the Resend button", () => {
    const sheetIdx = src.indexOf("Delivery History Sheet");
    const sheetBlock = src.slice(sheetIdx, sheetIdx + 3000);
    expect(sheetBlock).toMatch(/runNow|runNowMutation/);
  });

  it("shows Resend only for failed delivery rows", () => {
    const sheetIdx = src.indexOf("Delivery History Sheet");
    const sheetBlock = src.slice(sheetIdx, sheetIdx + 3000);
    // Resend should be conditional on status === "failure"
    expect(sheetBlock).toMatch(/failure.*[Rr]esend|[Rr]esend.*failure/s);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. Recent-failure badge on schedule card (Reports.tsx)
// ─────────────────────────────────────────────────────────────────────────────
describe("Reports.tsx — recent-failure badge on schedule card", () => {
  const src = readSrc("client/src/pages/Reports.tsx");

  it("calls getRecentFailureCounts tRPC procedure", () => {
    expect(src).toMatch(/getRecentFailureCounts/);
  });

  it("renders a badge showing the failure count", () => {
    // Find the badge near failCounts[s.id]
    const idx = src.indexOf("failCounts[s.id]");
    expect(idx).toBeGreaterThan(-1);
    const block = src.slice(idx - 50, idx + 300);
    expect(block).toMatch(/Badge|badge|fail/i);
  });

  it("only shows the badge when failure count > 0", () => {
    // The badge should be conditional on failCounts[s.id] > 0
    const idx = src.indexOf("failCounts[s.id]");
    expect(idx).toBeGreaterThan(-1);
    const block = src.slice(idx - 100, idx + 200);
    expect(block).toMatch(/>\s*0|failCount\s*&&|failCounts\[s\.id\]\s*>/);
  });

  it("shows 'failed in last 7 days' or similar label", () => {
    const idx = src.indexOf("failed in last 7 days");
    expect(idx).toBeGreaterThan(-1);
  });
});
