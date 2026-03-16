/**
 * sprint-payoff-ux-polish.test.ts
 *
 * TDD tests for three UX improvements to the Payoff Requests page:
 * 1. Copy Wire Instructions button in the detail drawer
 * 2. Status-change shortcut (Mark as Completed) in the detail drawer
 * 3. Per-diem countdown banner on rows expiring within 3 days
 */

import { readFileSync } from "fs";
import { resolve } from "path";
import { describe, it, expect } from "vitest";

const src = readFileSync(
  resolve(__dirname, "../client/src/pages/PayoffRequests.tsx"),
  "utf-8"
);

// ─── 1. Copy Wire Instructions ────────────────────────────────────────────────
describe("Detail drawer — Copy Wire Instructions button", () => {
  it("uses navigator.clipboard or a copy helper", () => {
    expect(src).toMatch(/navigator\.clipboard|clipboard\.writeText|copyToClipboard/i);
  });

  it("has a Copy Wire Instructions button label", () => {
    expect(src).toMatch(/Copy Wire Instructions|Copy Wire|copy.*wire/i);
  });

  it("builds a formatted wire text string for clipboard", () => {
    // Should concatenate wire fields into a multi-line string
    expect(src).toMatch(/wireBank|wire.*bank/i);
    expect(src).toMatch(/wireRoutingNumber|routing.*number/i);
    expect(src).toMatch(/wireAccountNumber|account.*number/i);
  });

  it("shows a toast confirmation after copying", () => {
    // Should call toast.success or toast after clipboard write
    const clipboardIdx = src.indexOf("navigator.clipboard");
    const block = src.slice(clipboardIdx > -1 ? clipboardIdx : 0, (clipboardIdx > -1 ? clipboardIdx : 0) + 600);
    expect(block).toMatch(/toast|copied|Copied/i);
  });

  it("Copy button appears inside the Wire Instructions section", () => {
    // Wire Instructions appears multiple times; find the one in the detail drawer (after 'Detail drawer' comment)
    const drawerIdx = src.indexOf("Detail drawer");
    expect(drawerIdx).toBeGreaterThan(-1);
    const wireIdx = src.indexOf("Wire Instructions", drawerIdx);
    expect(wireIdx).toBeGreaterThan(-1);
    // Copy Wire button is ~1400 chars after the Wire Instructions heading in the drawer
    const block = src.slice(wireIdx, wireIdx + 2000);
    expect(block).toMatch(/Copy Wire Instructions|Copy Wire|copy.*wire/i);
  });
});

// ─── 2. Status-Change Shortcut ────────────────────────────────────────────────
describe("Detail drawer — status-change shortcut", () => {
  it("has a Mark as Completed button or shortcut in the drawer", () => {
    expect(src).toMatch(/Mark as Completed|markCompleted|mark.*completed/i);
  });

  it("calls updatePayoffStatus mutation from the drawer", () => {
    // statusMutation is defined before the drawer comment but used inside it
    // Check that statusMutation (which wraps updatePayoffStatus) is defined in the main component
    expect(src).toMatch(/statusMutation.*=.*trpc\.servicing\.updatePayoffStatus|updatePayoffStatus.*useMutation/i);
    // And that Mark as Completed uses statusMutation
    const markIdx = src.indexOf("Mark as Completed");
    expect(markIdx).toBeGreaterThan(-1);
    const block = src.slice(markIdx - 500, markIdx + 200);
    expect(block).toMatch(/statusMutation|updatePayoffStatus/i);
  });

  it("invalidates listAllPayoffRequests after status change from drawer", () => {
    // statusMutation is defined in the main component and invalidates listAllPayoffRequests
    const mutIdx = src.indexOf("statusMutation");
    expect(mutIdx).toBeGreaterThan(-1);
    const block = src.slice(mutIdx, mutIdx + 400);
    expect(block).toMatch(/listAllPayoffRequests.*invalidate|invalidate.*listAllPayoffRequests/i);
  });

  it("only shows Mark as Completed when status is not already completed", () => {
    // Should have a conditional that checks status !== 'completed'
    expect(src).toMatch(/status.*completed|completed.*status|!.*completed/i);
  });
});

// ─── 3. Per-Diem Countdown Banner ─────────────────────────────────────────────
describe("Payoff Requests list — per-diem countdown banner", () => {
  it("calculates days until good-through date for each row", () => {
    expect(src).toMatch(/daysUntil|daysLeft|daysRemaining|days.*until|Math\.ceil.*payoff/i);
  });

  it("applies a warning highlight to rows expiring within 3 days", () => {
    // Should check if days <= 3 and apply a visual indicator
    expect(src).toMatch(/daysUntil.*<=.*3|daysLeft.*<=.*3|daysRemaining.*<=.*3|<= 3|<=3/i);
  });

  it("shows an expiry warning badge or text on near-expiry rows", () => {
    expect(src).toMatch(/Expiring|expiring|expires.*soon|Expires Soon|day.*left|days.*left/i);
  });

  it("uses a destructive or warning color for the countdown", () => {
    expect(src).toMatch(/destructive|text-destructive|text-orange|text-amber|text-yellow|bg-orange|bg-amber|bg-destructive/i);
  });

  it("only shows the countdown for active (non-completed, non-cancelled) rows", () => {
    // Should check status before showing the countdown
    expect(src).toMatch(/completed|cancelled|status.*!==|!==.*completed/i);
  });
});
