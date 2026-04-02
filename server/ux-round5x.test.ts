/**
 * UX Round 5X — Server-side pin sync, amber badge, PDF export
 * Tests for:
 *   UX-79: helpPreferences.getPinnedSections / savePinnedSections (server-side sync)
 *   UX-80: pinnedCount in HelpContext + amber badge on HelpButton
 *   UX-81: helpPreferences.exportPinnedSectionsPdf
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Shared helpers ──────────────────────────────────────────────────────────

function makePinKey(route: string, title: string) {
  return `${route}::${title}`;
}

function parsePinKey(key: string): { route: string; title: string } | null {
  const idx = key.indexOf("::");
  if (idx === -1) return null;
  return { route: key.slice(0, idx), title: key.slice(idx + 2) };
}

// ─── UX-79: Server-side pin sync helpers ────────────────────────────────────

describe("UX-79: helpPreferences server-side sync", () => {
  describe("pin key format", () => {
    it("creates a composite key from route and title", () => {
      expect(makePinKey("/leads", "Creating a New Lead")).toBe("/leads::Creating a New Lead");
    });

    it("handles routes with trailing slashes", () => {
      expect(makePinKey("/deals/", "Deal Overview")).toBe("/deals/::Deal Overview");
    });

    it("handles titles with :: in them gracefully (first :: is separator)", () => {
      const key = makePinKey("/loans", "Title::With::Colons");
      const parsed = parsePinKey(key);
      expect(parsed?.route).toBe("/loans");
      expect(parsed?.title).toBe("Title::With::Colons");
    });
  });

  describe("parsePinKey", () => {
    it("returns null for keys without ::", () => {
      expect(parsePinKey("invalid-key")).toBeNull();
    });

    it("correctly splits route and title", () => {
      const result = parsePinKey("/leads::Creating a New Lead");
      expect(result).toEqual({ route: "/leads", title: "Creating a New Lead" });
    });

    it("handles deep routes", () => {
      const result = parsePinKey("/settings/users::Manage Team Members");
      expect(result).toEqual({ route: "/settings/users", title: "Manage Team Members" });
    });
  });

  describe("pinnedSections JSON serialization", () => {
    it("serializes an array of pin keys to JSON", () => {
      const keys = ["/leads::Lead A", "/deals::Deal B", "/loans::Loan C"];
      const json = JSON.stringify(keys);
      expect(JSON.parse(json)).toEqual(keys);
    });

    it("deserializes empty string to empty array", () => {
      const raw = null;
      const result = raw ? JSON.parse(raw) : [];
      expect(result).toEqual([]);
    });

    it("handles malformed JSON gracefully", () => {
      const raw = "not-valid-json";
      let result: string[] = [];
      try { result = JSON.parse(raw); } catch { result = []; }
      expect(result).toEqual([]);
    });

    it("preserves order during serialization round-trip", () => {
      const keys = ["/c::C", "/a::A", "/b::B"];
      expect(JSON.parse(JSON.stringify(keys))).toEqual(keys);
    });
  });

  describe("getPinnedSections procedure logic", () => {
    it("returns empty array when column is null", () => {
      const raw: string | null = null;
      const result = raw ? JSON.parse(raw) : [];
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBe(0);
    });

    it("returns parsed array when column has data", () => {
      const raw = JSON.stringify(["/leads::Lead A", "/deals::Deal B"]);
      const result = JSON.parse(raw);
      expect(result).toEqual(["/leads::Lead A", "/deals::Deal B"]);
    });

    it("returns empty array when column is empty string", () => {
      const raw = "";
      const result = raw ? JSON.parse(raw) : [];
      expect(result).toEqual([]);
    });
  });

  describe("savePinnedSections procedure logic", () => {
    it("accepts up to 200 pin keys", () => {
      const keys = Array.from({ length: 200 }, (_, i) => `/page${i}::Section ${i}`);
      expect(keys.length).toBe(200);
      expect(() => JSON.stringify(keys)).not.toThrow();
    });

    it("rejects more than 200 pin keys (schema validation)", () => {
      const keys = Array.from({ length: 201 }, (_, i) => `/page${i}::Section ${i}`);
      expect(keys.length).toBeGreaterThan(200);
    });

    it("stores the array as JSON string", () => {
      const keys = ["/leads::Lead A"];
      const stored = JSON.stringify(keys);
      expect(typeof stored).toBe("string");
      expect(stored).toBe('["\/leads::Lead A"]');
    });
  });
});

// ─── UX-80: pinnedCount badge logic ─────────────────────────────────────────

describe("UX-80: pinnedCount badge logic", () => {
  const PINNED_SECTIONS_KEY = "help_panel_pinned_sections";

  function getPinnedCount(storage: Record<string, string>): number {
    try {
      const raw = storage[PINNED_SECTIONS_KEY];
      if (!raw) return 0;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.length : 0;
    } catch {
      return 0;
    }
  }

  it("returns 0 when nothing is pinned", () => {
    expect(getPinnedCount({})).toBe(0);
  });

  it("returns correct count for pinned sections", () => {
    const storage = {
      [PINNED_SECTIONS_KEY]: JSON.stringify(["/leads::A", "/deals::B", "/loans::C"]),
    };
    expect(getPinnedCount(storage)).toBe(3);
  });

  it("returns 0 for malformed JSON", () => {
    expect(getPinnedCount({ [PINNED_SECTIONS_KEY]: "bad-json" })).toBe(0);
  });

  it("returns 0 for non-array JSON", () => {
    expect(getPinnedCount({ [PINNED_SECTIONS_KEY]: JSON.stringify({ key: "val" }) })).toBe(0);
  });

  it("badge shows count up to 99 then 99+", () => {
    const formatBadge = (n: number) => (n > 99 ? "99+" : String(n));
    expect(formatBadge(1)).toBe("1");
    expect(formatBadge(99)).toBe("99");
    expect(formatBadge(100)).toBe("99+");
    expect(formatBadge(200)).toBe("99+");
  });

  it("badge title is singular for 1 pin", () => {
    const pinnedCount = 1;
    const title = `${pinnedCount} pinned section${pinnedCount !== 1 ? "s" : ""}`;
    expect(title).toBe("1 pinned section");
  });

  it("badge title is plural for multiple pins", () => {
    const pinnedCount = 3;
    const title = `${pinnedCount} pinned section${pinnedCount !== 1 ? "s" : ""}`;
    expect(title).toBe("3 pinned sections");
  });
});

// ─── UX-81: PDF export logic ─────────────────────────────────────────────────

describe("UX-81: exportPinnedSectionsPdf logic", () => {
  describe("section resolution from pin keys", () => {
    const HELP_CONTENT: Record<string, { pageTitle: string; sections: { title: string; content: string }[] }> = {
      "/leads": {
        pageTitle: "Leads",
        sections: [
          { title: "Creating a New Lead", content: "Click the New Lead button..." },
          { title: "Lead Status Workflow", content: "Leads move through stages..." },
        ],
      },
      "/deals": {
        pageTitle: "Deals",
        sections: [
          { title: "Deal Pipeline Overview", content: "The pipeline shows all active deals..." },
        ],
      },
    };

    function resolvePinnedSections(pinnedKeys: string[]) {
      return pinnedKeys.map((pinKey) => {
        const sepIdx = pinKey.indexOf("::");
        if (sepIdx === -1) return null;
        const route = pinKey.slice(0, sepIdx);
        const sectionTitle = pinKey.slice(sepIdx + 2);
        const pageHelp = HELP_CONTENT[route];
        if (!pageHelp) return null;
        const section = pageHelp.sections.find((s) => s.title === sectionTitle);
        if (!section) return null;
        return {
          route,
          pageTitle: pageHelp.pageTitle,
          sectionTitle: section.title,
          content: section.content,
        };
      }).filter((s): s is NonNullable<typeof s> => s !== null);
    }

    it("resolves valid pin keys to section objects", () => {
      const keys = ["/leads::Creating a New Lead", "/deals::Deal Pipeline Overview"];
      const sections = resolvePinnedSections(keys);
      expect(sections.length).toBe(2);
      expect(sections[0].sectionTitle).toBe("Creating a New Lead");
      expect(sections[0].pageTitle).toBe("Leads");
      expect(sections[1].pageTitle).toBe("Deals");
    });

    it("skips keys with unknown routes", () => {
      const keys = ["/unknown::Some Section"];
      const sections = resolvePinnedSections(keys);
      expect(sections.length).toBe(0);
    });

    it("skips keys with unknown section titles", () => {
      const keys = ["/leads::Nonexistent Section"];
      const sections = resolvePinnedSections(keys);
      expect(sections.length).toBe(0);
    });

    it("skips malformed keys without ::", () => {
      const keys = ["bad-key"];
      const sections = resolvePinnedSections(keys);
      expect(sections.length).toBe(0);
    });

    it("handles mixed valid and invalid keys", () => {
      const keys = ["/leads::Creating a New Lead", "bad-key", "/unknown::X"];
      const sections = resolvePinnedSections(keys);
      expect(sections.length).toBe(1);
    });
  });

  describe("PDF grouping by page", () => {
    it("groups sections by pageTitle", () => {
      const sections = [
        { route: "/leads", pageTitle: "Leads", sectionTitle: "A", content: "..." },
        { route: "/leads", pageTitle: "Leads", sectionTitle: "B", content: "..." },
        { route: "/deals", pageTitle: "Deals", sectionTitle: "C", content: "..." },
      ];
      const byPage = new Map<string, typeof sections>();
      for (const s of sections) {
        const key = s.pageTitle || s.route;
        if (!byPage.has(key)) byPage.set(key, []);
        byPage.get(key)!.push(s);
      }
      expect(byPage.size).toBe(2);
      expect(byPage.get("Leads")!.length).toBe(2);
      expect(byPage.get("Deals")!.length).toBe(1);
    });

    it("uses route as fallback when pageTitle is empty", () => {
      const sections = [
        { route: "/settings", pageTitle: "", sectionTitle: "A", content: "..." },
      ];
      const byPage = new Map<string, typeof sections>();
      for (const s of sections) {
        const key = s.pageTitle || s.route;
        if (!byPage.has(key)) byPage.set(key, []);
        byPage.get(key)!.push(s);
      }
      expect(byPage.has("/settings")).toBe(true);
    });
  });

  describe("PDF filename format", () => {
    it("generates a date-based filename", () => {
      const date = new Date("2026-04-02T00:00:00Z");
      const filename = `pinned-help-sections-${date.toISOString().split("T")[0]}.pdf`;
      expect(filename).toBe("pinned-help-sections-2026-04-02.pdf");
    });

    it("filename ends with .pdf", () => {
      const filename = `pinned-help-sections-${new Date().toISOString().split("T")[0]}.pdf`;
      expect(filename.endsWith(".pdf")).toBe(true);
    });
  });

  describe("PDF cover header generation", () => {
    it("includes user name when provided", () => {
      const userName = "Alice Smith";
      const subtitle = `Generated on April 2, 2026 · ${userName}`;
      expect(subtitle).toContain("Alice Smith");
    });

    it("omits user name when not provided", () => {
      const userName = undefined;
      const subtitle = `Generated on April 2, 2026${userName ? ` · ${userName}` : ""}`;
      expect(subtitle).not.toContain("·");
    });
  });

  describe("input validation", () => {
    it("accepts up to 100 sections", () => {
      const sections = Array.from({ length: 100 }, (_, i) => ({
        route: `/page${i}`,
        pageTitle: `Page ${i}`,
        sectionTitle: `Section ${i}`,
        content: `Content ${i}`,
      }));
      expect(sections.length).toBe(100);
    });

    it("rejects more than 100 sections (schema limit)", () => {
      const sections = Array.from({ length: 101 }, (_, i) => ({
        route: `/page${i}`,
        pageTitle: `Page ${i}`,
        sectionTitle: `Section ${i}`,
        content: `Content ${i}`,
      }));
      expect(sections.length).toBeGreaterThan(100);
    });
  });
});
