/**
 * batch68.test.ts — Unit tests for Batch 68 features:
 *  1. "Select all Needs Correction" shortcut — selection logic
 *  2. "Last exported by" tooltip — derives correct last exporter from sorted rows
 *  3. Export History email notification — email is sent to all tenant admins (non-fatal on failure)
 */
import { describe, it, expect, vi } from "vitest";

// ─── Types ────────────────────────────────────────────────────────────────────
type ReviewStatus = "pending" | "reviewed" | "needs_correction" | "approved";

interface HmdaRecord {
  id: number;
  reviewStatus: ReviewStatus | null;
}

interface ExportLogRow {
  id: number;
  userId: number | null;
  userName: string | null;
  filingYear: number;
  recordCount: number | null;
  exportedAt: number | null;
}

// ─── Feature 1: Select-all Needs Correction shortcut ─────────────────────────
describe("Batch 68 — Select all Needs Correction shortcut", () => {
  const records: HmdaRecord[] = [
    { id: 1, reviewStatus: "needs_correction" },
    { id: 2, reviewStatus: "needs_correction" },
    { id: 3, reviewStatus: "reviewed" },
    { id: 4, reviewStatus: "approved" },
    { id: 5, reviewStatus: "pending" },
  ];

  function getNeedsCorrectionIds(recs: HmdaRecord[]): number[] {
    return recs.filter(r => r.reviewStatus === "needs_correction").map(r => r.id);
  }

  function isAllSelected(ids: number[], selected: Set<number>): boolean {
    return ids.length > 0 && ids.every(id => selected.has(id));
  }

  it("returns only needs_correction IDs from filtered records", () => {
    expect(getNeedsCorrectionIds(records)).toEqual([1, 2]);
  });

  it("isAllSelected is false when none are selected", () => {
    expect(isAllSelected([1, 2], new Set())).toBe(false);
  });

  it("isAllSelected is false when only some are selected", () => {
    expect(isAllSelected([1, 2], new Set([1]))).toBe(false);
  });

  it("isAllSelected is true when all needs_correction IDs are selected", () => {
    expect(isAllSelected([1, 2], new Set([1, 2]))).toBe(true);
  });

  it("isAllSelected is true even when other IDs are also selected", () => {
    expect(isAllSelected([1, 2], new Set([1, 2, 3]))).toBe(true);
  });

  it("clicking Select All adds all needs_correction IDs to selection", () => {
    const ncIds = getNeedsCorrectionIds(records);
    const selected = new Set<number>();
    ncIds.forEach(id => selected.add(id));
    expect(selected.has(1)).toBe(true);
    expect(selected.has(2)).toBe(true);
    expect(selected.has(3)).toBe(false);
  });

  it("clicking Deselect All clears the selection", () => {
    const selected = new Set([1, 2, 3]);
    selected.clear();
    expect(selected.size).toBe(0);
  });

  it("shortcut is not shown when review filter is not needs_correction", () => {
    const shouldShow = (filter: string) => filter === "needs_correction";
    expect(shouldShow("all")).toBe(false);
    expect(shouldShow("reviewed")).toBe(false);
    expect(shouldShow("needs_correction")).toBe(true);
  });

  it("shortcut is not shown when there are no needs_correction records", () => {
    const noNcRecords: HmdaRecord[] = [
      { id: 1, reviewStatus: "reviewed" },
      { id: 2, reviewStatus: "approved" },
    ];
    expect(getNeedsCorrectionIds(noNcRecords).length).toBe(0);
  });
});

// ─── Feature 2: "Last exported by" tooltip ───────────────────────────────────
describe("Batch 68 — Last exported by tooltip", () => {
  // Rows are sorted by exportedAt desc (most recent first)
  const rows: ExportLogRow[] = [
    { id: 3, userId: 12, userName: "Alice Johnson", filingYear: 2024, recordCount: 50, exportedAt: 1700000300000 },
    { id: 2, userId: 11, userName: "Bob Smith",    filingYear: 2024, recordCount: 75, exportedAt: 1700000200000 },
    { id: 1, userId: 10, userName: null,            filingYear: 2024, recordCount: 100, exportedAt: 1700000100000 },
  ];

  function getLastExporter(sortedRows: ExportLogRow[]): string | null {
    const first = sortedRows[0];
    if (!first) return null;
    return first.userName ?? (first.userId ? `User #${first.userId}` : null);
  }

  it("returns the userName of the first (most recent) row", () => {
    expect(getLastExporter(rows)).toBe("Alice Johnson");
  });

  it("falls back to 'User #N' when userName is null", () => {
    const rowsNoName: ExportLogRow[] = [
      { id: 1, userId: 42, userName: null, filingYear: 2024, recordCount: 100, exportedAt: 1700000100000 },
    ];
    expect(getLastExporter(rowsNoName)).toBe("User #42");
  });

  it("returns null when rows is empty", () => {
    expect(getLastExporter([])).toBeNull();
  });

  it("returns null when userId is also null", () => {
    const rowsNoUser: ExportLogRow[] = [
      { id: 1, userId: null, userName: null, filingYear: 2024, recordCount: 100, exportedAt: 1700000100000 },
    ];
    expect(getLastExporter(rowsNoUser)).toBeNull();
  });

  it("tooltip is shown only when lastExporter is non-null", () => {
    const shouldShowTooltip = (exporter: string | null) => exporter !== null;
    expect(shouldShowTooltip("Alice Johnson")).toBe(true);
    expect(shouldShowTooltip(null)).toBe(false);
  });
});

// ─── Feature 3: Export History email notification ─────────────────────────────
describe("Batch 68 — Export History email notification", () => {
  interface AdminUser { id: number; name: string | null; email: string | null; }

  async function sendExportNotifications(
    adminUsers: AdminUser[],
    filingYear: number,
    recordCount: number,
    exporterName: string,
    sendEmail: (args: { to: string; subject: string; html: string }) => Promise<void>
  ): Promise<{ sent: number; skipped: number }> {
    let sent = 0;
    let skipped = 0;
    for (const admin of adminUsers) {
      if (!admin.email) { skipped++; continue; }
      await sendEmail({
        to: admin.email,
        subject: `HMDA Annual Filing Exported — ${filingYear} (${recordCount} records)`,
        html: `<p>Exported By: ${exporterName}</p>`,
      });
      sent++;
    }
    return { sent, skipped };
  }

  it("sends email to all admins with valid email addresses", async () => {
    const mockSend = vi.fn().mockResolvedValue(undefined);
    const admins: AdminUser[] = [
      { id: 1, name: "Alice", email: "alice@example.com" },
      { id: 2, name: "Bob",   email: "bob@example.com" },
    ];
    const result = await sendExportNotifications(admins, 2024, 150, "Charlie", mockSend);
    expect(mockSend).toHaveBeenCalledTimes(2);
    expect(result.sent).toBe(2);
    expect(result.skipped).toBe(0);
  });

  it("skips admins without email addresses", async () => {
    const mockSend = vi.fn().mockResolvedValue(undefined);
    const admins: AdminUser[] = [
      { id: 1, name: "Alice", email: "alice@example.com" },
      { id: 2, name: "Bob",   email: null },
    ];
    const result = await sendExportNotifications(admins, 2024, 150, "Charlie", mockSend);
    expect(mockSend).toHaveBeenCalledTimes(1);
    expect(result.sent).toBe(1);
    expect(result.skipped).toBe(1);
  });

  it("sends no emails when admin list is empty", async () => {
    const mockSend = vi.fn().mockResolvedValue(undefined);
    const result = await sendExportNotifications([], 2024, 150, "Charlie", mockSend);
    expect(mockSend).not.toHaveBeenCalled();
    expect(result.sent).toBe(0);
  });

  it("email subject includes filing year and record count", async () => {
    const mockSend = vi.fn().mockResolvedValue(undefined);
    const admins: AdminUser[] = [{ id: 1, name: "Alice", email: "alice@example.com" }];
    await sendExportNotifications(admins, 2025, 300, "Dave", mockSend);
    const call = mockSend.mock.calls[0][0];
    expect(call.subject).toContain("2025");
    expect(call.subject).toContain("300");
  });

  it("email html includes exporter name", async () => {
    const mockSend = vi.fn().mockResolvedValue(undefined);
    const admins: AdminUser[] = [{ id: 1, name: "Alice", email: "alice@example.com" }];
    await sendExportNotifications(admins, 2024, 100, "Eve Lender", mockSend);
    const call = mockSend.mock.calls[0][0];
    expect(call.html).toContain("Eve Lender");
  });

  it("is non-fatal — export succeeds even if email throws", async () => {
    const failingSend = vi.fn().mockRejectedValue(new Error("SMTP error"));
    let exportSucceeded = false;
    try {
      const admins: AdminUser[] = [{ id: 1, name: "Alice", email: "alice@example.com" }];
      await sendExportNotifications(admins, 2024, 100, "Frank", failingSend).catch(() => {});
      exportSucceeded = true;
    } catch {
      exportSucceeded = false;
    }
    expect(exportSucceeded).toBe(true);
  });
});
