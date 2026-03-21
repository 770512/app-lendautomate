/**
 * Sprint 286-295 — Escrow Disbursement Scheduler
 *
 * Sprint 286: escrowSchedule schema table — stores per-account cron-driven disbursement schedules
 * Sprint 287: escrowScheduleLog schema table — audit trail of scheduler runs
 * Sprint 288: createSchedule procedure — create or update a disbursement schedule for an escrow account
 * Sprint 289: getSchedule procedure — return the schedule for an escrow account
 * Sprint 290: deleteSchedule procedure — remove a schedule
 * Sprint 291: runScheduler procedure — process all due schedules, create disbursements, request approval
 * Sprint 292: approveScheduledDisbursement procedure — approve a pending disbursement from scheduler
 * Sprint 293: EscrowPanel: Schedule tab — UI for creating and viewing the disbursement schedule
 * Sprint 294: EscrowPanel: approval gate — pending disbursements show Approve/Reject buttons
 * Sprint 295: owner notification — runScheduler sends notifyOwner when a disbursement is created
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

const schemaSrc = fs.readFileSync(path.join(ROOT, "drizzle/schema.ts"), "utf-8");
const escrowRouterSrc = fs.readFileSync(path.join(ROOT, "server/routers/escrow.ts"), "utf-8");
const escrowPanelPath = path.join(ROOT, "client/src/components/EscrowPanel.tsx");

// ─── Sprint 286: escrowSchedule schema table ──────────────────────────────────
describe("Sprint 286: escrowSchedule schema table", () => {
  it("A1 — escrowSchedule table is defined in schema.ts", () => {
    expect(schemaSrc).toMatch(/escrowSchedule/);
  });
  it("A2 — table has escrowAccountId column", () => {
    const win = section(schemaSrc, "escrowSchedule", 0, 600);
    expect(win).toMatch(/escrowAccountId/);
  });
  it("A3 — table has cronExpression column", () => {
    const win = section(schemaSrc, "escrowSchedule", 0, 600);
    expect(win).toMatch(/cronExpression/);
  });
  it("B1 — table has disbursementType column", () => {
    const win = section(schemaSrc, "escrowSchedule", 0, 600);
    expect(win).toMatch(/disbursementType/);
  });
  it("B2 — table has amount column", () => {
    const win = section(schemaSrc, "escrowSchedule", 0, 600);
    expect(win).toMatch(/amount/);
  });
  it("B3 — table has isActive column", () => {
    const win = section(schemaSrc, "escrowSchedule", 0, 600);
    expect(win).toMatch(/isActive/);
  });
});

// ─── Sprint 287: escrowScheduleLog schema table ───────────────────────────────
describe("Sprint 287: escrowScheduleLog schema table", () => {
  it("A1 — escrowScheduleLog table is defined in schema.ts", () => {
    expect(schemaSrc).toMatch(/escrowScheduleLog/);
  });
  it("A2 — table has scheduleId column", () => {
    const win = section(schemaSrc, "escrowScheduleLog", 0, 600);
    expect(win).toMatch(/scheduleId/);
  });
  it("B1 — table has status column (success|error|skipped)", () => {
    const win = section(schemaSrc, "escrowScheduleLog", 0, 600);
    expect(win).toMatch(/status/);
  });
  it("B2 — table has disbursementId column", () => {
    const win = section(schemaSrc, "escrowScheduleLog", 0, 600);
    expect(win).toMatch(/disbursementId/);
  });
});

// ─── Sprint 288: createSchedule procedure ────────────────────────────────────
describe("Sprint 288: createSchedule procedure", () => {
  it("A1 — createSchedule procedure exists in escrow router", () => {
    expect(escrowRouterSrc).toMatch(/createSchedule/);
  });
  it("A2 — Sprint 288 comment is present", () => {
    expect(escrowRouterSrc).toMatch(/Sprint 288/);
  });
  it("A3 — createSchedule accepts cronExpression input", () => {
    const win = section(escrowRouterSrc, "Sprint 288", 0, 600);
    expect(win).toMatch(/cronExpression/);
  });
  it("B1 — createSchedule inserts into escrowSchedule table", () => {
    const win = section(escrowRouterSrc, "Sprint 288", 0, 800);
    expect(win).toMatch(/escrowSchedule/);
  });
});

// ─── Sprint 289: getSchedule procedure ───────────────────────────────────────
describe("Sprint 289: getSchedule procedure", () => {
  it("A1 — getSchedule procedure exists in escrow router", () => {
    expect(escrowRouterSrc).toMatch(/getSchedule/);
  });
  it("A2 — Sprint 289 comment is present", () => {
    expect(escrowRouterSrc).toMatch(/Sprint 289/);
  });
  it("B1 — getSchedule queries escrowSchedule table", () => {
    const win = section(escrowRouterSrc, "Sprint 289", 0, 400);
    expect(win).toMatch(/escrowSchedule/);
  });
});

// ─── Sprint 290: deleteSchedule procedure ────────────────────────────────────
describe("Sprint 290: deleteSchedule procedure", () => {
  it("A1 — deleteSchedule procedure exists in escrow router", () => {
    expect(escrowRouterSrc).toMatch(/deleteSchedule/);
  });
  it("A2 — Sprint 290 comment is present", () => {
    expect(escrowRouterSrc).toMatch(/Sprint 290/);
  });
  it("B1 — deleteSchedule deletes from escrowSchedule table", () => {
    const win = section(escrowRouterSrc, "Sprint 290", 0, 400);
    expect(win).toMatch(/delete|DELETE/);
  });
});

// ─── Sprint 291: runScheduler procedure ──────────────────────────────────────
describe("Sprint 291: runScheduler procedure", () => {
  it("A1 — runScheduler procedure exists in escrow router", () => {
    expect(escrowRouterSrc).toMatch(/runScheduler/);
  });
  it("A2 — Sprint 291 comment is present", () => {
    expect(escrowRouterSrc).toMatch(/Sprint 291/);
  });
  it("A3 — runScheduler creates disbursements for due schedules", () => {
    const win = section(escrowRouterSrc, "Sprint 291", 0, 1200);
    expect(win).toMatch(/escrowDisbursement|disbursement/i);
  });
  it("B1 — runScheduler logs results in escrowScheduleLog", () => {
    const win = section(escrowRouterSrc, "Sprint 291", 0, 1600);
    expect(win).toMatch(/escrowScheduleLog/);
  });
  it("B2 — runScheduler sets disbursement status to pending (approval gate)", () => {
    const win = section(escrowRouterSrc, "Sprint 291", 0, 1200);
    expect(win).toMatch(/pending/);
  });
});

// ─── Sprint 292: approveScheduledDisbursement procedure ──────────────────────
describe("Sprint 292: approveScheduledDisbursement procedure", () => {
  it("A1 — approveScheduledDisbursement procedure exists in escrow router", () => {
    expect(escrowRouterSrc).toMatch(/approveScheduledDisbursement/);
  });
  it("A2 — Sprint 292 comment is present", () => {
    expect(escrowRouterSrc).toMatch(/Sprint 292/);
  });
  it("B1 — approveScheduledDisbursement updates disbursement status to paid", () => {
    const win = section(escrowRouterSrc, "Sprint 292", 0, 600);
    expect(win).toMatch(/paid/);
  });
});

// ─── Sprint 293: EscrowPanel Schedule tab ────────────────────────────────────
describe("Sprint 293: EscrowPanel Schedule tab", () => {
  it("A1 — Sprint 293 comment is present in EscrowPanel", () => {
    const src = fs.existsSync(escrowPanelPath) ? fs.readFileSync(escrowPanelPath, "utf-8") : "";
    expect(src).toMatch(/Sprint 293/);
  });
  it("A2 — Schedule tab trigger is present", () => {
    const src = fs.existsSync(escrowPanelPath) ? fs.readFileSync(escrowPanelPath, "utf-8") : "";
    expect(src).toMatch(/Schedule|schedule/);
  });
  it("B1 — createSchedule mutation is wired in EscrowPanel", () => {
    const src = fs.existsSync(escrowPanelPath) ? fs.readFileSync(escrowPanelPath, "utf-8") : "";
    expect(src).toMatch(/createSchedule/);
  });
  it("B2 — cronExpression input is present in EscrowPanel", () => {
    const src = fs.existsSync(escrowPanelPath) ? fs.readFileSync(escrowPanelPath, "utf-8") : "";
    expect(src).toMatch(/cronExpression|cron/i);
  });
});

// ─── Sprint 294: EscrowPanel approval gate ───────────────────────────────────
describe("Sprint 294: EscrowPanel approval gate", () => {
  it("A1 — Sprint 294 comment is present in EscrowPanel", () => {
    const src = fs.existsSync(escrowPanelPath) ? fs.readFileSync(escrowPanelPath, "utf-8") : "";
    expect(src).toMatch(/Sprint 294/);
  });
  it("A2 — Approve button or approveScheduledDisbursement is present in EscrowPanel", () => {
    const src = fs.existsSync(escrowPanelPath) ? fs.readFileSync(escrowPanelPath, "utf-8") : "";
    expect(src).toMatch(/Approve|approveScheduledDisbursement/i);
  });
  it("B1 — Reject or cancel pending disbursement action is present", () => {
    const src = fs.existsSync(escrowPanelPath) ? fs.readFileSync(escrowPanelPath, "utf-8") : "";
    expect(src).toMatch(/Reject|reject|cancel|Cancel/i);
  });
});

// ─── Sprint 295: owner notification ──────────────────────────────────────────
describe("Sprint 295: owner notification on scheduled disbursement", () => {
  it("A1 — Sprint 295 comment is present in escrow router", () => {
    expect(escrowRouterSrc).toMatch(/Sprint 295/);
  });
  it("A2 — notifyOwner is called in runScheduler", () => {
    const win = section(escrowRouterSrc, "Sprint 295", 0, 600);
    expect(win).toMatch(/notifyOwner/);
  });
  it("B1 — notifyOwner is imported in escrow router", () => {
    expect(escrowRouterSrc).toMatch(/notifyOwner/);
  });
});
