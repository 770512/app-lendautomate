/**
 * Sprint tests for:
 *  1. Dashboard SLA alert banner (red/amber banner when loans breach overdueThresholdDays)
 *  2. Copilot Export weekly digest cron job (already implemented, verify registration)
 *  3. Collections bulk tag autocomplete chips (getPopularTags + chip UI)
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import path from "path";

const ROOT = path.resolve(__dirname, "..");
function readSrc(rel: string) {
  return readFileSync(path.join(ROOT, rel), "utf8");
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. Dashboard SLA alert banner
// ─────────────────────────────────────────────────────────────────────────────
describe("Dashboard SLA alert banner", () => {
  const src = readSrc("client/src/pages/Dashboard.tsx");

  it("fetches getDelinquentItems on the Dashboard", () => {
    expect(src).toContain("trpc.servicing.getDelinquentItems.useQuery");
  });

  it("reads overdueThresholdDays from tenantSettingsData", () => {
    expect(src).toContain("overdueThresholdDays");
    expect(src).toContain("tenantSettingsData?.overdueThresholdDays");
  });

  it("computes slaBreachedCount by filtering items by daysPastDue >= threshold", () => {
    expect(src).toContain("slaBreachedCount");
    expect(src).toContain("daysPastDue");
    expect(src).toContain("overdueThresholdDays");
  });

  it("shows the SLA banner only when slaBreachedCount > 0 and not dismissed", () => {
    expect(src).toContain("showSlaBanner");
    expect(src).toContain("slaBreachedCount > 0");
    expect(src).toContain("slaBannerDismissed");
  });

  it("persists banner dismissal in localStorage", () => {
    expect(src).toContain("slaBannerKey");
    expect(src).toContain("localStorage.setItem");
    expect(src).toContain("localStorage.getItem");
  });

  it("renders a red border/background for the SLA banner", () => {
    expect(src).toContain("border-red-200");
    expect(src).toContain("bg-red-50");
  });

  it("renders a 'View Delinquent Loans' button that navigates to /loans/delinquent", () => {
    expect(src).toContain("View Delinquent Loans");
    expect(src).toContain("/loans/delinquent");
  });

  it("shows the threshold value in the banner message", () => {
    expect(src).toContain("{overdueThresholdDays}-day overdue threshold");
  });

  it("renders a dismiss button with aria-label", () => {
    expect(src).toContain("Dismiss SLA banner");
    expect(src).toContain("dismissSlaBanner");
  });

  it("renders the SLA banner before the setup banner in the JSX", () => {
    const slaIdx = src.indexOf("SLA Overdue Banner");
    const setupIdx = src.indexOf("Setup Incomplete Banner");
    expect(slaIdx).toBeGreaterThan(-1);
    expect(setupIdx).toBeGreaterThan(-1);
    expect(slaIdx).toBeLessThan(setupIdx);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. Copilot Export weekly digest cron
// ─────────────────────────────────────────────────────────────────────────────
describe("Copilot Export weekly digest cron", () => {
  it("copilot-audit-digest-cron.ts exists", () => {
    const src = readSrc("server/copilot-audit-digest-cron.ts");
    expect(src.length).toBeGreaterThan(100);
  });

  it("cron queries copilot_export_logs for the past 7 days", () => {
    const src = readSrc("server/copilot-audit-digest-cron.ts");
    expect(src).toMatch(/7\s*\*\s*24|7.*days|sevenDaysAgo/i);
  });

  it("cron generates a CSV from the export log rows", () => {
    const src = readSrc("server/copilot-audit-digest-cron.ts");
    expect(src).toMatch(/csv|CSV/);
  });

  it("cron sends email to tenant admins", () => {
    const src = readSrc("server/copilot-audit-digest-cron.ts");
    expect(src).toMatch(/email|sendEmail|resend|Resend/i);
  });

  it("cron is registered in the server core index or cron registry", () => {
    // Check either server/index.ts or a cron registry file
    let registered = false;
    const filesToCheck = [
      "server/index.ts",
      "server/_core/index.ts",
      "server/crons.ts",
      "server/cron.ts",
    ];
    for (const f of filesToCheck) {
      try {
        const content = readSrc(f);
        if (content.includes("copilot-audit-digest") || content.includes("copilotAuditDigest")) {
          registered = true;
          break;
        }
      } catch {
        // file doesn't exist, skip
      }
    }
    expect(registered).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. Collections bulk tag autocomplete chips
// ─────────────────────────────────────────────────────────────────────────────
describe("Collections bulk tag autocomplete chips", () => {
  const collectionsSrc = readSrc("client/src/pages/Collections.tsx");
  const copilotRouterSrc = readSrc("server/routers/copilot.ts");

  it("Collections.tsx calls trpc.copilot.getPopularTags.useQuery", () => {
    expect(collectionsSrc).toContain("getPopularTags.useQuery");
  });

  it("getPopularTags query is enabled only when the bulk tag dialog is open", () => {
    expect(collectionsSrc).toContain("enabled: showBulkTagDialog");
  });

  it("getPopularTags query has a staleTime to avoid excessive refetches", () => {
    expect(collectionsSrc).toContain("staleTime: 60_000");
  });

  it("popularTags array is derived from the query response", () => {
    expect(collectionsSrc).toContain("popularTags");
    expect(collectionsSrc).toContain("popularTagsData?.tags");
  });

  it("renders popular tag chips only when popularTags.length > 0", () => {
    expect(collectionsSrc).toContain("popularTags.length > 0");
  });

  it("renders a 'Popular tags' label above the chips", () => {
    expect(collectionsSrc).toContain("Popular tags");
  });

  it("chip buttons are disabled when 3 tags are already selected", () => {
    expect(collectionsSrc).toContain("disabled={bulkTags.length >= 3}");
  });

  it("clicking a chip adds the tag to bulkTags", () => {
    expect(collectionsSrc).toContain("setBulkTags((prev) => [...prev, t])");
  });

  it("chips already in bulkTags are filtered out", () => {
    expect(collectionsSrc).toContain(".filter((t) => !bulkTags.includes(t))");
  });

  it("getPopularTags procedure exists in copilot router", () => {
    expect(copilotRouterSrc).toContain("getPopularTags: protectedProcedure");
  });

  it("getPopularTags procedure is not duplicated in the router", () => {
    const matches = (copilotRouterSrc.match(/getPopularTags: protectedProcedure/g) ?? []).length;
    expect(matches).toBe(1);
  });

  it("getPopularTags returns { tags } array with tag and count fields", () => {
    expect(copilotRouterSrc).toContain("return { tags }");
    expect(copilotRouterSrc).toContain("tag: String(r.tag)");
    expect(copilotRouterSrc).toContain("count: Number(r.freq)");
  });

  it("getPopularTags uses SQL to explode JSON tags array and count frequency", () => {
    expect(copilotRouterSrc).toContain("JSON_UNQUOTE");
    expect(copilotRouterSrc).toContain("JSON_EXTRACT");
    expect(copilotRouterSrc).toContain("GROUP BY tag");
    expect(copilotRouterSrc).toContain("ORDER BY freq DESC");
  });

  it("getPopularTags accepts a limit parameter (max 30)", () => {
    expect(copilotRouterSrc).toContain("limit: z.number().int().min(1).max(30)");
  });
});
