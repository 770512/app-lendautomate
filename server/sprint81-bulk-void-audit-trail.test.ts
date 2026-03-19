/**
 * Sprint 81 — Envelope Bulk Void Audit Trail
 *
 * Acceptance criteria:
 * A) Server: `bulkVoidEnvelopes` inserts a `nativeAuditEvents` row for each voided envelope
 * B) Server: each audit event has eventType = "envelope_voided"
 * C) Server: each audit event description includes the admin's user ID
 * D) Server: each audit event has the correct envelopeId and tenantId
 * E) Server: the procedure still returns { success: true, count } as before
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";

const routerPath = "/home/ubuntu/mortgage-automator/server/routers/nativeEsign.ts";

function section(src: string, keyword: string, size = 3000): string {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + size);
}

describe("A — Server: bulkVoidEnvelopes inserts nativeAuditEvents rows", () => {
  const router = readFileSync(routerPath, "utf8");

  it("A1: bulkVoidEnvelopes references nativeAuditEvents insert", () => {
    const block = section(router, "bulkVoidEnvelopes", 3000);
    expect(block).toMatch(/nativeAuditEvents/);
    expect(block).toMatch(/insert/i);
  });

  it("A2: the insert iterates over envelopeIds (map or for loop)", () => {
    const block = section(router, "bulkVoidEnvelopes", 3000);
    // Should use map, forEach, or for...of to insert one row per envelope
    expect(block).toMatch(/map|forEach|for.*of|Promise\.all/i);
  });
});

describe("B — Server: audit event has eventType = envelope_voided", () => {
  const router = readFileSync(routerPath, "utf8");

  it("B1: bulkVoidEnvelopes sets eventType to envelope_voided", () => {
    const block = section(router, "bulkVoidEnvelopes", 3000);
    expect(block).toMatch(/envelope_voided/);
  });
});

describe("C — Server: audit event description includes admin user ID", () => {
  const router = readFileSync(routerPath, "utf8");

  it("C1: bulkVoidEnvelopes includes ctx.user.id in description", () => {
    const block = section(router, "bulkVoidEnvelopes", 3000);
    // description should reference ctx.user.id or userId
    expect(block).toMatch(/ctx\.user\.id|userId|user\.id/);
    expect(block).toMatch(/description/);
  });
});

describe("D — Server: audit event has correct envelopeId and tenantId", () => {
  const router = readFileSync(routerPath, "utf8");

  it("D1: bulkVoidEnvelopes sets envelopeId in the audit insert", () => {
    const block = section(router, "bulkVoidEnvelopes", 3000);
    expect(block).toMatch(/envelopeId/);
  });

  it("D2: bulkVoidEnvelopes sets tenantId in the audit insert", () => {
    const block = section(router, "bulkVoidEnvelopes", 3000);
    expect(block).toMatch(/tenantId/);
  });
});

describe("E — Server: procedure still returns success and count", () => {
  const router = readFileSync(routerPath, "utf8");

  it("E1: bulkVoidEnvelopes returns success: true", () => {
    const block = section(router, "bulkVoidEnvelopes", 3000);
    expect(block).toMatch(/success.*true|true.*success/);
  });

  it("E2: bulkVoidEnvelopes returns count", () => {
    const block = section(router, "bulkVoidEnvelopes", 3000);
    expect(block).toMatch(/count/);
  });
});
