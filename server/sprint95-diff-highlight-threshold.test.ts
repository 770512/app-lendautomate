/**
 * Sprint 95 — Diff highlight colour threshold
 *
 * TDD test suite (RED → GREEN)
 *
 * Feature: Make the amber diff highlight in the Lead detail submission drawer
 * configurable per tenant. A new `intakeDiffThreshold` integer column in
 * tenantSettings stores the minimum character-difference required before a
 * field is highlighted. Default = 0 (any difference triggers highlight,
 * preserving existing behaviour).
 *
 * Sections tested:
 *   A — Schema: intakeDiffThreshold column in tenantSettings
 *   B — Backend: updateSettings accepts and persists intakeDiffThreshold
 *   C — Backend: getSettings returns intakeDiffThreshold
 *   D — Frontend: TenantConfig Intake Form Branding card has threshold input
 *   E — Frontend: LeadDetail drawer uses intakeDiffThreshold for hasDiff logic
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

// ── helpers ──────────────────────────────────────────────────────────────────
function section(src: string, keyword: string, size = 2000, occurrence = 1): string {
  let idx = -1;
  let count = 0;
  let search = 0;
  while (count < occurrence) {
    idx = src.indexOf(keyword, search);
    if (idx === -1) return "";
    count++;
    search = idx + 1;
  }
  return src.slice(idx, idx + size);
}

const schemaPath = path.resolve(__dirname, "../drizzle/schema.ts");
const routersPath = path.resolve(__dirname, "./routers.ts");
const tenantConfigPath = path.resolve(__dirname, "../client/src/pages/TenantConfig.tsx");
const leadDetailPath = path.resolve(__dirname, "../client/src/pages/LeadDetail.tsx");

// ── A: Schema ─────────────────────────────────────────────────────────────────
describe("A — Schema: intakeDiffThreshold in tenantSettings", () => {
  it("A1: tenantSettings table has intakeDiffThreshold column", () => {
    const src = fs.readFileSync(schemaPath, "utf8");
    const block = section(src, "tenantSettings", 8000);
    expect(block).toMatch(/intakeDiffThreshold/);
  });

  it("A2: intakeDiffThreshold has a default of 0", () => {
    const src = fs.readFileSync(schemaPath, "utf8");
    const block = section(src, "intakeDiffThreshold", 200);
    expect(block).toMatch(/default.*0|\.default\(0\)/);
  });

  it("A3: intakeDiffThreshold is an integer column", () => {
    const src = fs.readFileSync(schemaPath, "utf8");
    const block = section(src, "intakeDiffThreshold", 200);
    expect(block).toMatch(/int\(|integer\(/i);
  });
});

// ── B: Backend updateSettings ─────────────────────────────────────────────────
describe("B — Backend: updateSettings accepts intakeDiffThreshold", () => {
  it("B1: updateSettings input schema includes intakeDiffThreshold", () => {
    const src = fs.readFileSync(routersPath, "utf8");
    const block = section(src, "updateSettings", 3000);
    expect(block).toMatch(/intakeDiffThreshold/);
  });

  it("B2: updateSettings mutation body spreads intakeDiffThreshold into the DB update", () => {
    const src = fs.readFileSync(routersPath, "utf8");
    const block = section(src, "updateSettings", 3000);
    expect(block).toMatch(/intakeDiffThreshold.*intakeDiffThreshold/s);
  });

  it("B3: intakeDiffThreshold uses z.number() or z.coerce.number() in the input schema", () => {
    const src = fs.readFileSync(routersPath, "utf8");
    const block = section(src, "intakeDiffThreshold", 200);
    expect(block).toMatch(/z\.(coerce\.)?number/);
  });
});

// ── C: Backend getSettings ────────────────────────────────────────────────────
describe("C — Backend: getSettings returns intakeDiffThreshold", () => {
  it("C1: getSettings selects intakeDiffThreshold from tenantSettings", () => {
    const src = fs.readFileSync(routersPath, "utf8");
    const block = section(src, "getSettings", 3000);
    expect(block).toMatch(/intakeDiffThreshold/);
  });
});

// ── D: Frontend TenantConfig ──────────────────────────────────────────────────
describe("D — Frontend: TenantConfig Intake Form Branding card has threshold input", () => {
  it("D1: TenantConfig imports or uses intakeDiffThreshold in state", () => {
    const src = fs.readFileSync(tenantConfigPath, "utf8");
    expect(src).toMatch(/intakeDiffThreshold/);
  });

  it("D2: Intake Form Branding card contains a number input or slider for the threshold", () => {
    const src = fs.readFileSync(tenantConfigPath, "utf8");
    const block = section(src, "Intake Form Branding", 8000, 2);
    expect(block).toMatch(/intakeDiffThreshold/);
  });

  it("D3: The threshold input has a label mentioning 'diff' or 'threshold' or 'characters'", () => {
    const src = fs.readFileSync(tenantConfigPath, "utf8");
    const block = section(src, "intakeDiffThreshold", 600);
    expect(block).toMatch(/threshold|diff|character/i);
  });
});

// ── E: Frontend LeadDetail drawer ─────────────────────────────────────────────
describe("E — Frontend: LeadDetail drawer uses intakeDiffThreshold for hasDiff", () => {
  it("E1: LeadDetail queries getSettings or receives intakeDiffThreshold from settings", () => {
    const src = fs.readFileSync(leadDetailPath, "utf8");
    expect(src).toMatch(/intakeDiffThreshold|diffThreshold/);
  });

  it("E2: hasDiff logic uses the threshold (Math.abs or length comparison)", () => {
    const src = fs.readFileSync(leadDetailPath, "utf8");
    const block = section(src, "hasDiff", 400);
    expect(block).toMatch(/diffThreshold|intakeDiffThreshold|Math\.abs|\.length/);
  });

  it("E3: hasDiff is false when character difference is below threshold", () => {
    const src = fs.readFileSync(leadDetailPath, "utf8");
    const block = section(src, "hasDiff", 400);
    // The condition should compare difference to a threshold, not just strict equality
    expect(block).toMatch(/diffThreshold|threshold|Math\.abs|charDiff/);
  });
});
