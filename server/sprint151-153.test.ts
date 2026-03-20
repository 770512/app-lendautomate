/**
 * Sprint 151 — Disclosure re-send count cap
 *   Add resendCount to deal_disclosures; increment it in sendDisclosure;
 *   disable the Re-send button after 3 attempts with a "Max re-sends reached" tooltip.
 *
 * Sprint 152 — Score trend modal date axis
 *   Replace the "Run N" x-axis label with the actual evaluation date (e.g., "Mar 20")
 *   so LOs can correlate score changes with calendar events.
 *
 * Sprint 153 — Policy template version tag
 *   Add a version string field to each RULE_TEMPLATE entry (e.g., "v1.0") and
 *   display it as a small badge in the HoverCard preview title.
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
// ─── helpers ──────────────────────────────────────────────────────────────────
function section(src: string, anchor: string, radius = 800): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return "";
  return src.slice(Math.max(0, idx - 200), idx + radius);
}
function read(rel: string): string {
  try {
    return fs.readFileSync(path.resolve(__dirname, "..", rel), "utf8");
  } catch {
    return "";
  }
}
// ─── Sprint 151 ───────────────────────────────────────────────────────────────
describe("Sprint 151 — Disclosure re-send count cap", () => {
  const schema = read("drizzle/schema.ts");
  const disclosuresRouter = read("server/routers/disclosures.ts");
  const disclosuresTab = read("client/src/components/DisclosuresTab.tsx");

  it("A1: deal_disclosures schema has resendCount column", () => {
    const win = section(schema, "deal_disclosures");
    expect(win).toMatch(/resendCount/);
  });

  it("A2: resendCount defaults to 0 in the schema", () => {
    const win = section(schema, "resendCount");
    expect(win).toMatch(/default\(0\)|\.default\(0\)/);
  });

  it("A3: sendDisclosure procedure increments resendCount", () => {
    const win = section(disclosuresRouter, "sendDisclosure");
    expect(win).toMatch(/resendCount/);
    expect(win).toMatch(/\+\s*1|increment|sql`resendCount/i);
  });

  it("A4: DisclosuresTab listDisclosures section references resendCount", () => {
    const win = section(disclosuresTab, "listDisclosures");
    expect(win).toMatch(/resendCount/);
  });

  it("A5: Re-send button is disabled when resendCount >= 3", () => {
    const win = section(disclosuresTab, "Re-send");
    expect(win).toMatch(/resendCount\s*>=?\s*3|resendCount\s*===\s*3|disabled.*resend|resend.*disabled/i);
  });

  it("A6: 'Max re-sends reached' tooltip text is present in DisclosuresTab", () => {
    expect(disclosuresTab).toMatch(/Max re-sends reached/i);
  });
});

// ─── Sprint 152 ───────────────────────────────────────────────────────────────
describe("Sprint 152 — Score trend modal date axis", () => {
  const deals = read("client/src/pages/Deals.tsx");

  it("B1: chartData includes a date field derived from createdAt", () => {
    const win = section(deals, "ScoreTrendModalContent");
    expect(win).toMatch(/date.*createdAt|createdAt.*date/i);
  });

  it("B2: XAxis uses dataKey='date' (not 'run') in ScoreTrendModalContent", () => {
    const win = section(deals, "ScoreTrendModalContent");
    expect(win).toMatch(/XAxis[^>]*dataKey=["']date["']/);
  });

  it("B3: XAxis has a tickFormatter that formats dates (e.g., toLocaleDateString or month/day)", () => {
    const win = section(deals, "ScoreTrendModalContent");
    expect(win).toMatch(/tickFormatter|toLocaleDateString|MMM|Mar/i);
  });

  it("B4: Tooltip labelFormatter references date (not 'Run N')", () => {
    const win = section(deals, "ScoreTrendModalContent");
    // Should not use "Run " + label pattern anymore
    expect(win).not.toMatch(/["']Run ["']\s*\+\s*label/);
  });
});

// ─── Sprint 153 ───────────────────────────────────────────────────────────────
describe("Sprint 153 — Policy template version tag", () => {
  const policyBuilder = read("client/src/pages/PolicyBuilder.tsx");

  it("C1: RULE_TEMPLATES type includes a version field", () => {
    const win = section(policyBuilder, "RULE_TEMPLATES");
    expect(win).toMatch(/version\s*[?:]?\s*string/);
  });

  it("C2: At least one RULE_TEMPLATE entry has a version value (e.g., 'v1.0')", () => {
    const win = section(policyBuilder, "Conservative Bridge");
    expect(win).toMatch(/version\s*:\s*["']v\d/);
  });

  it("C3: HoverCard preview renders the version as a Badge", () => {
    const win = section(policyBuilder, "HoverCardContent");
    expect(win).toMatch(/version/);
    expect(win).toMatch(/<Badge|Badge>/);
  });

  it("C4: version badge appears in the HoverCard title/header area", () => {
    const win = section(policyBuilder, "HoverCardContent", 1200);
    // version badge should appear near the template name heading
    expect(win).toMatch(/t\.version|{t\.version}/);
  });
});
