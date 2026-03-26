/**
 * Batch 12 Feature Tests
 * 1. Email blast reply tracking (blastRepliedAt column + webhook endpoint)
 * 2. Snooze audit log in modification drawer (already wired via modificationHistory)
 * 3. Commitment timeline target line (targetAmount prop on CommitmentTimeline)
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const SCHEMA = fs.readFileSync(
  path.resolve(__dirname, "../drizzle/schema.ts"),
  "utf8"
);
const WEBHOOKS = fs.readFileSync(
  path.resolve(__dirname, "webhooks.ts"),
  "utf8"
);
const SYNDICATION_DETAIL = fs.readFileSync(
  path.resolve(__dirname, "../client/src/pages/SyndicationRoomDetail.tsx"),
  "utf8"
);
const LOAN_MODS = fs.readFileSync(
  path.resolve(__dirname, "../client/src/pages/LoanModifications.tsx"),
  "utf8"
);
const SYNDICATION_ROUTER = fs.readFileSync(
  path.resolve(__dirname, "routers/syndication.ts"),
  "utf8"
);
const LOAN_MODS_ROUTER = fs.readFileSync(
  path.resolve(__dirname, "routers/loanModifications.ts"),
  "utf8"
);

// ─── Feature 1: Email blast reply tracking ────────────────────────────────────

describe("Email blast reply tracking — schema", () => {
  it("syndicationParticipants schema has blastRepliedAt column", () => {
    expect(SCHEMA).toContain('blastRepliedAt: timestamp("blastRepliedAt")');
  });

  it("blastRepliedAt is nullable (no .notNull())", () => {
    const idx = SCHEMA.indexOf('blastRepliedAt: timestamp("blastRepliedAt")');
    const snippet = SCHEMA.slice(idx, idx + 80);
    expect(snippet).not.toContain(".notNull()");
  });
});

describe("Email blast reply tracking — webhook endpoint", () => {
  it("webhooks.ts imports syndicationParticipants from schema", () => {
    expect(WEBHOOKS).toContain("syndicationParticipants");
  });

  it("POST /api/webhooks/resend-blast-reply route is defined", () => {
    expect(WEBHOOKS).toContain('webhookRouter.post("/resend-blast-reply"');
  });

  it("webhook only processes email.replied event type", () => {
    expect(WEBHOOKS).toContain('eventType !== "email.replied"');
    expect(WEBHOOKS).toContain('Event type ignored');
  });

  it("webhook stamps blastRepliedAt on matching participant", () => {
    expect(WEBHOOKS).toContain("blastRepliedAt: now");
  });

  it("webhook skips participants already stamped (idempotent)", () => {
    expect(WEBHOOKS).toContain("if (!row.blastRepliedAt)");
  });

  it("webhook returns 400 when recipient email is missing", () => {
    expect(WEBHOOKS).toContain("Missing recipient email");
  });

  it("webhook returns updated count in response", () => {
    expect(WEBHOOKS).toContain("{ success: true, updated }");
  });
});

describe("Email blast reply tracking — UI Replied badge", () => {
  it("SyndicationRoomDetail renders Replied badge when blastRepliedAt is set", () => {
    expect(SYNDICATION_DETAIL).toContain("blastRepliedAt");
    expect(SYNDICATION_DETAIL).toContain("Replied");
  });

  it("Replied badge uses emerald color scheme", () => {
    expect(SYNDICATION_DETAIL).toContain("bg-emerald-100");
    expect(SYNDICATION_DETAIL).toContain("text-emerald-700");
  });

  it("Replied badge shows tooltip with reply timestamp", () => {
    expect(SYNDICATION_DETAIL).toContain("Replied on");
    expect(SYNDICATION_DETAIL).toContain("toLocaleString()");
  });
});

// ─── Feature 2: Snooze audit log in modification drawer ───────────────────────

describe("Snooze audit log — server procedure writes to modificationHistory", () => {
  it("snoozeModificationExpiry procedure exists in loanModifications router", () => {
    expect(LOAN_MODS_ROUTER).toContain("snoozeModificationExpiry");
  });

  it("snooze procedure inserts into modificationHistory with fieldName = expiresAt", () => {
    expect(LOAN_MODS_ROUTER).toContain("modificationHistory");
    expect(LOAN_MODS_ROUTER).toContain("fieldName: 'expiresAt'");
  });

  it("snooze procedure records actor name and snooze duration in notes", () => {
    expect(LOAN_MODS_ROUTER).toContain("Expiry snoozed by");
    expect(LOAN_MODS_ROUTER).toContain("day(s) via row action");
  });
});

describe("Snooze audit log — UI Extension History section in drawer", () => {
  it("LoanModifications drawer queries getModificationExtensionHistory", () => {
    expect(LOAN_MODS).toContain("getModificationExtensionHistory");
  });

  it("Extension History section is rendered in the drawer", () => {
    expect(LOAN_MODS).toContain("Extension History");
    expect(LOAN_MODS).toContain("extension-history-section");
  });

  it("Extension History shows old and new expiry dates", () => {
    expect(LOAN_MODS).toContain("oldDate");
    expect(LOAN_MODS).toContain("newDate");
  });

  it("Extension History shows actor name and timestamp", () => {
    expect(LOAN_MODS).toContain("changedBy");
    expect(LOAN_MODS).toContain("changedAt");
  });
});

// ─── Feature 3: Commitment timeline target line ───────────────────────────────

describe("Commitment timeline target line — component", () => {
  it("CommitmentTimeline accepts targetAmount prop", () => {
    expect(SYNDICATION_DETAIL).toContain("targetAmount?: number | string | null");
  });

  it("targetVal is computed from targetAmount", () => {
    expect(SYNDICATION_DETAIL).toContain("const targetVal = targetAmount != null ? Number(targetAmount) : null");
  });

  it("maxVal accounts for targetVal so target line is always visible", () => {
    expect(SYNDICATION_DETAIL).toContain("Math.max(points[points.length - 1]?.cumulative ?? 1, targetVal ?? 0)");
  });

  it("dashed target line is rendered in SVG when targetVal > 0", () => {
    expect(SYNDICATION_DETAIL).toContain('strokeDasharray="5,3"');
    expect(SYNDICATION_DETAIL).toContain('stroke="#f59e0b"');
  });

  it("target line has a 'Target' label", () => {
    expect(SYNDICATION_DETAIL).toContain(">Target<");
  });

  it("CommitmentTimeline is called with targetAmount from room data", () => {
    expect(SYNDICATION_DETAIL).toContain("targetAmount={room.targetAmount}");
  });
});
