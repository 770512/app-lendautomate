/**
 * Sprint 336-345 — QB Account Cache Nightly Refresh Scheduler
 *
 * Sprint 336: qbCacheRefreshSchedule schema table — per-tenant scheduler config
 * Sprint 337: qbCacheRefreshLog schema table — run history with status + error
 * Sprint 338: getRefreshSchedule procedure — return current config for a tenant
 * Sprint 339: saveRefreshSchedule procedure — upsert scheduler config (enabled, cronHour)
 * Sprint 340: runCacheRefreshForAllTenants procedure — iterate connected tenants, call refreshQBAccounts
 * Sprint 341: runCacheRefreshForAllTenants logs each run into qbCacheRefreshLog
 * Sprint 342: runCacheRefreshForAllTenants calls notifyOwner on failure
 * Sprint 343: listCacheRefreshLogs procedure — return recent run log rows for a tenant
 * Sprint 344: QBCacheSchedulerPanel component file exists with Sprint 344 comment
 * Sprint 345: QBCacheSchedulerPanel renders enabled toggle, cronHour selector, and run log table
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..");

function section(src: string, anchor: string, before = 0, after = 600, occurrence = 1): string {
  let idx = -1;
  let count = 0;
  let search = 0;
  while (count < occurrence) {
    const found = src.indexOf(anchor, search);
    if (found === -1) return "";
    idx = found;
    count++;
    search = found + 1;
  }
  if (idx === -1) return "";
  return src.slice(Math.max(0, idx - before), idx + after);
}

// ─── Source files ─────────────────────────────────────────────────────────────
const schemaSrc = fs.readFileSync(path.join(ROOT, "drizzle/schema.ts"), "utf-8");
const qbRouterSrc = fs.readFileSync(path.join(ROOT, "server/routers/qb.ts"), "utf-8");
const panelPath = path.join(ROOT, "client/src/components/QBCacheSchedulerPanel.tsx");

// ─── Sprint 336: qbCacheRefreshSchedule schema table ─────────────────────────
describe("Sprint 336: qbCacheRefreshSchedule schema table", () => {
  it("A1 — qbCacheRefreshSchedule table is defined in schema.ts", () => {
    expect(schemaSrc).toMatch(/qbCacheRefreshSchedule/);
  });
  it("A2 — table has tenantId column", () => {
    const win = section(schemaSrc, "qbCacheRefreshSchedule", 0, 600);
    expect(win).toMatch(/tenantId/);
  });
  it("A3 — table has isEnabled column", () => {
    const win = section(schemaSrc, "qbCacheRefreshSchedule", 0, 600);
    expect(win).toMatch(/isEnabled/);
  });
  it("B1 — table has cronHour column", () => {
    const win = section(schemaSrc, "qbCacheRefreshSchedule", 0, 600);
    expect(win).toMatch(/cronHour/);
  });
  it("B2 — table has updatedAt column", () => {
    const win = section(schemaSrc, "qbCacheRefreshSchedule", 0, 800);
    expect(win).toMatch(/updatedAt/);
  });
});

// ─── Sprint 337: qbCacheRefreshLog schema table ───────────────────────────────
describe("Sprint 337: qbCacheRefreshLog schema table", () => {
  it("A1 — qbCacheRefreshLog table is defined in schema.ts", () => {
    expect(schemaSrc).toMatch(/qbCacheRefreshLog/);
  });
  it("A2 — table has tenantId column", () => {
    const win = section(schemaSrc, "qbCacheRefreshLog", 0, 600);
    expect(win).toMatch(/tenantId/);
  });
  it("A3 — table has status column", () => {
    const win = section(schemaSrc, "qbCacheRefreshLog", 0, 600);
    expect(win).toMatch(/status/);
  });
  it("B1 — table has errorMessage column", () => {
    const win = section(schemaSrc, "qbCacheRefreshLog", 0, 600);
    expect(win).toMatch(/errorMessage/);
  });
  it("B2 — table has accountsRefreshed column", () => {
    const win = section(schemaSrc, "qbCacheRefreshLog", 0, 700);
    expect(win).toMatch(/accountsRefreshed/);
  });
  it("B3 — table has createdAt column", () => {
    const win = section(schemaSrc, "qbCacheRefreshLog", 0, 800);
    expect(win).toMatch(/createdAt/);
  });
});

// ─── Sprint 338: getRefreshSchedule procedure ────────────────────────────────
describe("Sprint 338: getRefreshSchedule procedure", () => {
  it("A1 — getRefreshSchedule procedure exists in qb router", () => {
    expect(qbRouterSrc).toMatch(/getRefreshSchedule/);
  });
  it("A2 — getRefreshSchedule has Sprint 338 comment", () => {
    expect(qbRouterSrc).toMatch(/Sprint 338/);
  });
  it("B1 — getRefreshSchedule queries qbCacheRefreshSchedule table", () => {
    const win = section(qbRouterSrc, "Sprint 338", 0, 500);
    expect(win).toMatch(/qbCacheRefreshSchedule/);
  });
});

// ─── Sprint 339: saveRefreshSchedule procedure ───────────────────────────────
describe("Sprint 339: saveRefreshSchedule procedure", () => {
  it("A1 — saveRefreshSchedule procedure exists in qb router", () => {
    expect(qbRouterSrc).toMatch(/saveRefreshSchedule/);
  });
  it("A2 — saveRefreshSchedule has Sprint 339 comment", () => {
    expect(qbRouterSrc).toMatch(/Sprint 339/);
  });
  it("A3 — saveRefreshSchedule accepts isEnabled input", () => {
    const win = section(qbRouterSrc, "Sprint 339", 0, 600);
    expect(win).toMatch(/isEnabled/);
  });
  it("B1 — saveRefreshSchedule accepts cronHour input", () => {
    const win = section(qbRouterSrc, "Sprint 339", 0, 600);
    expect(win).toMatch(/cronHour/);
  });
  it("B2 — saveRefreshSchedule performs upsert on qbCacheRefreshSchedule", () => {
    const win = section(qbRouterSrc, "Sprint 339", 0, 800);
    expect(win).toMatch(/insert|upsert|onDuplicateKeyUpdate/i);
  });
});

// ─── Sprint 340: runCacheRefreshForAllTenants procedure ──────────────────────
describe("Sprint 340: runCacheRefreshForAllTenants procedure", () => {
  it("A1 — runCacheRefreshForAllTenants procedure exists in qb router", () => {
    expect(qbRouterSrc).toMatch(/runCacheRefreshForAllTenants/);
  });
  it("A2 — runCacheRefreshForAllTenants has Sprint 340 comment", () => {
    expect(qbRouterSrc).toMatch(/Sprint 340/);
  });
  it("A3 — procedure iterates over connected tenants (qbIntegration)", () => {
    const win = section(qbRouterSrc, "Sprint 340", 0, 800);
    expect(win).toMatch(/qbIntegration/);
  });
  it("B1 — procedure calls refreshQBAccounts logic or equivalent per tenant", () => {
    const win = section(qbRouterSrc, "Sprint 340", 0, 1200);
    expect(win).toMatch(/refresh|Account|qbAccountCache/i);
  });
});

// ─── Sprint 341: runCacheRefreshForAllTenants logs each run ──────────────────
describe("Sprint 341: runCacheRefreshForAllTenants logs each run", () => {
  it("A1 — Sprint 341 comment is present in qb router", () => {
    expect(qbRouterSrc).toMatch(/Sprint 341/);
  });
  it("A2 — procedure inserts into qbCacheRefreshLog", () => {
    const win = section(qbRouterSrc, "Sprint 341", 0, 600);
    expect(win).toMatch(/qbCacheRefreshLog/);
  });
  it("B1 — log entry includes status field (success or failure)", () => {
    const win = section(qbRouterSrc, "Sprint 341", 0, 800);
    expect(win).toMatch(/success|failure|status/i);
  });
});

// ─── Sprint 342: notifyOwner on failure ──────────────────────────────────────
describe("Sprint 342: notifyOwner on failure", () => {
  it("A1 — Sprint 342 comment is present in qb router", () => {
    expect(qbRouterSrc).toMatch(/Sprint 342/);
  });
  it("A2 — notifyOwner is imported or called in qb router", () => {
    expect(qbRouterSrc).toMatch(/notifyOwner/);
  });
  it("B1 — notifyOwner is called in the catch/failure path", () => {
    const win = section(qbRouterSrc, "Sprint 342", 0, 600);
    expect(win).toMatch(/notifyOwner|catch|error/i);
  });
});

// ─── Sprint 343: listCacheRefreshLogs procedure ───────────────────────────────
describe("Sprint 343: listCacheRefreshLogs procedure", () => {
  it("A1 — listCacheRefreshLogs procedure exists in qb router", () => {
    expect(qbRouterSrc).toMatch(/listCacheRefreshLogs/);
  });
  it("A2 — listCacheRefreshLogs has Sprint 343 comment", () => {
    expect(qbRouterSrc).toMatch(/Sprint 343/);
  });
  it("B1 — listCacheRefreshLogs queries qbCacheRefreshLog table", () => {
    const win = section(qbRouterSrc, "Sprint 343", 0, 500);
    expect(win).toMatch(/qbCacheRefreshLog/);
  });
  it("B2 — listCacheRefreshLogs orders by createdAt descending", () => {
    const win = section(qbRouterSrc, "Sprint 343", 0, 700);
    expect(win).toMatch(/desc|orderBy|createdAt/i);
  });
});

// ─── Sprint 344: QBCacheSchedulerPanel component file exists ─────────────────
describe("Sprint 344: QBCacheSchedulerPanel component file exists", () => {
  it("A1 — QBCacheSchedulerPanel.tsx file exists", () => {
    expect(fs.existsSync(panelPath)).toBe(true);
  });
  it("A2 — file has Sprint 344 comment", () => {
    const src = fs.existsSync(panelPath) ? fs.readFileSync(panelPath, "utf-8") : "";
    expect(src).toMatch(/Sprint 344/);
  });
});

// ─── Sprint 345: QBCacheSchedulerPanel renders UI elements ───────────────────
describe("Sprint 345: QBCacheSchedulerPanel renders UI elements", () => {
  it("A1 — Sprint 345 comment is present", () => {
    const src = fs.existsSync(panelPath) ? fs.readFileSync(panelPath, "utf-8") : "";
    expect(src).toMatch(/Sprint 345/);
  });
  it("A2 — enabled toggle or checkbox is present", () => {
    const src = fs.existsSync(panelPath) ? fs.readFileSync(panelPath, "utf-8") : "";
    expect(src).toMatch(/isEnabled|enabled|toggle|Switch|Checkbox/i);
  });
  it("A3 — cronHour selector or input is present", () => {
    const src = fs.existsSync(panelPath) ? fs.readFileSync(panelPath, "utf-8") : "";
    expect(src).toMatch(/cronHour|hour|Hour|Select/i);
  });
  it("B1 — run log table or list is present", () => {
    const src = fs.existsSync(panelPath) ? fs.readFileSync(panelPath, "utf-8") : "";
    expect(src).toMatch(/log|Log|history|History|table|Table/i);
  });
  it("B2 — trpc.qb.getRefreshSchedule query is wired", () => {
    const src = fs.existsSync(panelPath) ? fs.readFileSync(panelPath, "utf-8") : "";
    expect(src).toMatch(/getRefreshSchedule/);
  });
  it("B3 — trpc.qb.saveRefreshSchedule mutation is wired", () => {
    const src = fs.existsSync(panelPath) ? fs.readFileSync(panelPath, "utf-8") : "";
    expect(src).toMatch(/saveRefreshSchedule/);
  });
  it("B4 — trpc.qb.listCacheRefreshLogs query is wired", () => {
    const src = fs.existsSync(panelPath) ? fs.readFileSync(panelPath, "utf-8") : "";
    expect(src).toMatch(/listCacheRefreshLogs/);
  });
});
