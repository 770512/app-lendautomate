/**
 * Sprint 97 — Dark mode preview persistence
 *
 * Feature: Persist the dark/light preview toggle preference in localStorage
 * so the admin's last-used preview mode is restored on next visit to the
 * Tenant Config branding card.
 *
 * RED phase — all tests should FAIL before implementation.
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

const tenantConfigPath = path.resolve(__dirname, "../client/src/pages/TenantConfig.tsx");

// ── A: localStorage key defined ───────────────────────────────────────────────
describe("A — localStorage key for preview dark mode", () => {
  it("A1: TenantConfig.tsx references localStorage", () => {
    const src = fs.readFileSync(tenantConfigPath, "utf8");
    expect(src).toMatch(/localStorage/);
  });

  it("A2: a storage key string contains 'preview' and 'dark' (or similar)", () => {
    const src = fs.readFileSync(tenantConfigPath, "utf8");
    // Look for a localStorage key like 'previewDark', 'preview-dark', 'intake-preview-dark', etc.
    expect(src).toMatch(/['"](.*preview.*dark.*|.*dark.*preview.*)['"]/i);
  });
});

// ── B: Initial state reads from localStorage ──────────────────────────────────
describe("B — Initial state reads from localStorage", () => {
  it("B1: useState for previewDark initialises from localStorage (not hardcoded false)", () => {
    const src = fs.readFileSync(tenantConfigPath, "utf8");
    // The useState should NOT be useState(false) — it should read from localStorage
    const block = section(src, "previewDark", 300);
    // Must NOT be a bare `useState(false)` without localStorage
    expect(block).not.toMatch(/useState\(\s*false\s*\)/);
  });

  it("B2: localStorage.getItem is used near the previewDark state initialisation", () => {
    const src = fs.readFileSync(tenantConfigPath, "utf8");
    const block = section(src, "previewDark", 400);
    expect(block).toMatch(/localStorage\.getItem|localStorage\[/);
  });
});

// ── C: Toggle persists to localStorage ───────────────────────────────────────
describe("C — Toggle persists to localStorage", () => {
  it("C1: localStorage.setItem is called somewhere in TenantConfig.tsx", () => {
    const src = fs.readFileSync(tenantConfigPath, "utf8");
    expect(src).toMatch(/localStorage\.setItem/);
  });

  it("C2: localStorage.setItem is called near the previewDark toggle or setPreviewDark", () => {
    const src = fs.readFileSync(tenantConfigPath, "utf8");
    // Find setPreviewDark and check that localStorage.setItem is nearby
    const idx = src.indexOf("setPreviewDark");
    const block = src.slice(Math.max(0, idx - 200), idx + 600);
    expect(block).toMatch(/localStorage\.setItem/);
  });

  it("C3: the value stored is a boolean or string representation of the dark state", () => {
    const src = fs.readFileSync(tenantConfigPath, "utf8");
    const block = section(src, "localStorage.setItem", 300);
    // Should store 'true'/'false' or JSON.stringify or similar
    expect(block).toMatch(/true|false|JSON\.stringify|String\(/);
  });
});
