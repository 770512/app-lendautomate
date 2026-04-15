/**
 * Batch 9 — Import Enhancement Tests
 *
 * Tests for:
 *  1. bulkImport deduplication (skip rows with existing email+tenantId)
 *  2. bulkImport returns skipped count
 *  3. reRunFailedImport — re-runs only failed rows from a previous import
 *  4. reRunFailedImport — returns NOT_FOUND for unknown log id
 *
 * Strategy: mock the leads.db helper functions (same pattern as leads.test.ts)
 * so we never need to mock Drizzle query chains.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";

// ─── Mock DB helpers ──────────────────────────────────────────────────────────

vi.mock("./leads.db", () => ({
  createLead: vi.fn(),
  listLeads: vi.fn(),
  getLeadById: vi.fn(),
  updateLead: vi.fn(),
  addLeadActivity: vi.fn(),
  addLeadNote: vi.fn(),
  updateLeadNote: vi.fn(),
  deleteLeadNote: vi.fn(),
  listLeadActivities: vi.fn(),
  listLeadNotes: vi.fn(),
  countLeadsByStatus: vi.fn(),
  isValidStatusTransition: vi.fn(),
  deleteLead: vi.fn(),
  restoreLead: vi.fn(),
  getExistingEmailsForTenant: vi.fn(),
  getImportLogById: vi.fn(),
  updateImportLog: vi.fn(),
}));

vi.mock("./db", () => ({
  createAuditLog: vi.fn(),
  countAllUsers: vi.fn().mockResolvedValue(5),
  upsertUser: vi.fn(),
  getUserByOpenId: vi.fn(),
  getUserById: vi.fn(),
  listUsers: vi.fn(),
  createTenant: vi.fn(),
  getTenantById: vi.fn(),
  listTenants: vi.fn(),
  updateTenant: vi.fn(),
  createRole: vi.fn(),
  listRoles: vi.fn(),
  getRoleById: vi.fn(),
  deleteRole: vi.fn(),
  listPermissions: vi.fn(),
  assignPermissionsToRole: vi.fn(),
  getRolePermissions: vi.fn(),
  assignRoleToUser: vi.fn(),
  getUserRoles: vi.fn(),
  listAuditLogs: vi.fn(),
  createRefreshToken: vi.fn(),
  getRefreshToken: vi.fn(),
  revokeRefreshToken: vi.fn(),
  revokeAllUserTokens: vi.fn(),
  upsertProductConfig: vi.fn(),
  getProductConfig: vi.fn(),
  listProductConfigs: vi.fn(),
  createFeeConfig: vi.fn(),
  listFeeConfigs: vi.fn(),
  updateFeeConfig: vi.fn(),
  deleteFeeConfig: vi.fn(),
  seedSystemRolesAndPermissions: vi.fn(),
  getDb: vi.fn(),
  requireDb: vi.fn(),
}));

import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import {
  createLead,
  getExistingEmailsForTenant,
  getImportLogById,
  updateImportLog,
} from "./leads.db";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeCtx(overrides: Partial<TrpcContext["user"]> = {}): TrpcContext {
  return {
    user: {
      id: 1,
      openId: "local:test@example.com",
      name: "Test User",
      email: "test@example.com",
      loginMethod: "local",
      role: "admin",
      tenantId: 1,
      status: "active",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
      ...overrides,
    } as any,
    req: {
      protocol: "https",
      headers: {},
      socket: { remoteAddress: "127.0.0.1" },
    } as any,
    res: { clearCookie: vi.fn() } as any,
  };
}

const caller = appRouter.createCaller(makeCtx());

// ─── bulkImport deduplication tests ──────────────────────────────────────────

describe("leads.bulkImport — deduplication", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getExistingEmailsForTenant).mockResolvedValue(new Set());
    vi.mocked(createLead).mockResolvedValue(99);
  });

  it("imports all rows when no duplicates exist", async () => {
    const result = await caller.leads.bulkImport({
      filename: "test.csv",
      rows: [
        { firstName: "Alice", lastName: "Smith", email: "alice@example.com" },
        { firstName: "Bob", lastName: "Jones", email: "bob@example.com" },
      ],
    });

    expect(result.imported).toBe(2);
    expect(result.skipped).toBe(0);
    expect(result.failed).toBe(0);
  });

  it("skips rows where email already exists in DB", async () => {
    vi.mocked(getExistingEmailsForTenant).mockResolvedValue(
      new Set(["alice@example.com"])
    );

    const result = await caller.leads.bulkImport({
      filename: "test.csv",
      rows: [
        { firstName: "Alice", lastName: "Smith", email: "alice@example.com" },
        { firstName: "Bob", lastName: "Jones", email: "bob@example.com" },
      ],
    });

    expect(result.skipped).toBe(1);
    expect(result.imported).toBe(1);
    expect(result.errors.some((e: string) => e.includes("Duplicate"))).toBe(true);
  });

  it("skips within-batch duplicates (same email twice in CSV)", async () => {
    // DB has no existing emails — duplicate is within the batch itself
    const result = await caller.leads.bulkImport({
      filename: "test.csv",
      rows: [
        { firstName: "Alice", lastName: "Smith", email: "alice@example.com" },
        { firstName: "Alice", lastName: "Smith-Dup", email: "alice@example.com" },
      ],
    });

    expect(result.imported).toBe(1);
    expect(result.skipped).toBe(1);
  });

  it("returns skipped count in result", async () => {
    vi.mocked(getExistingEmailsForTenant).mockResolvedValue(
      new Set(["dup@example.com"])
    );

    const result = await caller.leads.bulkImport({
      filename: "test.csv",
      rows: [{ firstName: "Dup", lastName: "User", email: "dup@example.com" }],
    });

    expect(result).toHaveProperty("skipped");
    expect(result.skipped).toBe(1);
  });

  it("handles rows without email (no dedup check)", async () => {
    const result = await caller.leads.bulkImport({
      filename: "test.csv",
      rows: [
        { firstName: "No", lastName: "Email" },
        { firstName: "Also", lastName: "NoEmail" },
      ],
    });

    expect(result.imported).toBe(2);
    expect(result.skipped).toBe(0);
  });

  it("counts createLead errors as failed (not skipped)", async () => {
    vi.mocked(createLead).mockRejectedValue(new Error("DB write error"));

    const result = await caller.leads.bulkImport({
      filename: "test.csv",
      rows: [{ firstName: "Error", lastName: "Row", email: "err@example.com" }],
    });

    expect(result.failed).toBe(1);
    expect(result.skipped).toBe(0);
    expect(result.imported).toBe(0);
  });
});

// ─── reRunFailedImport tests ──────────────────────────────────────────────────

describe("leads.reRunFailedImport", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getExistingEmailsForTenant).mockResolvedValue(new Set());
    vi.mocked(createLead).mockResolvedValue(99);
    vi.mocked(updateImportLog).mockResolvedValue(undefined);
  });

  it("returns NOT_FOUND for unknown import log id", async () => {
    vi.mocked(getImportLogById).mockResolvedValue(undefined);

    await expect(
      caller.leads.reRunFailedImport({ importLogId: 9999 })
    ).rejects.toThrow(TRPCError);
  });

  it("returns empty result when log has no failedRows", async () => {
    vi.mocked(getImportLogById).mockResolvedValue({
      id: 1, tenantId: 1,
      failedRows: null, importedCount: 5, failedCount: 0,
      errors: null, filename: "test.csv", userId: 1,
      rawRows: null, createdAt: new Date(),
    } as any);

    const result = await caller.leads.reRunFailedImport({ importLogId: 1 });
    expect(result.imported).toBe(0);
    expect((result as any).message).toBe("No failed rows to re-run");
  });

  it("re-runs non-duplicate failed rows successfully", async () => {
    const failedRows = [
      { firstName: "Retry", lastName: "User", email: "retry@example.com", _rowIndex: 3, _reason: "some DB error" },
    ];

    vi.mocked(getImportLogById).mockResolvedValue({
      id: 1, tenantId: 1,
      failedRows: JSON.stringify(failedRows),
      importedCount: 2, failedCount: 1,
      errors: null, filename: "test.csv", userId: 1,
      rawRows: null, createdAt: new Date(),
    } as any);

    const result = await caller.leads.reRunFailedImport({ importLogId: 1 });
    expect(result.imported).toBe(1);
    expect(result.failed).toBe(0);
    expect(result.skipped).toBe(0);
  });

  it("skips duplicate rows on re-run without retrying them", async () => {
    const failedRows = [
      { firstName: "Dup", lastName: "User", email: "dup@example.com", _rowIndex: 2, _reason: "duplicate" },
    ];

    vi.mocked(getImportLogById).mockResolvedValue({
      id: 1, tenantId: 1,
      failedRows: JSON.stringify(failedRows),
      importedCount: 3, failedCount: 1,
      errors: null, filename: "test.csv", userId: 1,
      rawRows: null, createdAt: new Date(),
    } as any);

    const result = await caller.leads.reRunFailedImport({ importLogId: 1 });
    // Duplicate rows should not be retried — they go straight to skipped
    expect(result.skipped).toBe(1);
    expect(result.imported).toBe(0);
  });

  it("updates the import log with new counts after re-run", async () => {
    const failedRows = [
      { firstName: "Retry", lastName: "User", email: "retry@example.com", _rowIndex: 3, _reason: "some DB error" },
    ];

    vi.mocked(getImportLogById).mockResolvedValue({
      id: 1, tenantId: 1,
      failedRows: JSON.stringify(failedRows),
      importedCount: 2, failedCount: 1,
      errors: null, filename: "test.csv", userId: 1,
      rawRows: null, createdAt: new Date(),
    } as any);

    await caller.leads.reRunFailedImport({ importLogId: 1 });

    expect(vi.mocked(updateImportLog)).toHaveBeenCalledWith(
      1,
      1,
      expect.objectContaining({ importedCount: 3 }) // 2 original + 1 re-run
    );
  });
});
