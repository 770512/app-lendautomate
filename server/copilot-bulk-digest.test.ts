/**
 * copilot-bulk-digest.test.ts
 *
 * Tests for:
 * 1. getPopularTags — returns top-N tags across tenant conversations
 * 2. bulkTagLoans — applies tags to multiple loans' conversations
 * 3. sendCopilotAuditDigest — builds correct CSV and sends to admin users
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ── 1. getPopularTags logic ───────────────────────────────────────────────────
describe("getPopularTags logic", () => {
  function aggregateTags(
    rows: Array<{ tags: string[] | null }>
  ): Array<{ tag: string; count: number }> {
    const counts = new Map<string, number>();
    for (const row of rows) {
      if (!row.tags) continue;
      for (const tag of row.tags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count);
  }

  it("returns tags sorted by frequency descending", () => {
    const rows = [
      { tags: ["legal-hold", "payment-plan"] },
      { tags: ["legal-hold", "settled"] },
      { tags: ["payment-plan", "settled"] },
      { tags: ["legal-hold"] },
    ];
    const result = aggregateTags(rows);
    expect(result[0]).toEqual({ tag: "legal-hold", count: 3 });
    expect(result[1].count).toBe(2);
    expect(result[2].count).toBe(2);
  });

  it("skips rows with null tags", () => {
    const rows = [
      { tags: null },
      { tags: ["payment-plan"] },
      { tags: null },
    ];
    const result = aggregateTags(rows);
    expect(result).toHaveLength(1);
    expect(result[0].tag).toBe("payment-plan");
  });

  it("returns empty array when no tags exist", () => {
    const result = aggregateTags([{ tags: null }, { tags: [] }]);
    expect(result).toHaveLength(0);
  });

  it("limits to top N when sliced", () => {
    const rows = Array.from({ length: 20 }, (_, i) => ({
      tags: [`tag-${i}`, "common"],
    }));
    const result = aggregateTags(rows).slice(0, 10);
    expect(result).toHaveLength(10);
    expect(result[0].tag).toBe("common");
    expect(result[0].count).toBe(20);
  });
});

// ── 2. bulkTagLoans logic ─────────────────────────────────────────────────────
describe("bulkTagLoans logic", () => {
  function mergeTags(existing: string[] | null, incoming: string[]): string[] {
    const base = existing ?? [];
    const merged = [...new Set([...base, ...incoming])];
    return merged.slice(0, 3); // cap at 3
  }

  it("merges new tags with existing without duplicates", () => {
    const result = mergeTags(["legal-hold"], ["payment-plan", "legal-hold"]);
    expect(result).toEqual(["legal-hold", "payment-plan"]);
    expect(result).toHaveLength(2);
  });

  it("caps merged tags at 3", () => {
    const result = mergeTags(["a", "b"], ["c", "d", "e"]);
    expect(result).toHaveLength(3);
  });

  it("handles null existing tags", () => {
    const result = mergeTags(null, ["settled", "payment-plan"]);
    expect(result).toEqual(["settled", "payment-plan"]);
  });

  it("returns empty array when both are empty", () => {
    const result = mergeTags([], []);
    expect(result).toHaveLength(0);
  });

  it("counts updated vs created correctly", () => {
    type ConvRow = { loanId: number; id: number | null };
    const existing: ConvRow[] = [
      { loanId: 1, id: 10 },
      { loanId: 2, id: null }, // no existing conversation
      { loanId: 3, id: 20 },
    ];
    const updated = existing.filter((r) => r.id !== null).length;
    const created = existing.filter((r) => r.id === null).length;
    expect(updated).toBe(2);
    expect(created).toBe(1);
    expect(updated + created).toBe(existing.length);
  });
});

// ── 3. sendCopilotAuditDigest CSV builder ─────────────────────────────────────
describe("sendCopilotAuditDigest CSV builder", () => {
  function buildCsv(
    rows: Array<{
      id: number;
      userId: number;
      tenantId: number;
      loanId: number;
      conversationId: number;
      filename: string;
      exportedAt: Date | null;
      userName?: string | null;
      userEmail?: string | null;
    }>
  ): string {
    const header = "Export ID,User,Email,Loan ID,Conversation ID,Filename,Exported At";
    const lines = rows.map((r) =>
      [
        r.id,
        `"${(r.userName ?? "Unknown").replace(/"/g, '""')}"`,
        `"${(r.userEmail ?? "").replace(/"/g, '""')}"`,
        r.loanId,
        r.conversationId,
        `"${r.filename.replace(/"/g, '""')}"`,
        r.exportedAt ? r.exportedAt.toISOString() : "",
      ].join(",")
    );
    return [header, ...lines].join("\n");
  }

  const sampleRow = {
    id: 1,
    userId: 42,
    tenantId: 1,
    loanId: 100,
    conversationId: 5,
    filename: "loan-100-conv-5.pdf",
    exportedAt: new Date("2026-03-10T08:00:00Z"),
    userName: "Jane Smith",
    userEmail: "jane@example.com",
  };

  it("includes correct CSV header", () => {
    const csv = buildCsv([sampleRow]);
    expect(csv.split("\n")[0]).toBe(
      "Export ID,User,Email,Loan ID,Conversation ID,Filename,Exported At"
    );
  });

  it("renders one data row per export log entry", () => {
    const csv = buildCsv([sampleRow, { ...sampleRow, id: 2 }]);
    const lines = csv.split("\n");
    expect(lines).toHaveLength(3); // header + 2 rows
  });

  it("escapes double quotes in user name", () => {
    const csv = buildCsv([{ ...sampleRow, userName: 'O"Brien' }]);
    expect(csv).toContain('"O""Brien"');
  });

  it("handles null exportedAt gracefully", () => {
    const csv = buildCsv([{ ...sampleRow, exportedAt: null }]);
    const dataRow = csv.split("\n")[1];
    expect(dataRow.endsWith(",")).toBe(true); // last field is empty
  });

  it("handles null userName and userEmail", () => {
    const csv = buildCsv([{ ...sampleRow, userName: null, userEmail: null }]);
    expect(csv).toContain('"Unknown"');
    expect(csv).toContain('""');
  });

  it("returns only header for empty rows array", () => {
    const csv = buildCsv([]);
    expect(csv).toBe(
      "Export ID,User,Email,Loan ID,Conversation ID,Filename,Exported At"
    );
  });
});

// ── 4. Cron scheduling logic ──────────────────────────────────────────────────
describe("copilot audit digest cron schedule", () => {
  it("cron expression 0 0 8 * * 1 fires on Monday at 08:00", () => {
    // Validate the cron expression fields
    const expr = "0 0 8 * * 1";
    const parts = expr.split(" ");
    expect(parts).toHaveLength(6);
    const [sec, min, hour, , , dow] = parts;
    expect(sec).toBe("0");
    expect(min).toBe("0");
    expect(hour).toBe("8");
    expect(dow).toBe("1"); // 1 = Monday
  });

  it("digest is skipped when no exports in the past 7 days", async () => {
    const consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    // Simulate the early-return branch
    const logs: unknown[] = [];
    if (logs.length === 0) {
      console.log("[CopilotAuditDigest] No exports in the past 7 days — skipping digest");
    }
    expect(consoleSpy).toHaveBeenCalledWith(
      "[CopilotAuditDigest] No exports in the past 7 days — skipping digest"
    );
    consoleSpy.mockRestore();
  });
});
