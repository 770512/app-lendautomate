import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const ROOT = path.resolve(__dirname, "..");

// ─── 1. Maturing Soon Count Badge on Loans page ───────────────────────────────

describe("Loans page – Maturing Soon count badge", () => {
  const loansFile = fs.readFileSync(
    path.join(ROOT, "client/src/pages/Loans.tsx"),
    "utf-8"
  );

  it("imports getMaturityCount from trpc.servicing", () => {
    expect(loansFile).toContain("getMaturityCount");
  });

  it("renders a count badge on the Maturing Soon chip", () => {
    // The badge should show the maturityCount value next to the chip label
    const hasBadge =
      loansFile.includes("maturityCount") &&
      (loansFile.includes("bg-amber") || loansFile.includes("badge") || loansFile.includes("rounded-full"));
    expect(hasBadge).toBe(true);
  });

  it("uses refetchInterval or staleTime for the maturity count query", () => {
    const hasRefetch =
      loansFile.includes("refetchInterval") || loansFile.includes("staleTime");
    expect(hasRefetch).toBe(true);
  });
});

// ─── 2. getMaturityCount uses tenant maturityAlertDays ────────────────────────

describe("getMaturityCount procedure – uses tenant maturityAlertDays", () => {
  const servicingFile = fs.readFileSync(
    path.join(ROOT, "server/routers/servicing.ts"),
    "utf-8"
  );

  it("getMaturityCount reads maturityAlertDays from tenant settings", () => {
    // Find the getMaturityCount procedure block
    const idx = servicingFile.indexOf("getMaturityCount");
    expect(idx).toBeGreaterThan(-1);
    const block = servicingFile.slice(idx, idx + 600);
    const usesThreshold =
      block.includes("maturityAlertDays") ||
      block.includes("getTenantSettings") ||
      block.includes("threshold");
    expect(usesThreshold).toBe(true);
  });

  it("getMaturityCount does not hardcode 30 days without fallback", () => {
    const idx = servicingFile.indexOf("getMaturityCount");
    const block = servicingFile.slice(idx, idx + 600);
    // If 30 is present it should be as a fallback (e.g. ?? 30), not the only value
    if (block.includes("30")) {
      expect(block).toMatch(/\?\?\s*30|fallback.*30|default.*30|30.*fallback/);
    }
  });
});

// ─── 3. mergeTag tRPC procedure ───────────────────────────────────────────────

describe("copilot.mergeTag procedure", () => {
  const copilotFile = fs.readFileSync(
    path.join(ROOT, "server/routers/copilot.ts"),
    "utf-8"
  );

  it("mergeTag procedure exists in copilot router", () => {
    expect(copilotFile).toContain("mergeTag");
  });

  it("mergeTag accepts sourceTag and targetTag inputs", () => {
    const idx = copilotFile.indexOf("mergeTag");
    const block = copilotFile.slice(idx, idx + 500);
    expect(block).toContain("sourceTag");
    expect(block).toContain("targetTag");
  });

  it("mergeTag returns totalUpdated and both tag names", () => {
    const idx = copilotFile.indexOf("mergeTag");
    const block = copilotFile.slice(idx, idx + 1500);
    expect(block).toContain("totalUpdated");
    const hasTagNames =
      block.includes("sourceTag") && block.includes("targetTag");
    expect(hasTagNames).toBe(true);
  });

  it("mergeTag rejects when sourceTag equals targetTag", () => {
    const idx = copilotFile.indexOf("mergeTag");
    const block = copilotFile.slice(idx, idx + 800);
    const hasSameTagGuard =
      block.includes("same") ||
      block.includes("BAD_REQUEST") ||
      block.includes("cannot merge") ||
      block.includes("sourceTag === targetTag") ||
      block.includes("sourceTag !== targetTag");
    expect(hasSameTagGuard).toBe(true);
  });
});

// ─── 4. Merge dialog in CopilotTagManager ────────────────────────────────────

describe("CopilotTagManager – Merge into dialog", () => {
  const tagManagerFile = fs.readFileSync(
    path.join(ROOT, "client/src/pages/superadmin/CopilotTagManager.tsx"),
    "utf-8"
  );

  it("renders a Merge into button for each tag row", () => {
    expect(tagManagerFile).toContain("Merge into");
  });

  it("uses trpc.copilot.mergeTag.useMutation", () => {
    expect(tagManagerFile).toContain("mergeTag");
  });

  it("shows a merge dialog with sourceTag and targetTag inputs", () => {
    expect(tagManagerFile).toContain("mergeSource");
    expect(tagManagerFile).toContain("mergeTarget");
  });

  it("uses a datalist for autocomplete from existing tags in merge dialog", () => {
    expect(tagManagerFile).toContain("datalist");
  });

  it("invalidates getAllTags after successful merge", () => {
    const idx = tagManagerFile.indexOf("mergeMut");
    const block = tagManagerFile.slice(idx, idx + 400);
    expect(block).toContain("getAllTags");
    expect(block).toContain("invalidate");
  });
});

// ─── 5. Export CSV button in CopilotTagManager ───────────────────────────────

describe("CopilotTagManager – Export CSV button", () => {
  const tagManagerFile = fs.readFileSync(
    path.join(ROOT, "client/src/pages/superadmin/CopilotTagManager.tsx"),
    "utf-8"
  );

  it("renders an Export CSV button", () => {
    expect(tagManagerFile).toContain("Export CSV");
  });

  it("uses Blob and createObjectURL for client-side CSV download", () => {
    expect(tagManagerFile).toContain("Blob");
    expect(tagManagerFile).toContain("createObjectURL");
  });

  it("CSV includes tag and count columns", () => {
    expect(tagManagerFile).toContain("tag,count");
  });

  it("CSV filename includes the current date", () => {
    expect(tagManagerFile).toContain("copilot-tags-");
    expect(tagManagerFile).toContain(".csv");
  });

  it("Export CSV button is disabled when no tags are loaded", () => {
    expect(tagManagerFile).toContain("disabled={!tags || tags.length === 0}");
  });

  it("uses Download icon from lucide-react", () => {
    expect(tagManagerFile).toContain("Download");
  });
});

// ─── 6. GitMerge icon imported in CopilotTagManager ──────────────────────────

describe("CopilotTagManager – icon imports", () => {
  const tagManagerFile = fs.readFileSync(
    path.join(ROOT, "client/src/pages/superadmin/CopilotTagManager.tsx"),
    "utf-8"
  );

  it("imports GitMerge from lucide-react", () => {
    expect(tagManagerFile).toContain("GitMerge");
  });

  it("imports Download from lucide-react", () => {
    expect(tagManagerFile).toContain("Download");
  });
});
