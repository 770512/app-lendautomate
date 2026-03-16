/**
 * Native e-Signature — Sprint 1 Tests
 *
 * Covers:
 *  A — Schema: native_envelopes, native_signers, native_signature_fields, native_audit_events
 *  B — tRPC procedures: nativeEsign router registration
 *  C — createEnvelope procedure
 *  D — getEnvelope procedure
 *  E — listEnvelopes procedure
 *  F — captureSignature procedure
 *  G — completeSigning procedure + certificate generation
 *  H — Frontend: SigningCeremonyPage canvas + token-based access
 *  I — Frontend: NativeEnvelopesList page
 *  J — Frontend: NativeEnvelopeDetail page
 *  K — Sidebar nav: "Native E-Sign" entry in AppLayout
 *  L — App.tsx routes registered
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";
import { appRouter } from "./routers";

// ─── File content fixtures ────────────────────────────────────────────────────
const schemaPath = path.resolve(__dirname, "../drizzle/schema.ts");
const schema = fs.readFileSync(schemaPath, "utf-8");

const routersPath = path.resolve(__dirname, "routers.ts");
const routersFile = fs.readFileSync(routersPath, "utf-8");

const appLayoutPath = path.resolve(__dirname, "../client/src/components/AppLayout.tsx");
const appLayout = fs.readFileSync(appLayoutPath, "utf-8");

const appTsxPath = path.resolve(__dirname, "../client/src/App.tsx");
const appTsx = fs.readFileSync(appTsxPath, "utf-8");

const nativeEsignRouterPath = path.resolve(__dirname, "routers/nativeEsign.ts");
const nativeEsignRouter = fs.existsSync(nativeEsignRouterPath)
  ? fs.readFileSync(nativeEsignRouterPath, "utf-8")
  : "";

const signingCeremonyPath = path.resolve(__dirname, "../client/src/pages/SigningCeremonyPage.tsx");
const signingCeremonyPage = fs.existsSync(signingCeremonyPath)
  ? fs.readFileSync(signingCeremonyPath, "utf-8")
  : "";

const nativeEnvelopesListPath = path.resolve(__dirname, "../client/src/pages/NativeEnvelopesList.tsx");
const nativeEnvelopesList = fs.existsSync(nativeEnvelopesListPath)
  ? fs.readFileSync(nativeEnvelopesListPath, "utf-8")
  : "";

const nativeEnvelopeDetailPath = path.resolve(__dirname, "../client/src/pages/NativeEnvelopeDetail.tsx");
const nativeEnvelopeDetail = fs.existsSync(nativeEnvelopeDetailPath)
  ? fs.readFileSync(nativeEnvelopeDetailPath, "utf-8")
  : "";

// ─── A — Schema ───────────────────────────────────────────────────────────────
describe("A — Schema: native_envelopes table", () => {
  it("defines nativeEnvelopes table", () => {
    expect(schema).toMatch(/nativeEnvelopes\s*=\s*mysqlTable\s*\(\s*["']native_envelopes["']/);
  });
  it("has status enum with draft, sent, in_progress, completed, voided", () => {
    const idx = schema.indexOf("native_envelopes");
    const block = schema.slice(idx, idx + 2000);
    expect(block).toMatch(/draft/);
    expect(block).toMatch(/in_progress/);
    expect(block).toMatch(/completed/);
    expect(block).toMatch(/voided/);
  });
  it("has signingToken field for public access", () => {
    const idx = schema.indexOf("native_envelopes");
    const block = schema.slice(idx, idx + 2000);
    expect(block).toMatch(/signingToken/);
  });
  it("has certificateUrl field for completed envelopes", () => {
    const idx = schema.indexOf("native_envelopes");
    const block = schema.slice(idx, idx + 2000);
    expect(block).toMatch(/certificateUrl/);
  });
});

describe("A — Schema: native_signers table", () => {
  it("defines nativeSigners table", () => {
    expect(schema).toMatch(/nativeSigners\s*=\s*mysqlTable\s*\(\s*["']native_signers["']/);
  });
  it("has signerToken for public signing URL", () => {
    const idx = schema.indexOf("native_signers");
    const block = schema.slice(idx, idx + 2000);
    expect(block).toMatch(/signerToken/);
  });
  it("has signatureDataUrl for captured signature image", () => {
    const idx = schema.indexOf("native_signers");
    const block = schema.slice(idx, idx + 2000);
    expect(block).toMatch(/signatureDataUrl/);
  });
  it("has status enum with pending, signed, declined", () => {
    const idx = schema.indexOf("native_signers");
    const block = schema.slice(idx, idx + 2000);
    expect(block).toMatch(/pending/);
    expect(block).toMatch(/signed/);
    expect(block).toMatch(/declined/);
  });
  it("has signedAt timestamp", () => {
    const idx = schema.indexOf("native_signers");
    const block = schema.slice(idx, idx + 2000);
    expect(block).toMatch(/signedAt/);
  });
  it("has ipAddress for audit trail", () => {
    const idx = schema.indexOf("native_signers");
    const block = schema.slice(idx, idx + 2000);
    expect(block).toMatch(/ipAddress/);
  });
});

describe("A — Schema: native_signature_fields table", () => {
  it("defines nativeSignatureFields table", () => {
    expect(schema).toMatch(/nativeSignatureFields\s*=\s*mysqlTable\s*\(\s*["']native_signature_fields["']/);
  });
  it("has fieldType enum with signature, initials, date, text", () => {
    const idx = schema.indexOf("native_signature_fields");
    const block = schema.slice(idx, idx + 2000);
    expect(block).toMatch(/signature/);
    expect(block).toMatch(/initials/);
    expect(block).toMatch(/date/);
    expect(block).toMatch(/text/);
  });
  it("has page, x, y, width, height for field placement", () => {
    const idx = schema.indexOf("native_signature_fields");
    const block = schema.slice(idx, idx + 2000);
    expect(block).toMatch(/pageNumber/);
    expect(block).toMatch(/\bx\b|xPos|xPosition/);
    expect(block).toMatch(/\by\b|yPos|yPosition/);
    expect(block).toMatch(/width/);
    expect(block).toMatch(/height/);
  });
  it("has value field for captured field data", () => {
    const idx = schema.indexOf("native_signature_fields");
    const block = schema.slice(idx, idx + 2000);
    expect(block).toMatch(/\bvalue\b/);
  });
});

describe("A — Schema: native_audit_events table", () => {
  it("defines nativeAuditEvents table", () => {
    expect(schema).toMatch(/nativeAuditEvents\s*=\s*mysqlTable\s*\(\s*["']native_audit_events["']/);
  });
  it("has eventType field", () => {
    const idx = schema.indexOf("native_audit_events");
    const block = schema.slice(idx, idx + 1500);
    expect(block).toMatch(/eventType/);
  });
  it("has ipAddress and userAgent for legal audit trail", () => {
    const idx = schema.indexOf("native_audit_events");
    const block = schema.slice(idx, idx + 1500);
    expect(block).toMatch(/ipAddress/);
    expect(block).toMatch(/userAgent/);
  });
});

// ─── B — Router registration ──────────────────────────────────────────────────
describe("B — nativeEsign router: registered in appRouter", () => {
  it("nativeEsign router is imported in routers.ts", () => {
    expect(routersFile).toMatch(/nativeEsignRouter|nativeEsign.*Router/);
  });
  it("nativeEsign is mounted on appRouter", () => {
    expect(routersFile).toMatch(/nativeEsign\s*:/);
  });
});

// ─── C — createEnvelope procedure ────────────────────────────────────────────
describe("C — nativeEsign.createEnvelope procedure", () => {
  it("is registered in appRouter", () => {
    expect(appRouter._def.procedures["nativeEsign.createEnvelope"]).toBeDefined();
  });
  it("is a mutation", () => {
    const proc = appRouter._def.procedures["nativeEsign.createEnvelope"];
    expect(proc._def.type).toBe("mutation");
  });
  it("input schema includes title and signers array", () => {
    const proc = appRouter._def.procedures["nativeEsign.createEnvelope"];
    expect(proc._def.inputs?.[0]).toBeDefined();
    const schemaStr = JSON.stringify(proc._def.inputs?.[0]);
    expect(schemaStr).toMatch(/title|subject/i);
    expect(schemaStr).toMatch(/signers/i);
  });
});

// ─── D — getEnvelope procedure ────────────────────────────────────────────────
describe("D — nativeEsign.getEnvelope procedure", () => {
  it("is registered in appRouter", () => {
    expect(appRouter._def.procedures["nativeEsign.getEnvelope"]).toBeDefined();
  });
  it("is a query", () => {
    const proc = appRouter._def.procedures["nativeEsign.getEnvelope"];
    expect(proc._def.type).toBe("query");
  });
});

// ─── E — listEnvelopes procedure ─────────────────────────────────────────────
describe("E — nativeEsign.listEnvelopes procedure", () => {
  it("is registered in appRouter", () => {
    expect(appRouter._def.procedures["nativeEsign.listEnvelopes"]).toBeDefined();
  });
  it("is a query", () => {
    const proc = appRouter._def.procedures["nativeEsign.listEnvelopes"];
    expect(proc._def.type).toBe("query");
  });
});

// ─── F — captureSignature procedure ──────────────────────────────────────────
describe("F — nativeEsign.captureSignature procedure", () => {
  it("is registered in appRouter", () => {
    expect(appRouter._def.procedures["nativeEsign.captureSignature"]).toBeDefined();
  });
  it("is a mutation", () => {
    const proc = appRouter._def.procedures["nativeEsign.captureSignature"];
    expect(proc._def.type).toBe("mutation");
  });
  it("input includes signerToken and signatureDataUrl", () => {
    const proc = appRouter._def.procedures["nativeEsign.captureSignature"];
    const schemaStr = JSON.stringify(proc._def.inputs?.[0]);
    expect(schemaStr).toMatch(/signerToken/i);
    expect(schemaStr).toMatch(/signatureDataUrl/i);
  });
  it("is a public procedure (no auth required for signing)", () => {
    // The captureSignature procedure must be accessible without auth (token-gated)
    expect(nativeEsignRouter).toMatch(/publicProcedure.*captureSignature|captureSignature.*publicProcedure/s);
  });
});

// ─── G — completeSigning + certificate ───────────────────────────────────────
describe("G — nativeEsign.completeSigning procedure", () => {
  it("is registered in appRouter", () => {
    expect(appRouter._def.procedures["nativeEsign.completeSigning"]).toBeDefined();
  });
  it("is a mutation", () => {
    const proc = appRouter._def.procedures["nativeEsign.completeSigning"];
    expect(proc._def.type).toBe("mutation");
  });
  it("router generates certificate: references certificateUrl or certificate", () => {
    expect(nativeEsignRouter).toMatch(/certificateUrl|certificate/i);
  });
  it("router records completion audit event", () => {
    expect(nativeEsignRouter).toMatch(/nativeAuditEvents|audit.*event|event.*audit/i);
  });
});

describe("G — nativeEsign.getSigningSession procedure (public token-based)", () => {
  it("is registered in appRouter", () => {
    expect(appRouter._def.procedures["nativeEsign.getSigningSession"]).toBeDefined();
  });
  it("is a query", () => {
    const proc = appRouter._def.procedures["nativeEsign.getSigningSession"];
    expect(proc._def.type).toBe("query");
  });
  it("is public (no auth required)", () => {
    expect(nativeEsignRouter).toMatch(/publicProcedure.*getSigningSession|getSigningSession.*publicProcedure/s);
  });
});

// ─── H — SigningCeremonyPage ──────────────────────────────────────────────────
describe("H — Frontend: SigningCeremonyPage", () => {
  it("file exists", () => {
    expect(fs.existsSync(signingCeremonyPath)).toBe(true);
  });
  it("uses canvas element for signature capture", () => {
    expect(signingCeremonyPage).toMatch(/canvas|Canvas|useRef.*canvas|canvasRef/i);
  });
  it("uses signerToken from URL params", () => {
    expect(signingCeremonyPage).toMatch(/signerToken|token/i);
  });
  it("calls captureSignature mutation", () => {
    expect(signingCeremonyPage).toMatch(/captureSignature/);
  });
  it("calls getSigningSession query", () => {
    expect(signingCeremonyPage).toMatch(/getSigningSession/);
  });
  it("has a clear/reset signature button", () => {
    expect(signingCeremonyPage).toMatch(/clear|Clear|reset|Reset/i);
  });
  it("has a submit/sign button", () => {
    expect(signingCeremonyPage).toMatch(/submit|Submit|sign|Sign/i);
  });
});

// ─── I — NativeEnvelopesList ──────────────────────────────────────────────────
describe("I — Frontend: NativeEnvelopesList page", () => {
  it("file exists", () => {
    expect(fs.existsSync(nativeEnvelopesListPath)).toBe(true);
  });
  it("calls listEnvelopes query", () => {
    expect(nativeEnvelopesList).toMatch(/listEnvelopes/);
  });
  it("has a Create Envelope button or link", () => {
    expect(nativeEnvelopesList).toMatch(/create|Create|New Envelope|new.*envelope/i);
  });
  it("renders status badges", () => {
    expect(nativeEnvelopesList).toMatch(/Badge|badge|status/i);
  });
});

// ─── J — NativeEnvelopeDetail ────────────────────────────────────────────────
describe("J — Frontend: NativeEnvelopeDetail page", () => {
  it("file exists", () => {
    expect(fs.existsSync(nativeEnvelopeDetailPath)).toBe(true);
  });
  it("calls getEnvelope query", () => {
    expect(nativeEnvelopeDetail).toMatch(/getEnvelope/);
  });
  it("shows signers list with status", () => {
    expect(nativeEnvelopeDetail).toMatch(/signer|Signer/i);
  });
  it("shows certificate download link when completed", () => {
    expect(nativeEnvelopeDetail).toMatch(/certificate|Certificate|certificateUrl/i);
  });
});

// ─── K — Sidebar nav ─────────────────────────────────────────────────────────
describe("K — AppLayout sidebar: Native E-Sign nav entry", () => {
  it("has a nav item for Native E-Sign", () => {
    expect(appLayout).toMatch(/Native.*E-Sign|Native.*Esign|native.*esign|native-esign/i);
  });
  it("links to /native-esign path", () => {
    expect(appLayout).toMatch(/\/native-esign/);
  });
});

// ─── L — App.tsx routes ───────────────────────────────────────────────────────
describe("L — App.tsx: native e-sign routes registered", () => {
  it("imports NativeEnvelopesList", () => {
    expect(appTsx).toMatch(/NativeEnvelopesList/);
  });
  it("imports NativeEnvelopeDetail", () => {
    expect(appTsx).toMatch(/NativeEnvelopeDetail/);
  });
  it("imports SigningCeremonyPage", () => {
    expect(appTsx).toMatch(/SigningCeremonyPage/);
  });
  it("registers /native-esign route", () => {
    expect(appTsx).toMatch(/\/native-esign/);
  });
  it("registers /native-esign/:id route", () => {
    expect(appTsx).toMatch(/\/native-esign\/:id/);
  });
  it("registers /sign/:token route for public signing ceremony", () => {
    expect(appTsx).toMatch(/\/sign\/:token/);
  });
});
