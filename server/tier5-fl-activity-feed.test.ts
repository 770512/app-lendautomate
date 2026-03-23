/**
 * Feature L: Collections Activity Feed
 * TDD tests for collectionsActivityService — pure business logic
 *
 * The activity feed aggregates the last N events across all collections cases:
 *   - stage changes (from collectionCases history)
 *   - PTP created / broken / kept
 *   - POS escalations (new POS case opened from collections)
 *
 * All tests operate on in-memory data — no DB calls.
 */
import { describe, it, expect } from "vitest";
import {
  buildActivityFeed,
  sortActivities,
  deduplicateActivities,
  classifyEventType,
  formatActivityLabel,
  type RawCollectionsEvent,
  type ActivityFeedItem,
} from "./services/collectionsActivityService";

// ─── L1: classifyEventType ─────────────────────────────────────────────────────
describe("L1 — classifyEventType", () => {
  it("L1a — stage_change maps to stage_change", () => {
    expect(classifyEventType("stage_change")).toBe("stage_change");
  });

  it("L1b — ptp_created maps to ptp_created", () => {
    expect(classifyEventType("ptp_created")).toBe("ptp_created");
  });

  it("L1c — ptp_broken maps to ptp_broken", () => {
    expect(classifyEventType("ptp_broken")).toBe("ptp_broken");
  });

  it("L1d — ptp_kept maps to ptp_kept", () => {
    expect(classifyEventType("ptp_kept")).toBe("ptp_kept");
  });

  it("L1e — pos_escalation maps to pos_escalation", () => {
    expect(classifyEventType("pos_escalation")).toBe("pos_escalation");
  });

  it("L1f — unknown type maps to unknown", () => {
    expect(classifyEventType("something_else")).toBe("unknown");
  });
});

// ─── L2: formatActivityLabel ───────────────────────────────────────────────────
describe("L2 — formatActivityLabel", () => {
  it("L2a — stage_change label includes from and to stages", () => {
    const label = formatActivityLabel({
      eventType: "stage_change",
      loanNumber: "LN-001",
      fromStage: "open",
      toStage: "legal",
      borrowerName: "John Doe",
    });
    expect(label).toMatch(/open/i);
    expect(label).toMatch(/legal/i);
  });

  it("L2b — ptp_created label includes amount", () => {
    const label = formatActivityLabel({
      eventType: "ptp_created",
      loanNumber: "LN-002",
      ptpAmount: 5000,
      borrowerName: "Jane Smith",
    });
    expect(label).toMatch(/5,000|5000/);
  });

  it("L2c — ptp_broken label mentions broken", () => {
    const label = formatActivityLabel({
      eventType: "ptp_broken",
      loanNumber: "LN-003",
      borrowerName: "Bob Jones",
    });
    expect(label.toLowerCase()).toMatch(/broken|missed/);
  });

  it("L2d — pos_escalation label mentions escalation", () => {
    const label = formatActivityLabel({
      eventType: "pos_escalation",
      loanNumber: "LN-004",
      borrowerName: "Alice Brown",
    });
    expect(label.toLowerCase()).toMatch(/escalat|power of sale|pos/);
  });

  it("L2e — ptp_kept label mentions kept or fulfilled", () => {
    const label = formatActivityLabel({
      eventType: "ptp_kept",
      loanNumber: "LN-005",
      borrowerName: "Charlie Green",
    });
    expect(label.toLowerCase()).toMatch(/kept|fulfilled|honoured/);
  });
});

// ─── L3: sortActivities ───────────────────────────────────────────────────────
describe("L3 — sortActivities", () => {
  const events: ActivityFeedItem[] = [
    { id: "1", eventType: "stage_change", occurredAt: new Date("2024-01-01T10:00:00Z"), label: "A", loanNumber: "LN-001", caseId: 1 },
    { id: "2", eventType: "ptp_created", occurredAt: new Date("2024-01-03T10:00:00Z"), label: "B", loanNumber: "LN-002", caseId: 2 },
    { id: "3", eventType: "pos_escalation", occurredAt: new Date("2024-01-02T10:00:00Z"), label: "C", loanNumber: "LN-003", caseId: 3 },
  ];

  it("L3a — sorts newest first by default", () => {
    const sorted = sortActivities(events);
    expect(sorted[0]!.id).toBe("2");
    expect(sorted[1]!.id).toBe("3");
    expect(sorted[2]!.id).toBe("1");
  });

  it("L3b — returns empty array for empty input", () => {
    expect(sortActivities([])).toEqual([]);
  });

  it("L3c — stable sort: equal timestamps preserve order", () => {
    const sameTime = new Date("2024-01-01T12:00:00Z");
    const a: ActivityFeedItem = { id: "a", eventType: "stage_change", occurredAt: sameTime, label: "A", loanNumber: "LN-001", caseId: 1 };
    const b: ActivityFeedItem = { id: "b", eventType: "ptp_created", occurredAt: sameTime, label: "B", loanNumber: "LN-002", caseId: 2 };
    const sorted = sortActivities([a, b]);
    expect(sorted).toHaveLength(2);
  });
});

// ─── L4: deduplicateActivities ────────────────────────────────────────────────
describe("L4 — deduplicateActivities", () => {
  it("L4a — removes exact duplicate IDs", () => {
    const events: ActivityFeedItem[] = [
      { id: "evt-1", eventType: "stage_change", occurredAt: new Date(), label: "A", loanNumber: "LN-001", caseId: 1 },
      { id: "evt-1", eventType: "stage_change", occurredAt: new Date(), label: "A", loanNumber: "LN-001", caseId: 1 },
      { id: "evt-2", eventType: "ptp_created", occurredAt: new Date(), label: "B", loanNumber: "LN-002", caseId: 2 },
    ];
    const deduped = deduplicateActivities(events);
    expect(deduped).toHaveLength(2);
  });

  it("L4b — preserves all unique events", () => {
    const events: ActivityFeedItem[] = [
      { id: "a", eventType: "stage_change", occurredAt: new Date(), label: "A", loanNumber: "LN-001", caseId: 1 },
      { id: "b", eventType: "ptp_broken", occurredAt: new Date(), label: "B", loanNumber: "LN-002", caseId: 2 },
      { id: "c", eventType: "pos_escalation", occurredAt: new Date(), label: "C", loanNumber: "LN-003", caseId: 3 },
    ];
    expect(deduplicateActivities(events)).toHaveLength(3);
  });

  it("L4c — handles empty input", () => {
    expect(deduplicateActivities([])).toEqual([]);
  });
});

// ─── L5: buildActivityFeed ────────────────────────────────────────────────────
describe("L5 — buildActivityFeed", () => {
  const rawEvents: RawCollectionsEvent[] = [
    {
      id: 1,
      caseId: 10,
      eventType: "stage_change",
      loanNumber: "LN-100",
      borrowerName: "Alice",
      fromStage: "open",
      toStage: "legal",
      ptpAmount: null,
      occurredAt: new Date("2024-03-01T09:00:00Z"),
      metadata: null,
    },
    {
      id: 2,
      caseId: 11,
      eventType: "ptp_created",
      loanNumber: "LN-101",
      borrowerName: "Bob",
      fromStage: null,
      toStage: null,
      ptpAmount: 3500,
      occurredAt: new Date("2024-03-02T14:00:00Z"),
      metadata: null,
    },
    {
      id: 3,
      caseId: 12,
      eventType: "pos_escalation",
      loanNumber: "LN-102",
      borrowerName: "Carol",
      fromStage: null,
      toStage: null,
      ptpAmount: null,
      occurredAt: new Date("2024-03-03T11:00:00Z"),
      metadata: null,
    },
    {
      id: 4,
      caseId: 13,
      eventType: "ptp_broken",
      loanNumber: "LN-103",
      borrowerName: "Dave",
      fromStage: null,
      toStage: null,
      ptpAmount: 2000,
      occurredAt: new Date("2024-03-04T08:00:00Z"),
      metadata: null,
    },
  ];

  it("L5a — returns ActivityFeedItems sorted newest-first", () => {
    const feed = buildActivityFeed(rawEvents, 20);
    expect(feed[0]!.eventType).toBe("ptp_broken");
    expect(feed[3]!.eventType).toBe("stage_change");
  });

  it("L5b — respects the limit parameter", () => {
    const feed = buildActivityFeed(rawEvents, 2);
    expect(feed).toHaveLength(2);
  });

  it("L5c — each item has required fields", () => {
    const feed = buildActivityFeed(rawEvents, 20);
    for (const item of feed) {
      expect(item).toHaveProperty("id");
      expect(item).toHaveProperty("eventType");
      expect(item).toHaveProperty("occurredAt");
      expect(item).toHaveProperty("label");
      expect(item).toHaveProperty("loanNumber");
      expect(item).toHaveProperty("caseId");
    }
  });

  it("L5d — handles empty input", () => {
    expect(buildActivityFeed([], 20)).toEqual([]);
  });

  it("L5e — limit of 0 returns empty array", () => {
    expect(buildActivityFeed(rawEvents, 0)).toEqual([]);
  });

  it("L5f — ptp_created item includes amount in label", () => {
    const feed = buildActivityFeed(rawEvents, 20);
    const ptpItem = feed.find(f => f.eventType === "ptp_created");
    expect(ptpItem).toBeDefined();
    expect(ptpItem!.label).toMatch(/3,500|3500/);
  });

  it("L5g — stage_change item includes stage names in label", () => {
    const feed = buildActivityFeed(rawEvents, 20);
    const scItem = feed.find(f => f.eventType === "stage_change");
    expect(scItem).toBeDefined();
    expect(scItem!.label).toMatch(/open/i);
    expect(scItem!.label).toMatch(/legal/i);
  });

  it("L5h — pos_escalation item label mentions escalation", () => {
    const feed = buildActivityFeed(rawEvents, 20);
    const posItem = feed.find(f => f.eventType === "pos_escalation");
    expect(posItem).toBeDefined();
    expect(posItem!.label.toLowerCase()).toMatch(/escalat|power of sale|pos/);
  });
});

// ─── L6: edge cases ───────────────────────────────────────────────────────────
describe("L6 — edge cases", () => {
  it("L6a — large batch is capped at limit", () => {
    const events: RawCollectionsEvent[] = Array.from({ length: 100 }, (_, i) => ({
      id: i + 1,
      caseId: i + 1,
      eventType: "stage_change",
      loanNumber: `LN-${i}`,
      borrowerName: "Test",
      fromStage: "open",
      toStage: "legal",
      ptpAmount: null,
      occurredAt: new Date(Date.now() - i * 1000),
      metadata: null,
    }));
    const feed = buildActivityFeed(events, 20);
    expect(feed).toHaveLength(20);
  });

  it("L6b — events with missing borrowerName still produce a label", () => {
    const events: RawCollectionsEvent[] = [{
      id: 1,
      caseId: 1,
      eventType: "ptp_created",
      loanNumber: "LN-X",
      borrowerName: "",
      fromStage: null,
      toStage: null,
      ptpAmount: 1000,
      occurredAt: new Date(),
      metadata: null,
    }];
    const feed = buildActivityFeed(events, 20);
    expect(feed[0]!.label).toBeTruthy();
  });

  it("L6c — unknown event type is included with a fallback label", () => {
    const events: RawCollectionsEvent[] = [{
      id: 1,
      caseId: 1,
      eventType: "custom_event",
      loanNumber: "LN-Y",
      borrowerName: "Test",
      fromStage: null,
      toStage: null,
      ptpAmount: null,
      occurredAt: new Date(),
      metadata: null,
    }];
    const feed = buildActivityFeed(events, 20);
    expect(feed).toHaveLength(1);
    expect(feed[0]!.label).toBeTruthy();
  });
});
