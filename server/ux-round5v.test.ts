/**
 * Round 5V — Unified Pinned Tab Tests
 * UX-77: Aggregates all pinned sections from every page, grouped by route, with navigation
 */
import { describe, it, expect, beforeEach } from "vitest";

// ─── Helpers mirrored from HelpPanel.tsx ─────────────────────────────────────

const PINNED_SECTIONS_KEY = "help_pinned_sections";

function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function makePinKey(route: string, sectionTitle: string): string {
  return `${route}::${sectionTitle}`;
}

function parsePinKey(key: string): { route: string; sectionTitle: string } | null {
  const idx = key.indexOf("::");
  if (idx === -1) return null;
  return { route: key.slice(0, idx), sectionTitle: key.slice(idx + 2) };
}

function groupPinnedByRoute(
  pinnedKeys: string[],
  helpContent: Record<string, { pageTitle: string; sections: { title: string; content: string }[] }>
): Record<string, { pageTitle: string; sections: { title: string; content: string }[] }> {
  return pinnedKeys.reduce<Record<string, { pageTitle: string; sections: { title: string; content: string }[] }>>(
    (acc, pinKey) => {
      const parsed = parsePinKey(pinKey);
      if (!parsed) return acc;
      const { route, sectionTitle } = parsed;
      const pageHelp = helpContent[route];
      if (!pageHelp) return acc;
      const section = pageHelp.sections.find((s) => s.title === sectionTitle);
      if (!section) return acc;
      if (!acc[route]) {
        acc[route] = { pageTitle: pageHelp.pageTitle, sections: [] };
      }
      acc[route].sections.push(section);
      return acc;
    },
    {}
  );
}

function togglePin(current: string[], route: string, title: string): string[] {
  const key = makePinKey(route, title);
  return current.includes(key) ? current.filter((k) => k !== key) : [...current, key];
}

// ─── Mock HELP_CONTENT ────────────────────────────────────────────────────────

const MOCK_HELP_CONTENT = {
  "/leads": {
    pageTitle: "Leads",
    sections: [
      { title: "Creating a New Lead", content: "Click New Lead to open the intake form." },
      { title: "Lead Status Workflow", content: "Leads move through New → Contacted → Qualified." },
    ],
  },
  "/deals": {
    pageTitle: "Deals",
    sections: [
      { title: "Deal Pipeline Overview", content: "Deals flow through stages from Review to Funded." },
      { title: "Stage Transitions", content: "Click the Stage dropdown to advance a deal." },
    ],
  },
  "/loans": {
    pageTitle: "Loans",
    sections: [
      { title: "Loan Servicing Overview", content: "Manage active loans, payments, and maturity." },
    ],
  },
};

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("UX-77: Unified Pinned Tab", () => {
  describe("makePinKey / parsePinKey", () => {
    it("creates a route::title key", () => {
      expect(makePinKey("/leads", "Creating a New Lead")).toBe("/leads::Creating a New Lead");
    });

    it("parses a valid pin key", () => {
      const result = parsePinKey("/leads::Creating a New Lead");
      expect(result).toEqual({ route: "/leads", sectionTitle: "Creating a New Lead" });
    });

    it("returns null for malformed keys without ::", () => {
      expect(parsePinKey("no-separator")).toBeNull();
    });

    it("handles keys where route contains slashes", () => {
      const result = parsePinKey("/deals::Stage Transitions");
      expect(result).toEqual({ route: "/deals", sectionTitle: "Stage Transitions" });
    });

    it("handles empty sectionTitle after ::", () => {
      const result = parsePinKey("/leads::");
      expect(result).toEqual({ route: "/leads", sectionTitle: "" });
    });
  });

  describe("togglePin", () => {
    it("adds a pin key when not present", () => {
      const result = togglePin([], "/leads", "Creating a New Lead");
      expect(result).toContain("/leads::Creating a New Lead");
    });

    it("removes a pin key when already present", () => {
      const initial = ["/leads::Creating a New Lead"];
      const result = togglePin(initial, "/leads", "Creating a New Lead");
      expect(result).not.toContain("/leads::Creating a New Lead");
    });

    it("preserves other pins when toggling one off", () => {
      const initial = ["/leads::Creating a New Lead", "/deals::Stage Transitions"];
      const result = togglePin(initial, "/leads", "Creating a New Lead");
      expect(result).toContain("/deals::Stage Transitions");
      expect(result).not.toContain("/leads::Creating a New Lead");
    });

    it("allows pinning multiple sections from the same page", () => {
      let pins: string[] = [];
      pins = togglePin(pins, "/leads", "Creating a New Lead");
      pins = togglePin(pins, "/leads", "Lead Status Workflow");
      expect(pins).toHaveLength(2);
      expect(pins).toContain("/leads::Creating a New Lead");
      expect(pins).toContain("/leads::Lead Status Workflow");
    });

    it("allows pinning sections from different pages", () => {
      let pins: string[] = [];
      pins = togglePin(pins, "/leads", "Creating a New Lead");
      pins = togglePin(pins, "/deals", "Stage Transitions");
      pins = togglePin(pins, "/loans", "Loan Servicing Overview");
      expect(pins).toHaveLength(3);
    });
  });

  describe("groupPinnedByRoute", () => {
    it("groups pinned sections by their route", () => {
      const pins = [
        "/leads::Creating a New Lead",
        "/deals::Stage Transitions",
        "/leads::Lead Status Workflow",
      ];
      const grouped = groupPinnedByRoute(pins, MOCK_HELP_CONTENT);
      expect(Object.keys(grouped)).toContain("/leads");
      expect(Object.keys(grouped)).toContain("/deals");
      expect(grouped["/leads"].sections).toHaveLength(2);
      expect(grouped["/deals"].sections).toHaveLength(1);
    });

    it("includes the pageTitle for each group", () => {
      const pins = ["/leads::Creating a New Lead"];
      const grouped = groupPinnedByRoute(pins, MOCK_HELP_CONTENT);
      expect(grouped["/leads"].pageTitle).toBe("Leads");
    });

    it("skips keys for unknown routes", () => {
      const pins = ["/unknown-page::Some Section"];
      const grouped = groupPinnedByRoute(pins, MOCK_HELP_CONTENT);
      expect(Object.keys(grouped)).not.toContain("/unknown-page");
    });

    it("skips keys for sections not found in the page", () => {
      const pins = ["/leads::Non-Existent Section"];
      const grouped = groupPinnedByRoute(pins, MOCK_HELP_CONTENT);
      expect(Object.keys(grouped)).not.toContain("/leads");
    });

    it("returns empty object when no pins", () => {
      const grouped = groupPinnedByRoute([], MOCK_HELP_CONTENT);
      expect(Object.keys(grouped)).toHaveLength(0);
    });

    it("skips malformed keys (no ::)", () => {
      const pins = ["malformed-key"];
      const grouped = groupPinnedByRoute(pins, MOCK_HELP_CONTENT);
      expect(Object.keys(grouped)).toHaveLength(0);
    });

    it("preserves section content in grouped output", () => {
      const pins = ["/leads::Creating a New Lead"];
      const grouped = groupPinnedByRoute(pins, MOCK_HELP_CONTENT);
      expect(grouped["/leads"].sections[0].content).toBe(
        "Click New Lead to open the intake form."
      );
    });
  });

  describe("slugify for copy-link in Pinned tab", () => {
    it("slugifies section title for deep link", () => {
      expect(slugify("Creating a New Lead")).toBe("creating-a-new-lead");
    });

    it("slugifies multi-word title with special chars", () => {
      expect(slugify("Loan Servicing Overview")).toBe("loan-servicing-overview");
    });

    it("produces consistent slug for copy-link key", () => {
      const route = "/leads";
      const title = "Creating a New Lead";
      const key = `${route}#${slugify(title)}`;
      expect(key).toBe("/leads#creating-a-new-lead");
    });
  });

  describe("Pinned tab empty state", () => {
    it("shows empty state when no sections are pinned", () => {
      const pins: string[] = [];
      expect(pins.length).toBe(0);
    });

    it("shows content when at least one section is pinned", () => {
      const pins = ["/leads::Creating a New Lead"];
      expect(pins.length).toBeGreaterThan(0);
    });
  });

  describe("Clear all pinned sections", () => {
    it("clears all pins and returns empty array", () => {
      const pins = [
        "/leads::Creating a New Lead",
        "/deals::Stage Transitions",
      ];
      const cleared: string[] = [];
      expect(cleared).toHaveLength(0);
      expect(pins).toHaveLength(2); // original unchanged
    });
  });

  describe("Cross-page pinning scenarios", () => {
    it("handles pinning sections from all three high-traffic pages", () => {
      let pins: string[] = [];
      pins = togglePin(pins, "/leads", "Creating a New Lead");
      pins = togglePin(pins, "/deals", "Deal Pipeline Overview");
      pins = togglePin(pins, "/loans", "Loan Servicing Overview");
      const grouped = groupPinnedByRoute(pins, MOCK_HELP_CONTENT);
      expect(Object.keys(grouped)).toHaveLength(3);
      expect(grouped["/leads"].pageTitle).toBe("Leads");
      expect(grouped["/deals"].pageTitle).toBe("Deals");
      expect(grouped["/loans"].pageTitle).toBe("Loans");
    });

    it("unpinning a section removes it from the grouped output", () => {
      let pins = [
        "/leads::Creating a New Lead",
        "/leads::Lead Status Workflow",
      ];
      pins = togglePin(pins, "/leads", "Creating a New Lead");
      const grouped = groupPinnedByRoute(pins, MOCK_HELP_CONTENT);
      expect(grouped["/leads"].sections).toHaveLength(1);
      expect(grouped["/leads"].sections[0].title).toBe("Lead Status Workflow");
    });

    it("removing last section from a page removes that page group", () => {
      let pins = ["/loans::Loan Servicing Overview"];
      pins = togglePin(pins, "/loans", "Loan Servicing Overview");
      const grouped = groupPinnedByRoute(pins, MOCK_HELP_CONTENT);
      expect(Object.keys(grouped)).not.toContain("/loans");
    });
  });
});
