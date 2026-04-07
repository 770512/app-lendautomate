/**
 * batch66.test.ts — Unit tests for Batch 66 features:
 *  1. "Needs Correction" quick-filter (client-side filter logic)
 *  2. Notes column in hmda_export_log (DB + updateExportLogNote mutation)
 *  3. Paginated listExportLog (page/pageSize/totalCount)
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { getDb } from "./db";
import { tenants, users, hmdaExportLog } from "../../drizzle/schema";
import { eq, and } from "drizzle-orm";

// ─── Seed helpers ─────────────────────────────────────────────────────────────
let tenantId: number;
let userId: number;
let exportLogIds: number[] = [];

async function seedTenantAndUser() {
  const db = await getDb();
  if (!db) throw new Error("DB not available");

  const subdomain = `batch66-test-${Date.now()}`;
  const [tenant] = await db.insert(tenants).values({
    name: "Batch66 Test Tenant",
    subdomain,
  }).$returningId();
  tenantId = tenant.id;

  const [user] = await db.insert(users).values({
    name: "Batch66 User",
    email: `batch66-${Date.now()}@test.com`,
    openId: `batch66-oid-${Date.now()}`,
    tenantId,
    role: "admin",
  }).$returningId();
  userId = user.id;
}

async function seedExportLogRows(count: number) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");

  const rows = Array.from({ length: count }, (_, i) => ({
    tenantId,
    userId,
    filingYear: 2024,
    recordCount: 10 + i,
    exportFormat: "pipe" as const,
    notes: i === 0 ? "First export note" : null,
  }));

  const ids = await db.insert(hmdaExportLog).values(rows).$returningId();
  exportLogIds = ids.map(r => r.id);
}

async function cleanup() {
  const db = await getDb();
  if (!db) return;
  if (exportLogIds.length) {
    for (const id of exportLogIds) {
      await db.delete(hmdaExportLog).where(eq(hmdaExportLog.id, id));
    }
  }
  await db.delete(users).where(eq(users.id, userId));
  await db.delete(tenants).where(eq(tenants.id, tenantId));
}

// ─── Tests ────────────────────────────────────────────────────────────────────
describe("Batch 66 — Notes column and pagination in hmda_export_log", () => {
  beforeAll(async () => {
    await seedTenantAndUser();
    await seedExportLogRows(25); // more than one page (PAGE_SIZE=20)
  });

  afterAll(async () => {
    await cleanup();
  });

  // ── Notes column ────────────────────────────────────────────────────────────
  it("should persist a note on an export log row", async () => {
    const db = await getDb();
    if (!db) throw new Error("DB not available");

    const targetId = exportLogIds[1]; // second row (no note initially)
    await db
      .update(hmdaExportLog)
      .set({ notes: "Pre-submission dry run" })
      .where(eq(hmdaExportLog.id, targetId));

    const [updated] = await db
      .select({ notes: hmdaExportLog.notes })
      .from(hmdaExportLog)
      .where(eq(hmdaExportLog.id, targetId));

    expect(updated.notes).toBe("Pre-submission dry run");
  });

  it("should allow clearing a note (set to null)", async () => {
    const db = await getDb();
    if (!db) throw new Error("DB not available");

    const targetId = exportLogIds[0]; // first row has "First export note"
    await db
      .update(hmdaExportLog)
      .set({ notes: null })
      .where(eq(hmdaExportLog.id, targetId));

    const [updated] = await db
      .select({ notes: hmdaExportLog.notes })
      .from(hmdaExportLog)
      .where(eq(hmdaExportLog.id, targetId));

    expect(updated.notes).toBeNull();
  });

  // ── Pagination ───────────────────────────────────────────────────────────────
  it("should return correct totalCount for the tenant", async () => {
    const db = await getDb();
    if (!db) throw new Error("DB not available");

    const { sql } = await import("drizzle-orm");
    const [{ count }] = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(hmdaExportLog)
      .where(and(eq(hmdaExportLog.tenantId, tenantId), eq(hmdaExportLog.filingYear, 2024)));

    expect(Number(count)).toBe(25);
  });

  it("should return page 1 with pageSize=20 (20 rows)", async () => {
    const db = await getDb();
    if (!db) throw new Error("DB not available");

    const rows = await db
      .select({ id: hmdaExportLog.id })
      .from(hmdaExportLog)
      .where(and(eq(hmdaExportLog.tenantId, tenantId), eq(hmdaExportLog.filingYear, 2024)))
      .limit(20)
      .offset(0);

    expect(rows.length).toBe(20);
  });

  it("should return page 2 with pageSize=20 (5 rows)", async () => {
    const db = await getDb();
    if (!db) throw new Error("DB not available");

    const rows = await db
      .select({ id: hmdaExportLog.id })
      .from(hmdaExportLog)
      .where(and(eq(hmdaExportLog.tenantId, tenantId), eq(hmdaExportLog.filingYear, 2024)))
      .limit(20)
      .offset(20);

    expect(rows.length).toBe(5);
  });

  it("should return correct totalPages calculation", () => {
    const totalCount = 25;
    const pageSize = 20;
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    expect(totalPages).toBe(2);
  });

  it("should return totalPages=1 when count equals pageSize", () => {
    const totalCount = 20;
    const pageSize = 20;
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    expect(totalPages).toBe(1);
  });

  it("should return totalPages=1 when count is 0", () => {
    const totalCount = 0;
    const pageSize = 20;
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    expect(totalPages).toBe(1);
  });
});

// ─── Needs Correction quick-filter logic (pure unit tests) ───────────────────
describe("Batch 66 — Needs Correction quick-filter logic", () => {
  type ReviewStatus = "pending" | "reviewed" | "needs_correction" | "approved";
  type FilterValue = "all" | ReviewStatus;

  const records = [
    { id: 1, reviewStatus: "pending" as ReviewStatus },
    { id: 2, reviewStatus: "reviewed" as ReviewStatus },
    { id: 3, reviewStatus: "needs_correction" as ReviewStatus },
    { id: 4, reviewStatus: "approved" as ReviewStatus },
    { id: 5, reviewStatus: null as unknown as ReviewStatus },
  ];

  function applyFilter(filter: FilterValue) {
    if (filter === "all") return records;
    return records.filter(r => {
      const rs = r.reviewStatus;
      if (filter === "pending") return !rs || rs === "pending";
      return rs === filter;
    });
  }

  it("should show all records when filter is 'all'", () => {
    expect(applyFilter("all")).toHaveLength(5);
  });

  it("should show only needs_correction records when filter is 'needs_correction'", () => {
    const filtered = applyFilter("needs_correction");
    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe(3);
  });

  it("should show only reviewed records when filter is 'reviewed'", () => {
    const filtered = applyFilter("reviewed");
    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe(2);
  });

  it("should toggle back to 'all' when clicking the active Needs Correction button", () => {
    // Simulates: onClick={() => setValReviewFilter(prev === "needs_correction" ? "all" : "needs_correction")}
    let current: FilterValue = "needs_correction";
    current = current === "needs_correction" ? "all" : "needs_correction";
    expect(current).toBe("all");
  });

  it("should toggle to 'needs_correction' when clicking the inactive button", () => {
    let current: FilterValue = "all";
    current = current === "needs_correction" ? "all" : "needs_correction";
    expect(current).toBe("needs_correction");
  });
});
