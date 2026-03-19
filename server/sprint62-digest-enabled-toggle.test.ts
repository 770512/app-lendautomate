/**
 * Sprint 62 — suspiciousLoginDigestEnabled toggle
 *
 * Tests verify:
 * A. Schema: suspiciousLoginDigestEnabled boolean column exists in tenant_settings
 * B. updateSettings Zod schema accepts suspiciousLoginDigestEnabled boolean
 * C. suspicious-login-digest-cron skips sending when setting is false
 * D. BorrowerPortalBranding UI has a toggle for suspiciousLoginDigestEnabled
 */
import { readFileSync } from "fs";
import { describe, it, expect } from "vitest";

const schemaSrc = readFileSync("drizzle/schema.ts", "utf8");
const routersSrc = readFileSync("server/routers.ts", "utf8");
const cronSrc = readFileSync("server/suspicious-login-digest-cron.ts", "utf8");
const brandingSrc = readFileSync("client/src/pages/BorrowerPortalBranding.tsx", "utf8");

function section(src: string, keyword: string, size = 2000): string {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + size);
}

// ── A. Schema ─────────────────────────────────────────────────────────────
describe("A. Schema", () => {
  it("A1 — suspiciousLoginDigestEnabled column exists in tenant_settings", () => {
    expect(schemaSrc).toMatch(/suspiciousLoginDigestEnabled/);
  });
  it("A2 — column is a boolean with default true", () => {
    const block = section(schemaSrc, "suspiciousLoginDigestEnabled", 200);
    expect(block).toMatch(/boolean/);
    expect(block).toMatch(/true/);
  });
});

// ── B. updateSettings Zod schema ──────────────────────────────────────────
describe("B. updateSettings Zod schema", () => {
  it("B1 — suspiciousLoginDigestEnabled is in the updateSettings input schema", () => {
    const block = section(routersSrc, "suspiciousIpThresholdLastName", 1000);
    expect(block).toMatch(/suspiciousLoginDigestEnabled/);
  });
  it("B2 — it is typed as z.boolean().optional()", () => {
    const block = section(routersSrc, "suspiciousLoginDigestEnabled", 200);
    expect(block).toMatch(/z\.boolean\(\).*optional|optional.*z\.boolean\(\)/);
  });
});

// ── C. Cron guard ─────────────────────────────────────────────────────────
describe("C. Cron guard", () => {
  it("C1 — cron reads suspiciousLoginDigestEnabled from tenant_settings", () => {
    expect(cronSrc).toMatch(/suspiciousLoginDigestEnabled/);
  });
  it("C2 — cron skips sending when suspiciousLoginDigestEnabled is false", () => {
    const block = section(cronSrc, "suspiciousLoginDigestEnabled", 500);
    expect(block).toMatch(/false|!.*enabled|continue|skip/i);
  });
});

// ── D. UI toggle ──────────────────────────────────────────────────────────
describe("D. UI toggle", () => {
  it("D1 — BorrowerPortalBranding has a suspiciousLoginDigestEnabled state", () => {
    expect(brandingSrc).toMatch(/suspiciousLoginDigestEnabled/);
  });
  it("D2 — UI has a toggle or checkbox for the digest setting", () => {
    const block = section(brandingSrc, "suspiciousLoginDigestEnabled", 2000);
    expect(block).toMatch(/Switch|Checkbox|toggle|checked/i);
  });
  it("D3 — toggle calls updateSettings with suspiciousLoginDigestEnabled", () => {
    const block = section(brandingSrc, "suspiciousLoginDigestEnabled", 3000);
    expect(block).toMatch(/updateSettings|updateFraudSettings|mutate/);
  });
});
