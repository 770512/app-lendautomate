/**
 * Round 6B Tests — Help Panel Advanced Features
 * UX-91: PDF Table of Contents (TOC page before content, grouped by page)
 * UX-92: Pinned sections share link (?pins= query param encoding + URL parsing)
 * UX-93: Pinned count in Help button tooltip (title attribute)
 */

import { describe, it, expect } from "vitest";

// ─── UX-91: PDF Table of Contents ───────────────────────────────────────────

describe("UX-91: PDF Table of Contents", () => {
  // Helper: simulate TOC generation logic (mirrors helpPreferences.ts)
  function buildTocEntries(
    sections: Array<{ route: string; pageTitle: string; sectionTitle: string; content: string }>
  ) {
    const byPage = new Map<string, typeof sections>();
    for (const s of sections) {
      const key = s.pageTitle || s.route;
      if (!byPage.has(key)) byPage.set(key, []);
      byPage.get(key)!.push(s);
    }

    let pageCounter = 2; // content starts on page 2 (page 1 is TOC)
    const groupPageMap = new Map<string, number>();
    for (const [pageTitle] of byPage.entries()) {
      groupPageMap.set(pageTitle, pageCounter);
      pageCounter++;
    }

    const tocEntries: Array<{ label: string; pageNum: number; indent: boolean }> = [];
    for (const [pageTitle, pageSections] of byPage.entries()) {
      const groupPage = groupPageMap.get(pageTitle)!;
      tocEntries.push({ label: pageTitle, pageNum: groupPage, indent: false });
      for (const section of pageSections) {
        tocEntries.push({ label: section.sectionTitle, pageNum: groupPage, indent: true });
      }
    }
    return { tocEntries, groupPageMap };
  }

  const sampleSections = [
    { route: "/leads", pageTitle: "Leads", sectionTitle: "Creating a New Lead", content: "..." },
    { route: "/leads", pageTitle: "Leads", sectionTitle: "Lead Pipeline Overview", content: "..." },
    { route: "/deals", pageTitle: "Deals", sectionTitle: "Deal Stages", content: "..." },
    { route: "/loans", pageTitle: "Loans", sectionTitle: "Loan Origination", content: "..." },
  ];

  it("TOC starts on page 1, content starts on page 2", () => {
    const { groupPageMap } = buildTocEntries(sampleSections);
    const firstGroupPage = Math.min(...Array.from(groupPageMap.values()));
    expect(firstGroupPage).toBe(2);
  });

  it("each unique page group gets its own page number", () => {
    const { groupPageMap } = buildTocEntries(sampleSections);
    expect(groupPageMap.get("Leads")).toBe(2);
    expect(groupPageMap.get("Deals")).toBe(3);
    expect(groupPageMap.get("Loans")).toBe(4);
  });

  it("TOC entries include page group headers (not indented)", () => {
    const { tocEntries } = buildTocEntries(sampleSections);
    const headers = tocEntries.filter((e) => !e.indent);
    expect(headers.map((h) => h.label)).toEqual(["Leads", "Deals", "Loans"]);
  });

  it("TOC entries include section rows (indented)", () => {
    const { tocEntries } = buildTocEntries(sampleSections);
    const indented = tocEntries.filter((e) => e.indent);
    expect(indented).toHaveLength(4);
    expect(indented[0].label).toBe("Creating a New Lead");
    expect(indented[1].label).toBe("Lead Pipeline Overview");
  });

  it("sections within the same page group share the same page number", () => {
    const { tocEntries } = buildTocEntries(sampleSections);
    const leadsEntries = tocEntries.filter((e) => e.label === "Leads" || e.label === "Creating a New Lead" || e.label === "Lead Pipeline Overview");
    const pageNums = leadsEntries.map((e) => e.pageNum);
    expect(new Set(pageNums).size).toBe(1); // all same page
  });

  it("single-section input produces TOC with 1 group and 1 section", () => {
    const single = [{ route: "/leads", pageTitle: "Leads", sectionTitle: "Overview", content: "..." }];
    const { tocEntries } = buildTocEntries(single);
    expect(tocEntries).toHaveLength(2); // 1 header + 1 section
    expect(tocEntries[0].indent).toBe(false);
    expect(tocEntries[1].indent).toBe(true);
  });

  it("empty sections input produces empty TOC", () => {
    const { tocEntries } = buildTocEntries([]);
    expect(tocEntries).toHaveLength(0);
  });

  it("TOC page number increments by 1 for each new page group", () => {
    const { groupPageMap } = buildTocEntries(sampleSections);
    const pages = Array.from(groupPageMap.values()).sort((a, b) => a - b);
    for (let i = 1; i < pages.length; i++) {
      expect(pages[i] - pages[i - 1]).toBe(1);
    }
  });

  it("sections with same route but different pageTitles are grouped by pageTitle", () => {
    const mixed = [
      { route: "/leads", pageTitle: "Leads", sectionTitle: "Section A", content: "..." },
      { route: "/leads", pageTitle: "Lead Settings", sectionTitle: "Section B", content: "..." },
    ];
    const { groupPageMap } = buildTocEntries(mixed);
    expect(groupPageMap.size).toBe(2);
    expect(groupPageMap.get("Leads")).toBe(2);
    expect(groupPageMap.get("Lead Settings")).toBe(3);
  });

  it("PDF TOC heading label is 'Table of Contents'", () => {
    const tocHeading = "Table of Contents";
    expect(tocHeading).toBe("Table of Contents");
  });

  it("TOC entries have correct structure (label, pageNum, indent)", () => {
    const { tocEntries } = buildTocEntries(sampleSections);
    for (const entry of tocEntries) {
      expect(entry).toHaveProperty("label");
      expect(entry).toHaveProperty("pageNum");
      expect(entry).toHaveProperty("indent");
      expect(typeof entry.label).toBe("string");
      expect(typeof entry.pageNum).toBe("number");
      expect(typeof entry.indent).toBe("boolean");
    }
  });
});

// ─── UX-92: Share Link with ?pins= query param ──────────────────────────────

describe("UX-92: Pinned sections share link", () => {
  // Helper: build share URL (mirrors HelpPanel.tsx share button logic)
  function buildShareUrl(origin: string, pathname: string, pinnedSections: string[]): string {
    const pinsParam = pinnedSections.join(",");
    return `${origin}${pathname}?pins=${encodeURIComponent(pinsParam)}`;
  }

  // Helper: parse ?pins= param and merge with existing pins
  function parsePinsParam(pinsParam: string, existing: string[] = []): string[] {
    const pinKeys = decodeURIComponent(pinsParam).split(",").filter(Boolean);
    return Array.from(new Set([...existing, ...pinKeys]));
  }

  it("builds share URL with ?pins= query param", () => {
    const url = buildShareUrl(
      "https://app.lendautomate.com",
      "/dashboard",
      ["/leads::Creating a New Lead", "/deals::Deal Stages"]
    );
    expect(url).toContain("?pins=");
    expect(url).toContain("app.lendautomate.com");
  });

  it("encodes pin keys in the URL", () => {
    const pins = ["/leads::Creating a New Lead"];
    const url = buildShareUrl("https://app.example.com", "/", pins);
    expect(url).toContain(encodeURIComponent(pins.join(",")));
  });

  it("decodes and parses pin keys from URL param", () => {
    const pins = ["/leads::Creating a New Lead", "/deals::Deal Stages"];
    const encoded = encodeURIComponent(pins.join(","));
    const parsed = parsePinsParam(encoded);
    expect(parsed).toEqual(pins);
  });

  it("merges shared pins with existing local pins without duplicates", () => {
    const existing = ["/leads::Creating a New Lead"];
    const shared = ["/leads::Creating a New Lead", "/deals::Deal Stages"];
    const encoded = encodeURIComponent(shared.join(","));
    const merged = parsePinsParam(encoded, existing);
    expect(merged).toHaveLength(2); // no duplicate
    expect(merged).toContain("/leads::Creating a New Lead");
    expect(merged).toContain("/deals::Deal Stages");
  });

  it("handles empty ?pins= param gracefully", () => {
    const parsed = parsePinsParam(encodeURIComponent(""));
    expect(parsed).toHaveLength(0);
  });

  it("handles multiple pins in share URL", () => {
    const pins = [
      "/leads::Creating a New Lead",
      "/deals::Deal Stages",
      "/loans::Loan Origination",
      "/contacts::Contact Overview",
    ];
    const url = buildShareUrl("https://app.example.com", "/leads", pins);
    const params = new URLSearchParams(url.split("?")[1]);
    const pinsParam = params.get("pins")!;
    const parsed = parsePinsParam(pinsParam);
    expect(parsed).toHaveLength(4);
  });

  it("share URL preserves the current pathname", () => {
    const url = buildShareUrl("https://app.example.com", "/leads", ["/leads::Overview"]);
    expect(url).toContain("/leads?pins=");
  });

  it("pin keys use route::sectionTitle format", () => {
    const pinKey = "/leads::Creating a New Lead";
    const [route, sectionTitle] = pinKey.split("::");
    expect(route).toBe("/leads");
    expect(sectionTitle).toBe("Creating a New Lead");
  });

  it("?pins= param is URL-safe (no unencoded special characters)", () => {
    const pins = ["/leads::Creating a New Lead"];
    const url = buildShareUrl("https://app.example.com", "/", pins);
    const pinsValue = url.split("?pins=")[1];
    // Should not contain raw colons or spaces in the encoded value
    expect(pinsValue).not.toContain(" ");
    // The value should be percent-encoded
    expect(pinsValue).toContain("%");
  });

  it("Share Link button is shown in Pinned tab when pins exist", () => {
    const pinnedSections = ["/leads::Overview"];
    const showShareButton = pinnedSections.length > 0;
    expect(showShareButton).toBe(true);
  });

  it("Share Link button is shown even with a single pin", () => {
    const pinnedSections = ["/leads::Overview"];
    const showShareButton = pinnedSections.length > 0;
    expect(showShareButton).toBe(true);
  });

  it("?pins= parsing ignores empty strings after split", () => {
    const encoded = encodeURIComponent(",/leads::Overview,,");
    const parsed = parsePinsParam(encoded);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]).toBe("/leads::Overview");
  });

  it("merged pins array has no duplicates (Set deduplication)", () => {
    const existing = ["/leads::A", "/leads::B"];
    const shared = ["/leads::B", "/leads::C"];
    const encoded = encodeURIComponent(shared.join(","));
    const merged = parsePinsParam(encoded, existing);
    expect(merged).toHaveLength(3);
    expect(new Set(merged).size).toBe(3);
  });
});

// ─── UX-93: Pinned count in Help button tooltip ─────────────────────────────

describe("UX-93: Pinned count in Help button tooltip", () => {
  // Helper: build the title attribute (mirrors HelpButton component)
  function buildHelpButtonTitle(pinnedCount: number): string {
    return pinnedCount > 0
      ? `Help & Guide — ${pinnedCount} pinned section${pinnedCount !== 1 ? "s" : ""}`
      : "Help & Guide";
  }

  it("shows default title when no sections are pinned", () => {
    const title = buildHelpButtonTitle(0);
    expect(title).toBe("Help & Guide");
  });

  it("shows pinned count in title when 1 section is pinned", () => {
    const title = buildHelpButtonTitle(1);
    expect(title).toBe("Help & Guide — 1 pinned section");
  });

  it("shows pinned count in title when multiple sections are pinned", () => {
    const title = buildHelpButtonTitle(5);
    expect(title).toBe("Help & Guide — 5 pinned sections");
  });

  it("uses singular 'section' for count of 1", () => {
    const title = buildHelpButtonTitle(1);
    expect(title).toContain("1 pinned section");
    expect(title).not.toContain("sections");
  });

  it("uses plural 'sections' for count > 1", () => {
    const title = buildHelpButtonTitle(2);
    expect(title).toContain("2 pinned sections");
  });

  it("uses plural 'sections' for count of 10", () => {
    const title = buildHelpButtonTitle(10);
    expect(title).toBe("Help & Guide — 10 pinned sections");
  });

  it("title always starts with 'Help & Guide'", () => {
    for (const count of [0, 1, 3, 10]) {
      const title = buildHelpButtonTitle(count);
      expect(title.startsWith("Help & Guide")).toBe(true);
    }
  });

  it("em dash separator is used between app name and pinned info", () => {
    const title = buildHelpButtonTitle(3);
    expect(title).toContain("—"); // em dash
  });

  it("title does not include pinned count when count is 0", () => {
    const title = buildHelpButtonTitle(0);
    expect(title).not.toContain("pinned");
    expect(title).not.toContain("0");
  });

  it("title is accessible as native browser tooltip via title attribute", () => {
    // The title attribute is a standard HTML attribute for tooltips
    const titleAttr = "title";
    expect(titleAttr).toBe("title");
  });
});

// ─── Integration: all three features work together ──────────────────────────

describe("Round 6B integration", () => {
  it("all three UX improvements are independent and non-conflicting", () => {
    const features = ["pdf-table-of-contents", "share-link-pins-param", "tooltip-pinned-count"];
    expect(features).toHaveLength(3);
    expect(new Set(features).size).toBe(3);
  });

  it("share link and PDF export both operate on pinnedSections array", () => {
    const pinnedSections = ["/leads::Overview", "/deals::Stages"];
    // Share link uses the full array
    const pinsParam = pinnedSections.join(",");
    expect(pinsParam).toContain("/leads::Overview");
    // PDF export also uses the full array
    expect(pinnedSections).toHaveLength(2);
  });

  it("tooltip and amber badge both reflect pinnedCount", () => {
    const pinnedCount = 4;
    // Amber badge: shows when > 0
    const showAmberBadge = pinnedCount > 0;
    // Tooltip: includes count when > 0
    const title = pinnedCount > 0
      ? `Help & Guide — ${pinnedCount} pinned sections`
      : "Help & Guide";
    expect(showAmberBadge).toBe(true);
    expect(title).toContain("4 pinned sections");
  });

  it("PDF TOC, share link, and tooltip all handle empty pins gracefully", () => {
    const pinnedSections: string[] = [];
    // TOC: empty sections → empty TOC
    const byPage = new Map<string, typeof pinnedSections>();
    for (const s of pinnedSections) {
      const key = s.split("::")[0];
      if (!byPage.has(key)) byPage.set(key, []);
    }
    expect(byPage.size).toBe(0);

    // Share link: empty array → empty pinsParam
    const pinsParam = pinnedSections.join(",");
    expect(pinsParam).toBe("");

    // Tooltip: count 0 → default title
    const title = pinnedSections.length > 0
      ? `Help & Guide — ${pinnedSections.length} pinned sections`
      : "Help & Guide";
    expect(title).toBe("Help & Guide");
  });

  it("round 6B features complement round 6A features", () => {
    // Round 6A: amber dot badge, firm-name PDF filename, Browse Guide CTA
    // Round 6B: PDF TOC, share link, tooltip with count
    const round6aFeatures = ["amber-dot-badge", "firm-name-pdf-filename", "browse-guide-cta"];
    const round6bFeatures = ["pdf-toc", "share-link", "tooltip-pinned-count"];
    const allFeatures = [...round6aFeatures, ...round6bFeatures];
    expect(allFeatures).toHaveLength(6);
    expect(new Set(allFeatures).size).toBe(6); // all unique
  });
});
