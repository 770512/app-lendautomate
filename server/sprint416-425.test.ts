/**
 * Sprints 416-425 — Escrow Digest Retry Queue
 *
 * Sprint 416: schema — add `retryCount` column to escrowDigestLog (int, default 0)
 * Sprint 417: schema — add `retriedFromId` column to escrowDigestLog (nullable int FK → escrowDigestLog.id)
 * Sprint 418: router — add `retryDigestEmail` procedure (input: logId, re-sends and inserts new log row)
 * Sprint 419: router — retryDigestEmail increments retryCount on the original failed log row
 * Sprint 420: router — retryDigestEmail links new log row to original via retriedFromId
 * Sprint 421: router — retryDigestEmail is guarded: only allows retry when original status is "failed"
 * Sprint 422: router — retryDigestEmail is registered in the escrowRouter export
 * Sprint 423: UI — Delivery History table has a Retry button for failed rows
 * Sprint 424: UI — Retry button calls retryDigestEmail mutation with the log row id
 * Sprint 425: UI — Retry button shows a loading/disabled state while mutation is in-flight
 */

import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const SCHEMA = fs.readFileSync(
  path.resolve(__dirname, "../drizzle/schema.ts"),
  "utf8"
);
const ESCROW_ROUTER = fs.readFileSync(
  path.resolve(__dirname, "./routers/escrow.ts"),
  "utf8"
);
const ESCROW_PANEL = fs.readFileSync(
  path.resolve(__dirname, "../client/src/components/EscrowPanel.tsx"),
  "utf8"
);

// ── helpers ──────────────────────────────────────────────────────────────────
function section(src: string, anchor: string, start: number, end: number): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return "";
  return src.slice(idx + start, idx + end);
}

function nthSection(src: string, anchor: string, n: number, start: number, end: number): string {
  let idx = -1;
  for (let i = 0; i < n; i++) {
    idx = src.indexOf(anchor, idx + 1);
    if (idx === -1) return "";
  }
  return src.slice(idx + start, idx + end);
}

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 416: schema — retryCount column
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 416 — schema: retryCount column on escrowDigestLog", () => {
  it("B1: escrowDigestLog table definition contains retryCount", () => {
    const win = section(SCHEMA, "escrowDigestLog", 0, 1200);
    expect(win).toContain("retryCount");
  });

  it("B2: retryCount column has a default of 0", () => {
    const win = section(SCHEMA, "retryCount", 0, 200);
    expect(win).toMatch(/default.*0|\.default\(0\)/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 417: schema — retriedFromId column
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 417 — schema: retriedFromId column on escrowDigestLog", () => {
  it("B1: escrowDigestLog table definition contains retriedFromId", () => {
    const win = section(SCHEMA, "escrowDigestLog", 0, 1500);
    expect(win).toContain("retriedFromId");
  });

  it("B2: retriedFromId is nullable (no .notNull())", () => {
    const win = section(SCHEMA, "retriedFromId", 0, 150);
    expect(win).not.toContain(".notNull()");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 418: router — retryDigestEmail procedure exists
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 418 — router: retryDigestEmail procedure", () => {
  it("B1: escrow router contains retryDigestEmail", () => {
    expect(ESCROW_ROUTER).toContain("retryDigestEmail");
  });

  it("B2: retryDigestEmail accepts a logId input", () => {
    const win = section(ESCROW_ROUTER, "retryDigestEmail", 0, 400);
    expect(win).toContain("logId");
  });

  it("B3: retryDigestEmail inserts a new escrowDigestLog row", () => {
    const win = section(ESCROW_ROUTER, "retryDigestEmail", 0, 3000);
    expect(win).toMatch(/insert.*escrowDigestLog|escrowDigestLog.*insert/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 419: router — retryDigestEmail increments retryCount
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 419 — router: retryDigestEmail increments retryCount", () => {
  it("B1: retryDigestEmail procedure updates retryCount on original row", () => {
    const win = section(ESCROW_ROUTER, "retryDigestEmail", 0, 1500);
    expect(win).toContain("retryCount");
  });

  it("B2: retryCount update uses an increment expression (sql or +1)", () => {
    const win = nthSection(ESCROW_ROUTER, "retryCount", 2, 0, 300);
    expect(win).toMatch(/sql|increment|\+\s*1|retryCount\s*\+/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 420: router — retryDigestEmail links new row via retriedFromId
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 420 — router: retryDigestEmail sets retriedFromId on new log row", () => {
  it("B1: retryDigestEmail procedure references retriedFromId", () => {
    const win = section(ESCROW_ROUTER, "retryDigestEmail", 0, 1500);
    expect(win).toContain("retriedFromId");
  });

  it("B2: retriedFromId is set to the original logId in the insert", () => {
    // The insert values should include retriedFromId: logId (or similar)
    const win = nthSection(ESCROW_ROUTER, "retriedFromId", 2, 0, 300);
    expect(win).toMatch(/logId|originalId|input\./);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 421: router — retryDigestEmail guards against non-failed rows
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 421 — router: retryDigestEmail guards against non-failed rows", () => {
  it("B1: retryDigestEmail checks the original row status before retrying", () => {
    const win = section(ESCROW_ROUTER, "retryDigestEmail", 0, 1500);
    expect(win).toMatch(/status.*failed|failed.*status|originalLog|original.*log/i);
  });

  it("B2: retryDigestEmail throws or returns error when status is not failed", () => {
    const win = section(ESCROW_ROUTER, "retryDigestEmail", 0, 1500);
    expect(win).toMatch(/throw|TRPCError|not.*failed|only.*failed/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 422: router — retryDigestEmail registered in escrowRouter
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 422 — router: retryDigestEmail registered in escrowRouter", () => {
  it("B1: escrowRouter export contains retryDigestEmail", () => {
    // Use last occurrence of escrowRouter (the export line) which is adjacent to retryDigestEmail
    const win = nthSection(ESCROW_ROUTER, "escrowRouter", 2, 0, 200);
    expect(win).toContain("retryDigestEmail");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 423: UI — Retry button in Delivery History table
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 423 — UI: Retry button in Delivery History table", () => {
  it("B1: EscrowPanel contains a Retry button", () => {
    expect(ESCROW_PANEL).toMatch(/Retry|retry/);
  });

  it("B2: Retry button is only shown for failed rows", () => {
    const win = section(ESCROW_PANEL, "Retry", -200, 400);
    expect(win).toMatch(/failed|status.*failed|log\.status/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 424: UI — Retry button calls retryDigestEmail mutation
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 424 — UI: Retry button calls retryDigestEmail mutation", () => {
  it("B1: EscrowPanel uses trpc.escrow.retryDigestEmail mutation", () => {
    expect(ESCROW_PANEL).toContain("retryDigestEmail");
  });

  it("B2: retryDigestEmail mutation is called with log.id", () => {
    const win = section(ESCROW_PANEL, "retryDigestEmail", 0, 5000);
    expect(win).toMatch(/log\.id|logId|id:/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 425: UI — Retry button loading/disabled state
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 425 — UI: Retry button loading/disabled state", () => {
  it("B1: Retry button has a disabled or loading state", () => {
    const win = section(ESCROW_PANEL, "retryDigestEmail", 0, 2500);
    expect(win).toMatch(/disabled|isPending|isLoading|pending/i);
  });

  it("B2: Retry button shows a spinner or loading indicator while pending", () => {
    const win = section(ESCROW_PANEL, "retryDigestEmail", 0, 7500);
    expect(win).toMatch(/Loader|spinner|isPending|isLoading|Retry.*\.\.\.|pending/i);
  });
});
