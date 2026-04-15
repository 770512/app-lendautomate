/**
 * Batch 10 — Import Error CSV Download Tests
 *
 * Tests for getImportErrorsCsv procedure:
 *  1. Returns NOT_FOUND for unknown import log id
 *  2. Returns empty csv when log has no failedRows
 *  3. Returns correct CSV headers and data rows
 *  4. Properly escapes commas and quotes in field values
 *  5. Returns correct rowCount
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
import { getImportLogById } from "./leads.db";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeCtx(): TrpcContext {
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

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("leads.getImportErrorsCsv", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("throws NOT_FOUND for unknown import log id", async () => {
    vi.mocked(getImportLogById).mockResolvedValue(undefined);
    await expect(
      caller.leads.getImportErrorsCsv({ importLogId: 9999 })
    ).rejects.toThrow(TRPCError);
  });

  it("returns empty csv when log has no failedRows", async () => {
    vi.mocked(getImportLogById).mockResolvedValue({
      id: 1, tenantId: 1, failedRows: null,
      importedCount: 5, failedCount: 0,
      errors: null, filename: "batch.csv", userId: 1,
      rawRows: null, createdAt: new Date(),
    } as any);

    const result = await caller.leads.getImportErrorsCsv({ importLogId: 1 });
    expect(result.csv).toBe("");
    expect(result.rowCount).toBe(0);
  });

  it("returns CSV with correct headers", async () => {
    const failedRows = [
      { firstName: "Alice", lastName: "Smith", email: "alice@example.com", _rowIndex: 2, _reason: "duplicate" },
    ];
    vi.mocked(getImportLogById).mockResolvedValue({
      id: 1, tenantId: 1,
      failedRows: JSON.stringify(failedRows),
      importedCount: 3, failedCount: 1,
      errors: null, filename: "leads.csv", userId: 1,
      rawRows: null, createdAt: new Date(),
    } as any);

    const result = await caller.leads.getImportErrorsCsv({ importLogId: 1 });
    const lines = result.csv.split("\n");
    const headers = lines[0].split(",");
    expect(headers[0]).toBe("row");
    expect(headers[1]).toBe("reason");
    expect(headers).toContain("firstName");
    expect(headers).toContain("email");
  });

  it("returns correct data rows with row index and reason", async () => {
    const failedRows = [
      { firstName: "Bob", lastName: "Jones", email: "bob@example.com", _rowIndex: 5, _reason: "some DB error" },
    ];
    vi.mocked(getImportLogById).mockResolvedValue({
      id: 2, tenantId: 1,
      failedRows: JSON.stringify(failedRows),
      importedCount: 10, failedCount: 1,
      errors: null, filename: "upload.csv", userId: 1,
      rawRows: null, createdAt: new Date(),
    } as any);

    const result = await caller.leads.getImportErrorsCsv({ importLogId: 2 });
    expect(result.rowCount).toBe(1);
    const lines = result.csv.split("\n");
    expect(lines[1]).toContain("5");          // row index
    expect(lines[1]).toContain("some DB error"); // reason
    expect(lines[1]).toContain("Bob");
  });

  it("escapes commas inside field values", async () => {
    const failedRows = [
      { firstName: "Alice, Jr.", lastName: "Smith", email: "alice@example.com", _rowIndex: 3, _reason: "duplicate" },
    ];
    vi.mocked(getImportLogById).mockResolvedValue({
      id: 3, tenantId: 1,
      failedRows: JSON.stringify(failedRows),
      importedCount: 2, failedCount: 1,
      errors: null, filename: "test.csv", userId: 1,
      rawRows: null, createdAt: new Date(),
    } as any);

    const result = await caller.leads.getImportErrorsCsv({ importLogId: 3 });
    // "Alice, Jr." should be wrapped in double-quotes in the CSV
    expect(result.csv).toContain('"Alice, Jr."');
  });

  it("returns filename derived from original import filename", async () => {
    const failedRows = [
      { firstName: "X", lastName: "Y", _rowIndex: 1, _reason: "error" },
    ];
    vi.mocked(getImportLogById).mockResolvedValue({
      id: 4, tenantId: 1,
      failedRows: JSON.stringify(failedRows),
      importedCount: 0, failedCount: 1,
      errors: null, filename: "campaign-jan.csv", userId: 1,
      rawRows: null, createdAt: new Date(),
    } as any);

    const result = await caller.leads.getImportErrorsCsv({ importLogId: 4 });
    expect(result.filename).toBe("campaign-jan-errors.csv");
  });

  it("returns correct rowCount for multiple failed rows", async () => {
    const failedRows = [
      { firstName: "A", _rowIndex: 1, _reason: "err" },
      { firstName: "B", _rowIndex: 2, _reason: "duplicate" },
      { firstName: "C", _rowIndex: 3, _reason: "err" },
    ];
    vi.mocked(getImportLogById).mockResolvedValue({
      id: 5, tenantId: 1,
      failedRows: JSON.stringify(failedRows),
      importedCount: 7, failedCount: 3,
      errors: null, filename: "big.csv", userId: 1,
      rawRows: null, createdAt: new Date(),
    } as any);

    const result = await caller.leads.getImportErrorsCsv({ importLogId: 5 });
    expect(result.rowCount).toBe(3);
    // Header + 3 data rows
    expect(result.csv.split("\n").length).toBe(4);
  });
});
