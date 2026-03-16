/**
 * native-esign-sprint3.test.ts
 *
 * TDD tests for Native e-Sign Sprint 3:
 *  A — Backend: multi-document support (removeDocument, reorderDocuments)
 *  B — Backend: decline reason capture (declineSigning procedure)
 *  C — Backend: envelope template library (saveAsTemplate, listTemplates, createFromTemplate, deleteTemplate)
 *  D — Schema: envelope_templates and envelope_template_fields tables
 *  E — Frontend: CreateEnvelopePage multi-document support
 *  F — Frontend: SignatureFieldPlacementPanel document tab switcher
 *  G — Frontend: SigningCeremonyPage decline reason modal
 *  H — Frontend: EnvelopeTemplateLibrary page
 *  I — App.tsx: /native-esign/templates route registered
 */
import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "fs";
import path from "path";

const ROOT = path.resolve(__dirname, "..");
const SERVER = path.join(ROOT, "server");
const CLIENT = path.join(ROOT, "client/src");

// ─── A — Backend: multi-document support ─────────────────────────────────────
describe("A — Backend: multi-document support", () => {
  const routerPath = path.join(SERVER, "routers/nativeEsign.ts");

  it("has removeDocument procedure", () => {
    const content = readFileSync(routerPath, "utf-8");
    expect(content).toMatch(/removeDocument\s*:/);
  });

  it("removeDocument accepts envelopeId and fileKey", () => {
    const content = readFileSync(routerPath, "utf-8");
    const idx = content.indexOf("removeDocument");
    const block = content.slice(idx, idx + 800);
    expect(block).toMatch(/envelopeId/);
    expect(block).toMatch(/fileKey/);
  });

  it("removeDocument filters documentUrls array to remove the entry", () => {
    const content = readFileSync(routerPath, "utf-8");
    const idx = content.indexOf("removeDocument");
    const block = content.slice(idx, idx + 1200);
    expect(block).toMatch(/filter|splice|without/i);
  });

  it("has reorderDocuments procedure", () => {
    const content = readFileSync(routerPath, "utf-8");
    expect(content).toMatch(/reorderDocuments\s*:/);
  });

  it("reorderDocuments accepts envelopeId and orderedKeys array", () => {
    const content = readFileSync(routerPath, "utf-8");
    const idx = content.indexOf("reorderDocuments");
    const block = content.slice(idx, idx + 800);
    expect(block).toMatch(/envelopeId/);
    expect(block).toMatch(/orderedKeys|order/i);
  });
});

// ─── B — Backend: decline reason capture ─────────────────────────────────────
describe("B — Backend: decline reason capture", () => {
  const routerPath = path.join(SERVER, "routers/nativeEsign.ts");

  it("has declineSigning procedure", () => {
    const content = readFileSync(routerPath, "utf-8");
    expect(content).toMatch(/declineSigning\s*:/);
  });

  it("declineSigning accepts signerToken and reason", () => {
    const content = readFileSync(routerPath, "utf-8");
    const idx = content.indexOf("declineSigning");
    const block = content.slice(idx, idx + 1000);
    expect(block).toMatch(/signerToken/);
    expect(block).toMatch(/reason/);
  });

  it("declineSigning stores declineReason on the signer", () => {
    const content = readFileSync(routerPath, "utf-8");
    const idx = content.indexOf("declineSigning");
    const block = content.slice(idx, idx + 1500);
    expect(block).toMatch(/declineReason/);
    expect(block).toMatch(/declined/);
  });

  it("declineSigning logs a signer_declined audit event", () => {
    const content = readFileSync(routerPath, "utf-8");
    const idx = content.indexOf("declineSigning");
    const block = content.slice(idx, idx + 2000);
    expect(block).toMatch(/signer_declined/);
  });

  it("declineSigning emails the envelope creator", () => {
    const content = readFileSync(routerPath, "utf-8");
    const idx = content.indexOf("declineSigning");
    const block = content.slice(idx, idx + 2500);
    expect(block).toMatch(/sendEmail|email.*decline|decline.*email/i);
  });
});

// ─── C — Backend: envelope template library ──────────────────────────────────
describe("C — Backend: envelope template library", () => {
  const routerPath = path.join(SERVER, "routers/nativeEsign.ts");

  it("has saveAsTemplate procedure", () => {
    const content = readFileSync(routerPath, "utf-8");
    expect(content).toMatch(/saveAsTemplate\s*:/);
  });

  it("saveAsTemplate accepts envelopeId and templateName", () => {
    const content = readFileSync(routerPath, "utf-8");
    const idx = content.indexOf("saveAsTemplate");
    const block = content.slice(idx, idx + 1000);
    expect(block).toMatch(/envelopeId/);
    expect(block).toMatch(/templateName|name/);
  });

  it("saveAsTemplate inserts into envelopeTemplates table", () => {
    const content = readFileSync(routerPath, "utf-8");
    const idx = content.indexOf("saveAsTemplate");
    const block = content.slice(idx, idx + 2000);
    expect(block).toMatch(/envelopeTemplates/);
  });

  it("saveAsTemplate copies signature fields as template fields", () => {
    const content = readFileSync(routerPath, "utf-8");
    const idx = content.indexOf("saveAsTemplate");
    const block = content.slice(idx, idx + 3000);
    expect(block).toMatch(/envelopeTemplateFields|templateFields/);
  });

  it("has listTemplates procedure", () => {
    const content = readFileSync(routerPath, "utf-8");
    expect(content).toMatch(/listTemplates\s*:/);
  });

  it("has createFromTemplate procedure", () => {
    const content = readFileSync(routerPath, "utf-8");
    expect(content).toMatch(/createFromTemplate\s*:/);
  });

  it("createFromTemplate accepts templateId and title", () => {
    const content = readFileSync(routerPath, "utf-8");
    const idx = content.indexOf("createFromTemplate");
    const block = content.slice(idx, idx + 1000);
    expect(block).toMatch(/templateId/);
    expect(block).toMatch(/title/);
  });

  it("createFromTemplate pre-populates signers from template", () => {
    const content = readFileSync(routerPath, "utf-8");
    const idx = content.indexOf("createFromTemplate");
    const block = content.slice(idx, idx + 3000);
    expect(block).toMatch(/signerRoles|signers|templateSigners/i);
  });

  it("has deleteTemplate procedure", () => {
    const content = readFileSync(routerPath, "utf-8");
    expect(content).toMatch(/deleteTemplate\s*:/);
  });
});

// ─── D — Schema: envelope_templates tables ───────────────────────────────────
describe("D — Schema: envelope_templates tables", () => {
  const schemaPath = path.join(ROOT, "drizzle/schema.ts");

  it("has envelopeTemplates table", () => {
    const content = readFileSync(schemaPath, "utf-8");
    expect(content).toMatch(/envelopeTemplates\s*=\s*mysqlTable/);
  });

  it("envelopeTemplates has name, description, signerRoles, tenantId columns", () => {
    const content = readFileSync(schemaPath, "utf-8");
    const idx = content.indexOf("envelopeTemplates");
    const block = content.slice(idx, idx + 1500);
    expect(block).toMatch(/name/);
    expect(block).toMatch(/description/);
    expect(block).toMatch(/signerRoles/);
    expect(block).toMatch(/tenantId/);
  });

  it("has envelopeTemplateFields table", () => {
    const content = readFileSync(schemaPath, "utf-8");
    expect(content).toMatch(/envelopeTemplateFields\s*=\s*mysqlTable/);
  });

  it("envelopeTemplateFields has templateId, fieldType, pageNumber, xPos, yPos columns", () => {
    const content = readFileSync(schemaPath, "utf-8");
    const idx = content.indexOf("envelopeTemplateFields");
    const block = content.slice(idx, idx + 1500);
    expect(block).toMatch(/templateId/);
    expect(block).toMatch(/fieldType/);
    expect(block).toMatch(/pageNumber/);
    expect(block).toMatch(/xPos/);
    expect(block).toMatch(/yPos/);
  });
});

// ─── E — Frontend: CreateEnvelopePage multi-document ─────────────────────────
describe("E — Frontend: CreateEnvelopePage multi-document support", () => {
  const pagePath = path.join(CLIENT, "pages/CreateEnvelopePage.tsx");

  it("file exists", () => {
    expect(existsSync(pagePath)).toBe(true);
  });

  it("allows uploading multiple documents (uploadedDocs array)", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/uploadedDocs/);
  });

  it("shows a list of uploaded documents with remove button", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/removeDocument|remove.*doc|delete.*doc|Trash|trash/i);
  });

  it("calls removeDocument mutation", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/removeDocument/);
  });

  it("allows adding more than one document", () => {
    const content = readFileSync(pagePath, "utf-8");
    // Should allow multiple uploads, not just one
    expect(content).toMatch(/Add.*document|Upload.*more|another.*doc|add.*pdf/i);
  });
});

// ─── F — Frontend: SignatureFieldPlacementPanel document tabs ─────────────────
describe("F — Frontend: SignatureFieldPlacementPanel document tab switcher", () => {
  const panelPath = path.join(CLIENT, "components/SignatureFieldPlacementPanel.tsx");

  it("file exists", () => {
    expect(existsSync(panelPath)).toBe(true);
  });

  it("accepts documentUrls array (multi-document support)", () => {
    const content = readFileSync(panelPath, "utf-8");
    expect(content).toMatch(/documentUrls|documents\s*:/);
  });

  it("has tab or switcher UI for multiple documents", () => {
    const content = readFileSync(panelPath, "utf-8");
    expect(content).toMatch(/tab|Tab|switcher|activeDoc|selectedDoc|currentDoc/i);
  });

  it("shows document name in tab label", () => {
    const content = readFileSync(panelPath, "utf-8");
    expect(content).toMatch(/doc\.name|document\.name|\.name/);
  });
});

// ─── G — Frontend: SigningCeremonyPage decline reason modal ──────────────────
describe("G — Frontend: SigningCeremonyPage decline reason modal", () => {
  const pagePath = path.join(CLIENT, "pages/SigningCeremonyPage.tsx");

  it("file exists", () => {
    expect(existsSync(pagePath)).toBe(true);
  });

  it("has a Decline button", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/[Dd]ecline/);
  });

  it("shows a modal or dialog when Decline is clicked", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/Dialog|Modal|showDecline|declineModal|isDeclin/i);
  });

  it("modal has a text area or input for decline reason", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/Textarea|textarea|declineReason|reason/i);
  });

  it("modal has predefined reason options", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/incorrect|not authorized|need review|predefined|DECLINE_REASONS/i);
  });

  it("calls declineSigning mutation", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/declineSigning/);
  });
});

// ─── H — Frontend: EnvelopeTemplateLibrary page ──────────────────────────────
describe("H — Frontend: EnvelopeTemplateLibrary page", () => {
  const pagePath = path.join(CLIENT, "pages/EnvelopeTemplateLibrary.tsx");

  it("file exists", () => {
    expect(existsSync(pagePath)).toBe(true);
  });

  it("calls listTemplates query", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/listTemplates/);
  });

  it("calls createFromTemplate mutation", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/createFromTemplate/);
  });

  it("calls deleteTemplate mutation", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/deleteTemplate/);
  });

  it("shows template name and signer roles", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/signerRoles|signer.*role|role.*signer/i);
  });

  it("has a Use Template button that navigates to create envelope", () => {
    const content = readFileSync(pagePath, "utf-8");
    expect(content).toMatch(/Use Template|createFromTemplate|native-esign\/new/i);
  });
});

// ─── I — App.tsx: /native-esign/templates route ──────────────────────────────
describe("I — App.tsx: /native-esign/templates route", () => {
  const appPath = path.join(CLIENT, "App.tsx");

  it("imports EnvelopeTemplateLibrary", () => {
    const content = readFileSync(appPath, "utf-8");
    expect(content).toMatch(/EnvelopeTemplateLibrary/);
  });

  it("registers /native-esign/templates route", () => {
    const content = readFileSync(appPath, "utf-8");
    expect(content).toMatch(/native-esign\/templates/);
  });
});
