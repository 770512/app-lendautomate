/**
 * Sprint 73 — NativeEnvelopes Hub Page & getEnvelopeStats Procedure
 *
 * Tests:
 *  A — Backend: getEnvelopeStats procedure exists in nativeEsign router
 *  B — Backend: getEnvelopeStats returns total, draft, pending, completed, completionRate
 *  C — Frontend: NativeEnvelopes.tsx file exists
 *  D — Frontend: NativeEnvelopes.tsx imports and calls getEnvelopeStats
 *  E — Frontend: NativeEnvelopes.tsx renders 4 stat cards (Total, Draft, Pending, Completed)
 *  F — Frontend: NativeEnvelopes.tsx has a "New Envelope" CTA button linking to /native-esign/new
 *  G — Frontend: NativeEnvelopes.tsx renders completionRate as a percentage
 *  H — App.tsx: /native-esign route uses NativeEnvelopes (the hub page)
 */
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "fs";
import path from "path";

const ROUTER_PATH = path.resolve(__dirname, "./routers/nativeEsign.ts");
const HUB_PATH = path.resolve(__dirname, "../client/src/pages/NativeEnvelopes.tsx");
const APP_PATH = path.resolve(__dirname, "../client/src/App.tsx");

let router: string;
let hub: string;
let app: string;

beforeAll(() => {
  router = readFileSync(ROUTER_PATH, "utf-8");
  hub = readFileSync(HUB_PATH, "utf-8");
  app = readFileSync(APP_PATH, "utf-8");
});

// ─── Helper ───────────────────────────────────────────────────────────────────
function section(src: string, keyword: string, size = 1000): string {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + size);
}

// ─── A: getEnvelopeStats procedure ───────────────────────────────────────────
describe("A — Backend: getEnvelopeStats procedure", () => {
  it("A1: getEnvelopeStats key exists in nativeEsign router", () => {
    expect(router).toContain("getEnvelopeStats");
  });

  it("A2: getEnvelopeStats is a protectedProcedure query", () => {
    const block = section(router, "getEnvelopeStats", 200);
    expect(block).toMatch(/protectedProcedure/);
  });
});

// ─── B: getEnvelopeStats return shape ────────────────────────────────────────
describe("B — Backend: getEnvelopeStats return shape", () => {
  it("B1: returns total count", () => {
    const block = section(router, "getEnvelopeStats", 2000);
    expect(block).toContain("total");
  });

  it("B2: returns draft count", () => {
    const block = section(router, "getEnvelopeStats", 2000);
    expect(block).toContain("draft");
  });

  it("B3: returns pending count (sent + in_progress)", () => {
    const block = section(router, "getEnvelopeStats", 2000);
    expect(block).toMatch(/pending|in_progress|sent/);
  });

  it("B4: returns completed count", () => {
    const block = section(router, "getEnvelopeStats", 2000);
    expect(block).toContain("completed");
  });

  it("B5: returns completionRate", () => {
    const block = section(router, "getEnvelopeStats", 2000);
    expect(block).toContain("completionRate");
  });
});

// ─── C: NativeEnvelopes.tsx file exists ──────────────────────────────────────
describe("C — Frontend: NativeEnvelopes.tsx file", () => {
  it("C1: NativeEnvelopes.tsx file exists", () => {
    expect(() => readFileSync(HUB_PATH, "utf-8")).not.toThrow();
  });

  it("C2: exports a default React component", () => {
    expect(hub).toMatch(/export default function NativeEnvelopes/);
  });
});

// ─── D: getEnvelopeStats integration ─────────────────────────────────────────
describe("D — Frontend: getEnvelopeStats integration", () => {
  it("D1: imports trpc", () => {
    expect(hub).toContain("trpc");
  });

  it("D2: calls getEnvelopeStats via trpc", () => {
    expect(hub).toContain("getEnvelopeStats");
  });

  it("D3: uses useQuery to fetch stats", () => {
    const block = section(hub, "getEnvelopeStats", 200);
    expect(block).toMatch(/useQuery/);
  });
});

// ─── E: Stat cards ────────────────────────────────────────────────────────────
describe("E — Frontend: 4 stat cards", () => {
  it("E1: renders Total Envelopes stat card", () => {
    expect(hub).toMatch(/Total/i);
  });

  it("E2: renders Draft stat card", () => {
    expect(hub).toMatch(/Draft/i);
  });

  it("E3: renders Pending stat card", () => {
    expect(hub).toMatch(/Pending/i);
  });

  it("E4: renders Completed stat card", () => {
    expect(hub).toMatch(/Completed/i);
  });
});

// ─── F: New Envelope CTA ──────────────────────────────────────────────────────
describe("F — Frontend: New Envelope CTA", () => {
  it("F1: has a link or button to /native-esign/new", () => {
    expect(hub).toContain("/native-esign/new");
  });

  it("F2: CTA text contains 'New Envelope' or 'Create'", () => {
    expect(hub).toMatch(/New Envelope|Create Envelope|New envelope/i);
  });
});

// ─── G: Completion rate display ───────────────────────────────────────────────
describe("G — Frontend: completionRate display", () => {
  it("G1: displays completionRate as percentage", () => {
    expect(hub).toMatch(/completionRate|completion.*rate|%/i);
  });

  it("G2: shows % symbol or toFixed for rate", () => {
    expect(hub).toMatch(/%|toFixed|Math\.round/);
  });
});

// ─── H: App.tsx route ─────────────────────────────────────────────────────────
describe("H — App.tsx: /native-esign route", () => {
  it("H1: App.tsx imports NativeEnvelopes (the hub page)", () => {
    expect(app).toContain("NativeEnvelopes");
  });

  it("H2: /native-esign route uses NativeEnvelopes component", () => {
    const block = section(app, "/native-esign\"", 300);
    expect(block).toContain("NativeEnvelopes");
  });
});
