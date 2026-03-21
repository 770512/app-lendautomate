/**
 * Sprint 276-285 — QuickBooks Field Mapping UI
 *
 * Sprint 276: qbFieldMapping schema table — stores per-tenant field mappings
 * Sprint 277: getMapping procedure — return current mapping for a tenant
 * Sprint 278: saveMapping procedure — upsert a mapping row for the tenant
 * Sprint 279: resetMapping procedure — delete custom mapping (revert to defaults)
 * Sprint 280: QB_FIELD_DEFAULTS constant — default LendAutomate→QB field map
 * Sprint 281: QBFieldMappingPage component file exists
 * Sprint 282: QBFieldMappingPage renders a mapping table with LendAutomate field column
 * Sprint 283: QBFieldMappingPage renders QB Account Code and QB Class inputs
 * Sprint 284: QBFieldMappingPage has Save and Reset buttons
 * Sprint 285: QBFieldMappingPage is linked from IntegrationSettings QB card
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..");

function section(src: string, anchor: string, before = 0, after = 600, occurrence = 1): string {
  let idx = -1;
  let count = 0;
  let search = 0;
  while (count < occurrence) {
    const found = src.indexOf(anchor, search);
    if (found === -1) return "";
    idx = found;
    count++;
    search = found + 1;
  }
  if (idx === -1) return "";
  return src.slice(Math.max(0, idx - before), idx + after);
}

// ─── Source files ─────────────────────────────────────────────────────────────
const schemaSrc = fs.readFileSync(path.join(ROOT, "drizzle/schema.ts"), "utf-8");
const qbRouterSrc = fs.readFileSync(path.join(ROOT, "server/routers/qb.ts"), "utf-8");
const integrationSrc = fs.readFileSync(
  path.join(ROOT, "client/src/pages/IntegrationSettings.tsx"),
  "utf-8"
);
const mappingPagePath = path.join(ROOT, "client/src/pages/QBFieldMappingPage.tsx");

// ─── Sprint 276: qbFieldMapping schema table ──────────────────────────────────
describe("Sprint 276: qbFieldMapping schema table", () => {
  it("A1 — qbFieldMapping table is defined in schema.ts", () => {
    expect(schemaSrc).toMatch(/qbFieldMapping/);
  });
  it("A2 — table has tenantId column", () => {
    const win = section(schemaSrc, "qbFieldMapping", 0, 500);
    expect(win).toMatch(/tenantId/);
  });
  it("A3 — table has fieldName column", () => {
    const win = section(schemaSrc, "qbFieldMapping", 0, 500);
    expect(win).toMatch(/fieldName/);
  });
  it("B1 — table has qbAccountCode column", () => {
    const win = section(schemaSrc, "qbFieldMapping", 0, 500);
    expect(win).toMatch(/qbAccountCode/);
  });
  it("B2 — table has qbClassName column", () => {
    const win = section(schemaSrc, "qbFieldMapping", 0, 500);
    expect(win).toMatch(/qbClassName/);
  });
  it("B3 — table has updatedAt column", () => {
    const win = section(schemaSrc, "qbFieldMapping", 0, 700);
    expect(win).toMatch(/updatedAt/);
  });
});

// ─── Sprint 277: getMapping procedure ────────────────────────────────────────
describe("Sprint 277: getMapping procedure", () => {
  it("A1 — getMapping procedure exists in qb router", () => {
    expect(qbRouterSrc).toMatch(/getMapping/);
  });
  it("A2 — getMapping has Sprint 277 comment", () => {
    expect(qbRouterSrc).toMatch(/Sprint 277/);
  });
  it("B1 — getMapping returns rows from qbFieldMapping table", () => {
    const win = section(qbRouterSrc, "Sprint 277", 0, 400);
    expect(win).toMatch(/qbFieldMapping/);
  });
});

// ─── Sprint 278: saveMapping procedure ───────────────────────────────────────
describe("Sprint 278: saveMapping procedure", () => {
  it("A1 — saveMapping procedure exists in qb router", () => {
    expect(qbRouterSrc).toMatch(/saveMapping/);
  });
  it("A2 — saveMapping has Sprint 278 comment", () => {
    expect(qbRouterSrc).toMatch(/Sprint 278/);
  });
  it("A3 — saveMapping accepts mappings array input", () => {
    const win = section(qbRouterSrc, "Sprint 278", 0, 600);
    expect(win).toMatch(/mappings|z\.array/);
  });
  it("B1 — saveMapping performs upsert or insert/update on qbFieldMapping", () => {
    const win = section(qbRouterSrc, "Sprint 278", 0, 800);
    expect(win).toMatch(/insert|upsert|onDuplicateKeyUpdate/i);
  });
});

// ─── Sprint 279: resetMapping procedure ──────────────────────────────────────
describe("Sprint 279: resetMapping procedure", () => {
  it("A1 — resetMapping procedure exists in qb router", () => {
    expect(qbRouterSrc).toMatch(/resetMapping/);
  });
  it("A2 — resetMapping has Sprint 279 comment", () => {
    expect(qbRouterSrc).toMatch(/Sprint 279/);
  });
  it("B1 — resetMapping deletes rows from qbFieldMapping for the tenant", () => {
    const win = section(qbRouterSrc, "Sprint 279", 0, 400);
    expect(win).toMatch(/delete|DELETE/);
  });
});

// ─── Sprint 280: QB_FIELD_DEFAULTS constant ───────────────────────────────────
describe("Sprint 280: QB_FIELD_DEFAULTS constant", () => {
  it("A1 — QB_FIELD_DEFAULTS constant is defined in qb router", () => {
    expect(qbRouterSrc).toMatch(/QB_FIELD_DEFAULTS/);
  });
  it("A2 — QB_FIELD_DEFAULTS has Sprint 280 comment", () => {
    expect(qbRouterSrc).toMatch(/Sprint 280/);
  });
  it("A3 — QB_FIELD_DEFAULTS contains at least 3 default field entries", () => {
    const win = section(qbRouterSrc, "QB_FIELD_DEFAULTS", 0, 800);
    const entries = (win.match(/fieldName|loanAmount|originationFee|interestIncome/gi) ?? []).length;
    expect(entries).toBeGreaterThanOrEqual(3);
  });
  it("B1 — QB_FIELD_DEFAULTS entries have qbAccountCode property", () => {
    const win = section(qbRouterSrc, "QB_FIELD_DEFAULTS", 0, 800);
    expect(win).toMatch(/qbAccountCode/);
  });
  it("B2 — QB_FIELD_DEFAULTS entries have qbClassName property", () => {
    const win = section(qbRouterSrc, "QB_FIELD_DEFAULTS", 0, 800);
    expect(win).toMatch(/qbClassName/);
  });
});

// ─── Sprint 281: QBFieldMappingPage component file exists ────────────────────
describe("Sprint 281: QBFieldMappingPage component file exists", () => {
  it("A1 — QBFieldMappingPage.tsx file exists", () => {
    expect(fs.existsSync(mappingPagePath)).toBe(true);
  });
  it("A2 — file has Sprint 281 comment", () => {
    const src = fs.existsSync(mappingPagePath) ? fs.readFileSync(mappingPagePath, "utf-8") : "";
    expect(src).toMatch(/Sprint 281/);
  });
});

// ─── Sprint 282: mapping table with LendAutomate field column ─────────────────
describe("Sprint 282: mapping table with LendAutomate field column", () => {
  it("A1 — QBFieldMappingPage renders a table or list of field mappings", () => {
    const src = fs.existsSync(mappingPagePath) ? fs.readFileSync(mappingPagePath, "utf-8") : "";
    expect(src).toMatch(/table|Table|mapping|Mapping/i);
  });
  it("A2 — Sprint 282 comment is present", () => {
    const src = fs.existsSync(mappingPagePath) ? fs.readFileSync(mappingPagePath, "utf-8") : "";
    expect(src).toMatch(/Sprint 282/);
  });
  it("B1 — LendAutomate Field column header or label is present", () => {
    const src = fs.existsSync(mappingPagePath) ? fs.readFileSync(mappingPagePath, "utf-8") : "";
    expect(src).toMatch(/LendAutomate|Field Name|lendautomate/i);
  });
});

// ─── Sprint 283: QB Account Code and QB Class inputs ─────────────────────────
describe("Sprint 283: QB Account Code and QB Class inputs", () => {
  it("A1 — Sprint 283 comment is present", () => {
    const src = fs.existsSync(mappingPagePath) ? fs.readFileSync(mappingPagePath, "utf-8") : "";
    expect(src).toMatch(/Sprint 283/);
  });
  it("A2 — QB Account Code input or column is present", () => {
    const src = fs.existsSync(mappingPagePath) ? fs.readFileSync(mappingPagePath, "utf-8") : "";
    expect(src).toMatch(/Account Code|accountCode|qbAccountCode/i);
  });
  it("B1 — QB Class input or column is present", () => {
    const src = fs.existsSync(mappingPagePath) ? fs.readFileSync(mappingPagePath, "utf-8") : "";
    expect(src).toMatch(/Class|className|qbClass/i);
  });
});

// ─── Sprint 284: Save and Reset buttons ──────────────────────────────────────
describe("Sprint 284: Save and Reset buttons", () => {
  it("A1 — Sprint 284 comment is present", () => {
    const src = fs.existsSync(mappingPagePath) ? fs.readFileSync(mappingPagePath, "utf-8") : "";
    expect(src).toMatch(/Sprint 284/);
  });
  it("A2 — Save button or save handler is present", () => {
    const src = fs.existsSync(mappingPagePath) ? fs.readFileSync(mappingPagePath, "utf-8") : "";
    expect(src).toMatch(/Save|saveMapping|handleSave/i);
  });
  it("B1 — Reset button or reset handler is present", () => {
    const src = fs.existsSync(mappingPagePath) ? fs.readFileSync(mappingPagePath, "utf-8") : "";
    expect(src).toMatch(/Reset|resetMapping|handleReset/i);
  });
  it("B2 — trpc.qb.saveMapping mutation is wired", () => {
    const src = fs.existsSync(mappingPagePath) ? fs.readFileSync(mappingPagePath, "utf-8") : "";
    expect(src).toMatch(/qb\.saveMapping|saveMapping/);
  });
  it("B3 — trpc.qb.resetMapping mutation is wired", () => {
    const src = fs.existsSync(mappingPagePath) ? fs.readFileSync(mappingPagePath, "utf-8") : "";
    expect(src).toMatch(/qb\.resetMapping|resetMapping/);
  });
});

// ─── Sprint 285: QBFieldMappingPage linked from IntegrationSettings ───────────
describe("Sprint 285: QBFieldMappingPage linked from IntegrationSettings", () => {
  it("A1 — Sprint 285 comment is present in IntegrationSettings", () => {
    expect(integrationSrc).toMatch(/Sprint 285/);
  });
  it("A2 — QBFieldMappingPage or /qb-field-mapping link is present in IntegrationSettings", () => {
    expect(integrationSrc).toMatch(/QBFieldMapping|qb-field-mapping|field.?mapping/i);
  });
  it("B1 — QBFieldMappingPage route is registered in App.tsx", () => {
    const appSrc = fs.readFileSync(path.join(ROOT, "client/src/App.tsx"), "utf-8");
    expect(appSrc).toMatch(/QBFieldMapping|qb-field-mapping/i);
  });
});
