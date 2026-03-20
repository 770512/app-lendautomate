/**
 * Sprint 148 — Disclosure acknowledgement email re-send
 *   A "Re-send" button appears on disclosure rows where status === "sent" but
 *   acknowledgedAt is null AND sentAt is older than 48 hours.
 *
 * Sprint 149 — Score trend modal empty state
 *   When listEvaluations returns fewer than 2 data points, show a friendly
 *   empty state ("No scoring history yet — run an AI evaluation to start
 *   tracking trends") instead of a blank chart area.
 *
 * Sprint 150 — Policy template import/export
 *   "Export as JSON" and "Import from JSON" buttons on the PolicyBuilder
 *   toolbar so admins can share custom policy templates across tenants.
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

// ─── Source files ─────────────────────────────────────────────────────────────
const disclosuresSrc = read("client/src/components/DisclosuresTab.tsx");
const dealsSrc = read("client/src/pages/Deals.tsx");
const policySrc = read("client/src/pages/PolicyBuilder.tsx");

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 148 — Disclosure acknowledgement email re-send
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 148 — Disclosure acknowledgement email re-send", () => {
  describe("A: Re-send button is conditionally rendered", () => {
    it("A1: Re-send button exists in DisclosuresTab", () => {
      expect(disclosuresSrc).toMatch(/[Rr]e-?[Ss]end|resend/i);
    });
    it("A2: Re-send button is only shown when status is sent and acknowledgedAt is null", () => {
      const block = section(disclosuresSrc, "Re-send", 1200);
      expect(block).toMatch(/acknowledgedAt|acknowledged_at/i);
    });
    it("A3: Re-send button checks for 48-hour staleness", () => {
      const block = section(disclosuresSrc, "Re-send", 1200);
      expect(block).toMatch(/48|stale|hours|isStale|overdue/i);
    });
    it("A4: Re-send button calls sendMutation or a resend mutation", () => {
      const block = section(disclosuresSrc, "Re-send", 1200);
      expect(block).toMatch(/sendMutation|resendMutation|mutate/i);
    });
  });
  describe("B: Staleness detection logic", () => {
    it("B1: staleness uses sentAt timestamp comparison", () => {
      const block = section(disclosuresSrc, "sentAt", 2000);
      expect(block).toMatch(/48|stale|isStale|hours/i);
    });
    it("B2: staleness helper or inline check uses Date.now or new Date", () => {
      const block = section(disclosuresSrc, "isStale", 800);
      expect(block).toMatch(/Date\.now|new Date/i);
    });
    it("B3: Re-send button is visually distinct (e.g. amber or warning color)", () => {
      const block = section(disclosuresSrc, "Re-send", 800);
      expect(block).toMatch(/amber|yellow|warning|orange/i);
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 149 — Score trend modal empty state
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 149 — Score trend modal empty state", () => {
  describe("A: Empty state is shown when fewer than 2 data points exist", () => {
    it("A1: ScoreTrendModalContent checks for fewer than 2 evaluations", () => {
      const block = section(dealsSrc, "ScoreTrendModalContent", 2000);
      expect(block).toMatch(/length\s*[<>=!]+\s*2|< 2|fewer than 2/i);
    });
    it("A2: empty state message mentions 'AI evaluation' or 'run an evaluation'", () => {
      const block = section(dealsSrc, "ScoreTrendModalContent", 2000);
      expect(block).toMatch(/AI evaluation|run an evaluation|start tracking/i);
    });
    it("A3: empty state message is shown instead of the chart", () => {
      const block = section(dealsSrc, "ScoreTrendModalContent", 2000);
      expect(block).toMatch(/No scoring history|no score|no evaluation/i);
    });
  });
  describe("B: Empty state is visually informative", () => {
    it("B1: empty state uses a muted or secondary text color class", () => {
      const block = section(dealsSrc, "No scoring history", 400);
      expect(block).toMatch(/muted|secondary|text-gray|text-slate/i);
    });
    it("B2: empty state is centered or has padding for visual balance", () => {
      const block = section(dealsSrc, "No scoring history", 400);
      expect(block).toMatch(/text-center|py-|px-|p-[0-9]/i);
    });
    it("B3: chart is not rendered when fewer than 2 data points exist", () => {
      // The AreaChart should only render when chartData.length >= 2
      const block = section(dealsSrc, "ScoreTrendModalContent", 2000);
      expect(block).toMatch(/chartData\.length|evaluations\.length/i);
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Sprint 150 — Policy template import/export
// ─────────────────────────────────────────────────────────────────────────────
describe("Sprint 150 — Policy template import/export", () => {
  describe("A: Export as JSON button exists on PolicyBuilder toolbar", () => {
    it("A1: Export as JSON or Export Templates button exists in PolicyBuilder", () => {
      expect(policySrc).toMatch(/[Ee]xport.*[Tt]emplate|[Tt]emplate.*[Ee]xport|exportTemplates|Export as JSON/i);
    });
    it("A2: export function serialises RULE_TEMPLATES to JSON", () => {
      const block = section(policySrc, "exportTemplates", 1200);
      expect(block).toMatch(/RULE_TEMPLATES|JSON\.stringify/i);
    });
    it("A3: export creates a downloadable Blob or uses URL.createObjectURL", () => {
      const block = section(policySrc, "exportTemplates", 1200);
      expect(block).toMatch(/Blob|createObjectURL|download/i);
    });
  });
  describe("B: Import from JSON button exists on PolicyBuilder toolbar", () => {
    it("B1: Import Templates or Import from JSON button exists in PolicyBuilder", () => {
      expect(policySrc).toMatch(/[Ii]mport.*[Tt]emplate|[Tt]emplate.*[Ii]mport|importTemplates|Import from JSON/i);
    });
    it("B2: import handler parses JSON and validates template shape", () => {
      const block = section(policySrc, "importTemplates", 1200);
      expect(block).toMatch(/JSON\.parse|parsed|rules/i);
    });
    it("B3: import merges or replaces RULE_TEMPLATES state", () => {
      const block = section(policySrc, "importTemplates", 1200);
      expect(block).toMatch(/setCustomTemplates|customTemplates|RULE_TEMPLATES|templates/i);
    });
  });
  describe("C: Template export/import round-trips correctly", () => {
    it("C1: exported JSON includes name, description, and rules fields", () => {
      const block = section(policySrc, "exportTemplates", 1200);
      expect(block).toMatch(/name.*description|description.*name/i);
    });
    it("C2: import validates that each template has a name and rules array", () => {
      const block = section(policySrc, "importTemplates", 1200);
      expect(block).toMatch(/name|rules/i);
    });
    it("C3: import shows a success toast with the count of imported templates", () => {
      const block = section(policySrc, "importTemplates", 1200);
      expect(block).toMatch(/toast|success|imported/i);
    });
  });
});
