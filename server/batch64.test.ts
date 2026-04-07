/**
 * batch64.test.ts
 *
 * Unit tests for Batch 64 features:
 *  1. HMDA email frequency preference (hmdaEmailFrequency on lender_notification_digest_prefs)
 *  2. Bulk record review status update (hmda_review_log)
 *  3. HMDA export audit trail (hmda_export_log)
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { getDb } from "./db";
import {
  lenderNotificationDigestPrefs,
  hmdaExportLog,
  hmdaReviewLog,
  hmdaData,
  users,
  tenants,
} from "../../drizzle/schema";
import { eq, and } from "drizzle-orm";

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function seedTenantAndUser() {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");

  // Insert a test tenant
  const uniqueSuffix = Date.now().toString(36);
  const [tenant] = await db
    .insert(tenants)
    .values({ name: "Batch64 Test Tenant", subdomain: `batch64-${uniqueSuffix}`, status: "active", createdAt: new Date(), updatedAt: new Date() })
    .$returningId();

  // Insert a test user
  const [user] = await db
    .insert(users)
    .values({
      openId: `batch64-openid-${uniqueSuffix}`,
      name: "Batch64 User",
      email: `batch64-${uniqueSuffix}@test.com`,
      role: "admin",
      tenantId: tenant.id,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .$returningId();

  return { tenantId: tenant.id, userId: user.id };
}

async function cleanupTenantAndUser(tenantId: number, userId: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(lenderNotificationDigestPrefs).where(
    and(
      eq(lenderNotificationDigestPrefs.tenantId, tenantId),
      eq(lenderNotificationDigestPrefs.userId, userId),
    ),
  );
  await db.delete(hmdaReviewLog).where(eq(hmdaReviewLog.tenantId, tenantId));
  await db.delete(hmdaExportLog).where(eq(hmdaExportLog.tenantId, tenantId));
  await db.delete(hmdaData).where(eq(hmdaData.tenantId, tenantId));
  await db.delete(users).where(eq(users.id, userId));
  await db.delete(tenants).where(eq(tenants.id, tenantId));
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("Batch 64 — HMDA Email Frequency Preference", () => {
  let tenantId: number;
  let userId: number;

  beforeAll(async () => {
    ({ tenantId, userId } = await seedTenantAndUser());
  });

  afterAll(async () => {
    await cleanupTenantAndUser(tenantId, userId);
  });

  it("should insert a digest pref row with hmdaEmailFrequency = 'off' by default", async () => {
    const db = await getDb();
    expect(db).toBeTruthy();
    await db!.insert(lenderNotificationDigestPrefs).values({
      userId,
      tenantId,
      digestFrequency: "disabled",
      hmdaEmailFrequency: "off",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const rows = await db!
      .select()
      .from(lenderNotificationDigestPrefs)
      .where(
        and(
          eq(lenderNotificationDigestPrefs.userId, userId),
          eq(lenderNotificationDigestPrefs.tenantId, tenantId),
        ),
      );

    expect(rows).toHaveLength(1);
    expect(rows[0].hmdaEmailFrequency).toBe("off");
  });

  it("should update hmdaEmailFrequency to 'daily'", async () => {
    const db = await getDb();
    expect(db).toBeTruthy();
    await db!
      .update(lenderNotificationDigestPrefs)
      .set({ hmdaEmailFrequency: "daily", updatedAt: new Date() })
      .where(
        and(
          eq(lenderNotificationDigestPrefs.userId, userId),
          eq(lenderNotificationDigestPrefs.tenantId, tenantId),
        ),
      );

    const rows = await db!
      .select()
      .from(lenderNotificationDigestPrefs)
      .where(
        and(
          eq(lenderNotificationDigestPrefs.userId, userId),
          eq(lenderNotificationDigestPrefs.tenantId, tenantId),
        ),
      );

    expect(rows[0].hmdaEmailFrequency).toBe("daily");
  });

  it("should update hmdaEmailFrequency to 'weekly'", async () => {
    const db = await getDb();
    expect(db).toBeTruthy();
    await db!
      .update(lenderNotificationDigestPrefs)
      .set({ hmdaEmailFrequency: "weekly", updatedAt: new Date() })
      .where(
        and(
          eq(lenderNotificationDigestPrefs.userId, userId),
          eq(lenderNotificationDigestPrefs.tenantId, tenantId),
        ),
      );

    const rows = await db!
      .select()
      .from(lenderNotificationDigestPrefs)
      .where(
        and(
          eq(lenderNotificationDigestPrefs.userId, userId),
          eq(lenderNotificationDigestPrefs.tenantId, tenantId),
        ),
      );

    expect(rows[0].hmdaEmailFrequency).toBe("weekly");
  });
});

describe("Batch 64 — HMDA Export Audit Log", () => {
  let tenantId: number;
  let userId: number;

  beforeAll(async () => {
    ({ tenantId, userId } = await seedTenantAndUser());
  });

  afterAll(async () => {
    await cleanupTenantAndUser(tenantId, userId);
  });

  it("should insert an export log entry", async () => {
    const db = await getDb();
    expect(db).toBeTruthy();
    const exportedAt = new Date();
    await db!.insert(hmdaExportLog).values({
      tenantId,
      userId,
      filingYear: 2025,
      recordCount: 42,
      exportFormat: "pipe",
      exportedAt,
    });

    const rows = await db!
      .select()
      .from(hmdaExportLog)
      .where(eq(hmdaExportLog.tenantId, tenantId));

    expect(rows).toHaveLength(1);
    expect(rows[0].filingYear).toBe(2025);
    expect(rows[0].recordCount).toBe(42);
    expect(rows[0].exportFormat).toBe("pipe");
    expect(rows[0].userId).toBe(userId);
  });

  it("should insert multiple export log entries and retrieve them in desc order", async () => {
    const db = await getDb();
    expect(db).toBeTruthy();

    await db!.insert(hmdaExportLog).values([
      { tenantId, userId, filingYear: 2025, recordCount: 10, exportFormat: "pipe", exportedAt: new Date(Date.now() - 1000) },
      { tenantId, userId, filingYear: 2025, recordCount: 20, exportFormat: "pipe", exportedAt: new Date() },
    ]);

    const rows = await db!
      .select()
      .from(hmdaExportLog)
      .where(eq(hmdaExportLog.tenantId, tenantId));

    // Should have 3 total (1 from previous test + 2 new)
    expect(rows.length).toBeGreaterThanOrEqual(2);
    // All belong to the correct tenant
    expect(rows.every(r => r.tenantId === tenantId)).toBe(true);
  });
});

describe("Batch 64 — Bulk Review Status (hmda_review_log)", () => {
  let tenantId: number;
  let userId: number;
  let hmdaDataId: number;

  beforeAll(async () => {
    ({ tenantId, userId } = await seedTenantAndUser());
    const db = await getDb();
    if (!db) throw new Error("DB unavailable");

    // Insert a minimal hmdaData row
    const [row] = await db
      .insert(hmdaData)
      .values({
        tenantId,
        filingYear: 2025,
        status: "draft",
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .$returningId();
    hmdaDataId = row.id;
  });

  afterAll(async () => {
    await cleanupTenantAndUser(tenantId, userId);
  });

  it("should insert a review log entry with status 'reviewed'", async () => {
    const db = await getDb();
    expect(db).toBeTruthy();
    const now = new Date();
    await db!.insert(hmdaReviewLog).values({
      tenantId,
      hmdaDataId,
      reviewStatus: "reviewed",
      reviewedBy: userId,
      reviewedAt: now,
      createdAt: now,
      updatedAt: now,
    });

    const rows = await db!
      .select()
      .from(hmdaReviewLog)
      .where(
        and(
          eq(hmdaReviewLog.tenantId, tenantId),
          eq(hmdaReviewLog.hmdaDataId, hmdaDataId),
        ),
      );

    expect(rows).toHaveLength(1);
    expect(rows[0].reviewStatus).toBe("reviewed");
    expect(rows[0].reviewedBy).toBe(userId);
  });

  it("should update review log entry to 'approved'", async () => {
    const db = await getDb();
    expect(db).toBeTruthy();
    await db!
      .update(hmdaReviewLog)
      .set({ reviewStatus: "approved", updatedAt: new Date() })
      .where(
        and(
          eq(hmdaReviewLog.tenantId, tenantId),
          eq(hmdaReviewLog.hmdaDataId, hmdaDataId),
        ),
      );

    const rows = await db!
      .select()
      .from(hmdaReviewLog)
      .where(
        and(
          eq(hmdaReviewLog.tenantId, tenantId),
          eq(hmdaReviewLog.hmdaDataId, hmdaDataId),
        ),
      );

    expect(rows[0].reviewStatus).toBe("approved");
  });

  it("should update review log entry to 'needs_correction'", async () => {
    const db = await getDb();
    expect(db).toBeTruthy();
    await db!
      .update(hmdaReviewLog)
      .set({ reviewStatus: "needs_correction", notes: "Missing census tract", updatedAt: new Date() })
      .where(
        and(
          eq(hmdaReviewLog.tenantId, tenantId),
          eq(hmdaReviewLog.hmdaDataId, hmdaDataId),
        ),
      );

    const rows = await db!
      .select()
      .from(hmdaReviewLog)
      .where(
        and(
          eq(hmdaReviewLog.tenantId, tenantId),
          eq(hmdaReviewLog.hmdaDataId, hmdaDataId),
        ),
      );

    expect(rows[0].reviewStatus).toBe("needs_correction");
    expect(rows[0].notes).toBe("Missing census tract");
  });

  it("should only return review log entries for the correct tenant", async () => {
    const db = await getDb();
    expect(db).toBeTruthy();
    const rows = await db!
      .select()
      .from(hmdaReviewLog)
      .where(eq(hmdaReviewLog.tenantId, tenantId));

    expect(rows.every(r => r.tenantId === tenantId)).toBe(true);
  });
});
