/**
 * Sprint 376-385: Escrow Digest Resend Delivery Receipt Tracking
 *
 * Sprint 376: Add escrowDigestLog schema table to track each digest send attempt.
 * Sprint 377: escrowDigestLog has columns: id, tenantId, sentAt, resendMessageId, status, errorMessage.
 * Sprint 378: sendDigestEmail procedure inserts a row into escrowDigestLog after each send attempt.
 * Sprint 379: When Resend returns a message ID, store it in resendMessageId column.
 * Sprint 380: Add listDigestLogs tRPC procedure — returns last 20 log rows for the tenant.
 * Sprint 381: Add Sprint 381 comment to DigestPrefsPanel documenting delivery log section.
 * Sprint 382: DigestPrefsPanel fetches digest logs via trpc.escrow.listDigestLogs.
 * Sprint 383: DigestPrefsPanel renders a "Delivery History" table showing sentAt, status, resendMessageId.
 * Sprint 384: Status column shows a Badge — green for "sent", red for "failed".
 * Sprint 385: DigestPrefsPanel shows "No delivery history yet." when log is empty.
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const schemaPath = path.resolve(__dirname, "../drizzle/schema.ts");
const escrowRouterPath = path.resolve(__dirname, "../server/routers/escrow.ts");
const escrowPanelPath = path.resolve(
  __dirname,
  "../client/src/components/EscrowPanel.tsx"
);

/** Extract a window of text around the first (or nth) occurrence of `anchor`. */
function section(
  src: string,
  anchor: string,
  before = 0,
  after = 800,
  occurrence = 1
): string {
  let idx = -1;
  let found = 0;
  let searchFrom = 0;
  while (found < occurrence) {
    idx = src.indexOf(anchor, searchFrom);
    if (idx === -1) return "";
    found++;
    searchFrom = idx + 1;
  }
  return src.slice(Math.max(0, idx - before), idx + after);
}

// ─── Sprint 376 ───────────────────────────────────────────────────────────────
describe("Sprint 376 — escrowDigestLog schema table", () => {
  it("A1 — Sprint 376 comment exists in schema", () => {
    const src = fs.existsSync(schemaPath)
      ? fs.readFileSync(schemaPath, "utf-8")
      : "";
    expect(src).toContain("Sprint 376");
  });
  it("B1 — escrowDigestLog table is defined in schema", () => {
    const src = fs.existsSync(schemaPath)
      ? fs.readFileSync(schemaPath, "utf-8")
      : "";
    expect(src).toMatch(/escrowDigestLog/);
  });
  it("B2 — escrowDigestLog uses mysqlTable", () => {
    const src = fs.existsSync(schemaPath)
      ? fs.readFileSync(schemaPath, "utf-8")
      : "";
    // window extended to 500 to account for Sprint 386 comment lines added above mysqlTable
    const win = section(src, "escrowDigestLog", 0, 500);
    expect(win).toMatch(/mysqlTable/);
  });
});

// ─── Sprint 377 ───────────────────────────────────────────────────────────────
describe("Sprint 377 — escrowDigestLog columns", () => {
  it("A1 — Sprint 377 comment exists in schema", () => {
    const src = fs.existsSync(schemaPath)
      ? fs.readFileSync(schemaPath, "utf-8")
      : "";
    expect(src).toContain("Sprint 377");
  });
  it("B1 — table has tenantId column", () => {
    const src = fs.existsSync(schemaPath)
      ? fs.readFileSync(schemaPath, "utf-8")
      : "";
    const win = section(src, "escrowDigestLog", 0, 600);
    expect(win).toMatch(/tenantId/);
  });
  it("B2 — table has sentAt column", () => {
    const src = fs.existsSync(schemaPath)
      ? fs.readFileSync(schemaPath, "utf-8")
      : "";
    const win = section(src, "escrowDigestLog", 0, 600);
    expect(win).toMatch(/sentAt/);
  });
  it("B3 — table has resendMessageId column", () => {
    const src = fs.existsSync(schemaPath)
      ? fs.readFileSync(schemaPath, "utf-8")
      : "";
    const win = section(src, "escrowDigestLog", 0, 600);
    expect(win).toMatch(/resendMessageId/);
  });
  it("B4 — table has status column", () => {
    const src = fs.existsSync(schemaPath)
      ? fs.readFileSync(schemaPath, "utf-8")
      : "";
    const win = section(src, "escrowDigestLog", 0, 600);
    expect(win).toMatch(/status/);
  });
  it("B5 — table has errorMessage column", () => {
    const src = fs.existsSync(schemaPath)
      ? fs.readFileSync(schemaPath, "utf-8")
      : "";
    const win = section(src, "escrowDigestLog", 0, 600);
    expect(win).toMatch(/errorMessage/);
  });
});

// ─── Sprint 378 ───────────────────────────────────────────────────────────────
describe("Sprint 378 — sendDigestEmail inserts into escrowDigestLog", () => {
  it("A1 — Sprint 378 comment exists in escrow router", () => {
    const src = fs.existsSync(escrowRouterPath)
      ? fs.readFileSync(escrowRouterPath, "utf-8")
      : "";
    expect(src).toContain("Sprint 378");
  });
  it("B1 — sendDigestEmail procedure inserts into escrowDigestLog", () => {
    const src = fs.existsSync(escrowRouterPath)
      ? fs.readFileSync(escrowRouterPath, "utf-8")
      : "";
    const win = section(src, "sendDigestEmail", 0, 4000);
    expect(win).toMatch(/insert.*escrowDigestLog|escrowDigestLog.*insert/);
  });
  it("B2 — escrowDigestLog is imported in escrow router", () => {
    const src = fs.existsSync(escrowRouterPath)
      ? fs.readFileSync(escrowRouterPath, "utf-8")
      : "";
    expect(src).toMatch(/escrowDigestLog/);
  });
});

// ─── Sprint 379 ───────────────────────────────────────────────────────────────
describe("Sprint 379 — Resend message ID stored in log", () => {
  it("A1 — Sprint 379 comment exists in escrow router", () => {
    const src = fs.existsSync(escrowRouterPath)
      ? fs.readFileSync(escrowRouterPath, "utf-8")
      : "";
    expect(src).toContain("Sprint 379");
  });
  it("B1 — sendDigestEmail captures resend response id", () => {
    const src = fs.existsSync(escrowRouterPath)
      ? fs.readFileSync(escrowRouterPath, "utf-8")
      : "";
    const win = section(src, "Sprint 379", 0, 800);
    expect(win).toMatch(/resendMessageId|resend.*id|\.id/i);
  });
  it("B2 — resendMessageId is stored in the log insert", () => {
    const src = fs.existsSync(escrowRouterPath)
      ? fs.readFileSync(escrowRouterPath, "utf-8")
      : "";
    // Use occurrence=2 to find the insert statement (not the import)
    const win = section(src, "escrowDigestLog", 0, 600, 2);
    expect(win).toMatch(/resendMessageId/);
  });
});

// ─── Sprint 380 ───────────────────────────────────────────────────────────────
describe("Sprint 380 — listDigestLogs tRPC procedure", () => {
  it("A1 — Sprint 380 comment exists in escrow router", () => {
    const src = fs.existsSync(escrowRouterPath)
      ? fs.readFileSync(escrowRouterPath, "utf-8")
      : "";
    expect(src).toContain("Sprint 380");
  });
  it("B1 — listDigestLogs procedure is defined", () => {
    const src = fs.existsSync(escrowRouterPath)
      ? fs.readFileSync(escrowRouterPath, "utf-8")
      : "";
    expect(src).toMatch(/listDigestLogs/);
  });
  it("B2 — listDigestLogs queries escrowDigestLog table", () => {
    const src = fs.existsSync(escrowRouterPath)
      ? fs.readFileSync(escrowRouterPath, "utf-8")
      : "";
    const win = section(src, "listDigestLogs", 0, 600);
    expect(win).toMatch(/escrowDigestLog/);
  });
  it("B3 — listDigestLogs limits results to 20", () => {
    const src = fs.existsSync(escrowRouterPath)
      ? fs.readFileSync(escrowRouterPath, "utf-8")
      : "";
    const win = section(src, "listDigestLogs", 0, 600);
    expect(win).toMatch(/limit\s*\(\s*20\s*\)|\.limit\(20\)/);
  });
});

// ─── Sprint 381 ───────────────────────────────────────────────────────────────
describe("Sprint 381 — DigestPrefsPanel delivery log section comment", () => {
  it("A1 — Sprint 381 comment exists in EscrowPanel", () => {
    const src = fs.existsSync(escrowPanelPath)
      ? fs.readFileSync(escrowPanelPath, "utf-8")
      : "";
    expect(src).toContain("Sprint 381");
  });
  it("B1 — Sprint 381 comment mentions delivery log or history", () => {
    const src = fs.existsSync(escrowPanelPath)
      ? fs.readFileSync(escrowPanelPath, "utf-8")
      : "";
    const win = section(src, "Sprint 381", 0, 300);
    expect(win).toMatch(/delivery|Delivery|history|History|log|Log/i);
  });
});

// ─── Sprint 382 ───────────────────────────────────────────────────────────────
describe("Sprint 382 — DigestPrefsPanel fetches digest logs", () => {
  it("A1 — Sprint 382 comment exists in EscrowPanel", () => {
    const src = fs.existsSync(escrowPanelPath)
      ? fs.readFileSync(escrowPanelPath, "utf-8")
      : "";
    expect(src).toContain("Sprint 382");
  });
  it("B1 — DigestPrefsPanel calls trpc.escrow.listDigestLogs", () => {
    const src = fs.existsSync(escrowPanelPath)
      ? fs.readFileSync(escrowPanelPath, "utf-8")
      : "";
    expect(src).toMatch(/listDigestLogs/);
  });
  it("B2 — listDigestLogs is called inside DigestPrefsPanel", () => {
    const src = fs.existsSync(escrowPanelPath)
      ? fs.readFileSync(escrowPanelPath, "utf-8")
      : "";
    // Use 'function DigestPrefsPanel' as anchor to find the function body
    const win = section(src, "function DigestPrefsPanel", 0, 2000);
    expect(win).toMatch(/listDigestLogs/);
  });
});

// ─── Sprint 383 ───────────────────────────────────────────────────────────────
describe("Sprint 383 — DigestPrefsPanel renders Delivery History table", () => {
  it("A1 — Sprint 383 comment exists in EscrowPanel", () => {
    const src = fs.existsSync(escrowPanelPath)
      ? fs.readFileSync(escrowPanelPath, "utf-8")
      : "";
    expect(src).toContain("Sprint 383");
  });
  it("B1 — Delivery History heading is present", () => {
    const src = fs.existsSync(escrowPanelPath)
      ? fs.readFileSync(escrowPanelPath, "utf-8")
      : "";
    expect(src).toMatch(/Delivery History|delivery history/i);
  });
  it("B2 — table renders sentAt column", () => {
    const src = fs.existsSync(escrowPanelPath)
      ? fs.readFileSync(escrowPanelPath, "utf-8")
      : "";
    // Use occurrence=2 to find the JSX comment (not the function header comment)
    const win = section(src, "Delivery History", 0, 1000, 2);
    expect(win).toMatch(/sentAt|Sent At|sent_at/i);
  });
  it("B3 — table renders resendMessageId column", () => {
    const src = fs.existsSync(escrowPanelPath)
      ? fs.readFileSync(escrowPanelPath, "utf-8")
      : "";
    // Use occurrence=2 to find the JSX comment (not the function header comment)
    const win = section(src, "Delivery History", 0, 1000, 2);
    expect(win).toMatch(/resendMessageId|Message ID|message_id/i);
  });
});

// ─── Sprint 384 ───────────────────────────────────────────────────────────────
describe("Sprint 384 — Status Badge in Delivery History", () => {
  it("A1 — Sprint 384 comment exists in EscrowPanel", () => {
    const src = fs.existsSync(escrowPanelPath)
      ? fs.readFileSync(escrowPanelPath, "utf-8")
      : "";
    expect(src).toContain("Sprint 384");
  });
  it("B1 — Badge component is used in the delivery history section", () => {
    const src = fs.existsSync(escrowPanelPath)
      ? fs.readFileSync(escrowPanelPath, "utf-8")
      : "";
    // window extended to 2000 to account for Sprint 394/395 Confirmed column added before the Badge
    const win = section(src, "Delivery History", 0, 2000, 2);
    expect(win).toMatch(/<Badge/);
  });
  it("B2 — Badge uses destructive variant for failed status", () => {
    const src = fs.existsSync(escrowPanelPath)
      ? fs.readFileSync(escrowPanelPath, "utf-8")
      : "";
    // window extended to 2000 to account for Sprint 394/395 Confirmed column added before the Badge
    const win = section(src, "Delivery History", 0, 2000, 2);
    expect(win).toMatch(/destructive/);
  });
});

// ─── Sprint 385 ───────────────────────────────────────────────────────────────
describe("Sprint 385 — Empty state for Delivery History", () => {
  it("A1 — Sprint 385 comment exists in EscrowPanel", () => {
    const src = fs.existsSync(escrowPanelPath)
      ? fs.readFileSync(escrowPanelPath, "utf-8")
      : "";
    expect(src).toContain("Sprint 385");
  });
  it("B1 — empty state message is present", () => {
    const src = fs.existsSync(escrowPanelPath)
      ? fs.readFileSync(escrowPanelPath, "utf-8")
      : "";
    expect(src).toMatch(/No delivery history yet|no delivery history/i);
  });
  it("B2 — empty state is inside DigestPrefsPanel", () => {
    const src = fs.existsSync(escrowPanelPath)
      ? fs.readFileSync(escrowPanelPath, "utf-8")
      : "";
    // Use 'function DigestPrefsPanel' as anchor to find the function body
    const win = section(src, "function DigestPrefsPanel", 0, 6000);
    expect(win).toMatch(/No delivery history yet/i);
  });
});
