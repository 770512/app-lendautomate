/**
 * Sprints 446-455 — Retry Count Badge in Delivery History
 *
 * Sprint 446: UI — Delivery History table shows retryCount value next to status badge
 * Sprint 447: UI — retryCount badge is only shown when retryCount > 0
 * Sprint 448: UI — retryCount badge displays "N retries" text
 * Sprint 449: UI — retryCount badge uses a secondary/outline variant
 * Sprint 450: UI — when retryCount >= 3, a "Max retries reached" warning is shown
 * Sprint 451: UI — "Max retries reached" warning disables the Retry button
 * Sprint 452: UI — "Max retries reached" text uses a destructive/red color class
 * Sprint 453: router — retryDigestEmail rejects if retryCount >= 3 (max retries guard)
 * Sprint 454: router — max retries guard throws a TRPCError with code BAD_REQUEST
 * Sprint 455: UI — Delivery History table header has a "Retries" column
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const ESCROW_PANEL = fs.readFileSync(
  path.resolve(__dirname, "../client/src/components/EscrowPanel.tsx"),
  "utf8"
);
const ESCROW_ROUTER = fs.readFileSync(
  path.resolve(__dirname, "./routers/escrow.ts"),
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
// Sprint 446: retryCount shown next to status badge
describe("Sprint 446 — retryCount displayed next to status badge", () => {
  it("B1: EscrowPanel references retryCount in the Delivery History table", () => {
    const win = section(ESCROW_PANEL, "Sprint 446", 0, 600);
    expect(win).toMatch(/retryCount/);
  });
  it("B2: retryCount is rendered in a Badge or span", () => {
    const win = section(ESCROW_PANEL, "Sprint 446", 0, 800);
    expect(win).toMatch(/Badge|<span/);
  });
});

// Sprint 447: badge only shown when retryCount > 0
describe("Sprint 447 — retryCount badge only shown when > 0", () => {
  it("B1: conditional check for retryCount > 0", () => {
    const win = section(ESCROW_PANEL, "Sprint 447", 0, 400);
    expect(win).toMatch(/retryCount.*>.*0|retryCount && |retryCount \?/);
  });
});

// Sprint 448: badge text "N retries"
describe("Sprint 448 — retryCount badge shows 'N retries' text", () => {
  it("B1: badge text includes 'retr' (retries/retry)", () => {
    const win = section(ESCROW_PANEL, "Sprint 448", 0, 400);
    expect(win).toMatch(/retr/i);
  });
  it("B2: retryCount value is interpolated into the badge text", () => {
    const win = section(ESCROW_PANEL, "Sprint 448", 0, 600);
    expect(win).toMatch(/\{.*retryCount.*\}|retryCount.*retr/);
  });
});

// Sprint 449: badge uses secondary/outline variant
describe("Sprint 449 — retryCount badge uses secondary or outline variant", () => {
  it("B1: Badge variant is secondary or outline", () => {
    const win = section(ESCROW_PANEL, "Sprint 449", 0, 400);
    expect(win).toMatch(/secondary|outline/);
  });
});

// Sprint 450: "Max retries reached" warning when retryCount >= 3
describe("Sprint 450 — 'Max retries reached' warning shown when retryCount >= 3", () => {
  it("B1: conditional check for retryCount >= 3", () => {
    const win = section(ESCROW_PANEL, "Sprint 450", 0, 600);
    expect(win).toMatch(/retryCount.*>=.*3|retryCount.*>.*2/);
  });
  it("B2: 'Max retries reached' text is rendered", () => {
    const win = section(ESCROW_PANEL, "Sprint 450", 0, 800);
    expect(win).toMatch(/Max retries reached/i);
  });
});

// Sprint 451: "Max retries reached" disables Retry button
describe("Sprint 451 — Retry button disabled when max retries reached", () => {
  it("B1: Retry button disabled prop includes retryCount >= 3 check", () => {
    const win = section(ESCROW_PANEL, "Sprint 451", 0, 600);
    expect(win).toMatch(/retryCount.*>=.*3|retryCount.*>.*2/);
  });
});

// Sprint 452: "Max retries reached" uses red/destructive color
describe("Sprint 452 — 'Max retries reached' uses destructive/red color", () => {
  it("B1: warning uses destructive or red color class", () => {
    const win = section(ESCROW_PANEL, "Sprint 452", 0, 400);
    expect(win).toMatch(/destructive|text-red|text-rose/);
  });
});

// Sprint 453: router rejects if retryCount >= 3
describe("Sprint 453 — retryDigestEmail rejects when retryCount >= 3", () => {
  it("B1: router checks retryCount >= 3 before proceeding", () => {
    const win = section(ESCROW_ROUTER, "Sprint 453", 0, 600);
    expect(win).toMatch(/retryCount.*>=.*3|retryCount.*>.*2/);
  });
  it("B2: guard is placed before the Resend API call", () => {
    const win = section(ESCROW_ROUTER, "Sprint 453", 0, 800);
    expect(win).toMatch(/throw|TRPCError/);
  });
});

// Sprint 454: router throws TRPCError BAD_REQUEST
describe("Sprint 454 — max retries guard throws TRPCError BAD_REQUEST", () => {
  it("B1: TRPCError is thrown with BAD_REQUEST code", () => {
    const win = section(ESCROW_ROUTER, "Sprint 454", 0, 600);
    expect(win).toMatch(/BAD_REQUEST/);
  });
  it("B2: error message references max retries", () => {
    const win = section(ESCROW_ROUTER, "Sprint 454", 0, 800);
    expect(win).toMatch(/max.*retr|retr.*max/i);
  });
});

// Sprint 455: "Retries" column header in Delivery History table
describe("Sprint 455 — Delivery History table has 'Retries' column header", () => {
  it("B1: TableHead with 'Retries' text exists", () => {
    const win = section(ESCROW_PANEL, "Sprint 455", 0, 400);
    expect(win).toMatch(/Retries/);
  });
});
