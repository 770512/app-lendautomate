/**
 * Sprint 306-315 — QuickBooks Field Mapping: Live Account-Code Autocomplete
 *
 * Sprint 306 — QB schema: qbAccountCache table
 *   A new `qbAccountCache` table stores QB chart-of-accounts entries per tenant:
 *   tenantId, accountId (QB Id), name, accountType, accountSubType, fullyQualifiedName,
 *   active (boolean), fetchedAt (timestamp).
 *
 * Sprint 307 — QB router: listQBAccounts procedure
 *   A `qb.listQBAccounts` protectedProcedure accepts { search?: string } and returns
 *   cached QB account rows for the tenant, filtered by name/fullyQualifiedName if search is provided.
 *
 * Sprint 308 — QB router: refreshQBAccounts procedure
 *   A `qb.refreshQBAccounts` protectedProcedure fetches the QB /v3/company/{realmId}/query
 *   endpoint for Account entities and upserts rows into qbAccountCache.
 *
 * Sprint 309 — QB router: getQBAccount procedure
 *   A `qb.getQBAccount` protectedProcedure accepts { accountId } and returns the single
 *   cached account row for the tenant.
 *
 * Sprint 310 — QB router: saveMapping uses accountId from cache
 *   The `qb.saveMapping` procedure now accepts an optional `accountId` field per mapping
 *   entry (in addition to accountCode and className) so the UI can store the QB account ID.
 *
 * Sprint 311 — QB schema: qbFieldMapping gains accountId column
 *   The `qbFieldMapping` table gains an `accountId` varchar column to store the QB account ID
 *   selected from the autocomplete.
 *
 * Sprint 312 — QB UI: AccountAutocomplete sub-component
 *   A new `AccountAutocomplete` sub-component (in QBFieldMappingPage.tsx or a shared file)
 *   renders a Combobox-style input that calls `trpc.qb.listQBAccounts` with a debounced
 *   search term and displays matching account names.
 *
 * Sprint 313 — QB UI: QBFieldMappingPage uses AccountAutocomplete
 *   The `QBFieldMappingPage` replaces the plain text input for accountCode with the
 *   `AccountAutocomplete` component, wiring the selected accountId back to the mapping state.
 *
 * Sprint 314 — QB UI: Refresh Accounts button
 *   The `QBFieldMappingPage` includes a "Refresh Accounts" button that calls
 *   `trpc.qb.refreshQBAccounts` and shows a loading spinner while in-flight.
 *
 * Sprint 315 — QB UI: AccountAutocomplete shows account type badge
 *   Each option in the `AccountAutocomplete` dropdown shows a small badge with the
 *   `accountType` (e.g., "Income", "Expense") alongside the account name.
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const SCHEMA_PATH = path.resolve(__dirname, "../drizzle/schema.ts");
const QB_ROUTER_PATH = path.resolve(__dirname, "../server/routers/qb.ts");
const QB_MAPPING_PAGE_PATHS = [
  path.resolve(__dirname, "../client/src/pages/QBFieldMappingPage.tsx"),
  path.resolve(__dirname, "../client/src/pages/QBFieldMapping.tsx"),
];

let schemaSrc = "";
let qbRouterSrc = "";
let qbMappingPageSrc = "";

try { schemaSrc = fs.readFileSync(SCHEMA_PATH, "utf-8"); } catch { schemaSrc = ""; }
try { qbRouterSrc = fs.readFileSync(QB_ROUTER_PATH, "utf-8"); } catch { qbRouterSrc = ""; }
for (const p of QB_MAPPING_PAGE_PATHS) {
  try { qbMappingPageSrc = fs.readFileSync(p, "utf-8"); break; } catch { /* continue */ }
}

function section(src: string, anchor: string, before = 0, after = 600, occ = 1): string {
  let idx = -1, count = 0, search = 0;
  while (count < occ) {
    const f = src.indexOf(anchor, search);
    if (f === -1) return "";
    idx = f; count++; search = f + 1;
  }
  return src.slice(Math.max(0, idx - before), idx + anchor.length + after);
}

// ─── Sprint 306 ───────────────────────────────────────────────────────────────
describe("Sprint 306: qbAccountCache schema table", () => {
  it("A1 — Sprint 306 comment exists in schema.ts", () => {
    expect(schemaSrc).toContain("Sprint 306");
  });
  it("A2 — qbAccountCache table is defined", () => {
    expect(schemaSrc).toContain("qbAccountCache");
  });
  it("A3 — qbAccountCache has accountId column", () => {
    const win = section(schemaSrc, "qbAccountCache", 0, 700);
    expect(win).toContain("accountId");
  });
  it("B1 — qbAccountCache has name column", () => {
    const win = section(schemaSrc, "export const qbAccountCache", 0, 700);
    expect(win).toContain("name");
  });
  it("B2 — qbAccountCache has accountType column", () => {
    const win = section(schemaSrc, "export const qbAccountCache", 0, 700);
    expect(win).toContain("accountType");
  });
  it("B3 — qbAccountCache has fetchedAt column", () => {
    const win = section(schemaSrc, "export const qbAccountCache", 0, 700);
    expect(win).toContain("fetchedAt");
  });
});

// ─── Sprint 307 ───────────────────────────────────────────────────────────────
describe("Sprint 307: qb.listQBAccounts procedure", () => {
  it("A1 — Sprint 307 comment exists in qb router", () => {
    expect(qbRouterSrc).toContain("Sprint 307");
  });
  it("A2 — listQBAccounts procedure is defined", () => {
    expect(qbRouterSrc).toContain("listQBAccounts");
  });
  it("A3 — listQBAccounts accepts optional search input", () => {
    const win = section(qbRouterSrc, "listQBAccounts", 0, 600);
    expect(win).toMatch(/search.*optional|optional.*search|search.*z\.string/i);
  });
  it("B1 — listQBAccounts queries qbAccountCache", () => {
    const win = section(qbRouterSrc, "Sprint 307", 0, 800);
    expect(win).toContain("qbAccountCache");
  });
});

// ─── Sprint 308 ───────────────────────────────────────────────────────────────
describe("Sprint 308: qb.refreshQBAccounts procedure", () => {
  it("A1 — Sprint 308 comment exists in qb router", () => {
    expect(qbRouterSrc).toContain("Sprint 308");
  });
  it("A2 — refreshQBAccounts procedure is defined", () => {
    expect(qbRouterSrc).toContain("refreshQBAccounts");
  });
  it("B1 — refreshQBAccounts fetches QB Account query", () => {
    const win = section(qbRouterSrc, "Sprint 308", 0, 1200);
    expect(win).toMatch(/Account|SELECT.*FROM.*Account|query.*Account/i);
  });
  it("B2 — refreshQBAccounts upserts into qbAccountCache", () => {
    const win = section(qbRouterSrc, "Sprint 308", 0, 1200);
    expect(win).toContain("qbAccountCache");
  });
});

// ─── Sprint 309 ───────────────────────────────────────────────────────────────
describe("Sprint 309: qb.getQBAccount procedure", () => {
  it("A1 — Sprint 309 comment exists in qb router", () => {
    expect(qbRouterSrc).toContain("Sprint 309");
  });
  it("A2 — getQBAccount procedure is defined", () => {
    expect(qbRouterSrc).toContain("getQBAccount");
  });
  it("B1 — getQBAccount accepts accountId input", () => {
    const win = section(qbRouterSrc, "getQBAccount", 0, 400);
    expect(win).toContain("accountId");
  });
});

// ─── Sprint 310 ───────────────────────────────────────────────────────────────
describe("Sprint 310: qb.saveMapping accepts accountId", () => {
  it("A1 — Sprint 310 comment exists in qb router", () => {
    expect(qbRouterSrc).toContain("Sprint 310");
  });
  it("B1 — saveMapping input schema includes accountId", () => {
    const win = section(qbRouterSrc, "Sprint 310", 0, 1200);
    expect(win).toContain("accountId");
  });
});

// ─── Sprint 311 ───────────────────────────────────────────────────────────────
describe("Sprint 311: qbFieldMapping gains accountId column", () => {
  it("A1 — Sprint 311 comment exists in schema.ts", () => {
    expect(schemaSrc).toContain("Sprint 311");
  });
  it("B1 — qbFieldMapping table has accountId column", () => {
    const win = section(schemaSrc, "qbFieldMapping", 0, 800);
    expect(win).toContain("accountId");
  });
});

// ─── Sprint 312 ───────────────────────────────────────────────────────────────
describe("Sprint 312: AccountAutocomplete sub-component", () => {
  it("A1 — Sprint 312 comment exists in QBFieldMappingPage", () => {
    expect(qbMappingPageSrc).toContain("Sprint 312");
  });
  it("A2 — AccountAutocomplete component is defined", () => {
    expect(qbMappingPageSrc).toMatch(/function AccountAutocomplete|const AccountAutocomplete/);
  });
  it("B1 — AccountAutocomplete calls trpc.qb.listQBAccounts", () => {
    const win = section(qbMappingPageSrc, "function AccountAutocomplete", 0, 2000);
    expect(win).toMatch(/trpc\.qb\.listQBAccounts|listQBAccounts/);
  });
  it("B2 — AccountAutocomplete uses debounce or search state", () => {
    const win = section(qbMappingPageSrc, "function AccountAutocomplete", 0, 2000);
    expect(win).toMatch(/debounce|search|setSearch|query/i);
  });
});

// ─── Sprint 313 ───────────────────────────────────────────────────────────────
describe("Sprint 313: QBFieldMappingPage uses AccountAutocomplete", () => {
  it("A1 — Sprint 313 comment exists in QBFieldMappingPage", () => {
    expect(qbMappingPageSrc).toContain("Sprint 313");
  });
  it("B1 — AccountAutocomplete is used in the mapping form", () => {
    const win = section(qbMappingPageSrc, "Sprint 313", 0, 11000);
    expect(win).toMatch(/<AccountAutocomplete/);
  });
});

// ─── Sprint 314 ───────────────────────────────────────────────────────────────
describe("Sprint 314: Refresh Accounts button", () => {
  it("A1 — Sprint 314 comment exists in QBFieldMappingPage", () => {
    expect(qbMappingPageSrc).toContain("Sprint 314");
  });
  it("A2 — refreshQBAccounts mutation is used", () => {
    const win = section(qbMappingPageSrc, "Sprint 314", 0, 800);
    expect(win).toMatch(/refreshQBAccounts|trpc\.qb\.refreshQBAccounts/);
  });
  it("B1 — Refresh Accounts button is rendered", () => {
    const win = section(qbMappingPageSrc, "Sprint 314", 0, 800);
    expect(win).toMatch(/Refresh Accounts|Refresh.*Accounts/i);
  });
});

// ─── Sprint 315 ───────────────────────────────────────────────────────────────
describe("Sprint 315: AccountAutocomplete shows accountType badge", () => {
  it("A1 — Sprint 315 comment exists in QBFieldMappingPage", () => {
    expect(qbMappingPageSrc).toContain("Sprint 315");
  });
  it("B1 — accountType is displayed in the dropdown option", () => {
    const win = section(qbMappingPageSrc, "Sprint 315", 0, 800);
    expect(win).toMatch(/accountType|account_type|AccountType/i);
  });
  it("B2 — a badge or span renders the account type", () => {
    const win = section(qbMappingPageSrc, "Sprint 315", 0, 800);
    expect(win).toMatch(/badge|Badge|<span.*accountType|accountType.*badge/i);
  });
});
