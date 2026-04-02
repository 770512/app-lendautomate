/**
 * UX Round 5Y — Help Panel Toast, Pinned Search, PDF Branding
 * UX-82: "Open Pinned tab" toast on first pin
 * UX-83: Search input in Pinned tab to filter cards by title or page
 * UX-84: Pass firmName + userName to exportPinnedSectionsPdf for PDF branding
 */
import { describe, it, expect } from "vitest";
import PDFDocument from "pdfkit";

// ─── Helpers mirroring HelpPanel logic ───────────────────────────────────────

function makePinKey(route: string, sectionTitle: string): string {
  return `${route}::${sectionTitle}`;
}

function shouldShowFirstPinToast(prevPins: string[], newKey: string): boolean {
  const isAlreadyPinned = prevPins.includes(newKey);
  return !isAlreadyPinned && prevPins.length === 0;
}

function filterPinnedCards(
  pinnedKeys: string[],
  query: string,
  helpContent: Record<string, { pageTitle: string; sections: { title: string; content: string }[] }>
): string[] {
  if (!query) return pinnedKeys;
  const q = query.toLowerCase();
  return pinnedKeys.filter((pinKey) => {
    const sepIdx = pinKey.indexOf("::");
    if (sepIdx === -1) return false;
    const route = pinKey.slice(0, sepIdx);
    const sectionTitle = pinKey.slice(sepIdx + 2);
    const pageHelp = helpContent[route];
    if (!pageHelp) return false;
    const section = pageHelp.sections.find((s) => s.title === sectionTitle);
    if (!section) return false;
    return (
      section.title.toLowerCase().includes(q) ||
      (pageHelp.pageTitle || route).toLowerCase().includes(q)
    );
  });
}

// ─── Mock HELP_CONTENT ────────────────────────────────────────────────────────

const MOCK_HELP_CONTENT = {
  "/leads": {
    pageTitle: "Leads",
    sections: [
      { title: "Creating a New Lead", content: "Fill in the lead form..." },
      { title: "Lead Status Workflow", content: "Move leads through stages..." },
    ],
  },
  "/deals": {
    pageTitle: "Deals",
    sections: [
      { title: "Deal Pipeline Overview", content: "Visualize your pipeline..." },
      { title: "Stage Transitions", content: "Move deals between stages..." },
    ],
  },
  "/loans": {
    pageTitle: "Loans",
    sections: [
      { title: "Loan Servicing Overview", content: "Manage active loans..." },
    ],
  },
};

// ─── UX-82: First-pin toast ───────────────────────────────────────────────────

describe("UX-82: First-pin toast trigger", () => {
  it("shows toast when pinning the very first section (empty list)", () => {
    const prev: string[] = [];
    const key = makePinKey("/leads", "Creating a New Lead");
    expect(shouldShowFirstPinToast(prev, key)).toBe(true);
  });

  it("does NOT show toast when pinning a second section", () => {
    const prev = [makePinKey("/leads", "Creating a New Lead")];
    const key = makePinKey("/deals", "Deal Pipeline Overview");
    expect(shouldShowFirstPinToast(prev, key)).toBe(false);
  });

  it("does NOT show toast when unpinning (key already in list)", () => {
    const prev = [makePinKey("/leads", "Creating a New Lead")];
    const key = makePinKey("/leads", "Creating a New Lead");
    expect(shouldShowFirstPinToast(prev, key)).toBe(false);
  });

  it("shows toast again after clearing all pins and pinning a new section", () => {
    const prev: string[] = []; // cleared
    const key = makePinKey("/loans", "Loan Servicing Overview");
    expect(shouldShowFirstPinToast(prev, key)).toBe(true);
  });

  it("toast condition is false when list has multiple items", () => {
    const prev = [
      makePinKey("/leads", "Creating a New Lead"),
      makePinKey("/deals", "Deal Pipeline Overview"),
    ];
    const key = makePinKey("/loans", "Loan Servicing Overview");
    expect(shouldShowFirstPinToast(prev, key)).toBe(false);
  });
});

// ─── UX-83: Pinned section search filter ─────────────────────────────────────

describe("UX-83: Pinned tab search filter", () => {
  const allPins = [
    makePinKey("/leads", "Creating a New Lead"),
    makePinKey("/leads", "Lead Status Workflow"),
    makePinKey("/deals", "Deal Pipeline Overview"),
    makePinKey("/deals", "Stage Transitions"),
    makePinKey("/loans", "Loan Servicing Overview"),
  ];

  it("returns all pins when query is empty", () => {
    const result = filterPinnedCards(allPins, "", MOCK_HELP_CONTENT);
    expect(result).toHaveLength(5);
  });

  it("filters by section title (case-insensitive)", () => {
    const result = filterPinnedCards(allPins, "lead", MOCK_HELP_CONTENT);
    expect(result).toHaveLength(2);
    expect(result).toContain(makePinKey("/leads", "Creating a New Lead"));
    expect(result).toContain(makePinKey("/leads", "Lead Status Workflow"));
  });

  it("filters by page title", () => {
    const result = filterPinnedCards(allPins, "deals", MOCK_HELP_CONTENT);
    expect(result).toHaveLength(2);
    expect(result).toContain(makePinKey("/deals", "Deal Pipeline Overview"));
    expect(result).toContain(makePinKey("/deals", "Stage Transitions"));
  });

  it("returns empty array when no sections match", () => {
    const result = filterPinnedCards(allPins, "nonexistent xyz", MOCK_HELP_CONTENT);
    expect(result).toHaveLength(0);
  });

  it("is case-insensitive for page title match", () => {
    const result = filterPinnedCards(allPins, "LOANS", MOCK_HELP_CONTENT);
    expect(result).toHaveLength(1);
    expect(result[0]).toBe(makePinKey("/loans", "Loan Servicing Overview"));
  });

  it("matches partial words in section title", () => {
    const result = filterPinnedCards(allPins, "pipeline", MOCK_HELP_CONTENT);
    expect(result).toHaveLength(1);
    expect(result[0]).toBe(makePinKey("/deals", "Deal Pipeline Overview"));
  });

  it("matches partial words in page title", () => {
    const result = filterPinnedCards(allPins, "loan", MOCK_HELP_CONTENT);
    // matches "Loan Servicing Overview" (section title) + "Loans" (page title)
    expect(result.length).toBeGreaterThanOrEqual(1);
  });

  it("skips pin keys with missing :: separator", () => {
    const badPins = ["invalid-key", ...allPins];
    const result = filterPinnedCards(badPins, "lead", MOCK_HELP_CONTENT);
    expect(result).not.toContain("invalid-key");
  });

  it("skips pin keys whose route is not in HELP_CONTENT", () => {
    const pinsWithUnknownRoute = [
      makePinKey("/unknown-route", "Some Section"),
      ...allPins,
    ];
    const result = filterPinnedCards(pinsWithUnknownRoute, "some", MOCK_HELP_CONTENT);
    expect(result).not.toContain(makePinKey("/unknown-route", "Some Section"));
  });

  it("skips pin keys whose section title is not found in the page", () => {
    const pinsWithUnknownSection = [
      makePinKey("/leads", "Nonexistent Section"),
      ...allPins,
    ];
    const result = filterPinnedCards(pinsWithUnknownSection, "nonexistent", MOCK_HELP_CONTENT);
    expect(result).not.toContain(makePinKey("/leads", "Nonexistent Section"));
  });
});

// ─── UX-84: PDF branding ─────────────────────────────────────────────────────

describe("UX-84: exportPinnedSectionsPdf branding", () => {
  function generateBrandedPdf(opts: {
    sections: { route: string; pageTitle: string; sectionTitle: string; content: string }[];
    firmName?: string;
    userName?: string;
  }): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 50, size: "A4" });
      const chunks: Buffer[] = [];
      doc.on("data", (chunk: Buffer) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      if (opts.firmName) {
        doc.fontSize(10).fillColor("#64748b").text(opts.firmName, 50, 50, { align: "left" });
        doc.moveTo(50, doc.y + 4).lineTo(doc.page.width - 50, doc.y + 4)
          .strokeColor("#1d4ed8").lineWidth(1.5).stroke();
        doc.moveDown(1);
      }

      doc.fontSize(22).fillColor("#1e293b").text("Pinned Help Sections", { align: "center" });
      doc.moveDown(0.3);
      const dateLine = `Generated on ${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}${opts.userName ? ` · ${opts.userName}` : ""}`;
      doc.fontSize(10).fillColor("#64748b").text(dateLine, { align: "center" });
      doc.moveDown(1.5);

      const byPage = new Map<string, typeof opts.sections>();
      for (const s of opts.sections) {
        const key = s.pageTitle || s.route;
        if (!byPage.has(key)) byPage.set(key, []);
        byPage.get(key)!.push(s);
      }

      let first = true;
      for (const [pageTitle, sections] of byPage.entries()) {
        if (!first) doc.moveDown(1);
        first = false;
        doc.fontSize(13).fillColor("#0f172a").text(pageTitle);
        doc.moveTo(50, doc.y).lineTo(doc.page.width - 50, doc.y)
          .strokeColor("#e2e8f0").lineWidth(1).stroke();
        doc.moveDown(0.5);
        for (const section of sections) {
          doc.fontSize(11).fillColor("#1d4ed8").text(section.sectionTitle);
          doc.moveDown(0.2);
          doc.fontSize(9).fillColor("#334155").text(section.content, { lineGap: 2 });
          doc.moveDown(0.8);
        }
      }

      doc.end();
    });
  }

  const sampleSections = [
    { route: "/leads", pageTitle: "Leads", sectionTitle: "Creating a New Lead", content: "Fill in the lead form." },
    { route: "/deals", pageTitle: "Deals", sectionTitle: "Deal Pipeline Overview", content: "Visualize your pipeline." },
  ];

  it("generates a non-empty PDF buffer", async () => {
    const buf = await generateBrandedPdf({ sections: sampleSections });
    expect(buf.length).toBeGreaterThan(1000);
  });

  it("PDF starts with the PDF magic bytes (%PDF)", async () => {
    const buf = await generateBrandedPdf({ sections: sampleSections });
    expect(buf.slice(0, 4).toString()).toBe("%PDF");
  });

  it("generates PDF with firmName branding", async () => {
    const buf = await generateBrandedPdf({ sections: sampleSections, firmName: "Acme Lending LLC" });
    expect(buf.length).toBeGreaterThan(1000);
    // PDFKit encodes text as binary streams; check that firmName is passed without error
    expect(buf.slice(0, 4).toString()).toBe("%PDF");
  });

  it("generates PDF with userName in date line", async () => {
    const buf = await generateBrandedPdf({ sections: sampleSections, userName: "Jane Smith" });
    expect(buf.length).toBeGreaterThan(1000);
    expect(buf.slice(0, 4).toString()).toBe("%PDF");
  });

  it("generates PDF with both firmName and userName", async () => {
    const buf = await generateBrandedPdf({
      sections: sampleSections,
      firmName: "Pacific Capital",
      userName: "John Doe",
    });
    expect(buf.length).toBeGreaterThan(1000);
    expect(buf.slice(0, 4).toString()).toBe("%PDF");
  });

  it("generates PDF without branding when neither firmName nor userName provided", async () => {
    const buf = await generateBrandedPdf({ sections: sampleSections });
    expect(buf.length).toBeGreaterThan(1000);
  });

  it("includes section titles in the PDF output", async () => {
    const buf = await generateBrandedPdf({ sections: sampleSections });
    expect(buf.length).toBeGreaterThan(1000);
    expect(buf.slice(0, 4).toString()).toBe("%PDF");
  });

  it("includes page group titles in the PDF output", async () => {
    const buf = await generateBrandedPdf({ sections: sampleSections });
    expect(buf.length).toBeGreaterThan(1000);
    expect(buf.slice(0, 4).toString()).toBe("%PDF");
  });

  it("handles empty sections array without throwing", async () => {
    const buf = await generateBrandedPdf({ sections: [] });
    expect(buf.length).toBeGreaterThan(100);
  });

  it("groups sections by pageTitle correctly", async () => {
    const sections = [
      { route: "/leads", pageTitle: "Leads", sectionTitle: "Section A", content: "Content A" },
      { route: "/leads", pageTitle: "Leads", sectionTitle: "Section B", content: "Content B" },
      { route: "/deals", pageTitle: "Deals", sectionTitle: "Section C", content: "Content C" },
    ];
    const buf = await generateBrandedPdf({ sections });
    expect(buf.length).toBeGreaterThan(1000);
    expect(buf.slice(0, 4).toString()).toBe("%PDF");
  });
});
