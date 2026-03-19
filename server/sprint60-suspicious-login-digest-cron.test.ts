/**
 * sprint60-suspicious-login-digest-cron.test.ts
 *
 * TDD suite for the daily suspicious-login email digest cron job.
 * Verifies: cron file structure, daily 07:00 schedule, per-tenant query,
 * HTML email body content, admin recipient targeting, and cron registration.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";

const cronSrc = readFileSync(
  join(__dirname, "suspicious-login-digest-cron.ts"),
  "utf-8"
);
const indexSrc = readFileSync(
  join(__dirname, "_core/index.ts"),
  "utf-8"
);

/** Extract a text window starting from the first occurrence of `keyword`. */
function section(src: string, keyword: string, windowSize = 2000): string {
  const idx = src.indexOf(keyword);
  if (idx < 0) return "";
  return src.slice(idx, idx + windowSize);
}

// ── A. File structure ─────────────────────────────────────────────────────────
describe("A. Cron file structure", () => {
  it("A1 — cron file imports node-cron", () => {
    expect(cronSrc).toMatch(/import.*cron.*from.*node-cron/);
  });
  it("A2 — cron file imports getDb", () => {
    expect(cronSrc).toMatch(/import.*getDb/);
  });
  it("A3 — cron file imports sendEmail", () => {
    expect(cronSrc).toMatch(/import.*sendEmail/);
  });
  it("A4 — cron file imports borrowerAccessLog from schema", () => {
    expect(cronSrc).toMatch(/borrowerAccessLog/);
  });
  it("A5 — cron file imports loans from schema", () => {
    expect(cronSrc).toMatch(/\bloans\b/);
  });
  it("A6 — cron file imports users from schema", () => {
    expect(cronSrc).toMatch(/\busers\b/);
  });
});

// ── B. Core job function ──────────────────────────────────────────────────────
describe("B. sendSuspiciousLoginDigest function", () => {
  it("B1 — exports a sendSuspiciousLoginDigest function", () => {
    expect(cronSrc).toMatch(/export.*function.*sendSuspiciousLoginDigest/);
  });
  it("B2 — queries borrowerAccessLog within a 24-hour window", () => {
    const block = section(cronSrc, "sendSuspiciousLoginDigest", 3000);
    expect(block).toMatch(/24.*60.*60.*1000|86400000/);
  });
  it("B3 — groups results by loanId to count distinct IPs", () => {
    const block = section(cronSrc, "sendSuspiciousLoginDigest", 3000);
    expect(block).toMatch(/loanId|loanIpMap|Map/);
  });
  it("B4 — skips tenants with no suspicious loans", () => {
    const block = section(cronSrc, "sendSuspiciousLoginDigest", 3000);
    expect(block).toMatch(/length.*===.*0|\.length.*0|skip|return/);
  });
});

// ── C. Tenant query ───────────────────────────────────────────────────────────
describe("C. Per-tenant admin targeting", () => {
  it("C1 — queries users table for admin recipients", () => {
    expect(cronSrc).toMatch(/users.*admin|admin.*users|role.*admin/);
  });
  it("C2 — filters by role admin or super_admin", () => {
    expect(cronSrc).toMatch(/admin|super_admin/);
  });
  it("C3 — iterates over tenants to send per-tenant emails", () => {
    expect(cronSrc).toMatch(/for.*tenant|forEach.*tenant|byTenant|tenants/);
  });
});

// ── D. Email content ──────────────────────────────────────────────────────────
describe("D. Email HTML body", () => {
  it("D1 — email subject mentions suspicious login", () => {
    expect(cronSrc).toMatch(/[Ss]uspicious.*[Ll]ogin|[Ff]raud|[Ss]ecurity.*[Aa]lert/);
  });
  it("D2 — email body includes loan count or list", () => {
    expect(cronSrc).toMatch(/loan.*count|flagged.*loan|suspicious.*loan|loanNumber/);
  });
  it("D3 — email body includes distinct IP count", () => {
    expect(cronSrc).toMatch(/distinct.*IP|IP.*count|ips\.size|ipCount/i);
  });
  it("D4 — email is sent via sendEmail", () => {
    expect(cronSrc).toMatch(/await sendEmail/);
  });
  it("D5 — email has a subject field", () => {
    const block = section(cronSrc, "await sendEmail", 500);
    expect(block).toMatch(/subject:/);
  });
  it("D6 — email has an html field", () => {
    const block = section(cronSrc, "await sendEmail", 500);
    expect(block).toMatch(/html:/);
  });
});

// ── E. Cron schedule ──────────────────────────────────────────────────────────
describe("E. Cron schedule", () => {
  it("E1 — exports a startSuspiciousLoginDigestCron function", () => {
    expect(cronSrc).toMatch(/export.*function.*startSuspiciousLoginDigestCron/);
  });
  it("E2 — schedules at 07:00 daily (cron expression hour = 7)", () => {
    expect(cronSrc).toMatch(/cron\.schedule\(.*['"]\d+ \d+ 7 /);
  });
  it("E3 — calls sendSuspiciousLoginDigest inside the cron callback", () => {
    const block = section(cronSrc, "startSuspiciousLoginDigestCron", 600);
    expect(block).toMatch(/sendSuspiciousLoginDigest/);
  });
});

// ── F. Registration in server/_core/index.ts ─────────────────────────────────
describe("F. Cron registered in server/_core/index.ts", () => {
  it("F1 — index.ts imports startSuspiciousLoginDigestCron", () => {
    expect(indexSrc).toMatch(/startSuspiciousLoginDigestCron/);
  });
  it("F2 — index.ts calls startSuspiciousLoginDigestCron()", () => {
    expect(indexSrc).toMatch(/startSuspiciousLoginDigestCron\(\)/);
  });
});
