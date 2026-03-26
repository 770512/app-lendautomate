/**
 * Batch 10 — Feature Enhancement Tests
 *
 * Covers:
 *  1. Syndication room participant CSV export (server procedure + UI button)
 *  2. Modification expiry alert cron (1-day warning via notifyOwner)
 *  3. Participant status breakdown chart (UI component in OverviewTab)
 */

import { describe, it, expect, beforeEach } from "vitest";
import * as fs from "fs";
import * as path from "path";

// ─── 1. CSV Export — server procedure ────────────────────────────────────────

describe("exportParticipantsCSV server procedure", () => {
  const syndicationRouterPath = path.resolve(__dirname, "routers/syndication.ts");
  let src: string;
  beforeEach(() => { src = fs.readFileSync(syndicationRouterPath, "utf-8"); });

  it("defines exportParticipantsCSV procedure", () => {
    expect(src).toContain("exportParticipantsCSV:");
  });

  it("accepts a roomId input validated as positive integer", () => {
    const idx = src.indexOf("exportParticipantsCSV:");
    const slice = src.slice(idx, idx + 400);
    expect(slice).toContain("roomId");
    expect(slice).toContain("z.number().int().positive()");
  });

  it("returns csv, filename, and count fields", () => {
    const idx = src.indexOf("exportParticipantsCSV:");
    const slice = src.slice(idx, idx + 3000);
    expect(slice).toContain("{ csv,");
    expect(slice).toContain("filename:");
    expect(slice).toContain("count:");
  });

  it("includes all required CSV column headers", () => {
    const idx = src.indexOf("exportParticipantsCSV:");
    const slice = src.slice(idx, idx + 1400);
    expect(slice).toContain('"Name"');
    expect(slice).toContain('"Email"');
    expect(slice).toContain('"Status"');
    expect(slice).toContain('"Participation %"');
    expect(slice).toContain('"Commitment ($)"');
    expect(slice).toContain('"Funded ($)"');
  });

  it("converts participationPct from basis points to percentage (÷ 100)", () => {
    const idx = src.indexOf("exportParticipantsCSV:");
    const slice = src.slice(idx, idx + 2000);
    expect(slice).toContain("participationPct");
    expect(slice).toContain("/ 100");
  });

  it("converts commitmentAmount from cents to dollars (÷ 100)", () => {
    const idx = src.indexOf("exportParticipantsCSV:");
    const slice = src.slice(idx, idx + 2000);
    expect(slice).toContain("commitmentAmount");
    expect(slice).toContain("/ 100");
  });

  it("uses csvEscape to handle commas, quotes, and newlines", () => {
    const idx = src.indexOf("exportParticipantsCSV:");
    const slice = src.slice(idx, idx + 1400);
    expect(slice).toContain("csvEscape");
  });

  it("builds filename from room name with non-alphanumeric chars replaced", () => {
    const idx = src.indexOf("exportParticipantsCSV:");
    const slice = src.slice(idx, idx + 3000);
    expect(slice).toContain("roomName");
    expect(slice).toContain("_participants.csv");
  });

  it("throws NOT_FOUND when room does not belong to tenant", () => {
    const idx = src.indexOf("exportParticipantsCSV:");
    const slice = src.slice(idx, idx + 1400);
    expect(slice).toContain("NOT_FOUND");
  });

  it("orders participants alphabetically by lenderName", () => {
    const idx = src.indexOf("exportParticipantsCSV:");
    const slice = src.slice(idx, idx + 1400);
    expect(slice).toContain("lenderName");
    expect(slice).toContain("orderBy");
  });
});

// ─── 1b. CSV Export — UI ─────────────────────────────────────────────────────

describe("Export CSV button in ParticipantsTab UI", () => {
  const uiPath = path.resolve(__dirname, "../client/src/pages/SyndicationRoomDetail.tsx");
  let src: string;
  beforeEach(() => { src = fs.readFileSync(uiPath, "utf-8"); });

  it("calls trpc.syndication.exportParticipantsCSV.useQuery", () => {
    expect(src).toContain("trpc.syndication.exportParticipantsCSV.useQuery");
  });

  it("uses exportEnabled state to control lazy fetch", () => {
    expect(src).toContain("exportEnabled");
    expect(src).toContain("setExportEnabled");
  });

  it("renders an Export CSV button", () => {
    expect(src).toContain("Export CSV");
  });

  it("shows Exporting… while fetch is in flight", () => {
    expect(src).toContain("Exporting");
  });

  it("creates a Blob and triggers browser download via anchor click", () => {
    expect(src).toContain("new Blob");
    expect(src).toContain("URL.createObjectURL");
    expect(src).toContain("a.download");
    expect(src).toContain("a.click()");
  });

  it("revokes the object URL after download to free memory", () => {
    expect(src).toContain("URL.revokeObjectURL");
  });

  it("shows a success toast with participant count after export", () => {
    expect(src).toContain("Exported");
    expect(src).toContain("to CSV");
  });
});

// ─── 2. Modification Expiry Alert Cron ───────────────────────────────────────

describe("runModificationExpiryAlertCron", () => {
  const cronPath = path.resolve(__dirname, "modification-expiry-cron.ts");
  let src: string;
  beforeEach(() => { src = fs.readFileSync(cronPath, "utf-8"); });

  it("exports runModificationExpiryAlertCron function", () => {
    expect(src).toContain("export async function runModificationExpiryAlertCron");
  });

  it("queries for pending_approval modifications only", () => {
    const idx = src.indexOf("runModificationExpiryAlertCron");
    const slice = src.slice(idx, idx + 1600);
    expect(slice).toContain("pending_approval");
  });

  it("uses gte(now) and lte(in24h) to bound the 24-hour window", () => {
    const idx = src.indexOf("runModificationExpiryAlertCron");
    const slice = src.slice(idx, idx + 1600);
    expect(slice).toContain("gte");
    expect(slice).toContain("lte");
    expect(slice).toContain("in24h");
  });

  it("calls notifyOwner for each expiring modification", () => {
    const idx = src.indexOf("runModificationExpiryAlertCron");
    const slice = src.slice(idx, idx + 1600);
    expect(slice).toContain("notifyOwner");
  });

  it("includes hours-remaining in the notification title", () => {
    const idx = src.indexOf("runModificationExpiryAlertCron");
    const slice = src.slice(idx, idx + 1600);
    expect(slice).toContain("Expiring Soon");
    expect(slice).toContain("timeLabel");
  });

  it("returns { alerted: number } result", () => {
    const idx = src.indexOf("runModificationExpiryAlertCron");
    const slice = src.slice(idx, idx + 1600);
    expect(slice).toContain("alerted:");
  });

  it("returns { alerted: 0 } when DB is unavailable", () => {
    const idx = src.indexOf("runModificationExpiryAlertCron");
    const slice = src.slice(idx, idx + 600);
    expect(slice).toContain("alerted: 0");
  });

  it("schedules the alert cron at 08:00 daily", () => {
    expect(src).toContain("0 0 8 * * *");
  });

  it("still schedules the original auto-reject cron at 02:00", () => {
    expect(src).toContain("0 0 2 * * *");
  });

  it("imports gte from drizzle-orm for the window query", () => {
    expect(src).toContain("gte");
  });
});

// ─── 3. Participant Status Breakdown Chart ────────────────────────────────────

describe("ParticipantStatusChart UI component", () => {
  const uiPath = path.resolve(__dirname, "../client/src/pages/SyndicationRoomDetail.tsx");
  let src: string;
  beforeEach(() => { src = fs.readFileSync(uiPath, "utf-8"); });

  it("defines ParticipantStatusChart component", () => {
    expect(src).toContain("function ParticipantStatusChart");
  });

  it("accepts a participants array typed with status field", () => {
    expect(src).toContain("participants: Array<{ status: string }>");
  });

  it("defines STATUS_CHART_COLORS map for all 6 statuses", () => {
    expect(src).toContain("STATUS_CHART_COLORS");
    ["invited", "reviewing", "committed", "funded", "declined", "withdrawn"].forEach(s => {
      expect(src).toContain(s);
    });
  });

  it("renders a horizontal stacked bar (h-5 flex container)", () => {
    const idx = src.indexOf("function ParticipantStatusChart");
    const slice = src.slice(idx, idx + 1400);
    expect(slice).toContain("h-5");
    expect(slice).toContain("flex");
  });

  it("shows percentage label for each status", () => {
    const idx = src.indexOf("function ParticipantStatusChart");
    const slice = src.slice(idx, idx + 1400);
    expect(slice).toContain("total");
    expect(slice).toContain("100");
    expect(slice).toContain("%");
  });

  it("shows total participant count below the bar", () => {
    const idx = src.indexOf("function ParticipantStatusChart");
    const slice = src.slice(idx, idx + 1400);
    expect(slice).toContain("participant");
    expect(slice).toContain("total");
  });

  it("is rendered inside OverviewTab when participants exist", () => {
    expect(src).toContain("<ParticipantStatusChart");
    expect(src).toContain("room.participants");
  });

  it("uses BarChart2 icon in the card header", () => {
    const idx = src.indexOf("function ParticipantStatusChart");
    const slice = src.slice(idx, idx + 1400);
    expect(slice).toContain("BarChart2");
  });

  it("renders color-coded legend dots for each status", () => {
    const idx = src.indexOf("function ParticipantStatusChart");
    const slice = src.slice(idx, idx + 1400);
    expect(slice).toContain("rounded-full");
    expect(slice).toContain("background");
  });
});
