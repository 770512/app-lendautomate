/**
 * native-esign-sprint2.test.ts
 *
 * TDD tests for Native e-Sign Sprint 2:
 *  A — Backend: uploadDocument procedure (base64 PDF → S3)
 *  B — Backend: addSigner procedure
 *  C — Backend: addSignatureField procedure
 *  D — Backend: native e-sign reminder cron file
 *  E — Frontend: CreateEnvelopePage (/native-esign/new)
 *  F — Frontend: NativeEnvelopeDetail — PDF.js field placement UI
 *  G — App.tsx: /native-esign/new route registered
 */
import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "fs";
import path from "path";

const ROOT = path.resolve(__dirname, "..");
const SERVER = path.join(ROOT, "server");
const CLIENT = path.join(ROOT, "client/src");

// ─── A — uploadDocument procedure ────────────────────────────────────────────
describe("A — Backend: uploadDocument procedure", () => {
  const routerPath = path.join(SERVER, "routers/nativeEsign.ts");

  it("nativeEsign router file exists", () => {
    expect(existsSync(routerPath)).toBe(true);
  });

  it("has uploadDocument procedure", () => {
    const content = readFileSync(routerPath, "utf-8");
    expect(content).toMatch(/uploadDocument\s*:/);
  });

  it("uploadDocument accepts fileBase64, fileName, mimeType, envelopeId", () => {
    const content = readFileSync(routerPath, "utf-8");
    const idx = content.indexOf("uploadDocument");
    const block = content.slice(idx, idx + 1500);
    expect(block).toMatch(/fileBase64/);
    expect(block).toMatch(/fileName/);
    expect(block).toMatch(/mimeType/);
    expect(block).toMatch(/envelopeId/);
  });

  it("uploadDocument calls storagePut", () => {
    const content = readFileSync(routerPath, "utf-8");
    expect(content).toMatch(/storagePut/);
  });

  it("uploadDocument updates documentUrls on the envelope", () => {
    const content = readFileSync(routerPath, "utf-8");
    const idx = content.indexOf("uploadDocument");
    const block = content.slice(idx, idx + 2000);
    expect(block).toMatch(/documentUrls/);
  });

  it("uploadDocument validates mimeType is application/pdf", () => {
    const content = readFileSync(routerPath, "utf-8");
    const idx = content.indexOf("uploadDocument");
    const block = content.slice(idx, idx + 1500);
    expect(block).toMatch(/application\/pdf|pdf/i);
  });
});

// ─── B — addSigner procedure ──────────────────────────────────────────────────
describe("B — Backend: addSigner procedure", () => {
  const routerPath = path.join(SERVER, "routers/nativeEsign.ts");

  it("has addSigner procedure", () => {
    const content = readFileSync(routerPath, "utf-8");
    expect(content).toMatch(/addSigner\s*:/);
  });

  it("addSigner accepts envelopeId, name, email, role", () => {
    const content = readFileSync(routerPath, "utf-8");
    const idx = content.indexOf("addSigner");
    const block = content.slice(idx, idx + 1000);
    expect(block).toMatch(/envelopeId/);
    expect(block).toMatch(/name/);
    expect(block).toMatch(/email/);
    expect(block).toMatch(/role/);
  });

  it("addSigner inserts into nativeSigners table", () => {
    const content = readFileSync(routerPath, "utf-8");
    const idx = content.indexOf("addSigner");
    const block = content.slice(idx, idx + 1500);
    expect(block).toMatch(/nativeSigners/);
  });

  it("addSigner only works on draft envelopes", () => {
    const content = readFileSync(routerPath, "utf-8");
    const idx = content.indexOf("addSigner");
    const block = content.slice(idx, idx + 1500);
    expect(block).toMatch(/draft/);
  });

  it("addSigner generates a unique signerToken", () => {
    const content = readFileSync(routerPath, "utf-8");
    const idx = content.indexOf("addSigner");
    const block = content.slice(idx, idx + 1500);
    expect(block).toMatch(/signerToken|token/);
  });
});

// ─── C — addSignatureField procedure ─────────────────────────────────────────
describe("C — Backend: addSignatureField procedure", () => {
  const routerPath = path.join(SERVER, "routers/nativeEsign.ts");

  it("has addSignatureField procedure", () => {
    const content = readFileSync(routerPath, "utf-8");
    expect(content).toMatch(/addSignatureField\s*:/);
  });

  it("addSignatureField accepts envelopeId, signerId, pageNumber, x, y, width, height", () => {
    const content = readFileSync(routerPath, "utf-8");
    const idx = content.indexOf("addSignatureField");
    const block = content.slice(idx, idx + 1200);
    expect(block).toMatch(/pageNumber/);
    expect(block).toMatch(/\bx\b|\bxPos\b/);
    expect(block).toMatch(/\by\b|\byPos\b/);
    expect(block).toMatch(/width/);
    expect(block).toMatch(/height/);
  });

  it("addSignatureField inserts into nativeSignatureFields table", () => {
    const content = readFileSync(routerPath, "utf-8");
    const idx = content.indexOf("addSignatureField");
    const block = content.slice(idx, idx + 1500);
    expect(block).toMatch(/nativeSignatureFields/);
  });

  it("has removeSignatureField procedure", () => {
    const content = readFileSync(routerPath, "utf-8");
    expect(content).toMatch(/removeSignatureField\s*:/);
  });

  it("has listSignatureFields procedure", () => {
    const content = readFileSync(routerPath, "utf-8");
    expect(content).toMatch(/listSignatureFields\s*:/);
  });
});

// ─── D — Native e-sign reminder cron ─────────────────────────────────────────
describe("D — Backend: native e-sign reminder cron", () => {
  const cronPath = path.join(SERVER, "native-esign-reminder-cron.ts");

  it("cron file exists", () => {
    expect(existsSync(cronPath)).toBe(true);
  });

  it("imports node-cron", () => {
    const content = readFileSync(cronPath, "utf-8");
    expect(content).toMatch(/node-cron|cron/);
  });

  it("exports startNativeEsignReminderCron function", () => {
    const content = readFileSync(cronPath, "utf-8");
    expect(content).toMatch(/export.*startNativeEsignReminderCron/);
  });

  it("queries nativeSigners with status pending or sent", () => {
    const content = readFileSync(cronPath, "utf-8");
    expect(content).toMatch(/nativeSigners/);
    expect(content).toMatch(/pending|sent/);
  });

  it("uses esignMinReminderIntervalHours from tenantSettings", () => {
    const content = readFileSync(cronPath, "utf-8");
    expect(content).toMatch(/esignMinReminderIntervalHours|tenantSettings/);
  });

  it("sends reminder email to pending signers", () => {
    const content = readFileSync(cronPath, "utf-8");
    expect(content).toMatch(/sendEmail/);
  });

  it("logs reminder in native_audit_events", () => {
    const content = readFileSync(cronPath, "utf-8");
    expect(content).toMatch(/nativeAuditEvents|reminder_sent/);
  });

  it("is registered in server index", () => {
    const indexPath = path.join(SERVER, "_core/index.ts");
    const content = readFileSync(indexPath, "utf-8");
    expect(content).toMatch(/startNativeEsignReminderCron|native-esign-reminder/);
  });
});

// ─── E — CreateEnvelopePage ───────────────────────────────────────────────────
describe("E — Frontend: CreateEnvelopePage", () => {
  const pagePath = path.join(CLIENT, "pages/CreateEnvelopePage.tsx");

  it("file exists", () => {
    expect(existsSync(pagePath)).toBe(true);
  });

  it("has a multi-step form with at least 3 steps", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/step|Step/);
    // Should have at least steps 1, 2, 3
    expect(content).toMatch(/step.*[23]|[23].*step/i);
  });

  it("step 1 has title and message inputs", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/title/i);
    expect(content).toMatch(/message/i);
  });

  it("step 2 has PDF file upload input", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/pdf|PDF|file.*upload|upload.*file/i);
    expect(content).toMatch(/input.*type.*file|type.*file.*input|<input[^>]*file/i);
  });

  it("step 3 has signer list with name, email, role fields", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/signer|Signer/);
    expect(content).toMatch(/email/i);
    expect(content).toMatch(/role/i);
  });

  it("calls createEnvelope mutation", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/createEnvelope/);
  });

  it("calls uploadDocument mutation", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/uploadDocument/);
  });

  it("calls addSigner mutation", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/addSigner/);
  });

  it("has Save as Draft button", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/[Ss]ave.*[Dd]raft|[Dd]raft/);
  });

  it("has Send Now button", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/[Ss]end.*[Nn]ow|[Ss]end/);
  });

  it("calls sendEnvelope mutation for Send Now", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/sendEnvelope/);
  });
});

// ─── F — NativeEnvelopeDetail: PDF.js field placement ────────────────────────
describe("F — Frontend: NativeEnvelopeDetail — PDF.js signature field placement", () => {
  const pagePath = path.join(CLIENT, "pages/NativeEnvelopeDetail.tsx");

  it("file exists", () => {
    expect(existsSync(pagePath)).toBe(true);
  });

  it("imports or references pdfjs-dist or pdf.js", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/pdfjs|pdf\.js|pdfjsLib|pdfjs-dist/i);
  });

  it("has a canvas element for PDF rendering", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/<canvas|canvasRef|useRef.*canvas/i);
  });

  it("has drag-and-drop or click-to-place signature field logic", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/drag|drop|onClick.*field|place.*field|addField|addSignatureField/i);
  });

  it("calls addSignatureField mutation", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/addSignatureField/);
  });

  it("calls listSignatureFields query", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/listSignatureFields/);
  });

  it("calls removeSignatureField mutation", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/removeSignatureField/);
  });

  it("shows placed fields as overlays on the PDF", () => {
    const content = readFileSync(pagePath, "utf-8");
    // Should have some overlay/absolute positioning for field markers
    expect(content).toMatch(/absolute|overlay|field.*position|position.*field/i);
  });
});

// ─── G — App.tsx routes ───────────────────────────────────────────────────────
describe("G — App.tsx: /native-esign/new route", () => {
  const appPath = path.join(CLIENT, "App.tsx");

  it("imports CreateEnvelopePage", () => {
    const content = readFileSync(appPath, "utf-8");
    expect(content).toMatch(/CreateEnvelopePage/);
  });

  it("registers /native-esign/new route", () => {
    const content = readFileSync(appPath, "utf-8");
    expect(content).toMatch(/\/native-esign\/new/);
  });
});
