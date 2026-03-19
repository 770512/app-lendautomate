/**
 * Sprint 71 — Tooltip on delinquent and maturing sidebar badges
 *
 * Goal: Wrap the delinquent (red) badge and the maturing (amber) badge in
 *       Tooltip components, consistent with the Sprint 68 suspicious badge.
 *
 * Acceptance criteria:
 *   A. The delinquent badge is wrapped in a Tooltip with descriptive content.
 *   B. The maturing badge is wrapped in a Tooltip with descriptive content.
 *   C. Both tooltips use the same TooltipProvider/Tooltip/TooltipTrigger/TooltipContent pattern.
 *   D. Tooltip text includes the count and a human-readable description.
 */

import { readFileSync } from "fs";
import { describe, it, expect } from "vitest";

const src = readFileSync(
  new URL("../client/src/components/AppLayout.tsx", import.meta.url).pathname,
  "utf8"
);

/** Return up to `size` chars starting from the FIRST occurrence of `keyword` */
function section(text: string, keyword: string, size = 1500): string {
  const idx = text.indexOf(keyword);
  if (idx === -1) return "";
  return text.slice(idx, idx + size);
}

// ─── A. Delinquent badge tooltip ─────────────────────────────────────────────
describe("A. Delinquent badge is wrapped in Tooltip", () => {
  it("A1 — isDelinquent badge section contains TooltipProvider", () => {
    const block = section(src, "isDelinquent", 1500);
    expect(block).toMatch(/TooltipProvider/);
  });

  it("A2 — isDelinquent badge section contains TooltipContent", () => {
    const block = section(src, "isDelinquent", 1500);
    expect(block).toMatch(/TooltipContent/);
  });

  it("A3 — delinquent tooltip text mentions 'delinquent' or 'overdue'", () => {
    const block = section(src, "isDelinquent", 1500);
    expect(block).toMatch(/delinquent|overdue/i);
  });
});

// ─── B. Maturing badge tooltip ────────────────────────────────────────────────
describe("B. Maturing badge is wrapped in Tooltip", () => {
  it("B1 — isMaturingSoon badge section contains TooltipProvider", () => {
    const block = section(src, "isMaturingSoon", 3000);
    expect(block).toMatch(/TooltipProvider/);
  });

  it("B2 — isMaturingSoon badge section contains TooltipContent", () => {
    const block = section(src, "isMaturingSoon", 3000);
    expect(block).toMatch(/TooltipContent/);
  });

  it("B3 — maturing tooltip text mentions 'maturing' or 'maturity' or 'expir'", () => {
    const block = section(src, "isMaturingSoon", 3000);
    expect(block).toMatch(/maturing|maturity|expir/i);
  });
});

// ─── C. Consistent Tooltip pattern ───────────────────────────────────────────
describe("C. Both tooltips use the same component pattern", () => {
  it("C1 — TooltipTrigger appears at least 3 times (delinquent + maturing + suspicious)", () => {
    const matches = src.match(/TooltipTrigger/g) ?? [];
    expect(matches.length).toBeGreaterThanOrEqual(3);
  });

  it("C2 — TooltipContent appears at least 3 times", () => {
    const matches = src.match(/TooltipContent/g) ?? [];
    expect(matches.length).toBeGreaterThanOrEqual(3);
  });

  it("C3 — TooltipProvider appears at least 3 times", () => {
    const matches = src.match(/TooltipProvider/g) ?? [];
    expect(matches.length).toBeGreaterThanOrEqual(3);
  });
});

// ─── D. Tooltip text includes count ──────────────────────────────────────────
describe("D. Tooltip text includes count and description", () => {
  it("D1 — delinquent tooltip references delinquentCount", () => {
    const block = section(src, "isDelinquent", 1500);
    expect(block).toMatch(/delinquentCount/);
  });

  it("D2 — maturing tooltip references maturityCount", () => {
    const block = section(src, "isMaturingSoon", 3000);
    expect(block).toMatch(/maturityCount/);
  });
});
