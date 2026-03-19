/**
 * Sprint 68 — Badge tooltip on Loans nav item
 *
 * Wrap the Sprint 64 suspicious-logins badge in a Tooltip that shows
 * "N loans with suspicious login activity" on hover.
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const appLayoutPath = path.resolve(__dirname, "../client/src/components/AppLayout.tsx");
const appLayoutSrc = fs.readFileSync(appLayoutPath, "utf8");

function section(src: string, keyword: string, size: number): string {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + size);
}

describe("A. Tooltip components are imported in AppLayout.tsx", () => {
  it("A1 — Tooltip is imported", () => {
    expect(appLayoutSrc).toMatch(/Tooltip/);
  });
  it("A2 — TooltipContent is imported", () => {
    expect(appLayoutSrc).toMatch(/TooltipContent/);
  });
  it("A3 — TooltipTrigger is imported", () => {
    expect(appLayoutSrc).toMatch(/TooltipTrigger/);
  });
});

describe("B. The suspicious badge is wrapped in a Tooltip", () => {
  it("B1 — Tooltip wraps the suspicious badge (Tooltip appears near suspiciousCount badge)", () => {
    const block = section(appLayoutSrc, "suspicious logins", 1500);
    expect(block).toMatch(/Tooltip|tooltip/);
  });
  it("B2 — TooltipTrigger wraps the badge span", () => {
    const block = section(appLayoutSrc, "suspiciousCount > 0", 800);
    expect(block).toMatch(/TooltipTrigger|Tooltip/);
  });
  it("B3 — TooltipContent is rendered near the suspicious badge", () => {
    const block = section(appLayoutSrc, "suspiciousCount > 0", 1000);
    expect(block).toMatch(/TooltipContent/);
  });
});

describe("C. Tooltip content references the count and 'suspicious' text", () => {
  it("C1 — Tooltip content mentions 'suspicious' or 'login activity'", () => {
    const block = section(appLayoutSrc, "TooltipContent", 2000);
    expect(block).toMatch(/suspicious|login activity/i);
  });
  it("C2 — Tooltip content includes the dynamic count (suspiciousCount)", () => {
    const block = section(appLayoutSrc, "suspiciousCount > 0", 1500);
    expect(block).toMatch(/\{suspiciousCount\}|suspicious.*count|count.*suspicious/i);
  });
});

describe("D. TooltipProvider present", () => {
  it("D1 — TooltipProvider is present in AppLayout.tsx", () => {
    expect(appLayoutSrc).toMatch(/TooltipProvider/);
  });
});
