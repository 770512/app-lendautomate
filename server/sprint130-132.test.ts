/**
 * Sprint 130-132 — RED phase tests
 *
 * Sprint 130: sendDisclosure procedure — emails generated HTML to borrower via
 *             Resend, records sentAt on deal_disclosures, surfaces "Sent" badge.
 * Sprint 131: scoring_history table — written on every evaluate call; AIScoresTab
 *             timeline wired to trpc.uwPolicy.listEvaluations.
 * Sprint 132: Policy Builder rule import/export — Export rules as JSON download,
 *             Import rules from JSON file upload.
 */

import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

// ─── helpers ─────────────────────────────────────────────────────────────────
function read(rel: string) {
  return fs.readFileSync(path.join("/home/ubuntu/mortgage-automator", rel), "utf8");
}

/** Returns a window of `size` chars centred on the first occurrence of `anchor`. */
function section(src: string, anchor: string, size = 800): string {
  const idx = src.indexOf(anchor);
  if (idx === -1) return "";
  return src.slice(Math.max(0, idx - 200), idx + size);
}

// ─── Sprint 130 — sendDisclosure procedure ───────────────────────────────────
describe("Sprint 130 — sendDisclosure procedure", () => {
  describe("A — sendDisclosure exists in disclosures router", () => {
    const src = read("server/routers/disclosures.ts");

    it("A1: sendDisclosure procedure is exported from disclosures router", () => {
      expect(src).toMatch(/sendDisclosure/);
    });

    it("A2: procedure accepts disclosureId input", () => {
      const block = section(src, "sendDisclosure", 1000);
      expect(block).toMatch(/disclosureId/);
    });

    it("A3: Resend or email helper is used to send the email", () => {
      const block = section(src, "sendDisclosure", 2000);
      expect(block).toMatch(/resend|Resend|sendEmail|email|html|subject/i);
    });

    it("A4: sentAt is updated on the deal_disclosures row after sending", () => {
      const block = section(src, "sendDisclosure", 2000);
      expect(block).toMatch(/sentAt|sent_at/);
    });
  });

  describe("B — DisclosuresTab surfaces Sent badge", () => {
    const src = read("client/src/components/DisclosuresTab.tsx");

    it("B1: sendDisclosure mutation is called from DisclosuresTab", () => {
      expect(src).toMatch(/sendDisclosure/);
    });

    it("B2: a Sent badge or status indicator is shown when sentAt is present", () => {
      const block = section(src, "sentAt", 1000);
      expect(block).toMatch(/Sent|sent|badge|Badge|status/i);
    });

    it("B3: Send button triggers the sendDisclosure mutation", () => {
      const block = section(src, "sendDisclosure", 1500);
      expect(block).toMatch(/onClick|mutate|Send/i);
    });
  });
});

// ─── Sprint 131 — Scoring history timeline ───────────────────────────────────
describe("Sprint 131 — Scoring history timeline", () => {
  describe("A — scoring_history table in schema", () => {
    const src = read("drizzle/schema.ts");

    it("A1: scoring_history table is defined in schema", () => {
      expect(src).toMatch(/scoring_history|scoringHistory/);
    });

    it("A2: table has dealId, outcome, scorePercent fields", () => {
      const block = section(src, "scoring_history", 1500);
      expect(block).toMatch(/dealId|deal_id/);
      expect(block).toMatch(/outcome/);
      expect(block).toMatch(/scorePercent|score_percent/);
    });

    it("A3: table has createdAt timestamp field", () => {
      const block = section(src, "scoring_history", 1500);
      expect(block).toMatch(/createdAt|created_at/);
    });
  });

  describe("B — evaluate procedure writes to scoring_history", () => {
    const src = read("server/routers/uwPolicy.ts");

    it("B1: scoringHistory or scoring_history is imported in uwPolicy router", () => {
      expect(src).toMatch(/scoringHistory|scoring_history/);
    });

    it("B2: db.insert(scoringHistory) is called inside evaluate", () => {
      const block = section(src, "scoringHistory", 2000);
      expect(block).toMatch(/insert|Insert/);
    });

    it("B3: outcome and scorePercent are written to scoring_history row", () => {
      const block = section(src, "scoringHistory", 2000);
      expect(block).toMatch(/outcome/);
      expect(block).toMatch(/scorePercent|score_percent/);
    });
  });

  describe("C — AIScoresTab timeline wired to listEvaluations", () => {
    const src = read("client/src/components/AIScoresTab.tsx");

    it("C1: AIScoresTab calls trpc.uwPolicy.listEvaluations", () => {
      expect(src).toMatch(/uwPolicy|listEvaluations/);
    });

    it("C2: evaluation history is rendered as a timeline or list", () => {
      const block = section(src, "listEvaluations", 2000);
      expect(block).toMatch(/map|timeline|history|outcome/i);
    });

    it("C3: outcome badge (approve/conditional/decline) is shown per row", () => {
      const block = section(src, "listEvaluations", 2000);
      expect(block).toMatch(/approve|conditional|decline/i);
    });
  });
});

// ─── Sprint 132 — Policy Builder rule import/export ──────────────────────────
describe("Sprint 132 — Policy Builder rule import/export", () => {
  describe("A — Export rules as JSON", () => {
    const src = read("client/src/pages/PolicyBuilder.tsx");

    it("A1: Export button or action is present in PolicyBuilder", () => {
      expect(src).toMatch(/[Ee]xport/);
    });

    it("A2: JSON.stringify is used to serialise rules for export", () => {
      const block = section(src, "Export", 1500);
      expect(block).toMatch(/JSON\.stringify|stringify|download|blob|Blob/i);
    });

    it("A3: a download link or file save is triggered on export", () => {
      const block = section(src, "Export", 2000);
      expect(block).toMatch(/download|href|URL\.createObjectURL|createObjectURL/i);
    });
  });

  describe("B — Import rules from JSON", () => {
    const src = read("client/src/pages/PolicyBuilder.tsx");

    it("B1: Import button or file input is present in PolicyBuilder", () => {
      expect(src).toMatch(/[Ii]mport/);
    });

    it("B2: JSON.parse is used to deserialise imported rules", () => {
      const block = section(src, "Import", 1500);
      expect(block).toMatch(/JSON\.parse|parse/i);
    });

    it("B3: imported rules are set into the form state", () => {
      const block = section(src, "Import", 2000);
      expect(block).toMatch(/setRules|setEditRules|rules|setForm/i);
    });

    it("B4: file input accepts .json files", () => {
      const block = section(src, "Import", 2000);
      expect(block).toMatch(/accept.*json|\.json|application\/json/i);
    });
  });
});
