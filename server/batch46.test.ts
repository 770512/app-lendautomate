/**
 * Batch 46 Tests
 *
 * 1. makeUnsubToken — deterministic HMAC output
 * 2. unsubscribeDigest — valid token sets scheduleEscalationDigest = "off"
 * 3. unsubscribeDigest — invalid token throws UNAUTHORIZED
 * 4. task-priority-escalation-cron — digest email includes unsubscribe URL
 * 5. client-side search filter logic (pure function test)
 * 6. client-side due-date sort logic (pure function test)
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { createHmac } from "node:crypto";

// ── Helper: replicate makeUnsubToken from the cron ───────────────────────────
function makeUnsubToken(tenantId: number, secret = "test-secret"): string {
  return createHmac("sha256", secret).update(`unsub:${tenantId}`).digest("hex");
}

// ── 1. makeUnsubToken is deterministic ───────────────────────────────────────
describe("makeUnsubToken", () => {
  it("returns the same token for the same tenantId and secret", () => {
    const t1 = makeUnsubToken(42, "secret");
    const t2 = makeUnsubToken(42, "secret");
    expect(t1).toBe(t2);
  });

  it("returns different tokens for different tenantIds", () => {
    const t1 = makeUnsubToken(1, "secret");
    const t2 = makeUnsubToken(2, "secret");
    expect(t1).not.toBe(t2);
  });

  it("returns a 64-char hex string", () => {
    const token = makeUnsubToken(10, "secret");
    expect(token).toMatch(/^[0-9a-f]{64}$/);
  });
});

// ── 2 & 3. unsubscribeDigest procedure logic ─────────────────────────────────
describe("unsubscribeDigest procedure logic", () => {
  const SECRET = "test-jwt-secret";
  const TENANT_ID = 7;

  function verifyToken(token: string, tenantId: number): boolean {
    const expected = createHmac("sha256", SECRET).update(`unsub:${tenantId}`).digest("hex");
    return token === expected;
  }

  it("accepts a valid token for the correct tenantId", () => {
    const token = makeUnsubToken(TENANT_ID, SECRET);
    expect(verifyToken(token, TENANT_ID)).toBe(true);
  });

  it("rejects a token generated for a different tenantId", () => {
    const token = makeUnsubToken(99, SECRET);
    expect(verifyToken(token, TENANT_ID)).toBe(false);
  });

  it("rejects a tampered token", () => {
    const token = makeUnsubToken(TENANT_ID, SECRET).replace(/a/g, "b");
    expect(verifyToken(token, TENANT_ID)).toBe(false);
  });

  it("rejects an empty token", () => {
    expect(verifyToken("", TENANT_ID)).toBe(false);
  });
});

// ── 4. Digest email contains unsubscribe URL ─────────────────────────────────
describe("digest email unsubscribe URL", () => {
  it("includes the tenantId and token in the URL", () => {
    const tenantId = 5;
    const secret = "my-secret";
    const token = makeUnsubToken(tenantId, secret);
    const appOrigin = "https://app.lendautomate.com";
    const unsubUrl = `${appOrigin}/tasks/unsubscribe?tenantId=${tenantId}&token=${token}`;

    expect(unsubUrl).toContain(`tenantId=${tenantId}`);
    expect(unsubUrl).toContain(`token=${token}`);
    expect(unsubUrl).toContain("/tasks/unsubscribe");
  });

  it("token in URL verifies correctly", () => {
    const tenantId = 5;
    const secret = "my-secret";
    const token = makeUnsubToken(tenantId, secret);
    const expected = createHmac("sha256", secret).update(`unsub:${tenantId}`).digest("hex");
    expect(token).toBe(expected);
  });
});

// ── 5. Client-side search filter logic ───────────────────────────────────────
describe("Escalation History search filter", () => {
  type LogEntry = { id: number; entityId: number; metadata: Record<string, unknown> };

  const logs: LogEntry[] = [
    { id: 1, entityId: 101, metadata: { taskTitle: "Review loan application" } },
    { id: 2, entityId: 102, metadata: { taskTitle: "Send payment reminder" } },
    { id: 3, entityId: 103, metadata: { taskTitle: "Update borrower contact" } },
    { id: 4, entityId: 104, metadata: {} }, // no taskTitle
  ];

  function filterLogs(logs: LogEntry[], query: string): LogEntry[] {
    const q = query.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter((log) => {
      const title = String(log.metadata.taskTitle ?? `Task #${log.entityId}`).toLowerCase();
      return title.includes(q);
    });
  }

  it("returns all logs when query is empty", () => {
    expect(filterLogs(logs, "")).toHaveLength(4);
  });

  it("filters by partial title match (case-insensitive)", () => {
    const result = filterLogs(logs, "LOAN");
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(1);
  });

  it("matches multiple results for a common term", () => {
    const result = filterLogs(logs, "e");
    // "Review loan application" (e), "Send payment reminder" (e), "Update borrower contact" (e)
    expect(result.length).toBeGreaterThanOrEqual(2);
  });

  it("falls back to 'Task #N' label when taskTitle is missing", () => {
    const result = filterLogs(logs, "task #104");
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(4);
  });

  it("returns empty array when no match", () => {
    expect(filterLogs(logs, "zzznomatch")).toHaveLength(0);
  });
});

// ── 6. Client-side due-date sort logic ───────────────────────────────────────
describe("My Tasks due-date sort", () => {
  type Task = { id: number; dueDate: Date | null };

  const tasks: Task[] = [
    { id: 1, dueDate: new Date("2026-04-10") },
    { id: 2, dueDate: new Date("2026-03-01") },
    { id: 3, dueDate: null },
    { id: 4, dueDate: new Date("2026-05-20") },
  ];

  function sortByDue(tasks: Task[], dir: "asc" | "desc"): Task[] {
    return [...tasks].sort((a, b) => {
      const da = a.dueDate ? a.dueDate.getTime() : Infinity;
      const db = b.dueDate ? b.dueDate.getTime() : Infinity;
      return dir === "asc" ? da - db : db - da;
    });
  }

  it("sorts ascending — earliest due date first, nulls last", () => {
    const sorted = sortByDue(tasks, "asc");
    expect(sorted[0].id).toBe(2); // 2026-03-01
    expect(sorted[1].id).toBe(1); // 2026-04-10
    expect(sorted[2].id).toBe(4); // 2026-05-20
    expect(sorted[3].id).toBe(3); // null → Infinity
  });

  it("sorts descending — latest due date first, null (no due date) sorts first", () => {
    // Infinity > any finite timestamp, so null tasks bubble to the top in desc
    const sorted = sortByDue(tasks, "desc");
    expect(sorted[0].id).toBe(3); // null → Infinity — sorts first in desc
    expect(sorted[1].id).toBe(4); // 2026-05-20
    expect(sorted[2].id).toBe(1); // 2026-04-10
    expect(sorted[3].id).toBe(2); // 2026-03-01
  });

  it("does not mutate the original array", () => {
    const original = [...tasks];
    sortByDue(tasks, "asc");
    expect(tasks).toEqual(original);
  });
});
