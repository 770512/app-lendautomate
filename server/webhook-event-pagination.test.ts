/**
 * TDD — Webhook Event Log Pagination & Event Type Filter
 *
 * Tests cover:
 * 1. listWebhookEvents returns { rows, total } shape (not a bare array)
 * 2. Default limit is 20
 * 3. Custom limit is respected (e.g. limit=5)
 * 4. Offset is respected for pagination
 * 5. total reflects full count regardless of limit/offset
 * 6. eventType filter narrows rows and total
 * 7. provider filter narrows rows and total
 * 8. Combined provider + eventType filter
 * 9. Empty result returns { rows: [], total: 0 }
 * 10. limit cannot exceed 100 (zod validation)
 * 11. offset cannot be negative (zod validation)
 * 12. Rows are ordered newest-first (desc receivedAt)
 */

import { describe, it, expect } from "vitest";
import { z } from "zod";

// ─── Schema mirror (matches server/routers/integrations.ts listWebhookEvents input) ───
const listWebhookEventsInput = z.object({
  provider: z.string().optional(),
  eventType: z.string().optional(),
  limit: z.number().int().min(1).max(100).default(20),
  offset: z.number().int().min(0).default(0),
}).optional();

// ─── Simulated DB rows ────────────────────────────────────────────────────────
type WebhookEventRow = {
  id: number;
  tenantId: number;
  provider: string;
  eventType: string;
  envelopeId: string | null;
  payload: unknown;
  receivedAt: Date;
};

function makeRows(n: number, overrides: Partial<WebhookEventRow> = {}): WebhookEventRow[] {
  return Array.from({ length: n }, (_, i) => ({
    id: i + 1,
    tenantId: 1,
    provider: "dropbox_sign",
    eventType: "signature_request_signed",
    envelopeId: `env-${i + 1}`,
    payload: { event: "test" },
    receivedAt: new Date(Date.now() - i * 60_000), // newest first
    ...overrides,
  }));
}

/** Simulate the server-side query logic */
function queryWebhookEvents(
  allRows: WebhookEventRow[],
  input: z.infer<typeof listWebhookEventsInput>
): { rows: WebhookEventRow[]; total: number } {
  const parsed = listWebhookEventsInput.parse(input);
  const limit = parsed?.limit ?? 20;
  const offset = parsed?.offset ?? 0;

  let filtered = allRows;
  if (parsed?.provider) filtered = filtered.filter(r => r.provider === parsed.provider);
  if (parsed?.eventType) filtered = filtered.filter(r => r.eventType === parsed.eventType);

  // Sort newest first
  filtered = [...filtered].sort((a, b) => b.receivedAt.getTime() - a.receivedAt.getTime());

  const total = filtered.length;
  const rows = filtered.slice(offset, offset + limit);
  return { rows, total };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("Webhook Event Log Pagination", () => {
  it("returns { rows, total } shape — not a bare array", () => {
    const result = queryWebhookEvents(makeRows(5), undefined);
    expect(result).toHaveProperty("rows");
    expect(result).toHaveProperty("total");
    expect(Array.isArray(result.rows)).toBe(true);
  });

  it("default limit is 20", () => {
    const result = queryWebhookEvents(makeRows(50), undefined);
    expect(result.rows.length).toBe(20);
    expect(result.total).toBe(50);
  });

  it("custom limit is respected", () => {
    const result = queryWebhookEvents(makeRows(50), { limit: 5 });
    expect(result.rows.length).toBe(5);
    expect(result.total).toBe(50);
  });

  it("offset skips the first N rows", () => {
    const rows = makeRows(10);
    const first = queryWebhookEvents(rows, { limit: 5, offset: 0 });
    const second = queryWebhookEvents(rows, { limit: 5, offset: 5 });
    expect(first.rows[0].id).not.toBe(second.rows[0].id);
    expect(second.rows.length).toBe(5);
  });

  it("total reflects full count regardless of limit/offset", () => {
    const result = queryWebhookEvents(makeRows(35), { limit: 20, offset: 20 });
    expect(result.total).toBe(35);
    expect(result.rows.length).toBe(15); // only 15 remain after offset 20
  });

  it("eventType filter narrows rows and total", () => {
    const mixed = [
      ...makeRows(10, { eventType: "signature_request_signed" }),
      ...makeRows(5, { eventType: "signature_request_declined" }),
    ];
    const result = queryWebhookEvents(mixed, { eventType: "signature_request_declined" });
    expect(result.total).toBe(5);
    expect(result.rows.every(r => r.eventType === "signature_request_declined")).toBe(true);
  });

  it("provider filter narrows rows and total", () => {
    const mixed = [
      ...makeRows(8, { provider: "dropbox_sign" }),
      ...makeRows(4, { provider: "docusign" }),
    ];
    const result = queryWebhookEvents(mixed, { provider: "docusign" });
    expect(result.total).toBe(4);
    expect(result.rows.every(r => r.provider === "docusign")).toBe(true);
  });

  it("combined provider + eventType filter", () => {
    const rows = [
      ...makeRows(5, { provider: "dropbox_sign", eventType: "signature_request_signed" }),
      ...makeRows(3, { provider: "dropbox_sign", eventType: "signature_request_declined" }),
      ...makeRows(4, { provider: "docusign", eventType: "signature_request_signed" }),
    ];
    const result = queryWebhookEvents(rows, {
      provider: "dropbox_sign",
      eventType: "signature_request_declined",
    });
    expect(result.total).toBe(3);
    expect(result.rows.length).toBe(3);
  });

  it("empty result returns { rows: [], total: 0 }", () => {
    const result = queryWebhookEvents([], undefined);
    expect(result.rows).toEqual([]);
    expect(result.total).toBe(0);
  });

  it("limit cannot exceed 100 (zod validation)", () => {
    expect(() => listWebhookEventsInput.parse({ limit: 101 })).toThrow();
  });

  it("offset cannot be negative (zod validation)", () => {
    expect(() => listWebhookEventsInput.parse({ offset: -1 })).toThrow();
  });

  it("rows are ordered newest-first (desc receivedAt)", () => {
    const rows = makeRows(10); // makeRows already creates newest-first by timestamp
    const result = queryWebhookEvents(rows, { limit: 10 });
    for (let i = 1; i < result.rows.length; i++) {
      expect(result.rows[i - 1].receivedAt.getTime()).toBeGreaterThanOrEqual(
        result.rows[i].receivedAt.getTime()
      );
    }
  });
});

describe("Webhook Event Log — Load More UI contract", () => {
  it("shows Load More when rows.length < total", () => {
    const result = queryWebhookEvents(makeRows(45), { limit: 20, offset: 0 });
    const hasMore = result.rows.length < result.total;
    expect(hasMore).toBe(true);
  });

  it("hides Load More when all rows are loaded", () => {
    const result = queryWebhookEvents(makeRows(15), { limit: 20, offset: 0 });
    const hasMore = result.rows.length < result.total;
    expect(hasMore).toBe(false);
  });

  it("Load More increments limit by 20", () => {
    let limit = 20;
    const total = 55;
    // Simulate clicking Load More twice
    limit += 20; // 40
    limit += 20; // 60 — now >= total, no more Load More
    const result = queryWebhookEvents(makeRows(total), { limit });
    expect(result.rows.length).toBe(total); // all 55 loaded
    expect(result.rows.length < result.total).toBe(false);
  });
});
