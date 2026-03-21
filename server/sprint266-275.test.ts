/**
 * Sprint 266-275 — AI Document Ingestion Phase 1
 *
 * Sprint 266 — Schema: docIngestionJob table
 *   A new `docIngestionJob` table stores document ingestion jobs:
 *   tenantId, loanId (nullable), dealId (nullable), fileUrl, fileName, mimeType,
 *   status (queued|processing|completed|failed), extractedData (JSON),
 *   confidence (decimal), errorMessage, createdBy, createdAt, updatedAt.
 *
 * Sprint 267 — Schema: docIngestionField table
 *   A new `docIngestionField` table stores per-field extraction results:
 *   jobId, fieldName, fieldValue, confidence (decimal), pageNumber, boundingBox (JSON).
 *
 * Sprint 268 — Router: docIngestion.submitJob procedure
 *   A `docIngestion.submitJob` protectedProcedure accepts { fileUrl, fileName, mimeType,
 *   loanId?, dealId? } and inserts a new docIngestionJob with status='queued'.
 *
 * Sprint 269 — Router: docIngestion.processJob procedure
 *   A `docIngestion.processJob` protectedProcedure accepts { jobId } and calls invokeLLM
 *   with the file URL to extract structured data, then updates the job with
 *   status='completed' and extractedData.
 *
 * Sprint 270 — Router: docIngestion.getJob procedure
 *   A `docIngestion.getJob` protectedProcedure accepts { jobId } and returns the job
 *   with its extracted fields.
 *
 * Sprint 271 — Router: docIngestion.listJobs procedure
 *   A `docIngestion.listJobs` protectedProcedure returns all ingestion jobs for the
 *   tenant, ordered by createdAt desc, with optional loanId/dealId filter.
 *
 * Sprint 272 — Router: docIngestion.applyToLoan procedure
 *   A `docIngestion.applyToLoan` protectedProcedure accepts { jobId, loanId, fields }
 *   and applies selected extracted fields to the loan record.
 *
 * Sprint 273 — Router: docIngestion.applyToDeal procedure
 *   A `docIngestion.applyToDeal` protectedProcedure accepts { jobId, dealId, fields }
 *   and applies selected extracted fields to the deal record.
 *
 * Sprint 274 — Router: docIngestion.rejectJob procedure
 *   A `docIngestion.rejectJob` protectedProcedure accepts { jobId, reason } and sets
 *   status='failed' with the given errorMessage.
 *
 * Sprint 275 — UI: DocIngestionPanel component
 *   A new DocIngestionPanel component allows users to submit a document URL for
 *   ingestion, view the job status, and review/apply extracted fields.
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const SCHEMA_PATH = path.resolve(__dirname, "../drizzle/schema.ts");
const ROUTER_PATH = path.resolve(__dirname, "../server/routers/docIngestion.ts");
const ROUTERS_PATH = path.resolve(__dirname, "../server/routers.ts");

let schemaSrc = "";
let routerSrc = "";
let routersSrc = "";

try { schemaSrc = fs.readFileSync(SCHEMA_PATH, "utf-8"); } catch { schemaSrc = ""; }
try { routerSrc = fs.readFileSync(ROUTER_PATH, "utf-8"); } catch { routerSrc = ""; }
try { routersSrc = fs.readFileSync(ROUTERS_PATH, "utf-8"); } catch { routersSrc = ""; }

const PANEL_PATHS = [
  path.resolve(__dirname, "../client/src/components/DocIngestionPanel.tsx"),
  path.resolve(__dirname, "../client/src/pages/DocIngestion.tsx"),
];
let panelSrc = "";
for (const p of PANEL_PATHS) {
  try { panelSrc = fs.readFileSync(p, "utf-8"); break; } catch { /* continue */ }
}

function section(src: string, anchor: string, before = 0, after = 500): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return "";
  return src.slice(Math.max(0, idx - before), idx + anchor.length + after);
}

// ─── Sprint 266 ───────────────────────────────────────────────────────────────
describe("Sprint 266: docIngestionJob schema table", () => {
  it("A1 — Sprint 266 comment exists in schema.ts", () => {
    expect(schemaSrc).toContain("Sprint 266");
  });
  it("A2 — docIngestionJob table is defined", () => {
    expect(schemaSrc).toContain("docIngestionJob");
  });
  it("A3 — docIngestionJob has fileUrl column", () => {
    const win = section(schemaSrc, "docIngestionJob", 0, 700);
    expect(win).toContain("fileUrl");
  });
  it("B1 — docIngestionJob has status column", () => {
    const win = section(schemaSrc, "docIngestionJob", 0, 700);
    expect(win).toContain("status");
  });
  it("B2 — docIngestionJob has extractedData column", () => {
    const win = section(schemaSrc, "docIngestionJob", 0, 800);
    expect(win).toContain("extractedData");
  });
});

// ─── Sprint 267 ───────────────────────────────────────────────────────────────
describe("Sprint 267: docIngestionField schema table", () => {
  it("A1 — Sprint 267 comment exists in schema.ts", () => {
    expect(schemaSrc).toContain("Sprint 267");
  });
  it("A2 — docIngestionField table is defined", () => {
    expect(schemaSrc).toContain("docIngestionField");
  });
  it("A3 — docIngestionField has jobId column", () => {
    const win = section(schemaSrc, "docIngestionField", 0, 600);
    expect(win).toContain("jobId");
  });
  it("B1 — docIngestionField has fieldName column", () => {
    const win = section(schemaSrc, "docIngestionField", 0, 600);
    expect(win).toContain("fieldName");
  });
  it("B2 — docIngestionField has confidence column", () => {
    const win = section(schemaSrc, "docIngestionField", 0, 700);
    expect(win).toContain("confidence");
  });
});

// ─── Sprint 268 ───────────────────────────────────────────────────────────────
describe("Sprint 268: docIngestion.submitJob procedure", () => {
  it("A1 — Sprint 268 comment exists in docIngestion router", () => {
    expect(routerSrc).toContain("Sprint 268");
  });
  it("A2 — submitJob procedure is defined", () => {
    expect(routerSrc).toContain("submitJob");
  });
  it("A3 — submitJob accepts fileUrl input", () => {
    const win = section(routerSrc, "submitJob", 0, 400);
    expect(win).toContain("fileUrl");
  });
  it("B1 — submitJob sets status queued", () => {
    const win = section(routerSrc, "submitJob", 0, 600);
    expect(win).toMatch(/queued|'queued'/);
  });
});

// ─── Sprint 269 ───────────────────────────────────────────────────────────────
describe("Sprint 269: docIngestion.processJob procedure", () => {
  it("A1 — Sprint 269 comment exists in docIngestion router", () => {
    expect(routerSrc).toContain("Sprint 269");
  });
  it("A2 — processJob procedure is defined", () => {
    expect(routerSrc).toContain("processJob");
  });
  it("B1 — processJob calls invokeLLM", () => {
    const win = section(routerSrc, "processJob", 0, 1500);
    expect(win).toMatch(/invokeLLM|invokeLlm/);
  });
  it("B2 — processJob updates status to completed", () => {
    const win = section(routerSrc, "Sprint 269", 0, 2000);
    expect(win).toMatch(/completed|'completed'/);
  });
});

// ─── Sprint 270 ───────────────────────────────────────────────────────────────
describe("Sprint 270: docIngestion.getJob procedure", () => {
  it("A1 — Sprint 270 comment exists in docIngestion router", () => {
    expect(routerSrc).toContain("Sprint 270");
  });
  it("A2 — getJob procedure is defined", () => {
    expect(routerSrc).toContain("getJob");
  });
  it("B1 — getJob accepts jobId input", () => {
    const win = section(routerSrc, "getJob", 0, 400);
    expect(win).toContain("jobId");
  });
});

// ─── Sprint 271 ───────────────────────────────────────────────────────────────
describe("Sprint 271: docIngestion.listJobs procedure", () => {
  it("A1 — Sprint 271 comment exists in docIngestion router", () => {
    expect(routerSrc).toContain("Sprint 271");
  });
  it("A2 — listJobs procedure is defined", () => {
    expect(routerSrc).toContain("listJobs");
  });
});

// ─── Sprint 272 ───────────────────────────────────────────────────────────────
describe("Sprint 272: docIngestion.applyToLoan procedure", () => {
  it("A1 — Sprint 272 comment exists in docIngestion router", () => {
    expect(routerSrc).toContain("Sprint 272");
  });
  it("A2 — applyToLoan procedure is defined", () => {
    expect(routerSrc).toContain("applyToLoan");
  });
  it("B1 — applyToLoan accepts loanId and fields inputs", () => {
    const win = section(routerSrc, "applyToLoan", 0, 500);
    expect(win).toContain("loanId");
    expect(win).toContain("fields");
  });
});

// ─── Sprint 273 ───────────────────────────────────────────────────────────────
describe("Sprint 273: docIngestion.applyToDeal procedure", () => {
  it("A1 — Sprint 273 comment exists in docIngestion router", () => {
    expect(routerSrc).toContain("Sprint 273");
  });
  it("A2 — applyToDeal procedure is defined", () => {
    expect(routerSrc).toContain("applyToDeal");
  });
  it("B1 — applyToDeal accepts dealId and fields inputs", () => {
    const win = section(routerSrc, "applyToDeal", 0, 500);
    expect(win).toContain("dealId");
    expect(win).toContain("fields");
  });
});

// ─── Sprint 274 ───────────────────────────────────────────────────────────────
describe("Sprint 274: docIngestion.rejectJob procedure", () => {
  it("A1 — Sprint 274 comment exists in docIngestion router", () => {
    expect(routerSrc).toContain("Sprint 274");
  });
  it("A2 — rejectJob procedure is defined", () => {
    expect(routerSrc).toContain("rejectJob");
  });
  it("B1 — rejectJob sets status failed", () => {
    const win = section(routerSrc, "rejectJob", 0, 500);
    expect(win).toMatch(/failed|'failed'/);
  });
});

// ─── Sprint 275 ───────────────────────────────────────────────────────────────
describe("Sprint 275: DocIngestionPanel component", () => {
  it("A1 — Sprint 275 comment exists in DocIngestionPanel", () => {
    expect(panelSrc).toContain("Sprint 275");
  });
  it("A2 — DocIngestionPanel is exported", () => {
    expect(panelSrc).toMatch(/export.*DocIngestionPanel|export default.*DocIngestion/);
  });
  it("B1 — DocIngestionPanel calls trpc.docIngestion.submitJob", () => {
    expect(panelSrc).toMatch(/trpc\.docIngestion\.submitJob|docIngestion\.submitJob/);
  });
  it("B2 — DocIngestionPanel shows extracted fields", () => {
    expect(panelSrc).toMatch(/extractedData|extracted.*field|field.*extracted/i);
  });
});
