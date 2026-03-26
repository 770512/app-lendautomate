/**
 * Batch 16 — Feature tests
 * 1. Reply count shown on "Replied to Blast" filter chip
 * 2. PNG export filename uses room name slug + date
 * 3. Inline test event result display in Resend Webhook card
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const SYNDICATION_DETAIL = path.resolve(
  __dirname,
  "../client/src/pages/SyndicationRoomDetail.tsx"
);
const INTEGRATION_SETTINGS = path.resolve(
  __dirname,
  "../client/src/pages/IntegrationSettings.tsx"
);

function read(p: string) {
  return fs.readFileSync(p, "utf-8");
}

// ─── 1. Reply count on filter chip ───────────────────────────────────────────
describe("Reply count on Replied to Blast filter chip", () => {
  it("SelectItem label includes replyCount when > 0", () => {
    const src = read(SYNDICATION_DETAIL);
    expect(src).toContain('value="replied"');
    expect(src).toContain("replyCount > 0");
    expect(src).toContain('` (${replyCount})`');
  });

  it("replyCount is computed from participants.blastRepliedAt", () => {
    const src = read(SYNDICATION_DETAIL);
    expect(src).toContain(".filter(p => !!p.blastRepliedAt)");
    expect(src).toContain("replyCount");
  });
});

// ─── 2. PNG export filename with room name slug ───────────────────────────────
describe("PNG export filename uses room name slug", () => {
  it("CommitmentTimeline accepts roomName prop", () => {
    const src = read(SYNDICATION_DETAIL);
    expect(src).toContain("roomName?: string");
    expect(src).toContain("roomName={room.name as string}");
  });

  it("generates a slug from roomName for the download filename", () => {
    const src = read(SYNDICATION_DETAIL);
    expect(src).toContain("const slug = roomName ?");
    expect(src).toContain('roomName.replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase()');
  });

  it("uses slug in the download filename", () => {
    const src = read(SYNDICATION_DETAIL);
    expect(src).toContain('`${slug}-commitment-timeline-${new Date().toISOString().slice(0,10)}.png`');
  });

  it("falls back to 'room' slug when roomName is not provided", () => {
    const src = read(SYNDICATION_DETAIL);
    expect(src).toContain(': "room"');
  });
});

// ─── 3. Inline test event result display ─────────────────────────────────────
describe("Inline test event result display in Resend Webhook card", () => {
  it("has testEventResult state initialized to null", () => {
    const src = read(INTEGRATION_SETTINGS);
    expect(src).toContain("testEventResult");
    expect(src).toContain("useState<{ ok: boolean; status: number; result: unknown; signatureIncluded: boolean } | null>(null)");
  });

  it("sendTestEvent onSuccess stores data in testEventResult", () => {
    const src = read(INTEGRATION_SETTINGS);
    expect(src).toContain("setTestEventResult(data)");
  });

  it("sendTestEvent onError clears testEventResult", () => {
    const src = read(INTEGRATION_SETTINGS);
    expect(src).toContain("setTestEventResult(null)");
  });

  it("renders inline result block when testEventResult is set", () => {
    const src = read(INTEGRATION_SETTINGS);
    expect(src).toContain("{testEventResult && (");
    expect(src).toContain("testEventResult.ok");
    expect(src).toContain("HTTP {testEventResult.status}");
  });

  it("shows HMAC signed indicator in result block", () => {
    const src = read(INTEGRATION_SETTINGS);
    expect(src).toContain("HMAC signed");
    expect(src).toContain("signatureIncluded");
  });

  it("renders JSON.stringify of result in a pre element", () => {
    const src = read(INTEGRATION_SETTINGS);
    expect(src).toContain("JSON.stringify(testEventResult.result, null, 2)");
    expect(src).toContain("<pre ");
  });
});
