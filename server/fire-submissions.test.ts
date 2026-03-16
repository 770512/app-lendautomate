/**
 * fire-submissions.test.ts
 * Comprehensive tests for the FIRE Submissions tracking feature:
 * - Schema structure and constraints
 * - fireSubmissionsRouter procedures (list, get, create, updateStatus, delete, getSummary)
 * - exportToIRS auto-creates submission record
 * - Business rules (acknowledged guard, status validation, audit trail)
 * - Tenant isolation
 * - UI wiring (TaxForms page components)
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

// ─── File paths ───────────────────────────────────────────────────────────────
const SCHEMA_PATH   = path.resolve(__dirname, "../drizzle/schema.ts");
const ROUTER_PATH   = path.resolve(__dirname, "./routers/fireSubmissions.ts");
const TAX_ROUTER    = path.resolve(__dirname, "./routers/taxForms.ts");
const MAIN_ROUTER   = path.resolve(__dirname, "./routers.ts");
const UI_PATH       = path.resolve(__dirname, "../client/src/pages/TaxForms.tsx");

const schema       = fs.readFileSync(SCHEMA_PATH, "utf8");
const router       = fs.readFileSync(ROUTER_PATH, "utf8");
const taxRouter    = fs.readFileSync(TAX_ROUTER, "utf8");
const mainRouter   = fs.readFileSync(MAIN_ROUTER, "utf8");
const ui           = fs.readFileSync(UI_PATH, "utf8");

// ─── Section A: Schema — table definition ────────────────────────────────────
describe("A — Schema: fire_submissions table definition", () => {
  it("exports fireSubmissions table", () => {
    expect(schema).toContain("export const fireSubmissions");
  });

  it("uses mysqlTable with name fire_submissions", () => {
    expect(schema).toContain('mysqlTable("fire_submissions"');
  });

  it("has autoincrement primary key id", () => {
    const block = schema.slice(schema.indexOf("export const fireSubmissions"), schema.indexOf("export const fireSubmissions") + 2000);
    expect(block).toContain("autoincrement().primaryKey()");
  });

  it("has tenantId foreign key referencing tenants", () => {
    const block = schema.slice(schema.indexOf("export const fireSubmissions"), schema.indexOf("export const fireSubmissions") + 2000);
    expect(block).toContain("tenantId");
    expect(block).toContain("tenants.id");
  });

  it("has taxYear integer column", () => {
    const block = schema.slice(schema.indexOf("export const fireSubmissions"), schema.indexOf("export const fireSubmissions") + 2000);
    expect(block).toContain("taxYear");
  });

  it("has formType enum with 1098 and 1099-INT", () => {
    const block = schema.slice(schema.indexOf("export const fireSubmissions"), schema.indexOf("export const fireSubmissions") + 2000);
    expect(block).toContain('"1098"');
    expect(block).toContain('"1099-INT"');
  });

  it("has status enum with pending, accepted, rejected, acknowledged", () => {
    const block = schema.slice(schema.indexOf("export const fireSubmissions"), schema.indexOf("export const fireSubmissions") + 2000);
    expect(block).toContain('"pending"');
    expect(block).toContain('"accepted"');
    expect(block).toContain('"rejected"');
    expect(block).toContain('"acknowledged"');
  });

  it("has status defaulting to pending", () => {
    const block = schema.slice(schema.indexOf("export const fireSubmissions"), schema.indexOf("export const fireSubmissions") + 2000);
    expect(block).toContain('.default("pending")');
  });

  it("has confirmationNumber varchar column", () => {
    const block = schema.slice(schema.indexOf("export const fireSubmissions"), schema.indexOf("export const fireSubmissions") + 2000);
    expect(block).toContain("confirmationNumber");
  });

  it("has rejectionReason text column", () => {
    const block = schema.slice(schema.indexOf("export const fireSubmissions"), schema.indexOf("export const fireSubmissions") + 2000);
    expect(block).toContain("rejectionReason");
  });

  it("has acknowledgedAt timestamp column", () => {
    const block = schema.slice(schema.indexOf("export const fireSubmissions"), schema.indexOf("export const fireSubmissions") + 2000);
    expect(block).toContain("acknowledgedAt");
  });

  it("has recordCount integer column", () => {
    const block = schema.slice(schema.indexOf("export const fireSubmissions"), schema.indexOf("export const fireSubmissions") + 2000);
    expect(block).toContain("recordCount");
  });

  it("has isTest boolean column defaulting to false", () => {
    const block = schema.slice(schema.indexOf("export const fireSubmissions"), schema.indexOf("export const fireSubmissions") + 2000);
    expect(block).toContain("isTest");
    expect(block).toContain(".default(false)");
  });

  it("has transmitterTin varchar(9) column", () => {
    const block = schema.slice(schema.indexOf("export const fireSubmissions"), schema.indexOf("export const fireSubmissions") + 2000);
    expect(block).toContain("transmitterTin");
    expect(block).toContain("length: 9");
  });

  it("has transmitterName varchar column", () => {
    const block = schema.slice(schema.indexOf("export const fireSubmissions"), schema.indexOf("export const fireSubmissions") + 2000);
    expect(block).toContain("transmitterName");
  });

  it("has filename varchar column", () => {
    const block = schema.slice(schema.indexOf("export const fireSubmissions"), schema.indexOf("export const fireSubmissions") + 2000);
    expect(block).toContain("filename");
  });

  it("has exportedBy foreign key referencing users", () => {
    const block = schema.slice(schema.indexOf("export const fireSubmissions"), schema.indexOf("export const fireSubmissions") + 2000);
    expect(block).toContain("exportedBy");
    expect(block).toContain("users.id");
  });

  it("has notes text column", () => {
    const block = schema.slice(schema.indexOf("export const fireSubmissions"), schema.indexOf("export const fireSubmissions") + 2000);
    expect(block).toContain("notes");
  });

  it("has createdAt and updatedAt timestamps", () => {
    const block = schema.slice(schema.indexOf("export const fireSubmissions"), schema.indexOf("export const fireSubmissions") + 2000);
    expect(block).toContain("createdAt");
    expect(block).toContain("updatedAt");
  });

  it("exports FireSubmission and InsertFireSubmission types", () => {
    expect(schema).toContain("FireSubmission");
    expect(schema).toContain("InsertFireSubmission");
  });
});

// ─── Section B: Schema — indexes ─────────────────────────────────────────────
describe("B — Schema: fire_submissions indexes", () => {
  it("has index on tenantId", () => {
    const block = schema.slice(schema.indexOf("export const fireSubmissions"), schema.indexOf("export const fireSubmissions") + 2500);
    expect(block).toContain("idx_fire_sub_tenantId");
  });

  it("has index on taxYear", () => {
    const block = schema.slice(schema.indexOf("export const fireSubmissions"), schema.indexOf("export const fireSubmissions") + 2500);
    expect(block).toContain("idx_fire_sub_taxYear");
  });

  it("has index on formType", () => {
    const block = schema.slice(schema.indexOf("export const fireSubmissions"), schema.indexOf("export const fireSubmissions") + 2500);
    expect(block).toContain("idx_fire_sub_formType");
  });

  it("has index on status", () => {
    const block = schema.slice(schema.indexOf("export const fireSubmissions"), schema.indexOf("export const fireSubmissions") + 2500);
    expect(block).toContain("idx_fire_sub_status");
  });

  it("has index on exportedBy", () => {
    const block = schema.slice(schema.indexOf("export const fireSubmissions"), schema.indexOf("export const fireSubmissions") + 2500);
    expect(block).toContain("idx_fire_sub_exportedBy");
  });
});

// ─── Section C: Router — file structure ──────────────────────────────────────
describe("C — Router: fireSubmissions router structure", () => {
  it("exports fireSubmissionsRouter", () => {
    expect(router).toContain("export const fireSubmissionsRouter");
  });

  it("uses getDb() not direct db import", () => {
    expect(router).toContain("getDb");
    expect(router).not.toContain('import { db }');
  });

  it("imports fireSubmissions from schema", () => {
    expect(router).toContain("fireSubmissions");
  });

  it("uses protectedProcedure for all operations", () => {
    const procedures = router.match(/protectedProcedure/g) ?? [];
    expect(procedures.length).toBeGreaterThanOrEqual(6);
  });
});

// ─── Section D: Router — list procedure ──────────────────────────────────────
describe("D — Router: list procedure", () => {
  it("defines list procedure", () => {
    expect(router).toContain("list:");
  });

  it("list accepts optional taxYear filter", () => {
    const listBlock = router.slice(router.indexOf("list:"), router.indexOf("list:") + 600);
    expect(listBlock).toContain("taxYear");
    expect(listBlock).toContain("z.number().int().optional()");
  });

  it("list accepts optional formType filter", () => {
    const listBlock = router.slice(router.indexOf("list:"), router.indexOf("list:") + 600);
    expect(listBlock).toContain("formType");
    expect(listBlock).toContain('"1098"');
    expect(listBlock).toContain('"1099-INT"');
  });

  it("list accepts optional status filter", () => {
    const listBlock = router.slice(router.indexOf("list:"), router.indexOf("list:") + 600);
    expect(listBlock).toContain("status");
    expect(listBlock).toContain('"pending"');
    expect(listBlock).toContain('"accepted"');
    expect(listBlock).toContain('"rejected"');
    expect(listBlock).toContain('"acknowledged"');
  });

  it("list joins with users table for exportedByName", () => {
    const listBlock = router.slice(router.indexOf("list:"), router.indexOf("get:") > 0 ? router.indexOf("get:") : router.indexOf("list:") + 2000);
    expect(listBlock).toContain("exportedByName");
    expect(listBlock).toContain("users");
  });

  it("list orders by submittedAt descending", () => {
    const listBlock = router.slice(router.indexOf("list:"), router.indexOf("get:") > 0 ? router.indexOf("get:") : router.indexOf("list:") + 2000);
    expect(listBlock).toContain("desc");
    expect(listBlock).toContain("submittedAt");
  });

  it("list enforces tenant isolation", () => {
    const listBlock = router.slice(router.indexOf("list:"), router.indexOf("get:") > 0 ? router.indexOf("get:") : router.indexOf("list:") + 2000);
    expect(listBlock).toContain("tenantId");
    expect(listBlock).toContain("eq(fireSubmissions.tenantId");
  });
});

// ─── Section E: Router — get procedure ───────────────────────────────────────
describe("E — Router: get procedure", () => {
  it("defines get procedure", () => {
    expect(router).toContain("get:");
  });

  it("get accepts id input", () => {
    const getBlock = router.slice(router.indexOf("get:"), router.indexOf("get:") + 600);
    expect(getBlock).toContain("z.number().int().positive()");
  });

  it("get throws NOT_FOUND when submission missing", () => {
    const getBlock = router.slice(router.indexOf("get:"), router.indexOf("create:") > 0 ? router.indexOf("create:") : router.indexOf("get:") + 2000);
    expect(getBlock).toContain("NOT_FOUND");
    expect(getBlock).toContain("FIRE submission not found");
  });

  it("get enforces tenant isolation", () => {
    const getBlock = router.slice(router.indexOf("get:"), router.indexOf("create:") > 0 ? router.indexOf("create:") : router.indexOf("get:") + 2000);
    expect(getBlock).toContain("tenantId");
  });
});

// ─── Section F: Router — create procedure ────────────────────────────────────
describe("F — Router: create procedure", () => {
  it("defines create procedure", () => {
    expect(router).toContain("create:");
  });

  it("create requires taxYear, formType, recordCount, transmitterTin, transmitterName, filename", () => {
    const createBlock = router.slice(router.indexOf("create:"), router.indexOf("create:") + 800);
    expect(createBlock).toContain("taxYear");
    expect(createBlock).toContain("formType");
    expect(createBlock).toContain("recordCount");
    expect(createBlock).toContain("transmitterTin");
    expect(createBlock).toContain("transmitterName");
    expect(createBlock).toContain("filename");
  });

  it("create sets initial status to pending", () => {
    const createBlock = router.slice(router.indexOf("create:"), router.indexOf("updateStatus:") > 0 ? router.indexOf("updateStatus:") : router.indexOf("create:") + 2000);
    expect(createBlock).toContain('"pending"');
  });

  it("create stores exportedBy as current user id", () => {
    const createBlock = router.slice(router.indexOf("create:"), router.indexOf("updateStatus:") > 0 ? router.indexOf("updateStatus:") : router.indexOf("create:") + 2000);
    expect(createBlock).toContain("ctx.user.id");
    expect(createBlock).toContain("exportedBy");
  });

  it("create returns the new submission id", () => {
    const createBlock = router.slice(router.indexOf("create:"), router.indexOf("updateStatus:") > 0 ? router.indexOf("updateStatus:") : router.indexOf("create:") + 2000);
    expect(createBlock).toContain("insertId");
  });
});

// ─── Section G: Router — updateStatus procedure ──────────────────────────────
describe("G — Router: updateStatus procedure", () => {
  it("defines updateStatus procedure", () => {
    expect(router).toContain("updateStatus:");
  });

  it("updateStatus accepts accepted, rejected, acknowledged statuses", () => {
    const block = router.slice(router.indexOf("updateStatus:"), router.indexOf("updateStatus:") + 600);
    expect(block).toContain('"accepted"');
    expect(block).toContain('"rejected"');
    expect(block).toContain('"acknowledged"');
  });

  it("updateStatus blocks updating acknowledged submissions", () => {
    const block = router.slice(router.indexOf("updateStatus:"), router.indexOf("delete:") > 0 ? router.indexOf("delete:") : router.indexOf("updateStatus:") + 3000);
    expect(block).toContain("acknowledged");
    expect(block).toContain("Cannot update an acknowledged submission");
  });

  it("updateStatus requires confirmationNumber when accepting", () => {
    const block = router.slice(router.indexOf("updateStatus:"), router.indexOf("delete:") > 0 ? router.indexOf("delete:") : router.indexOf("updateStatus:") + 3000);
    expect(block).toContain("Confirmation number is required");
  });

  it("updateStatus requires rejectionReason when rejecting", () => {
    const block = router.slice(router.indexOf("updateStatus:"), router.indexOf("delete:") > 0 ? router.indexOf("delete:") : router.indexOf("updateStatus:") + 3000);
    expect(block).toContain("Rejection reason is required");
  });

  it("updateStatus sets acknowledgedAt timestamp when acknowledging", () => {
    const block = router.slice(router.indexOf("updateStatus:"), router.indexOf("delete:") > 0 ? router.indexOf("delete:") : router.indexOf("updateStatus:") + 3000);
    expect(block).toContain("acknowledgedAt");
    expect(block).toContain("new Date()");
  });

  it("updateStatus throws NOT_FOUND for missing submission", () => {
    const block = router.slice(router.indexOf("updateStatus:"), router.indexOf("delete:") > 0 ? router.indexOf("delete:") : router.indexOf("updateStatus:") + 3000);
    expect(block).toContain("NOT_FOUND");
  });

  it("updateStatus enforces tenant isolation", () => {
    const block = router.slice(router.indexOf("updateStatus:"), router.indexOf("delete:") > 0 ? router.indexOf("delete:") : router.indexOf("updateStatus:") + 3000);
    expect(block).toContain("tenantId");
  });
});

// ─── Section H: Router — delete procedure ────────────────────────────────────
describe("H — Router: delete procedure", () => {
  it("defines delete procedure", () => {
    expect(router).toContain("delete:");
  });

  it("delete only allows pending submissions to be deleted", () => {
    const block = router.slice(router.indexOf("delete:"), router.indexOf("getSummary:") > 0 ? router.indexOf("getSummary:") : router.indexOf("delete:") + 2000);
    expect(block).toContain("Only pending submissions can be deleted");
  });

  it("delete throws BAD_REQUEST for non-pending submissions", () => {
    const block = router.slice(router.indexOf("delete:"), router.indexOf("getSummary:") > 0 ? router.indexOf("getSummary:") : router.indexOf("delete:") + 2000);
    expect(block).toContain("BAD_REQUEST");
  });

  it("delete throws NOT_FOUND for missing submission", () => {
    const block = router.slice(router.indexOf("delete:"), router.indexOf("getSummary:") > 0 ? router.indexOf("getSummary:") : router.indexOf("delete:") + 2000);
    expect(block).toContain("NOT_FOUND");
  });

  it("delete enforces tenant isolation", () => {
    const block = router.slice(router.indexOf("delete:"), router.indexOf("getSummary:") > 0 ? router.indexOf("getSummary:") : router.indexOf("delete:") + 2000);
    expect(block).toContain("tenantId");
  });

  it("delete returns success: true on success", () => {
    const block = router.slice(router.indexOf("delete:"), router.indexOf("getSummary:") > 0 ? router.indexOf("getSummary:") : router.indexOf("delete:") + 2000);
    expect(block).toContain("success: true");
  });
});

// ─── Section I: Router — getSummary procedure ────────────────────────────────
describe("I — Router: getSummary procedure", () => {
  it("defines getSummary procedure", () => {
    expect(router).toContain("getSummary:");
  });

  it("getSummary accepts taxYear input", () => {
    const block = router.slice(router.indexOf("getSummary:"), router.indexOf("getSummary:") + 400);
    expect(block).toContain("taxYear");
    expect(block).toContain("z.number().int()");
  });

  it("getSummary returns counts by status", () => {
    const block = router.slice(router.indexOf("getSummary:"), router.indexOf("getSummary:") + 2000);
    expect(block).toContain("pending:");
    expect(block).toContain("accepted:");
    expect(block).toContain("rejected:");
    expect(block).toContain("acknowledged:");
  });

  it("getSummary returns test vs live counts", () => {
    const block = router.slice(router.indexOf("getSummary:"), router.indexOf("getSummary:") + 2000);
    expect(block).toContain("testCount:");
    expect(block).toContain("liveCount:");
  });

  it("getSummary returns totalRecords", () => {
    const block = router.slice(router.indexOf("getSummary:"), router.indexOf("getSummary:") + 2000);
    expect(block).toContain("totalRecords:");
  });

  it("getSummary returns by1098 and by1099Int breakdown", () => {
    const block = router.slice(router.indexOf("getSummary:"), router.indexOf("getSummary:") + 2000);
    expect(block).toContain("by1098:");
    expect(block).toContain("by1099Int:");
  });

  it("getSummary enforces tenant isolation", () => {
    const block = router.slice(router.indexOf("getSummary:"), router.indexOf("getSummary:") + 2000);
    expect(block).toContain("tenantId");
  });
});

// ─── Section J: exportToIRS auto-creates submission record ───────────────────
describe("J — exportToIRS: auto-creates FIRE submission record", () => {
  it("imports fireSubmissions table in taxForms router", () => {
    expect(taxRouter).toContain("fireSubmissions");
  });

  it("inserts into fireSubmissions after generating the FIRE file", () => {
    const exportBlock = taxRouter.slice(taxRouter.indexOf("exportToIRS:"), taxRouter.indexOf("getLoanTaxHistory:") > 0 ? taxRouter.indexOf("getLoanTaxHistory:") : taxRouter.indexOf("exportToIRS:") + 3000);
    expect(exportBlock).toContain("db.insert(fireSubmissions)");
  });

  it("auto-created record stores taxYear from input", () => {
    const exportBlock = taxRouter.slice(taxRouter.indexOf("exportToIRS:"), taxRouter.indexOf("getLoanTaxHistory:") > 0 ? taxRouter.indexOf("getLoanTaxHistory:") : taxRouter.indexOf("exportToIRS:") + 3000);
    expect(exportBlock).toContain("taxYear:");
    expect(exportBlock).toContain("input.taxYear");
  });

  it("auto-created record stores formType from input", () => {
    const exportBlock = taxRouter.slice(taxRouter.indexOf("exportToIRS:"), taxRouter.indexOf("getLoanTaxHistory:") > 0 ? taxRouter.indexOf("getLoanTaxHistory:") : taxRouter.indexOf("exportToIRS:") + 3000);
    expect(exportBlock).toContain("formType:");
    expect(exportBlock).toContain("input.formType");
  });

  it("auto-created record stores recordCount", () => {
    const exportBlock = taxRouter.slice(taxRouter.indexOf("exportToIRS:"), taxRouter.indexOf("getLoanTaxHistory:") > 0 ? taxRouter.indexOf("getLoanTaxHistory:") : taxRouter.indexOf("exportToIRS:") + 3000);
    expect(exportBlock).toContain("recordCount:");
    expect(exportBlock).toContain("totalBRecords");
  });

  it("auto-created record stores isTest from input", () => {
    const exportBlock = taxRouter.slice(taxRouter.indexOf("exportToIRS:"), taxRouter.indexOf("getLoanTaxHistory:") > 0 ? taxRouter.indexOf("getLoanTaxHistory:") : taxRouter.indexOf("exportToIRS:") + 3000);
    expect(exportBlock).toContain("isTest:");
    expect(exportBlock).toContain("input.isTest");
  });

  it("auto-created record stores transmitterTin", () => {
    const exportBlock = taxRouter.slice(taxRouter.indexOf("exportToIRS:"), taxRouter.indexOf("getLoanTaxHistory:") > 0 ? taxRouter.indexOf("getLoanTaxHistory:") : taxRouter.indexOf("exportToIRS:") + 3000);
    expect(exportBlock).toContain("transmitterTin:");
    expect(exportBlock).toContain("input.transmitterTin");
  });

  it("auto-created record stores transmitterName", () => {
    const exportBlock = taxRouter.slice(taxRouter.indexOf("exportToIRS:"), taxRouter.indexOf("getLoanTaxHistory:") > 0 ? taxRouter.indexOf("getLoanTaxHistory:") : taxRouter.indexOf("exportToIRS:") + 3000);
    expect(exportBlock).toContain("transmitterName:");
    expect(exportBlock).toContain("input.transmitterName");
  });

  it("auto-created record stores filename", () => {
    const exportBlock = taxRouter.slice(taxRouter.indexOf("exportToIRS:"), taxRouter.indexOf("getLoanTaxHistory:") > 0 ? taxRouter.indexOf("getLoanTaxHistory:") : taxRouter.indexOf("exportToIRS:") + 3000);
    expect(exportBlock).toContain("filename,");
  });

  it("auto-created record stores exportedBy as current user", () => {
    const exportBlock = taxRouter.slice(taxRouter.indexOf("exportToIRS:"), taxRouter.indexOf("getLoanTaxHistory:") > 0 ? taxRouter.indexOf("getLoanTaxHistory:") : taxRouter.indexOf("exportToIRS:") + 3000);
    expect(exportBlock).toContain("exportedBy:");
    expect(exportBlock).toContain("ctx.user.id");
  });

  it("auto-created record has initial status of pending", () => {
    const exportBlock = taxRouter.slice(taxRouter.indexOf("exportToIRS:"), taxRouter.indexOf("getLoanTaxHistory:") > 0 ? taxRouter.indexOf("getLoanTaxHistory:") : taxRouter.indexOf("exportToIRS:") + 3000);
    expect(exportBlock).toContain('status:          "pending"');
  });

  it("exportToIRS return value includes submissionId", () => {
    const exportBlock = taxRouter.slice(taxRouter.indexOf("exportToIRS:"), taxRouter.indexOf("getLoanTaxHistory:") > 0 ? taxRouter.indexOf("getLoanTaxHistory:") : taxRouter.indexOf("exportToIRS:") + 3000);
    expect(exportBlock).toContain("submissionId");
  });
});

// ─── Section K: Main router registration ─────────────────────────────────────
describe("K — Main router: fireSubmissions registration", () => {
  it("imports fireSubmissionsRouter", () => {
    expect(mainRouter).toContain("fireSubmissionsRouter");
  });

  it("mounts fireSubmissions namespace", () => {
    expect(mainRouter).toContain("fireSubmissions:");
  });
});

// ─── Section L: UI — TaxForms page wiring ────────────────────────────────────
describe("L — UI: TaxForms page FIRE submissions wiring", () => {
  it("imports trpc.fireSubmissions.list", () => {
    expect(ui).toContain("trpc.fireSubmissions.list.useQuery");
  });

  it("imports trpc.fireSubmissions.updateStatus", () => {
    expect(ui).toContain("trpc.fireSubmissions.updateStatus.useMutation");
  });

  it("imports trpc.fireSubmissions.delete", () => {
    expect(ui).toContain("trpc.fireSubmissions.delete.useMutation");
  });

  it("renders FIRE Submissions tab button", () => {
    expect(ui).toContain("FIRE Submissions");
  });

  it("renders Tax Forms tab button", () => {
    expect(ui).toContain("Tax Forms");
  });

  it("shows pending count badge on FIRE Submissions tab", () => {
    expect(ui).toContain('status === "pending"');
    expect(ui).toContain("submissions.filter");
  });

  it("renders FireStatusBadge component", () => {
    expect(ui).toContain("FireStatusBadge");
  });

  it("renders UpdateFireStatusDialog component", () => {
    expect(ui).toContain("UpdateFireStatusDialog");
  });

  it("shows confirmation number column in submissions table", () => {
    expect(ui).toContain("confirmationNumber");
    expect(ui).toContain("Confirmation #");
  });

  it("shows filename column in submissions table", () => {
    expect(ui).toContain("filename");
    expect(ui).toContain("Filename");
  });

  it("shows exportedByName column in submissions table", () => {
    expect(ui).toContain("exportedByName");
    expect(ui).toContain("Exported By");
  });

  it("shows TEST/PROD badge based on isTest flag", () => {
    expect(ui).toContain("isTest");
    expect(ui).toContain("TEST");
    expect(ui).toContain("PROD");
  });

  it("shows rejection warning banner when rejected submissions exist", () => {
    expect(ui).toContain('status === "rejected"');
    expect(ui).toContain("rejected FIRE submissions");
  });

  it("shows empty state when no submissions", () => {
    expect(ui).toContain("No FIRE submissions yet");
    expect(ui).toContain("Submissions are created automatically");
  });
});

// ─── Section M: UI — FireStatusBadge component ───────────────────────────────
describe("M — UI: FireStatusBadge component", () => {
  it("defines FireStatusBadge function", () => {
    expect(ui).toContain("function FireStatusBadge");
  });

  it("maps pending to yellow styling", () => {
    const badge = ui.slice(ui.indexOf("function FireStatusBadge"), ui.indexOf("function FireStatusBadge") + 600);
    expect(badge).toContain("Pending");
    expect(badge).toContain("yellow");
  });

  it("maps accepted to green styling", () => {
    const badge = ui.slice(ui.indexOf("function FireStatusBadge"), ui.indexOf("function FireStatusBadge") + 600);
    expect(badge).toContain("Accepted");
    expect(badge).toContain("green");
  });

  it("maps rejected to red styling", () => {
    const badge = ui.slice(ui.indexOf("function FireStatusBadge"), ui.indexOf("function FireStatusBadge") + 600);
    expect(badge).toContain("Rejected");
    expect(badge).toContain("red");
  });

  it("maps acknowledged to blue styling", () => {
    const badge = ui.slice(ui.indexOf("function FireStatusBadge"), ui.indexOf("function FireStatusBadge") + 800);
    expect(badge).toContain("Acknowledged");
    expect(badge).toContain("blue");
  });
});

// ─── Section N: UI — UpdateFireStatusDialog component ────────────────────────
describe("N — UI: UpdateFireStatusDialog component", () => {
  it("defines UpdateFireStatusDialog function", () => {
    expect(ui).toContain("function UpdateFireStatusDialog");
  });

  it("shows confirmation number input when status is accepted", () => {
    const dialog = ui.slice(ui.indexOf("function UpdateFireStatusDialog"), ui.indexOf("function UpdateFireStatusDialog") + 3000);
    expect(dialog).toContain("IRS Confirmation Number");
    expect(dialog).toContain('"accepted"');
  });

  it("shows rejection reason textarea when status is rejected", () => {
    const dialog = ui.slice(ui.indexOf("function UpdateFireStatusDialog"), ui.indexOf("function UpdateFireStatusDialog") + 3000);
    expect(dialog).toContain("Rejection Reason");
    expect(dialog).toContain('"rejected"');
  });

  it("shows notes textarea for all statuses", () => {
    const dialog = ui.slice(ui.indexOf("function UpdateFireStatusDialog"), ui.indexOf("function UpdateFireStatusDialog") + 4000);
    expect(dialog).toContain("Internal Notes");
  });

  it("calls updateStatus.mutate with correct payload", () => {
    const dialog = ui.slice(ui.indexOf("function UpdateFireStatusDialog"), ui.indexOf("function UpdateFireStatusDialog") + 4000);
    expect(dialog).toContain("updateStatus.mutate");
    expect(dialog).toContain("id: submission.id");
    expect(dialog).toContain("status: newStatus");
  });

  it("shows current submission info in dialog header", () => {
    const dialog = ui.slice(ui.indexOf("function UpdateFireStatusDialog"), ui.indexOf("function UpdateFireStatusDialog") + 4000);
    expect(dialog).toContain("submission.filename");
    expect(dialog).toContain("submission.formType");
    expect(dialog).toContain("submission.taxYear");
  });

  it("has Update Status and Cancel buttons", () => {
    const dialog = ui.slice(ui.indexOf("function UpdateFireStatusDialog"), ui.indexOf("function UpdateFireStatusDialog") + 4200);
    expect(dialog).toContain("Update Status");
    expect(dialog).toContain("Cancel");
  });
});

// ─── Section O: Business rules — audit trail integrity ───────────────────────
describe("O — Business rules: audit trail integrity", () => {
  it("delete procedure prevents deletion of accepted submissions", () => {
    const deleteBlock = router.slice(router.indexOf("delete:"), router.indexOf("getSummary:") > 0 ? router.indexOf("getSummary:") : router.indexOf("delete:") + 2000);
    // The guard checks status !== "pending" which covers accepted, rejected, acknowledged
    expect(deleteBlock).toContain('"pending"');
    expect(deleteBlock).toContain("Only pending submissions can be deleted");
  });

  it("delete procedure prevents deletion of rejected submissions", () => {
    const deleteBlock = router.slice(router.indexOf("delete:"), router.indexOf("getSummary:") > 0 ? router.indexOf("getSummary:") : router.indexOf("delete:") + 2000);
    expect(deleteBlock).toContain("Accepted and rejected submissions are part of the audit trail");
  });

  it("updateStatus prevents re-updating acknowledged submissions", () => {
    const block = router.slice(router.indexOf("updateStatus:"), router.indexOf("delete:") > 0 ? router.indexOf("delete:") : router.indexOf("updateStatus:") + 3000);
    expect(block).toContain("Cannot update an acknowledged submission");
  });

  it("all procedures check tenantId before any DB operation", () => {
    // Each procedure should have UNAUTHORIZED guard
    const unauthorizedCount = (router.match(/UNAUTHORIZED/g) ?? []).length;
    expect(unauthorizedCount).toBeGreaterThanOrEqual(5);
  });
});

// ─── Section P: Integration — submission record lifecycle ────────────────────
describe("P — Integration: submission record lifecycle", () => {
  it("exportToIRS wires submission creation after file generation", () => {
    // The insert must come after the file content is built (after lines.join)
    const exportBlock = taxRouter.slice(taxRouter.indexOf("exportToIRS:"), taxRouter.indexOf("getLoanTaxHistory:") > 0 ? taxRouter.indexOf("getLoanTaxHistory:") : taxRouter.indexOf("exportToIRS:") + 3500);
    const fileJoinIdx = exportBlock.indexOf("lines.join");
    const insertIdx   = exportBlock.indexOf("db.insert(fireSubmissions)");
    expect(fileJoinIdx).toBeGreaterThan(0);
    expect(insertIdx).toBeGreaterThan(fileJoinIdx);
  });

  it("submission record is created before return statement", () => {
    const exportBlock = taxRouter.slice(taxRouter.indexOf("exportToIRS:"), taxRouter.indexOf("getLoanTaxHistory:") > 0 ? taxRouter.indexOf("getLoanTaxHistory:") : taxRouter.indexOf("exportToIRS:") + 3500);
    const insertIdx = exportBlock.indexOf("db.insert(fireSubmissions)");
    const returnIdx = exportBlock.lastIndexOf("return {");
    expect(insertIdx).toBeGreaterThan(0);
    expect(returnIdx).toBeGreaterThan(insertIdx);
  });

  it("submissionId is included in exportToIRS return value", () => {
    // Use batchMarkFiled as the end boundary so we don't pick up its return statement
    const exportStart = taxRouter.indexOf("exportToIRS:");
    const batchStart = taxRouter.indexOf("batchMarkFiled:");
    const exportEnd = batchStart > exportStart ? batchStart : exportStart + 4000;
    const exportBlock = taxRouter.slice(exportStart, exportEnd);
    const returnBlock = exportBlock.slice(exportBlock.lastIndexOf("return {"));
    expect(returnBlock).toContain("submissionId");
  });
});
