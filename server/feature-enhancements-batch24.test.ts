/**
 * Batch 24 Tests
 * Features:
 *  F1 – Expiry date display in Documents tab (4-tier colour badge)
 *  F2 – Modification activity log enriched description
 *  F3 – Activity feed cursor-based pagination (Load More)
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

// ─── helpers ──────────────────────────────────────────────────────────────────

const borrowerPortalPath = path.resolve(
  __dirname,
  "../client/src/pages/BorrowerPortal.tsx"
);
const borrowerPortal = fs.readFileSync(borrowerPortalPath, "utf-8");

const loanModPath = path.resolve(
  __dirname,
  "routers/loanModifications.ts"
);
const loanMod = fs.readFileSync(loanModPath, "utf-8");

const borrowerRouterPath = path.resolve(
  __dirname,
  "routers/borrower.ts"
);
const borrowerRouter = fs.readFileSync(borrowerRouterPath, "utf-8");

// ─── F1: Expiry date display ───────────────────────────────────────────────

describe("F1 – Expiry date display in Documents tab", () => {
  it("F1-1: shows 4-tier expiry badge (expired, ≤7d, ≤30d, valid)", () => {
    expect(borrowerPortal).toContain("Expired ·");
    expect(borrowerPortal).toContain("Expires {expiryDateStr} ({daysLeft}d left)");
    expect(borrowerPortal).toContain("Valid until {expiryDateStr}");
  });

  it("F1-2: red badge for expired documents", () => {
    expect(borrowerPortal).toContain("bg-red-900/40 text-red-400 border border-red-700");
  });

  it("F1-3: amber badge for documents expiring within 30 days", () => {
    expect(borrowerPortal).toContain("bg-amber-900/40 text-amber-400 border border-amber-700");
  });

  it("F1-4: red/dark badge for documents expiring within 7 days", () => {
    expect(borrowerPortal).toContain("bg-red-900/30 text-red-300 border border-red-700/60");
  });

  it("F1-5: green badge for documents with valid expiry beyond 30 days", () => {
    expect(borrowerPortal).toContain("bg-emerald-900/30 text-emerald-400 border border-emerald-700/60");
  });

  it("F1-6: expiryDateStr is computed from expiresAt timestamp", () => {
    expect(borrowerPortal).toContain("expiryDateStr = new Date((doc as any).expiresAt).toLocaleDateString");
  });

  it("F1-7: daysLeft is computed correctly from expiresAt", () => {
    expect(borrowerPortal).toContain("daysLeft = Math.ceil(((doc as any).expiresAt - Date.now())");
  });
});

// ─── F2: Modification activity log enriched description ───────────────────

describe("F2 – Modification activity log enriched description", () => {
  it("F2-1: description uses typeLabel as prefix", () => {
    expect(loanMod).toContain("description: `${typeLabel}");
  });

  it("F2-2: description capitalises Approved/Rejected status", () => {
    expect(loanMod).toContain('input.status === "approved" ? "Approved" : "Rejected"');
  });

  it("F2-3: description ends with 'by your lender'", () => {
    expect(loanMod).toContain("by your lender`");
  });

  it("F2-4: em-dash separator between type and status", () => {
    expect(loanMod).toContain("— ${input.status");
  });

  it("F2-5: activity log insert is non-critical (catch guard)", () => {
    const pos = loanMod.indexOf("modification_${input.status}");
    const slice = loanMod.slice(pos, pos + 300);
    expect(slice).toContain(".catch(");
  });

  it("F2-6: typeLabel map includes all 7 modification types", () => {
    const pos = loanMod.indexOf("rate_change: \"Interest Rate Change\"");
    const slice = loanMod.slice(pos, pos + 400);
    expect(slice).toContain("term_extension");
    expect(slice).toContain("forbearance");
    expect(slice).toContain("restructure");
  });
});

// ─── F3: Activity feed cursor-based pagination ─────────────────────────────

describe("F3 – Activity feed cursor-based pagination", () => {
  it("F3-1: getBorrowerActivityFeed accepts cursor and limit inputs", () => {
    const pos = borrowerRouter.indexOf("getBorrowerActivityFeed");
    const slice = borrowerRouter.slice(pos, pos + 400);
    expect(slice).toContain("cursor: z.number().int().optional()");
    expect(slice).toContain("limit: z.number().int()");
  });

  it("F3-2: procedure returns { items, nextCursor } shape", () => {
    const pos = borrowerRouter.indexOf("getBorrowerActivityFeed");
    const slice = borrowerRouter.slice(pos, pos + 800);
    expect(slice).toContain("{ items: [], nextCursor: null }");
    expect(slice).toContain("nextCursor");
  });

  it("F3-3: fetches one extra row to detect next page", () => {
    const pos = borrowerRouter.indexOf("getBorrowerActivityFeed");
    const slice = borrowerRouter.slice(pos, pos + 800);
    expect(slice).toContain("input.limit + 1");
  });

  it("F3-4: uses lt() cursor condition when cursor is provided", () => {
    const pos = borrowerRouter.indexOf("getBorrowerActivityFeed");
    const slice = borrowerRouter.slice(pos, pos + 900);
    expect(slice).toContain("lt(borrowerActivityLog.createdAt, input.cursor)");
  });

  it("F3-5: nextCursor is set to last item's createdAt when hasMore", () => {
    const pos = borrowerRouter.indexOf("getBorrowerActivityFeed");
    const slice = borrowerRouter.slice(pos, pos + 1200);
    expect(slice).toContain("items[items.length - 1]!.createdAt");
  });

  it("F3-6: BorrowerPortal uses activityCursor state for pagination", () => {
    expect(borrowerPortal).toContain("activityCursor");
    expect(borrowerPortal).toContain("setActivityCursor");
  });

  it("F3-7: Load More button is rendered when nextCursor is not null", () => {
    expect(borrowerPortal).toContain("activityPage?.nextCursor != null");
    expect(borrowerPortal).toContain("Load more");
  });

  it("F3-8: Load More button is disabled while loading", () => {
    expect(borrowerPortal).toContain("disabled={activityLoading}");
  });

  it("F3-9: activityItems accumulates pages (append on Load More)", () => {
    expect(borrowerPortal).toContain("setActivityItems(prev => [...prev, ...(page.items ?? [])])");
  });

  it("F3-10: first page resets activityItems (cursor === undefined)", () => {
    expect(borrowerPortal).toContain("activityCursor === undefined");
    expect(borrowerPortal).toContain("setActivityItems(page.items ?? [])");
  });
});
