/**
 * UX Round 9 Tests
 *
 * UX-100: data-tour attributes in DealDetail panel (conditions, documents, timeline, notes)
 * UX-101: deals-tour updated with timeline and notes steps
 * UX-102: triggerContentGapDigest mutation in helpSearchAnalytics router
 * UX-103: Send Test Digest button in AdminHelpAnalytics
 * UX-104: Loom URL format instructions banner in AdminHelpVideos
 * UX-105: Seeded Leads videos use correct Loom embed URL format
 */

import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";

const ROOT = join(__dirname, "..");

function readClient(relPath: string) {
  return readFileSync(join(ROOT, "client/src", relPath), "utf-8");
}

function readServer(relPath: string) {
  return readFileSync(join(ROOT, "server", relPath), "utf-8");
}

// ─── UX-100: data-tour attributes in DealDetail ───────────────────────────────

describe("UX-100: data-tour attributes in DealDetail panel", () => {
  const dealDetail = readClient("pages/DealDetail.tsx");

  it("has data-tour='deal-conditions' on the conditions tab content", () => {
    expect(dealDetail).toContain('data-tour="deal-conditions"');
  });

  it("has data-tour='deal-documents' on the documents tab content", () => {
    expect(dealDetail).toContain('data-tour="deal-documents"');
  });

  it("has data-tour='deal-timeline' on the timeline tab content", () => {
    expect(dealDetail).toContain('data-tour="deal-timeline"');
  });

  it("has data-tour='deal-notes' on the notes tab content", () => {
    expect(dealDetail).toContain('data-tour="deal-notes"');
  });

  it("conditions data-tour is on the flex container inside TabsContent", () => {
    // Ensure the attribute is on the inner div, not the TabsContent itself
    expect(dealDetail).toContain(
      'data-tour="deal-conditions"'
    );
    // TabsContent value="conditions" should come before the data-tour attr
    const condIdx = dealDetail.indexOf('value="conditions"');
    const tourIdx = dealDetail.indexOf('data-tour="deal-conditions"');
    expect(condIdx).toBeGreaterThan(-1);
    expect(tourIdx).toBeGreaterThan(condIdx);
  });
});

// ─── UX-101: deals-tour updated with timeline and notes steps ─────────────────

describe("UX-101: deals-tour has timeline and notes steps", () => {
  const useTour = readClient("hooks/useTour.ts");

  it("deals-tour definition exists", () => {
    expect(useTour).toContain('"deals-tour"');
  });

  it("deals-tour references deal-timeline selector", () => {
    expect(useTour).toContain("[data-tour='deal-timeline']");
  });

  it("deals-tour references deal-notes selector", () => {
    expect(useTour).toContain("[data-tour='deal-notes']");
  });

  it("deals-tour has Deal Timeline step title", () => {
    expect(useTour).toContain("Deal Timeline");
  });

  it("deals-tour has Internal Notes step title", () => {
    expect(useTour).toContain("Internal Notes");
  });

  it("deals-tour still has conditions and documents steps", () => {
    expect(useTour).toContain("[data-tour='deal-conditions']");
    expect(useTour).toContain("[data-tour='deal-documents']");
  });

  it("deals-tour has at least 6 steps (intro + pipeline + filters + conditions + documents + timeline + notes)", () => {
    // Count steps in deals-tour by counting attachTo occurrences after "deals-tour"
    const dealsStart = useTour.indexOf('"deals-tour"');
    const dealsEnd = useTour.indexOf('"deal-structuring-tour"');
    const dealsTourSection = useTour.slice(dealsStart, dealsEnd);
    const stepCount = (dealsTourSection.match(/title:/g) ?? []).length;
    expect(stepCount).toBeGreaterThanOrEqual(6);
  });
});

// ─── UX-102: triggerContentGapDigest mutation in helpSearchAnalytics router ───

describe("UX-102: triggerContentGapDigest mutation in helpSearchAnalytics router", () => {
  const router = readServer("routers/helpSearchAnalytics.ts");

  it("imports sendHelpContentGapDigest from help-content-gap-cron", () => {
    expect(router).toContain('from "../help-content-gap-cron"');
    expect(router).toContain("sendHelpContentGapDigest");
  });

  it("exports triggerContentGapDigest mutation", () => {
    expect(router).toContain("triggerContentGapDigest");
  });

  it("triggerContentGapDigest uses adminProcedure", () => {
    const triggerIdx = router.indexOf("triggerContentGapDigest");
    const adminIdx = router.indexOf("adminProcedure", triggerIdx);
    // adminProcedure should appear within 100 chars after the mutation name
    expect(adminIdx - triggerIdx).toBeLessThan(100);
  });

  it("triggerContentGapDigest calls sendHelpContentGapDigest", () => {
    const triggerIdx = router.indexOf("triggerContentGapDigest");
    const callIdx = router.indexOf("sendHelpContentGapDigest()", triggerIdx);
    expect(callIdx).toBeGreaterThan(triggerIdx);
  });

  it("triggerContentGapDigest returns success message", () => {
    expect(router).toContain('"Help content gap digest sent successfully"');
  });

  it("triggerContentGapDigest has error handling", () => {
    const triggerIdx = router.indexOf("triggerContentGapDigest");
    const catchIdx = router.indexOf("catch", triggerIdx);
    expect(catchIdx).toBeGreaterThan(triggerIdx);
  });
});

// ─── UX-103: Send Test Digest button in AdminHelpAnalytics ────────────────────

describe("UX-103: Send Test Digest button in AdminHelpAnalytics", () => {
  const page = readClient("pages/AdminHelpAnalytics.tsx");

  it("imports Send and Loader2 icons", () => {
    expect(page).toContain("Send");
    expect(page).toContain("Loader2");
  });

  it("uses triggerContentGapDigest mutation", () => {
    expect(page).toContain("triggerContentGapDigest");
    expect(page).toContain("triggerDigest");
  });

  it("shows Send Test Digest button text", () => {
    expect(page).toContain("Send Test Digest");
  });

  it("button is disabled while pending", () => {
    expect(page).toContain("triggerDigest.isPending");
    expect(page).toContain("disabled={triggerDigest.isPending}");
  });

  it("shows spinner while pending", () => {
    expect(page).toContain("animate-spin");
  });

  it("shows success toast on success", () => {
    expect(page).toContain("toast.success");
    expect(page).toContain("Digest sent successfully");
  });

  it("shows error toast on failure", () => {
    expect(page).toContain("toast.error");
    expect(page).toContain("Failed to send digest");
  });

  it("button has descriptive title attribute for accessibility", () => {
    expect(page).toContain("title=");
    expect(page).toContain("Monday cron");
  });
});

// ─── UX-104: Loom URL format instructions banner in AdminHelpVideos ───────────

describe("UX-104: Loom URL format instructions banner in AdminHelpVideos", () => {
  const page = readClient("pages/AdminHelpVideos.tsx");

  it("imports Info icon from lucide-react", () => {
    expect(page).toContain("Info");
  });

  it("shows 'How to add a Loom video' heading", () => {
    expect(page).toContain("How to add a Loom video");
  });

  it("shows the correct Loom embed URL format", () => {
    expect(page).toContain("https://www.loom.com/embed/YOUR_VIDEO_ID");
  });

  it("shows the YouTube embed URL format as alternative", () => {
    expect(page).toContain("https://www.youtube.com/embed/VIDEO_ID");
  });

  it("links to loom.com", () => {
    expect(page).toContain("https://www.loom.com");
  });

  it("has 3-step numbered instructions", () => {
    expect(page).toContain("list-decimal");
  });

  it("instructions mention Share → Embed workflow", () => {
    expect(page).toContain("Share");
    expect(page).toContain("Embed");
  });
});

// ─── UX-105: Seeded Leads videos use correct Loom embed URL format ────────────

describe("UX-105: Seeded Leads videos use correct Loom embed URL format", () => {
  const seedScript = readFileSync(
    join(ROOT, "scripts/seed-leads-video.mjs"),
    "utf-8"
  );

  it("seed script exists", () => {
    expect(seedScript).toBeTruthy();
  });

  it("seed script targets /leads route", () => {
    expect(seedScript).toContain("/leads");
  });

  it("seed script uses loom.com/embed URL format", () => {
    expect(seedScript).toContain("loom.com/embed");
  });

  it("seed script inserts at least 2 videos for the Leads page", () => {
    const insertCount = (seedScript.match(/loom\.com\/embed/g) ?? []).length;
    expect(insertCount).toBeGreaterThanOrEqual(2);
  });

  it("seed script has descriptive titles", () => {
    expect(seedScript).toContain("Leads");
  });

  it("seed script includes Leads Overview video", () => {
    expect(seedScript).toContain("Leads Overview");
  });

  it("seed script includes Lead Scoring video", () => {
    expect(seedScript).toContain("Lead Scoring");
  });

  it("seed script has placeholder URLs that can be replaced", () => {
    expect(seedScript).toContain("placeholder-leads-overview");
    expect(seedScript).toContain("placeholder-lead-scoring");
  });
});
