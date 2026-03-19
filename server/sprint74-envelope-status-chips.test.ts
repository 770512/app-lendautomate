/**
 * Sprint 74 — Envelope status filter chips on NativeEnvelopes hub page
 *
 * Acceptance criteria:
 * A — NativeEnvelopes.tsx has a statusFilter state (default "all")
 * B — 5 chips rendered: All, Draft, Pending, Completed, Voided
 * C — Active chip has a distinct active style (ring / bg / border)
 * D — Clicking a chip sets statusFilter and passes it to NativeEnvelopesList
 * E — NativeEnvelopesList accepts a statusFilter prop
 * F — NativeEnvelopesList initialises its internal statusFilter from the prop
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";

const hubSrc = readFileSync(
  "client/src/pages/NativeEnvelopes.tsx",
  "utf-8"
);
const listSrc = readFileSync(
  "client/src/pages/NativeEnvelopesList.tsx",
  "utf-8"
);

function section(src: string, keyword: string, size = 1000) {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + size);
}

// ─── A — statusFilter state ───────────────────────────────────────────────────
describe("A — Hub: statusFilter state", () => {
  it("A1: declares statusFilter state in NativeEnvelopes.tsx", () => {
    expect(hubSrc).toMatch(/statusFilter/);
  });
  it("A2: default value is 'all'", () => {
    const block = section(hubSrc, "statusFilter", 200);
    expect(block).toMatch(/["']all["']/);
  });
  it("A3: uses useState for statusFilter", () => {
    const block = section(hubSrc, "statusFilter", 300);
    expect(block).toMatch(/useState/);
  });
});

// ─── B — 5 chips rendered ─────────────────────────────────────────────────────
describe("B — Hub: 5 status chips", () => {
  it("B1: has an 'All' chip", () => {
    expect(hubSrc).toMatch(/\bAll\b/);
  });
  it("B2: has a 'Draft' chip", () => {
    expect(hubSrc).toMatch(/\bDraft\b/);
  });
  it("B3: has a 'Pending' chip", () => {
    expect(hubSrc).toMatch(/\bPending\b/);
  });
  it("B4: has a 'Completed' chip", () => {
    expect(hubSrc).toMatch(/\bCompleted\b/);
  });
  it("B5: has a 'Voided' chip", () => {
    expect(hubSrc).toMatch(/\bVoided\b/);
  });
});

// ─── C — Active chip style ────────────────────────────────────────────────────
describe("C — Hub: active chip styling", () => {
  it("C1: applies a distinct class when chip is active (ring|border|bg)", () => {
    // The active chip should have a conditional class
    expect(hubSrc).toMatch(/statusFilter\s*===\s*["'][^"']+["']/);
  });
  it("C2: active chip uses a ring, border, or bg accent class", () => {
    expect(hubSrc).toMatch(/ring|border-primary|bg-primary/);
  });
});

// ─── D — Chip onClick sets statusFilter ───────────────────────────────────────
describe("D — Hub: chip onClick", () => {
  it("D1: onClick calls setStatusFilter", () => {
    expect(hubSrc).toMatch(/setStatusFilter/);
  });
  it("D2: passes statusFilter prop to NativeEnvelopesList", () => {
    // Hub passes statusFilter down as a prop
    expect(hubSrc).toMatch(/statusFilter[=\s{]/);
    expect(hubSrc).toMatch(/NativeEnvelopesList/);
  });
});

// ─── E — NativeEnvelopesList accepts statusFilter prop ────────────────────────
describe("E — List: statusFilter prop", () => {
  it("E1: NativeEnvelopesList accepts a statusFilter prop", () => {
    // The component function signature or Props type should include statusFilter
    expect(listSrc).toMatch(/statusFilter/);
  });
  it("E2: prop is typed as string or union of status values", () => {
    const block = section(listSrc, "statusFilter", 300);
    expect(block).toMatch(/string|draft|all/);
  });
});

// ─── F — List initialises from prop ──────────────────────────────────────────
describe("F — List: initialise from prop", () => {
  it("F1: NativeEnvelopesList uses the prop as initial state value", () => {
    // useState(prop) or useState(initialStatusFilter) pattern
    const block = section(listSrc, "statusFilter", 500);
    expect(block).toMatch(/useState.*statusFilter|statusFilter.*useState/s);
  });
  it("F2: NativeEnvelopesList still has its own internal setStatusFilter", () => {
    expect(listSrc).toMatch(/setStatusFilter/);
  });
});
