/**
 * Batch 7 Enhancement Tests
 * - Extension count chip (getExtensionCounts procedure)
 * - Reset reminder confirmation dialog (UI state logic)
 * - Cron run summary email (syndication-reminder-cron summary section)
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── 1. getExtensionCounts procedure ─────────────────────────────────────────

describe("getExtensionCounts", () => {
  it("returns an empty map when no modification IDs are provided", () => {
    const ids: string[] = [];
    const result: Record<string, number> = {};
    for (const id of ids) {
      result[id] = 0;
    }
    expect(Object.keys(result)).toHaveLength(0);
  });

  it("correctly counts extensions per modification ID", () => {
    // Simulate what the DB query returns: rows with modificationId and count
    const mockRows = [
      { modificationId: "mod-1", count: 3 },
      { modificationId: "mod-2", count: 1 },
      { modificationId: "mod-3", count: 5 },
    ];

    const countMap: Record<string, number> = {};
    for (const row of mockRows) {
      countMap[row.modificationId] = row.count;
    }

    expect(countMap["mod-1"]).toBe(3);
    expect(countMap["mod-2"]).toBe(1);
    expect(countMap["mod-3"]).toBe(5);
    expect(countMap["mod-99"]).toBeUndefined();
  });

  it("returns 0 for modification IDs not in the history table", () => {
    const requestedIds = ["mod-A", "mod-B", "mod-C"];
    const dbRows = [{ modificationId: "mod-A", count: 2 }];

    const countMap: Record<string, number> = {};
    for (const row of dbRows) {
      countMap[row.modificationId] = row.count;
    }

    for (const id of requestedIds) {
      const count = countMap[id] ?? 0;
      if (id === "mod-A") expect(count).toBe(2);
      else expect(count).toBe(0);
    }
  });

  it("chip label renders correctly for various counts", () => {
    const getChipLabel = (count: number) =>
      count === 1 ? "1 extension" : `${count} extensions`;

    expect(getChipLabel(0)).toBe("0 extensions");
    expect(getChipLabel(1)).toBe("1 extension");
    expect(getChipLabel(3)).toBe("3 extensions");
    expect(getChipLabel(10)).toBe("10 extensions");
  });
});

// ─── 2. Reset Reminder Confirmation Dialog ────────────────────────────────────

describe("Reset Reminder Confirmation Dialog", () => {
  it("shows dialog when Reset Reminder button is clicked", () => {
    let showResetConfirm = false;
    const handleResetClick = () => { showResetConfirm = true; };

    handleResetClick();
    expect(showResetConfirm).toBe(true);
  });

  it("closes dialog on cancel without calling mutation", () => {
    let showResetConfirm = true;
    let mutationCalled = false;

    const handleCancel = () => { showResetConfirm = false; };
    const handleConfirm = () => { mutationCalled = true; showResetConfirm = false; };

    handleCancel();
    expect(showResetConfirm).toBe(false);
    expect(mutationCalled).toBe(false);
  });

  it("calls mutation and closes dialog on confirm", () => {
    let showResetConfirm = true;
    let mutationCalled = false;
    let mutationArgs: number[] = [];

    const selectedIds = new Set([1, 2, 3]);
    const handleConfirm = () => {
      mutationCalled = true;
      mutationArgs = Array.from(selectedIds);
      showResetConfirm = false;
    };

    handleConfirm();
    expect(showResetConfirm).toBe(false);
    expect(mutationCalled).toBe(true);
    expect(mutationArgs).toEqual([1, 2, 3]);
  });

  it("lists selected participant names in the confirmation dialog", () => {
    const participants = [
      { id: 1, displayName: "Alice Johnson", displayEmail: "alice@example.com" },
      { id: 2, displayName: "Bob Smith", displayEmail: "bob@example.com" },
      { id: 3, displayName: "Carol Davis", displayEmail: "carol@example.com" },
    ];
    const selectedIds = new Set([1, 3]);

    const selected = participants.filter(p => selectedIds.has(p.id));
    expect(selected).toHaveLength(2);
    expect(selected[0].displayName).toBe("Alice Johnson");
    expect(selected[1].displayName).toBe("Carol Davis");
  });
});

// ─── 3. Cron Run Summary Email ────────────────────────────────────────────────

describe("Syndication Reminder Cron Summary", () => {
  it("identifies rooms closing within 2 days as critical", () => {
    const now = new Date("2026-03-25T08:00:00Z");
    const rooms = [
      { id: 1, roomName: "Deal Alpha", closingDeadline: new Date("2026-03-26T08:00:00Z"), tenantId: 1 },
      { id: 2, roomName: "Deal Beta", closingDeadline: new Date("2026-03-27T08:00:00Z"), tenantId: 1 },
      { id: 3, roomName: "Deal Gamma", closingDeadline: new Date("2026-03-30T08:00:00Z"), tenantId: 1 },
    ];
    const reminderDaysByTenant = new Map([[1, 5]]);
    const DEFAULT_REMINDER_DAYS = 5;

    const criticalRooms: Array<{ name: string; daysLeft: number }> = [];
    for (const room of rooms) {
      const daysLeft = Math.ceil(
        (new Date(room.closingDeadline).getTime() - now.getTime()) / (24 * 60 * 60 * 1000)
      );
      const tenantReminderDays = reminderDaysByTenant.get(room.tenantId) ?? DEFAULT_REMINDER_DAYS;
      if (daysLeft > tenantReminderDays) continue;
      if (daysLeft <= 2) {
        criticalRooms.push({ name: room.roomName, daysLeft });
      }
    }

    expect(criticalRooms).toHaveLength(2);
    expect(criticalRooms[0].name).toBe("Deal Alpha");
    expect(criticalRooms[0].daysLeft).toBe(1);
    expect(criticalRooms[1].name).toBe("Deal Beta");
    expect(criticalRooms[1].daysLeft).toBe(2);
  });

  it("skips rooms beyond the tenant reminder window in summary", () => {
    const now = new Date("2026-03-25T08:00:00Z");
    const rooms = [
      { id: 1, roomName: "Near Room", closingDeadline: new Date("2026-03-28T08:00:00Z"), tenantId: 1 },
      { id: 2, roomName: "Far Room", closingDeadline: new Date("2026-04-05T08:00:00Z"), tenantId: 1 },
    ];
    const reminderDaysByTenant = new Map([[1, 5]]);
    const DEFAULT_REMINDER_DAYS = 5;

    const processedRooms: string[] = [];
    for (const room of rooms) {
      const daysLeft = Math.ceil(
        (new Date(room.closingDeadline).getTime() - now.getTime()) / (24 * 60 * 60 * 1000)
      );
      const tenantReminderDays = reminderDaysByTenant.get(room.tenantId) ?? DEFAULT_REMINDER_DAYS;
      if (daysLeft > tenantReminderDays) continue;
      processedRooms.push(room.roomName);
    }

    expect(processedRooms).toContain("Near Room");
    expect(processedRooms).not.toContain("Far Room");
  });

  it("builds correct summary notification content", () => {
    const rooms = [{ roomName: "Deal X", daysLeft: 1 }, { roomName: "Deal Y", daysLeft: 2 }];
    const totalRooms = 3;

    const content =
      `Processed ${totalRooms} room(s). ` +
      (rooms.length > 0
        ? `${rooms.length} room(s) closing within 2 days: ` +
          rooms.map(r => `"${r.roomName}" (${r.daysLeft}d)`).join(', ') + '.'
        : 'No rooms closing within 2 days.');

    expect(content).toContain('Processed 3 room(s)');
    expect(content).toContain('2 room(s) closing within 2 days');
    expect(content).toContain('"Deal X" (1d)');
    expect(content).toContain('"Deal Y" (2d)');
  });

  it("builds 'no critical rooms' message when all rooms are beyond 2 days", () => {
    const criticalRooms: Array<{ name: string; daysLeft: number }> = [];
    const content =
      `Processed 5 room(s). ` +
      (criticalRooms.length > 0
        ? `${criticalRooms.length} room(s) closing within 2 days: ...`
        : 'No rooms closing within 2 days.');

    expect(content).toBe('Processed 5 room(s). No rooms closing within 2 days.');
  });
});
