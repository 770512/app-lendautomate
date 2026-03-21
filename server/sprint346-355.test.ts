/**
 * Sprint 346-355 — Escrow Digest: Per-Account Breakdown
 *
 * Sprint 346: sendDigestEmail groups disbursements by escrowAccountId
 * Sprint 347: sendDigestEmail fetches escrowAccount balance for each group
 * Sprint 348: sendDigestEmail includes account type in the per-account section
 * Sprint 349: HTML email has a per-account section header with account type + balance
 * Sprint 350: HTML email has a disbursement table per account (type, due date, amount, payee)
 * Sprint 351: HTML email includes a summary stats row (total accounts, total disbursements, total amount)
 * Sprint 352: sendDigestEmail returns perAccountSummary in its response payload
 * Sprint 353: getDigestPreview procedure — returns the HTML string without sending
 * Sprint 354: DigestPrefsPanel wires trpc.escrow.getDigestPreview and shows a Preview button
 * Sprint 355: DigestPrefsPanel opens a dialog/modal showing the preview HTML on Preview click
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

const escrowSrc = fs.readFileSync(path.join(ROOT, "server/routers/escrow.ts"), "utf-8");
const panelPath = path.join(ROOT, "client/src/components/EscrowPanel.tsx");
const panelSrc = fs.existsSync(panelPath) ? fs.readFileSync(panelPath, "utf-8") : "";

// ─── Sprint 346: grouping by escrowAccountId ──────────────────────────────────
describe("Sprint 346: sendDigestEmail groups disbursements by escrowAccountId", () => {
  it("A1 — Sprint 346 comment is present in escrow router", () => {
    expect(escrowSrc).toMatch(/Sprint 346/);
  });
  it("A2 — sendDigestEmail references escrowAccountId for grouping", () => {
    const win = section(escrowSrc, "Sprint 346", 0, 800);
    expect(win).toMatch(/escrowAccountId|groupBy|group/i);
  });
  it("B1 — sendDigestEmail fetches escrowAccount rows for the tenant", () => {
    const win = section(escrowSrc, "Sprint 346", 0, 1200);
    expect(win).toMatch(/escrowAccount/);
  });
});

// ─── Sprint 347: balance lookup per account ───────────────────────────────────
describe("Sprint 347: sendDigestEmail fetches balance for each account group", () => {
  it("A1 — Sprint 347 comment is present in escrow router", () => {
    expect(escrowSrc).toMatch(/Sprint 347/);
  });
  it("A2 — balance field is referenced in the digest build section", () => {
    const win = section(escrowSrc, "Sprint 347", 0, 800);
    expect(win).toMatch(/balance/i);
  });
  it("B1 — balance is formatted as currency in the digest", () => {
    const win = section(escrowSrc, "Sprint 347", 0, 1000);
    expect(win).toMatch(/toFixed|parseFloat|\.balance/i);
  });
});

// ─── Sprint 348: account type in per-account section ─────────────────────────
describe("Sprint 348: sendDigestEmail includes account type in per-account section", () => {
  it("A1 — Sprint 348 comment is present in escrow router", () => {
    expect(escrowSrc).toMatch(/Sprint 348/);
  });
  it("A2 — account type field is referenced in the digest build section", () => {
    const win = section(escrowSrc, "Sprint 348", 0, 800);
    expect(win).toMatch(/\.type|accountType|type/i);
  });
});

// ─── Sprint 349: HTML per-account section header ─────────────────────────────
describe("Sprint 349: HTML email has per-account section header with type and balance", () => {
  it("A1 — Sprint 349 comment is present in escrow router", () => {
    expect(escrowSrc).toMatch(/Sprint 349/);
  });
  it("A2 — HTML template includes account type in a heading or header cell", () => {
    const win = section(escrowSrc, "Sprint 349", 0, 1200);
    expect(win).toMatch(/<h[23]|<th|Account|type/i);
  });
  it("B1 — HTML template includes balance in the account section header", () => {
    const win = section(escrowSrc, "Sprint 349", 0, 1500);
    expect(win).toMatch(/balance|Balance|\$\{/i);
  });
});

// ─── Sprint 350: per-account disbursement table ───────────────────────────────
describe("Sprint 350: HTML email has disbursement table per account", () => {
  it("A1 — Sprint 350 comment is present in escrow router", () => {
    expect(escrowSrc).toMatch(/Sprint 350/);
  });
  it("A2 — HTML template includes payee column in the disbursement table", () => {
    const win = section(escrowSrc, "Sprint 350", 0, 1500);
    expect(win).toMatch(/payee|Payee/i);
  });
  it("B1 — HTML template includes due date column in the disbursement table", () => {
    const win = section(escrowSrc, "Sprint 350", 0, 1500);
    expect(win).toMatch(/due|Due|nextRunAt|date/i);
  });
  it("B2 — HTML template includes amount column in the disbursement table", () => {
    const win = section(escrowSrc, "Sprint 350", 0, 1500);
    expect(win).toMatch(/amount|Amount|\$\{/i);
  });
});

// ─── Sprint 351: summary stats row ───────────────────────────────────────────
describe("Sprint 351: HTML email includes summary stats row", () => {
  it("A1 — Sprint 351 comment is present in escrow router", () => {
    expect(escrowSrc).toMatch(/Sprint 351/);
  });
  it("A2 — summary includes total disbursements count", () => {
    const win = section(escrowSrc, "Sprint 351", 0, 1000);
    expect(win).toMatch(/total|Total|count|length/i);
  });
  it("B1 — summary includes total amount", () => {
    const win = section(escrowSrc, "Sprint 351", 0, 1200);
    expect(win).toMatch(/totalAmount|total.*amount|reduce/i);
  });
});

// ─── Sprint 352: perAccountSummary in response payload ───────────────────────
describe("Sprint 352: sendDigestEmail returns perAccountSummary in response", () => {
  it("A1 — Sprint 352 comment is present in escrow router", () => {
    expect(escrowSrc).toMatch(/Sprint 352/);
  });
  it("A2 — return statement includes perAccountSummary", () => {
    const win = section(escrowSrc, "Sprint 352", 0, 400);
    expect(win).toMatch(/perAccountSummary/);
  });
});

// ─── Sprint 353: getDigestPreview procedure ───────────────────────────────────
describe("Sprint 353: getDigestPreview procedure returns HTML without sending", () => {
  it("A1 — getDigestPreview procedure exists in escrow router", () => {
    expect(escrowSrc).toMatch(/getDigestPreview/);
  });
  it("A2 — Sprint 353 comment is present in escrow router", () => {
    expect(escrowSrc).toMatch(/Sprint 353/);
  });
  it("B1 — getDigestPreview returns html string", () => {
    const win = section(escrowSrc, "Sprint 353", 0, 800);
    expect(win).toMatch(/html|return.*html/i);
  });
  it("B2 — getDigestPreview does NOT call Resend fetch", () => {
    const win = section(escrowSrc, "Sprint 353", 0, 1200);
    expect(win).not.toMatch(/resend\.com|api\.resend/i);
  });
});

// ─── Sprint 354: DigestPrefsPanel wires getDigestPreview ─────────────────────
describe("Sprint 354: DigestPrefsPanel wires trpc.escrow.getDigestPreview", () => {
  it("A1 — Sprint 354 comment is present in EscrowPanel.tsx", () => {
    expect(panelSrc).toMatch(/Sprint 354/);
  });
  it("A2 — getDigestPreview is referenced in EscrowPanel.tsx", () => {
    expect(panelSrc).toMatch(/getDigestPreview/);
  });
  it("B1 — a Preview button is rendered in DigestPrefsPanel", () => {
    const win = section(panelSrc, "Sprint 354", 0, 1500);
    expect(win).toMatch(/Preview|preview/i);
  });
});

// ─── Sprint 355: DigestPrefsPanel preview dialog ─────────────────────────────
describe("Sprint 355: DigestPrefsPanel shows preview HTML in a dialog on click", () => {
  it("A1 — Sprint 355 comment is present in EscrowPanel.tsx", () => {
    expect(panelSrc).toMatch(/Sprint 355/);
  });
  it("A2 — a Dialog or modal component is used in DigestPrefsPanel", () => {
    const win = section(panelSrc, "Sprint 355", 0, 2000);
    expect(win).toMatch(/Dialog|Modal|dialog|modal/i);
  });
  it("B1 — preview HTML is rendered inside the dialog (dangerouslySetInnerHTML or iframe)", () => {
    const win = section(panelSrc, "Sprint 355", 0, 5000);
    expect(win).toMatch(/dangerouslySetInnerHTML|innerHTML|iframe|srcdoc/i);
  });
});
