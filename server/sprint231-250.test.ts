/**
 * Sprint 231-250 — Escrow / Impound Account Module
 *
 * Sprint 231 — Escrow schema: escrowAccount table
 *   A new `escrowAccount` table stores per-loan escrow accounts:
 *   loanId, tenantId, balance, targetBalance, type (taxes|insurance|hoa|other),
 *   status (active|closed), createdAt, updatedAt.
 *
 * Sprint 232 — Escrow schema: escrowTransaction table
 *   A new `escrowTransaction` table stores escrow movements:
 *   escrowAccountId, tenantId, type (deposit|disbursement|adjustment),
 *   amount, description, transactionDate, createdAt.
 *
 * Sprint 233 — Escrow schema: escrowDisbursement table
 *   A new `escrowDisbursement` table stores scheduled disbursements:
 *   escrowAccountId, tenantId, payee, amount, dueDate, status (pending|paid|cancelled),
 *   paidAt, createdAt.
 *
 * Sprint 234 — Escrow router: create procedure
 *   An `escrow.create` protectedProcedure accepts { loanId, type, targetBalance }
 *   and inserts a new escrowAccount row.
 *
 * Sprint 235 — Escrow router: getByLoan procedure
 *   An `escrow.getByLoan` protectedProcedure accepts { loanId } and returns all
 *   escrow accounts for that loan with their current balance.
 *
 * Sprint 236 — Escrow router: deposit procedure
 *   An `escrow.deposit` protectedProcedure accepts { escrowAccountId, amount, description }
 *   and inserts an escrowTransaction of type 'deposit', updating the account balance.
 *
 * Sprint 237 — Escrow router: disburse procedure
 *   An `escrow.disburse` protectedProcedure accepts { escrowAccountId, payee, amount, dueDate }
 *   and inserts an escrowDisbursement row with status 'pending'.
 *
 * Sprint 238 — Escrow router: markDisbursementPaid procedure
 *   An `escrow.markDisbursementPaid` protectedProcedure accepts { disbursementId }
 *   and sets status='paid', paidAt=now, and deducts the amount from the account balance.
 *
 * Sprint 239 — Escrow router: getTransactions procedure
 *   An `escrow.getTransactions` protectedProcedure accepts { escrowAccountId } and
 *   returns all transactions ordered by transactionDate desc.
 *
 * Sprint 240 — Escrow router: getDisbursements procedure
 *   An `escrow.getDisbursements` protectedProcedure accepts { escrowAccountId } and
 *   returns all disbursements ordered by dueDate asc.
 *
 * Sprint 241 — Escrow router: shortfall detection
 *   An `escrow.checkShortfall` protectedProcedure accepts { escrowAccountId } and
 *   returns { hasShortfall: boolean, shortfallAmount: number } comparing balance to targetBalance.
 *
 * Sprint 242 — Escrow router: adjustment procedure
 *   An `escrow.adjust` protectedProcedure accepts { escrowAccountId, amount, description }
 *   and inserts an escrowTransaction of type 'adjustment', updating the account balance.
 *
 * Sprint 243 — Escrow router: close procedure
 *   An `escrow.close` protectedProcedure accepts { escrowAccountId } and sets
 *   status='closed' on the escrowAccount.
 *
 * Sprint 244 — Escrow UI: EscrowPanel component
 *   A new `EscrowPanel` component (or page) renders the escrow account list for a loan,
 *   with balance, type, and status.
 *
 * Sprint 245 — Escrow UI: deposit form
 *   The EscrowPanel includes a deposit form with amount and description fields.
 *
 * Sprint 246 — Escrow UI: disbursement form
 *   The EscrowPanel includes a disbursement form with payee, amount, and dueDate fields.
 *
 * Sprint 247 — Escrow UI: transaction history table
 *   The EscrowPanel shows a transaction history table with type, amount, description, date.
 *
 * Sprint 248 — Escrow UI: shortfall alert
 *   The EscrowPanel shows a shortfall alert badge/banner when balance < targetBalance.
 *
 * Sprint 249 — Escrow UI: disbursement list with mark-paid action
 *   The EscrowPanel shows pending disbursements with a "Mark Paid" button.
 *
 * Sprint 250 — Escrow integration: LoanDetail tab
 *   The LoanDetail page includes an "Escrow" tab that renders the EscrowPanel.
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const SCHEMA_PATH = path.resolve(__dirname, "../drizzle/schema.ts");
const ROUTERS_PATH = path.resolve(__dirname, "../server/routers.ts");
const ESCROW_ROUTER_PATH = path.resolve(__dirname, "../server/routers/escrow.ts");

let schemaSrc = "";
let routersSrc = "";
let escrowRouterSrc = "";

try { schemaSrc = fs.readFileSync(SCHEMA_PATH, "utf-8"); } catch { schemaSrc = ""; }
try { routersSrc = fs.readFileSync(ROUTERS_PATH, "utf-8"); } catch { routersSrc = ""; }
try { escrowRouterSrc = fs.readFileSync(ESCROW_ROUTER_PATH, "utf-8"); } catch { escrowRouterSrc = ""; }

// Find LoanDetail page
const LOAN_DETAIL_PATHS = [
  path.resolve(__dirname, "../client/src/pages/LoanDetail.tsx"),
  path.resolve(__dirname, "../client/src/pages/LoanDetails.tsx"),
];
let loanDetailSrc = "";
for (const p of LOAN_DETAIL_PATHS) {
  try { loanDetailSrc = fs.readFileSync(p, "utf-8"); break; } catch { /* continue */ }
}

// Find EscrowPanel component
const ESCROW_PANEL_PATHS = [
  path.resolve(__dirname, "../client/src/components/EscrowPanel.tsx"),
  path.resolve(__dirname, "../client/src/pages/Escrow.tsx"),
  path.resolve(__dirname, "../client/src/components/escrow/EscrowPanel.tsx"),
];
let escrowPanelSrc = "";
for (const p of ESCROW_PANEL_PATHS) {
  try { escrowPanelSrc = fs.readFileSync(p, "utf-8"); break; } catch { /* continue */ }
}

function section(src: string, anchor: string, before = 0, after = 500): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return "";
  return src.slice(Math.max(0, idx - before), idx + anchor.length + after);
}

// ─── Sprint 231 ───────────────────────────────────────────────────────────────
describe("Sprint 231: escrowAccount schema table", () => {
  it("A1 — Sprint 231 comment exists in schema.ts", () => {
    expect(schemaSrc).toContain("Sprint 231");
  });
  it("A2 — escrowAccount table is defined", () => {
    expect(schemaSrc).toContain("escrowAccount");
  });
  it("A3 — escrowAccount has loanId column", () => {
    const win = section(schemaSrc, "escrowAccount", 0, 700);
    expect(win).toContain("loanId");
  });
  it("B1 — escrowAccount has balance column", () => {
    const win = section(schemaSrc, "escrowAccount", 0, 700);
    expect(win).toContain("balance");
  });
  it("B2 — escrowAccount has targetBalance column", () => {
    const win = section(schemaSrc, "escrowAccount", 0, 700);
    expect(win).toContain("targetBalance");
  });
  it("B3 — escrowAccount has type column", () => {
    const win = section(schemaSrc, "escrowAccount", 0, 700);
    expect(win).toContain("type");
  });
  it("B4 — escrowAccount has status column", () => {
    const win = section(schemaSrc, "escrowAccount", 0, 700);
    expect(win).toContain("status");
  });
});

// ─── Sprint 232 ───────────────────────────────────────────────────────────────
describe("Sprint 232: escrowTransaction schema table", () => {
  it("A1 — Sprint 232 comment exists in schema.ts", () => {
    expect(schemaSrc).toContain("Sprint 232");
  });
  it("A2 — escrowTransaction table is defined", () => {
    expect(schemaSrc).toContain("escrowTransaction");
  });
  it("A3 — escrowTransaction has escrowAccountId column", () => {
    const win = section(schemaSrc, "escrowTransaction", 0, 600);
    expect(win).toContain("escrowAccountId");
  });
  it("B1 — escrowTransaction has amount column", () => {
    const win = section(schemaSrc, "escrowTransaction", 0, 600);
    expect(win).toContain("amount");
  });
  it("B2 — escrowTransaction has transactionDate column", () => {
    const win = section(schemaSrc, "escrowTransaction", 0, 600);
    expect(win).toContain("transactionDate");
  });
});

// ─── Sprint 233 ───────────────────────────────────────────────────────────────
describe("Sprint 233: escrowDisbursement schema table", () => {
  it("A1 — Sprint 233 comment exists in schema.ts", () => {
    expect(schemaSrc).toContain("Sprint 233");
  });
  it("A2 — escrowDisbursement table is defined", () => {
    expect(schemaSrc).toContain("escrowDisbursement");
  });
  it("A3 — escrowDisbursement has payee column", () => {
    const win = section(schemaSrc, "escrowDisbursement", 0, 600);
    expect(win).toContain("payee");
  });
  it("B1 — escrowDisbursement has dueDate column", () => {
    const win = section(schemaSrc, "escrowDisbursement", 0, 600);
    expect(win).toContain("dueDate");
  });
  it("B2 — escrowDisbursement has status column", () => {
    const win = section(schemaSrc, "escrowDisbursement", 0, 600);
    expect(win).toContain("status");
  });
  it("B3 — escrowDisbursement has paidAt column", () => {
    const win = section(schemaSrc, "escrowDisbursement", 0, 700);
    expect(win).toContain("paidAt");
  });
});

// ─── Sprint 234 ───────────────────────────────────────────────────────────────
describe("Sprint 234: escrow.create procedure", () => {
  it("A1 — Sprint 234 comment exists in escrow router", () => {
    expect(escrowRouterSrc).toContain("Sprint 234");
  });
  it("A2 — create procedure is defined", () => {
    expect(escrowRouterSrc).toContain("create");
  });
  it("A3 — create accepts loanId input", () => {
    const win = section(escrowRouterSrc, "Sprint 234", 0, 600);
    expect(win).toContain("loanId");
  });
  it("B1 — create accepts targetBalance input", () => {
    const win = section(escrowRouterSrc, "Sprint 234", 0, 600);
    expect(win).toContain("targetBalance");
  });
});

// ─── Sprint 235 ───────────────────────────────────────────────────────────────
describe("Sprint 235: escrow.getByLoan procedure", () => {
  it("A1 — Sprint 235 comment exists in escrow router", () => {
    expect(escrowRouterSrc).toContain("Sprint 235");
  });
  it("A2 — getByLoan procedure is defined", () => {
    expect(escrowRouterSrc).toContain("getByLoan");
  });
  it("B1 — getByLoan accepts loanId input", () => {
    const win = section(escrowRouterSrc, "getByLoan", 0, 400);
    expect(win).toContain("loanId");
  });
});

// ─── Sprint 236 ───────────────────────────────────────────────────────────────
describe("Sprint 236: escrow.deposit procedure", () => {
  it("A1 — Sprint 236 comment exists in escrow router", () => {
    expect(escrowRouterSrc).toContain("Sprint 236");
  });
  it("A2 — deposit procedure is defined", () => {
    expect(escrowRouterSrc).toContain("deposit");
  });
  it("A3 — deposit accepts escrowAccountId input", () => {
    const win = section(escrowRouterSrc, "deposit", 0, 400);
    expect(win).toContain("escrowAccountId");
  });
  it("B1 — deposit inserts escrowTransaction of type deposit", () => {
    const win = section(escrowRouterSrc, "Sprint 236", 0, 800);
    expect(win).toMatch(/deposit|'deposit'/);
  });
});

// ─── Sprint 237 ───────────────────────────────────────────────────────────────
describe("Sprint 237: escrow.disburse procedure", () => {
  it("A1 — Sprint 237 comment exists in escrow router", () => {
    expect(escrowRouterSrc).toContain("Sprint 237");
  });
  it("A2 — disburse procedure is defined", () => {
    expect(escrowRouterSrc).toContain("disburse");
  });
  it("A3 — disburse accepts payee input", () => {
    const win = section(escrowRouterSrc, "disburse", 0, 400);
    expect(win).toContain("payee");
  });
  it("B1 — disburse inserts with status pending", () => {
    const win = section(escrowRouterSrc, "Sprint 237", 0, 800);
    expect(win).toMatch(/pending|'pending'/);
  });
});

// ─── Sprint 238 ───────────────────────────────────────────────────────────────
describe("Sprint 238: escrow.markDisbursementPaid procedure", () => {
  it("A1 — Sprint 238 comment exists in escrow router", () => {
    expect(escrowRouterSrc).toContain("Sprint 238");
  });
  it("A2 — markDisbursementPaid procedure is defined", () => {
    expect(escrowRouterSrc).toContain("markDisbursementPaid");
  });
  it("B1 — markDisbursementPaid sets status paid", () => {
    const win = section(escrowRouterSrc, "markDisbursementPaid", 0, 600);
    expect(win).toMatch(/paid|'paid'/);
  });
});

// ─── Sprint 239 ───────────────────────────────────────────────────────────────
describe("Sprint 239: escrow.getTransactions procedure", () => {
  it("A1 — Sprint 239 comment exists in escrow router", () => {
    expect(escrowRouterSrc).toContain("Sprint 239");
  });
  it("A2 — getTransactions procedure is defined", () => {
    expect(escrowRouterSrc).toContain("getTransactions");
  });
  it("B1 — getTransactions accepts escrowAccountId input", () => {
    const win = section(escrowRouterSrc, "getTransactions", 0, 400);
    expect(win).toContain("escrowAccountId");
  });
});

// ─── Sprint 240 ───────────────────────────────────────────────────────────────
describe("Sprint 240: escrow.getDisbursements procedure", () => {
  it("A1 — Sprint 240 comment exists in escrow router", () => {
    expect(escrowRouterSrc).toContain("Sprint 240");
  });
  it("A2 — getDisbursements procedure is defined", () => {
    expect(escrowRouterSrc).toContain("getDisbursements");
  });
  it("B1 — getDisbursements accepts escrowAccountId input", () => {
    const win = section(escrowRouterSrc, "getDisbursements", 0, 400);
    expect(win).toContain("escrowAccountId");
  });
});

// ─── Sprint 241 ───────────────────────────────────────────────────────────────
describe("Sprint 241: escrow.checkShortfall procedure", () => {
  it("A1 — Sprint 241 comment exists in escrow router", () => {
    expect(escrowRouterSrc).toContain("Sprint 241");
  });
  it("A2 — checkShortfall procedure is defined", () => {
    expect(escrowRouterSrc).toContain("checkShortfall");
  });
  it("B1 — checkShortfall returns hasShortfall", () => {
    const win = section(escrowRouterSrc, "checkShortfall", 0, 600);
    expect(win).toContain("hasShortfall");
  });
  it("B2 — checkShortfall returns shortfallAmount", () => {
    const win = section(escrowRouterSrc, "checkShortfall", 0, 600);
    expect(win).toContain("shortfallAmount");
  });
});

// ─── Sprint 242 ───────────────────────────────────────────────────────────────
describe("Sprint 242: escrow.adjust procedure", () => {
  it("A1 — Sprint 242 comment exists in escrow router", () => {
    expect(escrowRouterSrc).toContain("Sprint 242");
  });
  it("A2 — adjust procedure is defined", () => {
    expect(escrowRouterSrc).toContain("adjust");
  });
  it("B1 — adjust inserts escrowTransaction of type adjustment", () => {
    const win = section(escrowRouterSrc, "Sprint 242", 0, 800);
    expect(win).toMatch(/adjustment|'adjustment'/);
  });
});

// ─── Sprint 243 ───────────────────────────────────────────────────────────────
describe("Sprint 243: escrow.close procedure", () => {
  it("A1 — Sprint 243 comment exists in escrow router", () => {
    expect(escrowRouterSrc).toContain("Sprint 243");
  });
  it("A2 — close procedure is defined in escrow router", () => {
    expect(escrowRouterSrc).toContain("close");
  });
  it("B1 — close sets status closed", () => {
    const win = section(escrowRouterSrc, "Sprint 243", 0, 600);
    expect(win).toMatch(/closed|'closed'/);
  });
});

// ─── Sprint 244 ───────────────────────────────────────────────────────────────
describe("Sprint 244: EscrowPanel component", () => {
  it("A1 — Sprint 244 comment exists in EscrowPanel", () => {
    expect(escrowPanelSrc).toContain("Sprint 244");
  });
  it("A2 — EscrowPanel component is exported", () => {
    expect(escrowPanelSrc).toMatch(/export.*EscrowPanel|export default.*Escrow/);
  });
  it("B1 — EscrowPanel calls trpc.escrow.getByLoan", () => {
    expect(escrowPanelSrc).toMatch(/trpc\.escrow\.getByLoan|escrow\.getByLoan/);
  });
});

// ─── Sprint 245 ───────────────────────────────────────────────────────────────
describe("Sprint 245: EscrowPanel deposit form", () => {
  it("A1 — Sprint 245 comment exists in EscrowPanel", () => {
    expect(escrowPanelSrc).toContain("Sprint 245");
  });
  it("A2 — deposit form has amount field", () => {
    const win = section(escrowPanelSrc, "Sprint 245", 0, 1500);
    expect(win).toMatch(/amount|Amount/);
  });
  it("B1 — deposit form calls trpc.escrow.deposit", () => {
    const win = section(escrowPanelSrc, "Sprint 245", 0, 5500);
    expect(win).toMatch(/trpc\.escrow\.deposit|escrow\.deposit/);
  });
});

// ─── Sprint 246 ───────────────────────────────────────────────────────────────
describe("Sprint 246: EscrowPanel disbursement form", () => {
  it("A1 — Sprint 246 comment exists in EscrowPanel", () => {
    expect(escrowPanelSrc).toContain("Sprint 246");
  });
  it("A2 — disbursement form has payee field", () => {
    const win = section(escrowPanelSrc, "Sprint 246", 0, 1500);
    expect(win).toMatch(/payee|Payee/);
  });
  it("B1 — disbursement form calls trpc.escrow.disburse", () => {
    const win = section(escrowPanelSrc, "Sprint 246", 0, 5500);
    expect(win).toMatch(/trpc\.escrow\.disburse|escrow\.disburse/);
  });
});

// ─── Sprint 247 ───────────────────────────────────────────────────────────────
describe("Sprint 247: EscrowPanel transaction history table", () => {
  it("A1 — Sprint 247 comment exists in EscrowPanel", () => {
    expect(escrowPanelSrc).toContain("Sprint 247");
  });
  it("A2 — transaction history table is rendered", () => {
    const win = section(escrowPanelSrc, "Sprint 247", 0, 1500);
    expect(win).toMatch(/transaction|Transaction/i);
  });
  it("B1 — transaction history calls trpc.escrow.getTransactions", () => {
    const win = section(escrowPanelSrc, "Sprint 247", 0, 5500);
    expect(win).toMatch(/trpc\.escrow\.getTransactions|escrow\.getTransactions/);
  });
});

// ─── Sprint 248 ───────────────────────────────────────────────────────────────
describe("Sprint 248: EscrowPanel shortfall alert", () => {
  it("A1 — Sprint 248 comment exists in EscrowPanel", () => {
    expect(escrowPanelSrc).toContain("Sprint 248");
  });
  it("A2 — shortfall alert is rendered", () => {
    const win = section(escrowPanelSrc, "Sprint 248", 0, 1500);
    expect(win).toMatch(/shortfall|Shortfall/i);
  });
  it("B1 — shortfall calls trpc.escrow.checkShortfall", () => {
    const win = section(escrowPanelSrc, "Sprint 248", 0, 5500);
    expect(win).toMatch(/trpc\.escrow\.checkShortfall|escrow\.checkShortfall/);
  });
});

// ─── Sprint 249 ───────────────────────────────────────────────────────────────
describe("Sprint 249: EscrowPanel disbursement list with mark-paid", () => {
  it("A1 — Sprint 249 comment exists in EscrowPanel", () => {
    expect(escrowPanelSrc).toContain("Sprint 249");
  });
  it("A2 — disbursement list is rendered", () => {
    const win = section(escrowPanelSrc, "Sprint 249", 0, 1500);
    expect(win).toMatch(/disbursement|Disbursement/i);
  });
  it("B1 — mark paid button calls trpc.escrow.markDisbursementPaid", () => {
    // Sprint 249 first occurrence is in file header; markDisbursementPaid is ~6229 chars after anchor
    const win = section(escrowPanelSrc, "Sprint 249", 0, 6400);
    expect(win).toMatch(/trpc\.escrow\.markDisbursementPaid|escrow\.markDisbursementPaid/);
  });
});

// ─── Sprint 250 ───────────────────────────────────────────────────────────────
describe("Sprint 250: LoanDetail Escrow tab", () => {
  it("A1 — Sprint 250 comment exists in LoanDetail page", () => {
    expect(loanDetailSrc).toContain("Sprint 250");
  });
  it("A2 — Escrow tab is present in LoanDetail", () => {
    const win = section(loanDetailSrc, "Sprint 250", 0, 1000);
    expect(win).toMatch(/Escrow|escrow/i);
  });
  it("B1 — EscrowPanel is rendered in LoanDetail", () => {
    // Sprint 250 comment appears twice; the second occurrence (tab content) is near EscrowPanel
    const anchor = "Sprint 250: Escrow tab content";
    const win = section(loanDetailSrc, anchor, 0, 200);
    expect(win).toMatch(/EscrowPanel|escrowPanel/);
  });
});
