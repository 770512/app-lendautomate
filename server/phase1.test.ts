/**
 * Phase 1 Comprehensive Test Suite
 * Covers: Authentication, RBAC, User Management, Tenant Configuration, Audit Logging
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import type { User } from "../drizzle/schema";

// ─────────────────────────────────────────────
// MOCK HELPERS
// ─────────────────────────────────────────────

function makeMockUser(overrides: Partial<User> = {}): User {
  return {
    id: 1,
    openId: "local:admin@test.com",
    name: "Test Admin",
    email: "admin@test.com",
    phone: null,
    avatarUrl: null,
    loginMethod: "email",
    passwordHash: null,
    role: "admin",
    status: "active",
    tenantId: 1,
    createdAt: new Date("2024-01-01"),
    updatedAt: new Date("2024-01-01"),
    lastSignedIn: new Date("2024-01-01"),
    ...overrides,
  };
}

function makeContext(user: User | null = null): TrpcContext {
  const cookies: Record<string, string> = {};
  return {
    user,
    req: {
      headers: {},
      protocol: "https",
      socket: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: vi.fn(),
      cookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

// Mock the entire db module
vi.mock("./db", () => ({
  getDb: vi.fn().mockResolvedValue(null),
  requireDb: vi.fn().mockResolvedValue(null),
  db: null,
  getUserByEmail: vi.fn(),
  getUserById: vi.fn(),
  getUserByOpenId: vi.fn(),
  upsertUser: vi.fn(),
  updateUser: vi.fn(),
  listUsers: vi.fn(),
  assignRoleToUser: vi.fn(),
  removeRoleFromUser: vi.fn(),
  getUserRoles: vi.fn(),
  getUserPermissions: vi.fn(),
  createRole: vi.fn(),
  updateRole: vi.fn(),
  deleteRole: vi.fn(),
  getRoleById: vi.fn(),
  listRoles: vi.fn(),
  getRolePermissions: vi.fn(),
  assignPermissionsToRole: vi.fn(),
  removePermissionsFromRole: vi.fn(),
  listPermissions: vi.fn(),
  createTenant: vi.fn(),
  getTenantById: vi.fn(),
  updateTenant: vi.fn(),
  listTenants: vi.fn(),
  getTenantSettings: vi.fn(),
  upsertTenantSettings: vi.fn(),
  upsertProductConfig: vi.fn(),
  listProductConfigs: vi.fn(),
  createFeeConfig: vi.fn(),
  updateFeeConfig: vi.fn(),
  deleteFeeConfig: vi.fn(),
  listFeeConfigs: vi.fn(),
  createAuditLog: vi.fn(),
  listAuditLogs: vi.fn(),
  createRefreshToken: vi.fn(),
  getRefreshToken: vi.fn(),
  revokeRefreshToken: vi.fn(),
  revokeAllUserRefreshTokens: vi.fn(),
  seedSystemRolesAndPermissions: vi.fn(),
  countAllUsers: vi.fn().mockResolvedValue(0),
}));

// Mock auth utils
vi.mock("./auth.utils", () => ({
  hashPassword: vi.fn((p: string) => `hashed:${p}`),
  verifyPassword: vi.fn((plain: string, hash: string) => hash === `hashed:${plain}`),
  signAccessToken: vi.fn(async () => "mock-access-token"),
  signRefreshToken: vi.fn(async () => "mock-refresh-token"),
  verifyRefreshToken: vi.fn(async () => ({ sub: "1" })),
  verifyAccessToken: vi.fn(async () => ({ sub: "1" })),
  hashRefreshToken: vi.fn((t: string) => `hash:${t}`),
  generateJti: vi.fn(() => "mock-jti"),
  getRefreshTokenExpiry: vi.fn(() => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)),
}));

import * as db from "./db";

// ─────────────────────────────────────────────
// AUTH TESTS
// ─────────────────────────────────────────────

describe("auth.logout", () => {
  it("clears the session cookie and returns success", async () => {
    const ctx = makeContext(makeMockUser());
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.logout();
    expect(result).toEqual({ success: true });
    expect(ctx.res.clearCookie).toHaveBeenCalled();
  });

  it("works even when user is not authenticated", async () => {
    const ctx = makeContext(null);
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.logout();
    expect(result).toEqual({ success: true });
  });
});

describe("auth.me", () => {
  it("returns the current user when authenticated", async () => {
    const user = makeMockUser();
    const ctx = makeContext(user);
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.me();
    expect(result).toEqual(user);
  });

  it("returns null when not authenticated", async () => {
    const ctx = makeContext(null);
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.me();
    expect(result).toBeNull();
  });
});

describe("auth.login", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns tokens on valid credentials", async () => {
    const user = makeMockUser({ passwordHash: "hashed:password123" });
    vi.mocked(db.getUserByEmail).mockResolvedValue(user);
    vi.mocked(db.createRefreshToken).mockResolvedValue(undefined as any);
    vi.mocked(db.updateUser).mockResolvedValue(undefined as any);
    vi.mocked(db.createAuditLog).mockResolvedValue(undefined as any);

    const ctx = makeContext(null);
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.login({ email: "admin@test.com", password: "password123" });

    expect(result.accessToken).toBe("mock-access-token");
    expect(result.refreshToken).toBe("mock-refresh-token");
    expect(result.user.email).toBe("admin@test.com");
  });

  it("throws UNAUTHORIZED for wrong password", async () => {
    const user = makeMockUser({ passwordHash: "hashed:correct-password" });
    vi.mocked(db.getUserByEmail).mockResolvedValue(user);
    vi.mocked(db.createAuditLog).mockResolvedValue(undefined as any);

    const ctx = makeContext(null);
    const caller = appRouter.createCaller(ctx);

    await expect(caller.auth.login({ email: "admin@test.com", password: "wrong-password" }))
      .rejects.toThrow("Invalid email or password");
  });

  it("throws UNAUTHORIZED when user not found", async () => {
    vi.mocked(db.getUserByEmail).mockResolvedValue(undefined as any);

    const ctx = makeContext(null);
    const caller = appRouter.createCaller(ctx);

    await expect(caller.auth.login({ email: "notfound@test.com", password: "any" }))
      .rejects.toThrow("Invalid email or password");
  });

  it("throws FORBIDDEN for inactive user", async () => {
    const user = makeMockUser({ passwordHash: "hashed:password123", status: "inactive" });
    vi.mocked(db.getUserByEmail).mockResolvedValue(user);

    const ctx = makeContext(null);
    const caller = appRouter.createCaller(ctx);

    await expect(caller.auth.login({ email: "admin@test.com", password: "password123" }))
      .rejects.toThrow("Account is not active");
  });
});

describe("auth.register", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates a new user successfully", async () => {
    vi.mocked(db.getUserByEmail).mockResolvedValueOnce(undefined as any);
    vi.mocked(db.countAllUsers).mockResolvedValueOnce(0); // first user → isAdmin
    vi.mocked(db.createTenant).mockResolvedValueOnce(1 as any); // auto-create tenant
    vi.mocked(db.upsertProductConfig).mockResolvedValue(undefined as any);
    vi.mocked(db.upsertUser).mockResolvedValue(undefined as any);
    vi.mocked(db.getUserByEmail).mockResolvedValueOnce(makeMockUser({ id: 42 }));
    vi.mocked(db.createAuditLog).mockResolvedValue(undefined as any);
    vi.mocked(db.seedSystemRolesAndPermissions).mockResolvedValue(undefined as any);

    const ctx = makeContext(null);
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.register({ name: "New User", email: "new@test.com", password: "password123" });

    expect(result.success).toBe(true);
    expect(result.userId).toBe(42);
    expect(result.isAdmin).toBe(true); // first user is auto-admin
  });

  it("throws CONFLICT for duplicate email", async () => {
    vi.mocked(db.getUserByEmail).mockResolvedValue(makeMockUser());

    const ctx = makeContext(null);
    const caller = appRouter.createCaller(ctx);

    await expect(caller.auth.register({ name: "Dup", email: "admin@test.com", password: "password123" }))
      .rejects.toThrow("Email already registered");
  });
});

// ─────────────────────────────────────────────
// USERS TESTS
// ─────────────────────────────────────────────

describe("users.list", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns paginated users for authenticated tenant user", async () => {
    const mockResult = { data: [makeMockUser()], total: 1, page: 1, limit: 20 };
    vi.mocked(db.listUsers).mockResolvedValue(mockResult);

    const ctx = makeContext(makeMockUser());
    const caller = appRouter.createCaller(ctx);
    const result = await caller.users.list({ page: 1, limit: 20 });

    expect(result.data).toHaveLength(1);
    expect(result.total).toBe(1);
    expect(db.listUsers).toHaveBeenCalledWith(1, expect.objectContaining({ page: 1, limit: 20 }));
  });

  it("throws FORBIDDEN when user has no tenantId", async () => {
    const ctx = makeContext(makeMockUser({ tenantId: null }));
    const caller = appRouter.createCaller(ctx);

    await expect(caller.users.list({ page: 1, limit: 20 }))
      .rejects.toThrow("No tenant context");
  });

  it("throws UNAUTHORIZED when not authenticated", async () => {
    const ctx = makeContext(null);
    const caller = appRouter.createCaller(ctx);

    await expect(caller.users.list({ page: 1, limit: 20 }))
      .rejects.toThrow();
  });
});

describe("users.create", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates a user with valid input", async () => {
    vi.mocked(db.getUserByEmail).mockResolvedValueOnce(undefined as any);
    vi.mocked(db.upsertUser).mockResolvedValue(undefined as any);
    vi.mocked(db.getUserByEmail).mockResolvedValueOnce(makeMockUser({ id: 99 }));
    vi.mocked(db.createAuditLog).mockResolvedValue(undefined as any);

    const ctx = makeContext(makeMockUser());
    const caller = appRouter.createCaller(ctx);
    const result = await caller.users.create({ name: "New", email: "new@test.com", password: "password123" });

    expect(result.success).toBe(true);
    expect(result.userId).toBe(99);
  });

  it("throws CONFLICT for duplicate email", async () => {
    vi.mocked(db.getUserByEmail).mockResolvedValue(makeMockUser());

    const ctx = makeContext(makeMockUser());
    const caller = appRouter.createCaller(ctx);

    await expect(caller.users.create({ name: "Dup", email: "admin@test.com", password: "password123" }))
      .rejects.toThrow("Email already registered");
  });
});

describe("users.disable", () => {
  beforeEach(() => vi.clearAllMocks());

  it("disables a different user", async () => {
    const targetUser = makeMockUser({ id: 2, openId: "local:other@test.com", email: "other@test.com" });
    vi.mocked(db.getUserById).mockResolvedValue(targetUser);
    vi.mocked(db.updateUser).mockResolvedValue(undefined as any);
    vi.mocked(db.revokeAllUserRefreshTokens).mockResolvedValue(undefined as any);
    vi.mocked(db.createAuditLog).mockResolvedValue(undefined as any);

    const ctx = makeContext(makeMockUser({ id: 1 }));
    const caller = appRouter.createCaller(ctx);
    const result = await caller.users.disable({ id: 2 });

    expect(result.success).toBe(true);
    expect(db.updateUser).toHaveBeenCalledWith(2, { status: "inactive" });
  });

  it("throws FORBIDDEN when trying to disable yourself", async () => {
    const user = makeMockUser({ id: 1 });
    vi.mocked(db.getUserById).mockResolvedValue(user);

    const ctx = makeContext(user);
    const caller = appRouter.createCaller(ctx);

    await expect(caller.users.disable({ id: 1 }))
      .rejects.toThrow("Cannot disable yourself");
  });
});

describe("users.assignRole", () => {
  beforeEach(() => vi.clearAllMocks());

  it("assigns a role to a user", async () => {
    vi.mocked(db.assignRoleToUser).mockResolvedValue(undefined as any);
    vi.mocked(db.createAuditLog).mockResolvedValue(undefined as any);

    const ctx = makeContext(makeMockUser());
    const caller = appRouter.createCaller(ctx);
    const result = await caller.users.assignRole({ userId: 2, roleId: 3 });

    expect(result.success).toBe(true);
    expect(db.assignRoleToUser).toHaveBeenCalledWith(2, 3, 1, "global", undefined);
  });
});

// ─────────────────────────────────────────────
// ROLES TESTS
// ─────────────────────────────────────────────

describe("roles.list", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns all roles for the tenant", async () => {
    const mockRoles = [
      { id: 1, name: "System Admin", code: "SA", description: null, isSystem: true, tenantId: null, createdAt: new Date() },
      { id: 2, name: "Loan Officer", code: "LO", description: null, isSystem: true, tenantId: null, createdAt: new Date() },
    ];
    vi.mocked(db.listRoles).mockResolvedValue(mockRoles);

    const ctx = makeContext(makeMockUser());
    const caller = appRouter.createCaller(ctx);
    const result = await caller.roles.list({ tenantId: 1 });

    expect(result).toHaveLength(2);
    expect(result[0]?.code).toBe("SA");
  });
});

describe("roles.create", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates a custom role", async () => {
    vi.mocked(db.createRole).mockResolvedValue(10);
    vi.mocked(db.createAuditLog).mockResolvedValue(undefined as any);

    const ctx = makeContext(makeMockUser());
    const caller = appRouter.createCaller(ctx);
    const result = await caller.roles.create({ name: "Senior LO", code: "SLO", description: "Senior Loan Officer" });

    expect(result.success).toBe(true);
    expect(result.id).toBe(10);
    expect(db.createRole).toHaveBeenCalledWith(expect.objectContaining({ name: "Senior LO", code: "SLO", isSystem: false }));
  });

  it("throws FORBIDDEN when no tenantId", async () => {
    const ctx = makeContext(makeMockUser({ tenantId: null }));
    const caller = appRouter.createCaller(ctx);

    await expect(caller.roles.create({ name: "Test", code: "TST" }))
      .rejects.toThrow();
  });
});

describe("roles.update", () => {
  beforeEach(() => vi.clearAllMocks());

  it("updates a non-system role", async () => {
    vi.mocked(db.getRoleById).mockResolvedValue({ id: 10, name: "Old Name", code: "OLD", description: null, isSystem: false, tenantId: 1, createdAt: new Date() });
    vi.mocked(db.updateRole).mockResolvedValue(undefined as any);
    vi.mocked(db.createAuditLog).mockResolvedValue(undefined as any);

    const ctx = makeContext(makeMockUser());
    const caller = appRouter.createCaller(ctx);
    const result = await caller.roles.update({ id: 10, name: "New Name" });

    expect(result.success).toBe(true);
    expect(db.updateRole).toHaveBeenCalledWith(10, { name: "New Name" });
  });

  it("throws FORBIDDEN when trying to modify a system role", async () => {
    vi.mocked(db.getRoleById).mockResolvedValue({ id: 1, name: "SA", code: "SA", description: null, isSystem: true, tenantId: null, createdAt: new Date() });

    const ctx = makeContext(makeMockUser());
    const caller = appRouter.createCaller(ctx);

    await expect(caller.roles.update({ id: 1, name: "Hacked" }))
      .rejects.toThrow("Cannot modify system roles");
  });
});

describe("roles.assignPermissions", () => {
  beforeEach(() => vi.clearAllMocks());

  it("assigns permissions to a role and logs audit", async () => {
    vi.mocked(db.assignPermissionsToRole).mockResolvedValue(undefined as any);
    vi.mocked(db.createAuditLog).mockResolvedValue(undefined as any);

    const ctx = makeContext(makeMockUser());
    const caller = appRouter.createCaller(ctx);
    const result = await caller.roles.assignPermissions({ roleId: 2, permissionIds: [1, 2, 3] });

    expect(result.success).toBe(true);
    expect(db.assignPermissionsToRole).toHaveBeenCalledWith(2, [1, 2, 3]);
    expect(db.createAuditLog).toHaveBeenCalledWith(expect.objectContaining({ action: "permissions_assigned" }));
  });
});

describe("roles.removePermissions", () => {
  beforeEach(() => vi.clearAllMocks());

  it("removes permissions from a role", async () => {
    vi.mocked(db.removePermissionsFromRole).mockResolvedValue(undefined as any);
    vi.mocked(db.createAuditLog).mockResolvedValue(undefined as any);

    const ctx = makeContext(makeMockUser());
    const caller = appRouter.createCaller(ctx);
    const result = await caller.roles.removePermissions({ roleId: 2, permissionIds: [1] });

    expect(result.success).toBe(true);
    expect(db.removePermissionsFromRole).toHaveBeenCalledWith(2, [1]);
  });
});

// ─────────────────────────────────────────────
// PERMISSIONS TESTS
// ─────────────────────────────────────────────

describe("permissions.list", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns all permissions", async () => {
    const mockPerms = [
      { id: 1, name: "Read Users", code: "users:read", module: "admin", action: "read", resource: "users", description: null, createdAt: new Date() },
      { id: 2, name: "Create Users", code: "users:create", module: "admin", action: "create", resource: "users", description: null, createdAt: new Date() },
    ];
    vi.mocked(db.listPermissions).mockResolvedValue(mockPerms);

    const ctx = makeContext(makeMockUser());
    const caller = appRouter.createCaller(ctx);
    const result = await caller.permissions.list();

    expect(result).toHaveLength(2);
    expect(result[0]?.action).toBe("read");
  });

  it("filters by module when provided", async () => {
    vi.mocked(db.listPermissions).mockResolvedValue([]);

    const ctx = makeContext(makeMockUser());
    const caller = appRouter.createCaller(ctx);
    await caller.permissions.list({ module: "origination" });

    expect(db.listPermissions).toHaveBeenCalledWith("origination");
  });
});

// ─────────────────────────────────────────────
// TENANTS TESTS
// ─────────────────────────────────────────────

describe("tenants.get", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns tenant by id", async () => {
    const mockTenant = { id: 1, name: "Acme Lending", subdomain: "acme", country: "US", currency: "USD", status: "active", primaryColor: "#1e3a5f", secondaryColor: "#0d9488", logoUrl: null, portalSubdomain: null, createdAt: new Date(), updatedAt: new Date() };
    vi.mocked(db.getTenantById).mockResolvedValue(mockTenant as any);

    const ctx = makeContext(makeMockUser());
    const caller = appRouter.createCaller(ctx);
    const result = await caller.tenants.get({ id: 1 });

    expect(result.name).toBe("Acme Lending");
    expect(result.currency).toBe("USD");
  });

  it("throws NOT_FOUND for missing tenant", async () => {
    vi.mocked(db.getTenantById).mockResolvedValue(undefined as any);

    const ctx = makeContext(makeMockUser());
    const caller = appRouter.createCaller(ctx);

    await expect(caller.tenants.get({ id: 999 }))
      .rejects.toThrow();
  });
});

describe("tenants.update", () => {
  beforeEach(() => vi.clearAllMocks());

  it("updates tenant branding", async () => {
    const before = { id: 1, name: "Acme", primaryColor: "#000000" };
    vi.mocked(db.getTenantById).mockResolvedValue(before as any);
    vi.mocked(db.updateTenant).mockResolvedValue(undefined as any);
    vi.mocked(db.createAuditLog).mockResolvedValue(undefined as any);

    const ctx = makeContext(makeMockUser());
    const caller = appRouter.createCaller(ctx);
    const result = await caller.tenants.update({ id: 1, primaryColor: "#1e3a5f" });

    expect(result.success).toBe(true);
    expect(db.updateTenant).toHaveBeenCalledWith(1, expect.objectContaining({ primaryColor: "#1e3a5f" }));
  });
});

describe("tenants.updateSettings", () => {
  beforeEach(() => vi.clearAllMocks());

  it("updates tenant settings", async () => {
    vi.mocked(db.upsertTenantSettings).mockResolvedValue(undefined as any);
    vi.mocked(db.createAuditLog).mockResolvedValue(undefined as any);

    const ctx = makeContext(makeMockUser());
    const caller = appRouter.createCaller(ctx);
    const result = await caller.tenants.updateSettings({ tenantId: 1, borrowerPortalEnabled: true, investorPortalEnabled: false });

    expect(result.success).toBe(true);
    expect(db.upsertTenantSettings).toHaveBeenCalledWith(1, expect.objectContaining({ borrowerPortalEnabled: true }));
  });
});

// ─────────────────────────────────────────────
// PRODUCT CONFIG TESTS
// ─────────────────────────────────────────────

describe("productConfig.list", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns all product configs for tenant", async () => {
    const mockConfigs = [
      { id: 1, tenantId: 1, productType: "bridge", isEnabled: true, defaultRate: "9.000", minRate: null, maxRate: null, defaultTermMonths: 12, minTermMonths: null, maxTermMonths: null, defaultAmortizationMonths: null, maxLtv: "75.00", notes: null, createdAt: new Date(), updatedAt: new Date() },
      { id: 2, tenantId: 1, productType: "construction", isEnabled: true, defaultRate: "10.000", minRate: null, maxRate: null, defaultTermMonths: 18, minTermMonths: null, maxTermMonths: null, defaultAmortizationMonths: null, maxLtv: "70.00", notes: null, createdAt: new Date(), updatedAt: new Date() },
    ];
    vi.mocked(db.listProductConfigs).mockResolvedValue(mockConfigs as any);

    const ctx = makeContext(makeMockUser());
    const caller = appRouter.createCaller(ctx);
    const result = await caller.productConfig.list({ tenantId: 1 });

    expect(result).toHaveLength(2);
    expect(result[0]?.productType).toBe("bridge");
  });
});

describe("productConfig.update", () => {
  beforeEach(() => vi.clearAllMocks());

  it("updates a product config", async () => {
    vi.mocked(db.upsertProductConfig).mockResolvedValue(undefined as any);
    vi.mocked(db.createAuditLog).mockResolvedValue(undefined as any);

    const ctx = makeContext(makeMockUser());
    const caller = appRouter.createCaller(ctx);
    const result = await caller.productConfig.update({ tenantId: 1, productType: "bridge", defaultRate: "9.500", isEnabled: true });

    expect(result.success).toBe(true);
    expect(db.upsertProductConfig).toHaveBeenCalledWith(1, "bridge", expect.objectContaining({ defaultRate: "9.500" }));
  });
});

// ─────────────────────────────────────────────
// FEE CONFIG TESTS
// ─────────────────────────────────────────────

describe("feeConfig.create", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates a new fee config", async () => {
    vi.mocked(db.createFeeConfig).mockResolvedValue(5);
    vi.mocked(db.createAuditLog).mockResolvedValue(undefined as any);

    const ctx = makeContext(makeMockUser());
    const caller = appRouter.createCaller(ctx);
    const result = await caller.feeConfig.create({ tenantId: 1, feeType: "origination", name: "Origination Fee", amount: "2.000", isPercentage: true });

    expect(result.success).toBe(true);
    expect(result.id).toBe(5);
    expect(db.createFeeConfig).toHaveBeenCalledWith(expect.objectContaining({ name: "Origination Fee", feeType: "origination" }));
  });
});

describe("feeConfig.delete", () => {
  beforeEach(() => vi.clearAllMocks());

  it("deletes a fee config and logs audit", async () => {
    vi.mocked(db.deleteFeeConfig).mockResolvedValue(undefined as any);
    vi.mocked(db.createAuditLog).mockResolvedValue(undefined as any);

    const ctx = makeContext(makeMockUser());
    const caller = appRouter.createCaller(ctx);
    const result = await caller.feeConfig.delete({ id: 5, tenantId: 1 });

    expect(result.success).toBe(true);
    expect(db.deleteFeeConfig).toHaveBeenCalledWith(5, 1);
    expect(db.createAuditLog).toHaveBeenCalledWith(expect.objectContaining({ action: "deleted", entityType: "fee_config" }));
  });
});

// ─────────────────────────────────────────────
// AUDIT LOG TESTS
// ─────────────────────────────────────────────

describe("audit.list", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns audit logs for the tenant", async () => {
    const mockLogs = {
      data: [
        { id: 1, tenantId: 1, userId: 1, userEmail: "admin@test.com", entityType: "user", entityId: "2", action: "created", before: null, after: { name: "New User" }, ipAddress: "127.0.0.1", metadata: null, createdAt: new Date() },
      ],
      total: 1,
      page: 1,
      limit: 50,
    };
    vi.mocked(db.listAuditLogs).mockResolvedValue(mockLogs);

    const ctx = makeContext(makeMockUser());
    const caller = appRouter.createCaller(ctx);
    const result = await caller.audit.list({ tenantId: 1, page: 1, limit: 50 });

    expect(result.data).toHaveLength(1);
    expect(result.data[0]?.action).toBe("created");
    expect(result.total).toBe(1);
  });

  it("filters by entityType when provided", async () => {
    vi.mocked(db.listAuditLogs).mockResolvedValue({ data: [], total: 0, page: 1, limit: 50 });

    const ctx = makeContext(makeMockUser());
    const caller = appRouter.createCaller(ctx);
    await caller.audit.list({ tenantId: 1, entityType: "role", page: 1, limit: 50 });

    expect(db.listAuditLogs).toHaveBeenCalledWith(1, expect.objectContaining({ entityType: "role" }));
  });

  it("throws UNAUTHORIZED when not authenticated", async () => {
    const ctx = makeContext(null);
    const caller = appRouter.createCaller(ctx);

    await expect(caller.audit.list({ tenantId: 1, page: 1, limit: 50 }))
      .rejects.toThrow();
  });
});

// ─────────────────────────────────────────────
// TENANT ISOLATION TESTS
// ─────────────────────────────────────────────

describe("Tenant Isolation", () => {
  beforeEach(() => vi.clearAllMocks());

  it("users.list only returns users from the caller's tenant", async () => {
    const mockResult = { data: [makeMockUser({ tenantId: 1 })], total: 1, page: 1, limit: 20 };
    vi.mocked(db.listUsers).mockResolvedValue(mockResult);

    const ctx = makeContext(makeMockUser({ tenantId: 1 }));
    const caller = appRouter.createCaller(ctx);
    await caller.users.list({ page: 1, limit: 20 });

    // Verify listUsers was called with tenantId=1, not another tenant
    expect(db.listUsers).toHaveBeenCalledWith(1, expect.any(Object));
  });

  it("users.get throws NOT_FOUND for cross-tenant access", async () => {
    // User from tenant 2 trying to access user from tenant 1
    const targetUser = makeMockUser({ id: 5, tenantId: 2 });
    vi.mocked(db.getUserById).mockResolvedValue(targetUser);

    const ctx = makeContext(makeMockUser({ tenantId: 1 }));
    const caller = appRouter.createCaller(ctx);

    await expect(caller.users.get({ id: 5 }))
      .rejects.toThrow();
  });
});

// ─────────────────────────────────────────────
// RBAC ENFORCEMENT TESTS
// ─────────────────────────────────────────────

describe("RBAC - Protected Procedures", () => {
  it("all protected procedures reject unauthenticated requests", async () => {
    const ctx = makeContext(null);
    const caller = appRouter.createCaller(ctx);

    const protectedCalls = [
      caller.users.list({ page: 1, limit: 20 }),
      caller.roles.list(),
      caller.permissions.list(),
      caller.tenants.list(),
      caller.productConfig.list({ tenantId: 1 }),
      caller.feeConfig.list({ tenantId: 1 }),
      caller.audit.list({ tenantId: 1, page: 1, limit: 50 }),
    ];

    for (const call of protectedCalls) {
      await expect(call).rejects.toThrow();
    }
  });
});

// ─────────────────────────────────────────────
// SETUP ROUTER TESTS
// ─────────────────────────────────────────────

describe("setup.seed", () => {
  beforeEach(() => vi.clearAllMocks());

  it("seeds system roles and permissions", async () => {
    vi.mocked(db.seedSystemRolesAndPermissions).mockResolvedValue(undefined as any);

    const ctx = makeContext(null);
    const caller = appRouter.createCaller(ctx);
    const result = await caller.setup.seed();

    expect(result.success).toBe(true);
    expect(db.seedSystemRolesAndPermissions).toHaveBeenCalledOnce();
  });
});
