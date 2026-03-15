import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const ROOT = path.resolve(__dirname, "..");

// ─── Helper ────────────────────────────────────────────────────────────────
function readFile(rel: string) {
  return fs.readFileSync(path.join(ROOT, rel), "utf-8");
}

// ─── 1. Sidebar maturing-soon count badge ──────────────────────────────────
describe("Sidebar maturing-soon count badge", () => {
  it("getMaturityCount procedure uses tenant maturityAlertDays setting", () => {
    const servicing = readFile("server/routers/servicing.ts");
    const slice = servicing.slice(servicing.indexOf("getMaturityCount"));
    expect(slice).toContain("maturityAlertDays");
    expect(slice).toContain("getTenantSettings");
  });

  it("AppLayout fetches maturityCount with a refetchInterval", () => {
    const layout = readFile("client/src/components/AppLayout.tsx");
    const slice = layout.slice(layout.indexOf("getMaturityCount"));
    expect(slice).toContain("refetchInterval");
  });

  it("AppLayout renders an amber badge with maturityCount on the Loans nav link", () => {
    const layout = readFile("client/src/components/AppLayout.tsx");
    expect(layout).toContain("maturityCount");
    // Badge should be amber coloured — bg-amber-500 class used on the badge span
    expect(layout).toContain("bg-amber-500");
  });
});

// ─── 2. CopilotSearch uses getAllTags as chip source ────────────────────────
describe("CopilotSearch tag filter uses getAllTags", () => {
  it("CopilotSearch imports and calls getAllTags instead of getPopularTags for chips", () => {
    const page = readFile("client/src/pages/CopilotSearch.tsx");
    expect(page).toContain("getAllTags");
    // Should NOT use getPopularTags for the chip source anymore
    const popularTagsQueryIdx = page.indexOf("getPopularTags.useQuery");
    expect(popularTagsQueryIdx).toBe(-1);
  });

  it("CopilotSearch sorts getAllTags by count and slices to 15", () => {
    const page = readFile("client/src/pages/CopilotSearch.tsx");
    expect(page).toContain(".sort(");
    expect(page).toContain(".slice(0, 15)");
  });

  it("CopilotSearch passes selectedTags to searchConversations query", () => {
    const page = readFile("client/src/pages/CopilotSearch.tsx");
    expect(page).toContain("tags: selectedTags");
  });
});

// ─── 3. bulkRenameTags procedure ───────────────────────────────────────────
describe("bulkRenameTags tRPC procedure", () => {
  it("bulkRenameTags procedure exists in copilot router", () => {
    const copilot = readFile("server/routers/copilot.ts");
    expect(copilot).toContain("bulkRenameTags");
  });

  it("bulkRenameTags accepts renames array with oldTag and newTag", () => {
    const copilot = readFile("server/routers/copilot.ts");
    const slice = copilot.slice(copilot.indexOf("bulkRenameTags"));
    expect(slice).toContain("renames");
    expect(slice).toContain("oldTag");
    expect(slice).toContain("newTag");
  });

  it("bulkRenameTags uses JSON_SEARCH to find conversations with matching tags", () => {
    const copilot = readFile("server/routers/copilot.ts");
    const slice = copilot.slice(copilot.indexOf("bulkRenameTags"));
    expect(slice).toContain("JSON_SEARCH");
  });

  it("bulkRenameTags returns results array and totalUpdated count", () => {
    const copilot = readFile("server/routers/copilot.ts");
    const slice = copilot.slice(copilot.indexOf("bulkRenameTags"));
    expect(slice).toContain("results");
    expect(slice).toContain("totalUpdated");
  });

  it("bulkRenameTags skips pairs where oldTag === newTag", () => {
    const copilot = readFile("server/routers/copilot.ts");
    const slice = copilot.slice(copilot.indexOf("bulkRenameTags"));
    expect(slice).toContain("skipped");
    expect(slice).toContain("oldTag === newTag");
  });

  it("bulkRenameTags input schema limits array to max 200 renames", () => {
    const copilot = readFile("server/routers/copilot.ts");
    const slice = copilot.slice(copilot.indexOf("bulkRenameTags"));
    expect(slice).toContain(".max(200)");
  });
});

// ─── 4. CopilotTagManager CSV import UI ────────────────────────────────────
describe("CopilotTagManager CSV import UI", () => {
  it("CopilotTagManager has an Import CSV Renames button", () => {
    const page = readFile("client/src/pages/superadmin/CopilotTagManager.tsx");
    expect(page).toContain("Import CSV Renames");
  });

  it("CopilotTagManager has a hidden file input for CSV upload", () => {
    const page = readFile("client/src/pages/superadmin/CopilotTagManager.tsx");
    expect(page).toContain('type="file"');
    expect(page).toContain('.csv');
  });

  it("CopilotTagManager calls bulkRenameTags mutation on Apply", () => {
    const page = readFile("client/src/pages/superadmin/CopilotTagManager.tsx");
    expect(page).toContain("bulkRenameTags");
    expect(page).toContain("bulkRenameMut");
  });

  it("CopilotTagManager parseCsv function handles header row skip", () => {
    const page = readFile("client/src/pages/superadmin/CopilotTagManager.tsx");
    expect(page).toContain("parseCsv");
    expect(page).toContain("startsWith");
  });

  it("CopilotTagManager shows a preview table with valid/invalid rows", () => {
    const page = readFile("client/src/pages/superadmin/CopilotTagManager.tsx");
    expect(page).toContain("csvRows");
    expect(page).toContain("valid");
    expect(page).toContain("invalidRows");
  });

  it("CopilotTagManager shows results table after successful bulk rename", () => {
    const page = readFile("client/src/pages/superadmin/CopilotTagManager.tsx");
    expect(page).toContain("bulkResults");
    expect(page).toContain("totalUpdated");
  });
});

// ─── 5. Maturing soon filter on Loans list ─────────────────────────────────
describe("Maturing soon filter on Loans list", () => {
  it("Loans page reads ?filter=maturing URL param on mount", () => {
    const loans = readFile("client/src/pages/Loans.tsx");
    expect(loans).toContain("filter=maturing");
  });

  it("Loans page has a Maturing Soon quick-filter chip", () => {
    const loans = readFile("client/src/pages/Loans.tsx");
    expect(loans).toMatch(/[Mm]aturing [Ss]oon/);
  });

  it("listLoans db helper accepts maturingSoon filter", () => {
    const db = readFile("server/servicing.db.ts");
    expect(db).toContain("maturingSoon");
    expect(db).toContain("maturityDate");
  });
});
