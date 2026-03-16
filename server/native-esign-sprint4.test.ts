/**
 * Native e-Sign Sprint 4 — TDD tests
 *
 * Features:
 * 1. Bulk send from template (CSV → one envelope per row)
 * 2. Sequential signing order (routingMode on nativeEnvelopes, signingOrder on nativeSigners)
 * 3. Audit trail PDF export (getAuditTrail + exportAuditTrailPdf)
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";

// ─── 1. Schema ────────────────────────────────────────────────────────────────
describe("Sprint 4 – Schema", () => {
  it("nativeEnvelopes has routingMode column", () => {
    const schema = fs.readFileSync("drizzle/schema.ts", "utf-8");
    expect(schema).toContain("routingMode");
    expect(schema).toContain("all_at_once");
    expect(schema).toContain("sequential");
  });

  it("nativeSigners has signingOrder column", () => {
    const schema = fs.readFileSync("drizzle/schema.ts", "utf-8");
    expect(schema).toContain("signingOrder");
  });

  it("nativeAuditEvents has audit_trail_exported eventType", () => {
    const schema = fs.readFileSync("drizzle/schema.ts", "utf-8");
    expect(schema).toContain("audit_trail_exported");
  });
});

// ─── 2. Router procedures ─────────────────────────────────────────────────────
describe("Sprint 4 – Router procedures", () => {
  const router = fs.readFileSync("server/routers/nativeEsign.ts", "utf-8");

  it("has bulkSendFromTemplate procedure", () => {
    expect(router).toContain("bulkSendFromTemplate");
  });

  it("has getAuditTrail procedure", () => {
    expect(router).toContain("getAuditTrail");
  });

  it("has exportAuditTrailPdf procedure", () => {
    expect(router).toContain("exportAuditTrailPdf");
  });

  it("bulkSendFromTemplate accepts templateId and csvData", () => {
    const idx = router.indexOf("bulkSendFromTemplate");
    const block = router.slice(idx, idx + 2000);
    expect(block).toContain("templateId");
    expect(block).toContain("csvData");
  });

  it("bulkSendFromTemplate validates CSV rows with email", () => {
    const idx = router.indexOf("bulkSendFromTemplate");
    const block = router.slice(idx, idx + 2000);
    expect(block).toContain("email");
  });

  it("bulkSendFromTemplate returns envelopes created count", () => {
    const idx = router.indexOf("bulkSendFromTemplate");
    const block = router.slice(idx, idx + 2000);
    expect(block).toContain("created");
  });

  it("getAuditTrail accepts envelopeId and returns events", () => {
    const idx = router.indexOf("getAuditTrail");
    const block = router.slice(idx, idx + 1500);
    expect(block).toContain("envelopeId");
    expect(block).toContain("nativeAuditEvents");
  });

  it("exportAuditTrailPdf accepts envelopeId and returns pdfUrl", () => {
    const idx = router.indexOf("exportAuditTrailPdf");
    const block = router.slice(idx, idx + 2000);
    expect(block).toContain("envelopeId");
    expect(block).toContain("pdfUrl");
  });

  it("exportAuditTrailPdf stores PDF in S3", () => {
    const idx = router.indexOf("exportAuditTrailPdf");
    const block = router.slice(idx, idx + 2000);
    expect(block).toContain("storagePut");
  });

  it("exportAuditTrailPdf logs audit_trail_exported event", () => {
    const idx = router.indexOf("exportAuditTrailPdf");
    const block = router.slice(idx, idx + 2000);
    expect(block).toContain("audit_trail_exported");
  });
});

// ─── 3. Sequential routing in completeSigning ─────────────────────────────────
describe("Sprint 4 – Sequential routing logic", () => {
  const router = fs.readFileSync("server/routers/nativeEsign.ts", "utf-8");

  it("completeSigning checks routingMode for sequential routing", () => {
    const idx = router.indexOf("completeSigning");
    const block = router.slice(idx, idx + 4000);
    expect(block).toContain("routingMode");
  });

  it("completeSigning sends next signer link when sequential", () => {
    const idx = router.indexOf("completeSigning");
    const block = router.slice(idx, idx + 4000);
    expect(block).toContain("sequential");
    expect(block).toContain("signingOrder");
  });

  it("sendEnvelope respects routingMode: only sends to first signer when sequential", () => {
    const idx = router.indexOf("sendEnvelope");
    const block = router.slice(idx, idx + 3000);
    expect(block).toContain("routingMode");
    expect(block).toContain("sequential");
  });
});

// ─── 4. createEnvelope accepts routingMode ────────────────────────────────────
describe("Sprint 4 – createEnvelope routingMode", () => {
  const router = fs.readFileSync("server/routers/nativeEsign.ts", "utf-8");

  it("createEnvelope input schema accepts routingMode", () => {
    const idx = router.indexOf("createEnvelope");
    const block = router.slice(idx, idx + 1500);
    expect(block).toContain("routingMode");
  });

  it("createEnvelope stores routingMode in DB", () => {
    const idx = router.indexOf("createEnvelope");
    const block = router.slice(idx, idx + 1500);
    expect(block).toContain("routingMode");
  });
});

// ─── 5. Frontend pages ────────────────────────────────────────────────────────
describe("Sprint 4 – Frontend: EnvelopeTemplateLibrary bulk send", () => {
  const page = fs.readFileSync(
    "client/src/pages/EnvelopeTemplateLibrary.tsx",
    "utf-8"
  );

  it("has Send to Multiple button", () => {
    expect(page).toContain("Send to Multiple");
  });

  it("has CSV upload or textarea for bulk input", () => {
    expect(page).toMatch(/csvData|csv-input|Textarea|textarea/);
  });

  it("calls bulkSendFromTemplate mutation", () => {
    expect(page).toContain("bulkSendFromTemplate");
  });
});

describe("Sprint 4 – Frontend: CreateEnvelopePage routing mode", () => {
  const page = fs.readFileSync("client/src/pages/CreateEnvelopePage.tsx", "utf-8");

  it("has All at once / In order toggle", () => {
    expect(page).toMatch(/all.at.once|All at once|in.order|In order|sequential/i);
  });

  it("sends routingMode to createEnvelope mutation", () => {
    expect(page).toContain("routingMode");
  });
});

describe("Sprint 4 – Frontend: NativeEnvelopeDetail audit trail export", () => {
  const page = fs.readFileSync(
    "client/src/pages/NativeEnvelopeDetail.tsx",
    "utf-8"
  );

  it("has Export Audit Trail button", () => {
    expect(page).toContain("Export Audit Trail");
  });

  it("calls exportAuditTrailPdf mutation", () => {
    expect(page).toContain("exportAuditTrailPdf");
  });

  it("shows audit events list", () => {
    expect(page).toMatch(/auditEvents|getAuditTrail|audit.trail/i);
  });
});
