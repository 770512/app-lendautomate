/**
 * sprint-broker-notif-payoff.test.ts
 *
 * TDD tests for three features:
 * 1. Broker help entries — expanded /brokers and /broker-portal with commission ledger,
 *    magic-link login, and submission queue sections (≥ 7 sections, ≥ 4 tips each)
 * 2. Notification grouping/batching — rapid notifications batched into a single toast
 *    ("N new notifications") using a debounce ref in NotificationBell
 * 3. Payoff letter PDF preview link — "View PDF" button in the payoff email preview dialog
 *    that opens the S3 letterUrl; previewPayoffLetterEmail returns letterUrl in its payload
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

const ROOT = resolve(__dirname, "..");

const helpPanelSrc = readFileSync(
  resolve(ROOT, "client/src/components/HelpPanel.tsx"),
  "utf8"
);
const bellSrc = readFileSync(
  resolve(ROOT, "client/src/components/NotificationBell.tsx"),
  "utf8"
);
const loanDetailSrc = readFileSync(
  resolve(ROOT, "client/src/pages/LoanDetail.tsx"),
  "utf8"
);
const servicingSrc = readFileSync(
  resolve(ROOT, "server/routers/servicing.ts"),
  "utf8"
);

// ── Helper: extract body of a HELP_CONTENT entry ──────────────────────────────
function getSectionContent(path: string): string {
  const escaped = path.replace(/\//g, "\\/");
  const regex = new RegExp(`"${escaped}":\\s*\\{([\\s\\S]*?)\\},\\s*(?:"\/|const |};)`, "m");
  const match = helpPanelSrc.match(regex);
  if (match) return match[1];
  const regex2 = new RegExp(`"${escaped}":\\s*\\{([\\s\\S]*?)\\}\\s*\\n\\};`, "m");
  const match2 = helpPanelSrc.match(regex2);
  return match2 ? match2[1] : "";
}
function countSections(path: string): number {
  const body = getSectionContent(path);
  return (body.match(/\btitle:/g) || []).length;
}
function countTips(path: string): number {
  const body = getSectionContent(path);
  const tipsSection = body.match(/tips:\s*\[([\s\S]*?)\]/);
  if (!tipsSection) return 0;
  return (tipsSection[1].match(/"[^"]+"/g) || []).length;
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. Broker Help Entries — /brokers (expanded)
// ─────────────────────────────────────────────────────────────────────────────
describe("/brokers help content — expanded with commission ledger, magic-link, submission queue", () => {
  it("has at least 7 sections", () => {
    expect(countSections("/brokers")).toBeGreaterThanOrEqual(7);
  });

  it("covers Commission Ledger in detail (bar chart, paid vs pending, Record Commission)", () => {
    const body = getSectionContent("/brokers");
    expect(body.toLowerCase()).toMatch(/commission.*ledger|ledger.*commission|bar chart|paid.*pending|record commission/);
  });

  it("covers magic-link login for broker portal access", () => {
    const body = getSectionContent("/brokers");
    expect(body.toLowerCase()).toMatch(/magic.?link|magic link|no password|passwordless/);
  });

  it("covers submission queue / review workflow (status changes, conversion to deal)", () => {
    const body = getSectionContent("/brokers");
    expect(body.toLowerCase()).toMatch(/submission.*queue|queue.*submission|under review|converted|submission.*status/);
  });

  it("covers broker performance metrics or ranking", () => {
    const body = getSectionContent("/brokers");
    expect(body.toLowerCase()).toMatch(/performance|ranking|leaderboard|volume|metrics|top broker/);
  });

  it("covers resending the magic-link or managing broker access", () => {
    const body = getSectionContent("/brokers");
    expect(body.toLowerCase()).toMatch(/resend|re-send|access.*manage|manage.*access|deactivate|suspend|revoke/);
  });

  it("has at least 4 tips", () => {
    expect(countTips("/brokers")).toBeGreaterThanOrEqual(4);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. Broker Help Entries — /broker-portal (expanded)
// ─────────────────────────────────────────────────────────────────────────────
describe("/broker-portal help content — expanded with magic-link login, submission queue, commission detail", () => {
  it("has at least 7 sections", () => {
    expect(countSections("/broker-portal")).toBeGreaterThanOrEqual(7);
  });

  it("covers magic-link login flow in detail", () => {
    const body = getSectionContent("/broker-portal");
    expect(body.toLowerCase()).toMatch(/magic.?link|magic link|no password|passwordless|click.*link|link.*inbox/);
  });

  it("covers submission queue / My Deals tab with status tracking", () => {
    const body = getSectionContent("/broker-portal");
    expect(body.toLowerCase()).toMatch(/submission.*queue|my deals|deal.*status|status.*deal|under review|draft.*submit/);
  });

  it("covers commission statement download", () => {
    const body = getSectionContent("/broker-portal");
    expect(body.toLowerCase()).toMatch(/commission.*statement|statement.*download|download.*statement|commission.*pdf|pdf.*commission/);
  });

  it("covers profile management or notification preferences", () => {
    const body = getSectionContent("/broker-portal");
    expect(body.toLowerCase()).toMatch(/profile|notification.*pref|pref.*notification|account.*setting|setting.*account/);
  });

  it("covers draft saving / auto-save in the submission wizard", () => {
    const body = getSectionContent("/broker-portal");
    expect(body.toLowerCase()).toMatch(/draft|auto.?save|save.*progress|return.*later/);
  });

  it("has at least 4 tips", () => {
    expect(countTips("/broker-portal")).toBeGreaterThanOrEqual(4);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. Notification Batching / Grouping — rapid notifications show single toast
// ─────────────────────────────────────────────────────────────────────────────
describe("Notification batching — rapid notifications batched into a single toast", () => {
  it("NotificationBell uses useRef to track a pending notification batch count", () => {
    // Should have a ref for pending count or batch timer
    expect(bellSrc).toMatch(/pendingCount|batchCount|notifBatch|batchRef|pendingRef|pendingNotif/);
  });

  it("NotificationBell uses setTimeout or debounce to delay the toast", () => {
    // Batching requires a timer to coalesce rapid events
    expect(bellSrc).toMatch(/setTimeout|debounce|batchTimer|flushTimer|batchDelay/);
  });

  it("NotificationBell shows a batched toast message when count > 1", () => {
    // Should show 'N new notifications' when multiple arrive rapidly
    expect(bellSrc).toMatch(/new notification|notifications|notif.*count|count.*notif/i);
  });

  it("NotificationBell imports useRef for the batch timer", () => {
    // useRef must be imported to hold the timer ref
    expect(bellSrc).toMatch(/useRef/);
  });

  it("NotificationBell clears the batch timer on unmount or when the panel opens", () => {
    // Should clearTimeout to prevent memory leaks
    expect(bellSrc).toMatch(/clearTimeout/);
  });

  it("batched toast uses the stable NEW_NOTIF_TOAST_ID so rapid events don't stack", () => {
    // The toast should still use the stable ID to prevent stacking
    expect(bellSrc).toMatch(/NEW_NOTIF_TOAST_ID/);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. Payoff Letter PDF Preview Link — View PDF button in email preview dialog
// ─────────────────────────────────────────────────────────────────────────────
describe("Payoff letter PDF preview link — View PDF button in email preview dialog", () => {
  it("previewPayoffLetterEmail procedure returns letterUrl in its payload", () => {
    // The procedure must include letterUrl (from req.letterUrl) in the return object
    const idx = servicingSrc.indexOf("previewPayoffLetterEmail");
    const block = servicingSrc.slice(idx, idx + 5000);
    expect(block).toMatch(/letterUrl/);
  });

  it("previewPayoffLetterEmail selects letterUrl from the payoffRequests row", () => {
    // Must read req.letterUrl from the database row
    const idx = servicingSrc.indexOf("previewPayoffLetterEmail");
    const block = servicingSrc.slice(idx, idx + 5000);
    expect(block).toMatch(/req\.letterUrl|letterUrl.*req|select.*letterUrl/i);
  });

  it("LoanDetail preview dialog has a View PDF button or link", () => {
    // Should render a button/link with 'View PDF' or 'Open PDF' text near the preview dialog
    const idx = loanDetailSrc.indexOf("<Dialog open={previewOpen}");
    const block = loanDetailSrc.slice(idx, idx + 5000);
    expect(block).toMatch(/View PDF|Open PDF|view.*pdf|pdf.*view|FileText|ExternalLink.*letter|letter.*ExternalLink/i);
  });

  it("LoanDetail View PDF button opens the letterUrl in a new tab", () => {
    // Should use window.open or an <a target='_blank'> with the letterUrl
    const idx = loanDetailSrc.indexOf("<Dialog open={previewOpen}");
    const block = loanDetailSrc.slice(idx, idx + 5000);
    expect(block).toMatch(/window\.open.*letterUrl|letterUrl.*window\.open|href.*letterUrl|letterUrl.*href|target.*_blank.*letter|letter.*_blank/i);
  });

  it("LoanDetail View PDF button is disabled or hidden when letterUrl is not set", () => {
    // Should only show when letterUrl exists (conditional rendering)
    const idx = loanDetailSrc.indexOf("<Dialog open={previewOpen}");
    const block = loanDetailSrc.slice(idx, idx + 5000);
    expect(block).toMatch(/letterUrl.*&&|&&.*letterUrl|letterUrl.*\?|payoffEmailPreview.*letterUrl/i);
  });

  it("LoanDetail uses payoffEmailPreview.letterUrl from the tRPC query result", () => {
    // The preview query result must include letterUrl and it must be used in the UI
    expect(loanDetailSrc).toMatch(/payoffEmailPreview.*letterUrl|letterUrl.*payoffEmailPreview/);
  });
});
