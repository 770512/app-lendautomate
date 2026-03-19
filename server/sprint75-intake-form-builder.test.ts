/**
 * Sprint 75 — Configurable Application Intake Form Builder
 *
 * Tests:
 * A — Schema: lead_intake_forms + lead_intake_form_fields tables exist in schema.ts
 * B — Router: intakeForms router with createForm, getForm, updateForm, deleteForm, listForms procedures
 * C — Router: addField, updateField, removeField, reorderFields procedures
 * D — UI: IntakeFormBuilder.tsx page exists with drag-and-drop field list
 * E — UI: field types supported (text, email, phone, number, select, textarea, checkbox, date)
 * F — Integration: App.tsx routes /intake-forms to IntakeFormBuilder
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..");

function read(rel: string) {
  return fs.readFileSync(path.join(ROOT, rel), "utf-8");
}

function section(src: string, keyword: string, size = 1500) {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + size);
}

const schemaSrc = read("drizzle/schema.ts");
const appSrc = read("client/src/App.tsx");

// ── A — Schema ────────────────────────────────────────────────────────────────
describe("A — Schema: lead_intake_forms tables", () => {
  it("A1: lead_intake_forms table exists in schema", () => {
    expect(schemaSrc).toMatch(/lead_intake_forms/);
  });
  it("A2: lead_intake_form_fields table exists in schema", () => {
    expect(schemaSrc).toMatch(/lead_intake_form_fields/);
  });
  it("A3: lead_intake_forms has tenantId, title, slug, isPublished fields", () => {
    const block = section(schemaSrc, "lead_intake_forms", 1000);
    expect(block).toMatch(/tenantId/);
    expect(block).toMatch(/title/);
    expect(block).toMatch(/slug/);
    expect(block).toMatch(/isPublished/);
  });
  it("A4: lead_intake_form_fields has formId, fieldType, label, required, sortOrder", () => {
    const block = section(schemaSrc, "lead_intake_form_fields", 1200);
    expect(block).toMatch(/formId/);
    expect(block).toMatch(/fieldType/);
    expect(block).toMatch(/label/);
    expect(block).toMatch(/required/);
    expect(block).toMatch(/sortOrder/);
  });
});

// ── B — Router: form CRUD ─────────────────────────────────────────────────────
describe("B — Router: intakeForms form CRUD procedures", () => {
  let routerSrc: string;
  try {
    routerSrc = read("server/routers/intakeForms.ts");
  } catch {
    routerSrc = "";
  }

  it("B1: intakeForms router file exists", () => {
    expect(routerSrc.length).toBeGreaterThan(0);
  });
  it("B2: createForm procedure exists", () => {
    expect(routerSrc).toMatch(/createForm/);
  });
  it("B3: getForm procedure exists", () => {
    expect(routerSrc).toMatch(/getForm/);
  });
  it("B4: updateForm procedure exists", () => {
    expect(routerSrc).toMatch(/updateForm/);
  });
  it("B5: listForms procedure exists", () => {
    expect(routerSrc).toMatch(/listForms/);
  });
  it("B6: deleteForm procedure exists", () => {
    expect(routerSrc).toMatch(/deleteForm/);
  });
});

// ── C — Router: field management ─────────────────────────────────────────────
describe("C — Router: intakeForms field management procedures", () => {
  let routerSrc: string;
  try {
    routerSrc = read("server/routers/intakeForms.ts");
  } catch {
    routerSrc = "";
  }

  it("C1: addField procedure exists", () => {
    expect(routerSrc).toMatch(/addField/);
  });
  it("C2: updateField procedure exists", () => {
    expect(routerSrc).toMatch(/updateField/);
  });
  it("C3: removeField procedure exists", () => {
    expect(routerSrc).toMatch(/removeField/);
  });
  it("C4: reorderFields procedure exists", () => {
    expect(routerSrc).toMatch(/reorderFields/);
  });
});

// ── D — UI: IntakeFormBuilder page ────────────────────────────────────────────
describe("D — UI: IntakeFormBuilder.tsx page", () => {
  let uiSrc: string;
  try {
    uiSrc = read("client/src/pages/IntakeFormBuilder.tsx");
  } catch {
    uiSrc = "";
  }

  it("D1: IntakeFormBuilder.tsx file exists", () => {
    expect(uiSrc.length).toBeGreaterThan(0);
  });
  it("D2: imports trpc for data fetching", () => {
    expect(uiSrc).toMatch(/trpc/);
  });
  it("D3: has drag-and-drop or sortable field list (DnD|drag|sortable|onDragEnd|reorder)", () => {
    expect(uiSrc).toMatch(/drag|DnD|sortable|onDragEnd|reorder|Reorder/i);
  });
  it("D4: has Add Field button or action", () => {
    expect(uiSrc).toMatch(/[Aa]dd\s*[Ff]ield|addField/);
  });
});

// ── E — UI: field types ───────────────────────────────────────────────────────
describe("E — UI: supported field types", () => {
  let uiSrc: string;
  try {
    uiSrc = read("client/src/pages/IntakeFormBuilder.tsx");
  } catch {
    uiSrc = "";
  }

  it("E1: supports text field type", () => {
    expect(uiSrc).toMatch(/["']text["']/);
  });
  it("E2: supports email field type", () => {
    expect(uiSrc).toMatch(/["']email["']/);
  });
  it("E3: supports select field type", () => {
    expect(uiSrc).toMatch(/["']select["']/);
  });
  it("E4: supports textarea field type", () => {
    expect(uiSrc).toMatch(/["']textarea["']/);
  });
});

// ── F — App.tsx routing ───────────────────────────────────────────────────────
describe("F — App.tsx: /intake-forms route", () => {
  it("F1: App.tsx imports IntakeFormBuilder", () => {
    expect(appSrc).toMatch(/IntakeFormBuilder/);
  });
  it("F2: App.tsx has /intake-forms route", () => {
    expect(appSrc).toMatch(/intake-forms/);
  });
});
