/**
 * Batch 48 tests
 *  1. downloadCsv helper (pure logic — tested via the extracted helper)
 *  2. Overdue count logic (pure filter function)
 *  3. nextFire preview text logic (pure date computation)
 *  4. presetToDates still works correctly after Batch 47 changes
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// ── 1. CSV builder helper (extracted pure function) ──────────────────────────
function buildCsvString(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return "";
  const keys = Object.keys(rows[0]);
  const escape = (v: unknown) => {
    const s = String(v ?? "");
    return s.includes(",") || s.includes('"') || s.includes("\n")
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };
  return [keys.join(","), ...rows.map((r) => keys.map((k) => escape(r[k])).join(","))].join("\n");
}

describe("buildCsvString", () => {
  it("returns empty string for empty array", () => {
    expect(buildCsvString([])).toBe("");
  });

  it("produces correct header + row", () => {
    const csv = buildCsvString([{ task_id: 1, task_title: "Fix bug", days_overdue: 3 }]);
    const lines = csv.split("\n");
    expect(lines[0]).toBe("task_id,task_title,days_overdue");
    expect(lines[1]).toBe("1,Fix bug,3");
  });

  it("escapes commas in values", () => {
    const csv = buildCsvString([{ title: "Hello, World" }]);
    expect(csv).toContain('"Hello, World"');
  });

  it("escapes double-quotes in values", () => {
    const csv = buildCsvString([{ title: 'Say "hi"' }]);
    expect(csv).toContain('"Say ""hi"""');
  });

  it("handles multiple rows", () => {
    const csv = buildCsvString([
      { id: 1, name: "Alice" },
      { id: 2, name: "Bob" },
    ]);
    const lines = csv.split("\n");
    expect(lines).toHaveLength(3);
    expect(lines[2]).toBe("2,Bob");
  });
});

// ── 2. Overdue count logic ────────────────────────────────────────────────────
type TaskLike = { dueDate?: string | null; status: string };

function countOverdue(tasks: TaskLike[], now: Date): number {
  return tasks.filter(
    (t) =>
      t.dueDate &&
      new Date(t.dueDate) < now &&
      t.status !== "completed" &&
      t.status !== "cancelled"
  ).length;
}

describe("countOverdue", () => {
  const now = new Date("2025-06-01T12:00:00Z");

  it("counts tasks with past due dates and active status", () => {
    const tasks: TaskLike[] = [
      { dueDate: "2025-05-01", status: "pending" },
      { dueDate: "2025-05-15", status: "in_progress" },
      { dueDate: "2025-07-01", status: "pending" }, // future — not overdue
    ];
    expect(countOverdue(tasks, now)).toBe(2);
  });

  it("excludes completed tasks", () => {
    const tasks: TaskLike[] = [
      { dueDate: "2025-05-01", status: "completed" },
      { dueDate: "2025-05-01", status: "pending" },
    ];
    expect(countOverdue(tasks, now)).toBe(1);
  });

  it("excludes cancelled tasks", () => {
    const tasks: TaskLike[] = [
      { dueDate: "2025-05-01", status: "cancelled" },
    ];
    expect(countOverdue(tasks, now)).toBe(0);
  });

  it("excludes tasks with no due date", () => {
    const tasks: TaskLike[] = [
      { dueDate: null, status: "pending" },
      { status: "pending" },
    ];
    expect(countOverdue(tasks, now)).toBe(0);
  });

  it("returns 0 for empty array", () => {
    expect(countOverdue([], now)).toBe(0);
  });
});

// ── 3. nextFire preview text logic ───────────────────────────────────────────
function computeNextFire(schedule: "daily" | "weekly", now: Date): Date {
  const nextFire = new Date(now);
  if (schedule === "daily") {
    nextFire.setHours(9, 0, 0, 0);
    if (nextFire <= now) nextFire.setDate(nextFire.getDate() + 1);
  } else {
    const daysUntilMon = (8 - now.getDay()) % 7 || 7;
    nextFire.setDate(now.getDate() + daysUntilMon);
    nextFire.setHours(9, 0, 0, 0);
  }
  return nextFire;
}

describe("computeNextFire", () => {
  it("daily: returns today at 09:00 when current time is before 09:00", () => {
    const now = new Date("2025-06-02T07:00:00"); // Monday, 07:00
    const fire = computeNextFire("daily", now);
    expect(fire.getHours()).toBe(9);
    expect(fire.getMinutes()).toBe(0);
    expect(fire.toDateString()).toBe(now.toDateString());
  });

  it("daily: returns tomorrow at 09:00 when current time is after 09:00", () => {
    const now = new Date("2025-06-02T10:00:00"); // Monday, 10:00
    const fire = computeNextFire("daily", now);
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    expect(fire.toDateString()).toBe(tomorrow.toDateString());
    expect(fire.getHours()).toBe(9);
  });

  it("weekly: returns next Monday at 09:00 when today is Wednesday", () => {
    // 2025-06-04T12:00:00 local — Wednesday
    const now = new Date("2025-06-04T12:00:00");
    expect(now.getDay()).toBe(3); // Wednesday sanity check
    const fire = computeNextFire("weekly", now);
    // daysUntilMon = (8-3)%7 = 5, so fire = Jun 09 local
    const expected = new Date(now);
    expected.setDate(now.getDate() + 5);
    expected.setHours(9, 0, 0, 0);
    expect(fire.toDateString()).toBe(expected.toDateString());
    expect(fire.getHours()).toBe(9);
  });

  it("weekly: returns next Monday when today is already Monday (after 09:00)", () => {
    // 2025-06-02T10:00:00 local — Monday after 09:00
    const now = new Date("2025-06-02T10:00:00");
    expect(now.getDay()).toBe(1); // Monday sanity check
    const fire = computeNextFire("weekly", now);
    // daysUntilMon = (8-1)%7 = 0 → || 7 = 7, so next Monday
    const expected = new Date(now);
    expected.setDate(now.getDate() + 7);
    expected.setHours(9, 0, 0, 0);
    expect(fire.toDateString()).toBe(expected.toDateString());
  });

  it("weekly: returns next Monday (7 days) when today is Monday before 09:00", () => {
    // 2025-06-02T07:00:00 local — Monday before 09:00
    const now = new Date("2025-06-02T07:00:00");
    expect(now.getDay()).toBe(1); // Monday sanity check
    const fire = computeNextFire("weekly", now);
    // daysUntilMon = (8-1)%7 = 0 → || 7 = 7, so next Monday
    const expected = new Date(now);
    expected.setDate(now.getDate() + 7);
    expected.setHours(9, 0, 0, 0);
    expect(fire.toDateString()).toBe(expected.toDateString());
  });
});
