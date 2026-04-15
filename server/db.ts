import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import * as schema from "../drizzle/schema";
import mysql from "mysql2/promise";
import {
  InsertUser,
  auditLog,
  feeConfig,
  loanProducts,
  productDocumentTemplates,
  productConditionTemplates,
  productEligibilityRules,
  permissions,
  productConfig,
  refreshTokens,
  rolePermissions,
  roles,
  tenantSettings,
  tenants,
  userRoles,
  users,
  type InsertAuditLog,
  type InsertFeeConfig,
  type InsertLoanProduct,
  type InsertProductDocumentTemplate,
  type InsertProductConditionTemplate,
  type InsertProductEligibilityRule,
  type InsertProductConfig,
  type InsertRole,
  type InsertTenant,
  type InsertTenantSettings,
} from "../drizzle/schema";
import { ENV } from "./_core/env";

type DbInstance = ReturnType<typeof drizzle<typeof schema>>;
let _db: DbInstance | null = null;
let _pool: mysql.Pool | null = null;

/**
 * Synchronous accessor for the cached database instance.
 * IMPORTANT: Only use after the database has been initialized via getDb()/requireDb().
 * This exists for backward compatibility with modules that import { db } from "./db".
 */
export const db = new Proxy({} as NonNullable<DbInstance>, {
  get(_target, prop, receiver) {
    if (!_db) {
      throw new Error("Database not initialized. Call getDb() or requireDb() first.");
    }
    return Reflect.get(_db, prop, receiver);
  },
});

/**
 * Returns a Drizzle ORM instance backed by a properly configured mysql2 connection pool.
 * The pool uses:
 *  - enableKeepAlive + keepAliveInitialDelay to prevent ECONNRESET on idle connections
 *  - connectionLimit=20 to avoid exhausting TiDB serverless connection quota
 *  - connectTimeout=30s to handle slow cold-starts
 *  - waitForConnections=true so bursts (e.g. hourly crons) queue rather than error
 */
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _pool = mysql.createPool({
        uri: process.env.DATABASE_URL,
        connectionLimit: 20,
        waitForConnections: true,
        queueLimit: 0,
        enableKeepAlive: true,
        keepAliveInitialDelay: 10000, // 10 s — ping idle connections before they time out
        connectTimeout: 30000,        // 30 s — allow for TiDB cold-start
      });
      // Reset the pool on fatal connection errors (e.g. TiDB serverless ECONNRESET after
      // sandbox hibernation) so the next getDb() call automatically creates a fresh pool.
      _pool.on("error", (err: NodeJS.ErrnoException) => {
        const fatalCodes = ["ECONNRESET", "PROTOCOL_CONNECTION_LOST", "ENOTFOUND", "ETIMEDOUT", "ECONNREFUSED"];
        if (fatalCodes.includes(err.code ?? "")) {
          console.warn(`[Database] Pool fatal error (${err.code}) — resetting pool so next request reconnects.`);
          _db = null;
          _pool = null;
        }
      });
      _db = drizzle(_pool, { schema, mode: "default" });
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
      _pool = null;
    }
  }
  return _db;
}

/**
 * Returns a non-null Drizzle ORM instance, throwing if the database is unavailable.
 * Use this instead of getDb() when you want TypeScript to know the result is never null.
 */
export async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db;
}

// ─────────────────────────────────────────────
// USER HELPERS
// ─────────────────────────────────────────────

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) { console.warn("[Database] Cannot upsert user: database not available"); return; }

  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  const textFields = ["name", "email", "loginMethod", "phone", "avatarUrl"] as const;

  for (const field of textFields) {
    const value = user[field];
    if (value === undefined) continue;
    const normalized = value ?? null;
    values[field] = normalized;
    updateSet[field] = normalized;
  }

  // Persist passwordHash (critical for email/password auth)
  if (user.passwordHash !== undefined) {
    values.passwordHash = user.passwordHash ?? null;
    updateSet.passwordHash = user.passwordHash ?? null;
  }

  // Persist status
  if (user.status !== undefined) {
    values.status = user.status;
    updateSet.status = user.status;
  }

  if (user.lastSignedIn !== undefined) { values.lastSignedIn = user.lastSignedIn; updateSet.lastSignedIn = user.lastSignedIn; }
  if (user.role !== undefined) { values.role = user.role; updateSet.role = user.role; }
  else if (user.openId === ENV.ownerOpenId) { values.role = "super_admin"; updateSet.role = "super_admin"; }
  if (user.tenantId !== undefined) { values.tenantId = user.tenantId; updateSet.tenantId = user.tenantId; }
  if (!values.lastSignedIn) values.lastSignedIn = new Date();
  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();

  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0];
}

export async function getUserById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return result[0];
}

export async function getUserByEmail(email: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return result[0];
}

export async function countAllUsers(): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  const [{ count }] = await db.select({ count: sql<number>`count(*)` }).from(users);
  return Number(count);
}

export async function listUsers(tenantId: number, opts?: { search?: string; status?: string; page?: number; limit?: number }) {
  const db = await getDb();
  if (!db) return { data: [], total: 0 };
  const page = opts?.page ?? 1;
  const limit = opts?.limit ?? 20;
  const offset = (page - 1) * limit;

  const conditions = [eq(users.tenantId, tenantId)];
  if (opts?.status) conditions.push(eq(users.status, opts.status as "active" | "inactive" | "pending"));
  if (opts?.search) conditions.push(or(like(users.name, `%${opts.search}%`), like(users.email, `%${opts.search}%`))!);

  const data = await db.select({
    id: users.id, openId: users.openId, name: users.name, email: users.email,
    phone: users.phone, avatarUrl: users.avatarUrl, role: users.role,
    status: users.status, mfaEnabled: users.mfaEnabled, tenantId: users.tenantId,
    lastSignedIn: users.lastSignedIn, createdAt: users.createdAt, updatedAt: users.updatedAt,
    inviteTokenExpiresAt: users.inviteTokenExpiresAt,
    invitedAt: users.invitedAt,
    drawEmailNotificationsEnabled: users.drawEmailNotificationsEnabled,
  }).from(users).where(and(...conditions)).limit(limit).offset(offset).orderBy(desc(users.createdAt));

  const [{ count }] = await db.select({ count: sql<number>`count(*)` }).from(users).where(and(...conditions));
  return { data, total: Number(count) };
}

export async function updateUser(id: number, data: Partial<InsertUser>) {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set({ ...data, updatedAt: new Date() }).where(eq(users.id, id));
}

// ─────────────────────────────────────────────
// TENANT HELPERS
// ─────────────────────────────────────────────

export async function createTenant(data: InsertTenant) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(tenants).values(data);
  return result.insertId as number;
}

export async function getTenantById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(tenants).where(eq(tenants.id, id)).limit(1);
  return result[0];
}

export async function getTenantBySubdomain(subdomain: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(tenants).where(eq(tenants.subdomain, subdomain)).limit(1);
  return result[0];
}

export async function listTenants(opts?: { page?: number; limit?: number; search?: string }) {
  const db = await getDb();
  if (!db) return { data: [], total: 0 };
  const page = opts?.page ?? 1;
  const limit = opts?.limit ?? 20;
  const offset = (page - 1) * limit;
  const conditions = opts?.search ? [like(tenants.name, `%${opts.search}%`)] : [];
  const data = await db.select().from(tenants).where(conditions.length ? and(...conditions) : undefined).limit(limit).offset(offset).orderBy(desc(tenants.createdAt));
  const [{ count }] = await db.select({ count: sql<number>`count(*)` }).from(tenants).where(conditions.length ? and(...conditions) : undefined);
  return { data, total: Number(count) };
}

export async function updateTenant(id: number, data: Partial<InsertTenant>) {
  const db = await getDb();
  if (!db) return;
  await db.update(tenants).set({ ...data, updatedAt: new Date() }).where(eq(tenants.id, id));
}

export async function getTenantSettings(tenantId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
  return result[0];
}

export async function upsertTenantSettings(tenantId: number, data: Partial<InsertTenantSettings>) {
  const db = await getDb();
  if (!db) return;
  const existing = await getTenantSettings(tenantId);
  if (existing) {
    await db.update(tenantSettings).set({ ...data, updatedAt: new Date() }).where(eq(tenantSettings.tenantId, tenantId));
  } else {
    await db.insert(tenantSettings).values({ tenantId, ...data });
  }
}

// ─────────────────────────────────────────────
// ROLE HELPERS
// ─────────────────────────────────────────────

export async function createRole(data: InsertRole) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(roles).values(data);
  return result.insertId as number;
}

export async function getRoleById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(roles).where(eq(roles.id, id)).limit(1);
  return result[0];
}

export async function listRoles(tenantId?: number) {
  const db = await getDb();
  if (!db) return [];
  const condition = tenantId
    ? or(eq(roles.tenantId, tenantId), eq(roles.isSystem, true))
    : eq(roles.isSystem, true);
  return db.select().from(roles).where(condition).orderBy(roles.name);
}

export async function updateRole(id: number, data: Partial<InsertRole>) {
  const db = await getDb();
  if (!db) return;
  await db.update(roles).set({ ...data, updatedAt: new Date() }).where(eq(roles.id, id));
}

export async function deleteRole(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(roles).where(and(eq(roles.id, id), eq(roles.isSystem, false)));
}

// ─────────────────────────────────────────────
// PERMISSION HELPERS
// ─────────────────────────────────────────────

export async function listPermissions(module?: string) {
  const db = await getDb();
  if (!db) return [];
  const condition = module ? eq(permissions.module, module) : undefined;
  return db.select().from(permissions).where(condition).orderBy(permissions.module, permissions.action);
}

export async function getRolePermissions(roleId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select({ permission: permissions }).from(rolePermissions)
    .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
    .where(eq(rolePermissions.roleId, roleId));
}

export async function assignPermissionsToRole(roleId: number, permissionIds: number[]) {
  const db = await getDb();
  if (!db) return;
  if (permissionIds.length === 0) return;
  const values = permissionIds.map((permissionId) => ({ roleId, permissionId }));
  await db.insert(rolePermissions).values(values).onDuplicateKeyUpdate({ set: { roleId } });
}

export async function removePermissionsFromRole(roleId: number, permissionIds: number[]) {
  const db = await getDb();
  if (!db) return;
  await db.delete(rolePermissions).where(and(eq(rolePermissions.roleId, roleId), inArray(rolePermissions.permissionId, permissionIds)));
}

// ─────────────────────────────────────────────
// USER ROLE HELPERS
// ─────────────────────────────────────────────

export async function getUserRoles(userId: number, tenantId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select({ userRole: userRoles, role: roles }).from(userRoles)
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(and(eq(userRoles.userId, userId), eq(userRoles.tenantId, tenantId)));
}

export async function assignRoleToUser(userId: number, roleId: number, tenantId: number, scopeType?: string, scopeId?: string) {
  const db = await getDb();
  if (!db) return;
  await db.insert(userRoles).values({
    userId, roleId, tenantId,
    scopeType: (scopeType as "global" | "team" | "branch" | "fund") ?? "global",
    scopeId: scopeId ?? null,
  });
}

export async function removeRoleFromUser(userId: number, roleId: number, tenantId: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(userRoles).where(and(eq(userRoles.userId, userId), eq(userRoles.roleId, roleId), eq(userRoles.tenantId, tenantId)));
}

export async function getUserPermissions(userId: number, tenantId: number): Promise<string[]> {
  const db = await getDb();
  if (!db) return [];
  const userRoleList = await getUserRoles(userId, tenantId);
  if (userRoleList.length === 0) return [];
  const roleIds = userRoleList.map((ur) => ur.userRole.roleId);
  const perms = await db.select({ code: permissions.code }).from(rolePermissions)
    .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
    .where(inArray(rolePermissions.roleId, roleIds));
  const unique = new Set(perms.map((p) => p.code));
  return Array.from(unique);
}

// ─────────────────────────────────────────────
// PRODUCT CONFIG HELPERS
// ─────────────────────────────────────────────

export async function listProductConfigs(tenantId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(productConfig).where(eq(productConfig.tenantId, tenantId)).orderBy(productConfig.productType);
}

export async function upsertProductConfig(tenantId: number, productType: string, data: Partial<InsertProductConfig>) {
  const db = await getDb();
  if (!db) return;
  const existing = await db.select().from(productConfig).where(and(eq(productConfig.tenantId, tenantId), eq(productConfig.productType, productType as "bridge" | "construction" | "rehab" | "commercial"))).limit(1);
  if (existing[0]) {
    await db.update(productConfig).set({ ...data, updatedAt: new Date() }).where(eq(productConfig.id, existing[0].id));
  } else {
    await db.insert(productConfig).values({ tenantId, productType: productType as "bridge" | "construction" | "rehab" | "commercial", ...data });
  }
}

// ─────────────────────────────────────────────
// FEE CONFIG HELPERS
// ─────────────────────────────────────────────

export async function listFeeConfigs(tenantId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(feeConfig).where(eq(feeConfig.tenantId, tenantId)).orderBy(feeConfig.feeType);
}

export async function createFeeConfig(data: InsertFeeConfig) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(feeConfig).values(data);
  return result.insertId as number;
}

export async function updateFeeConfig(id: number, tenantId: number, data: Partial<InsertFeeConfig>) {
  const db = await getDb();
  if (!db) return;
  await db.update(feeConfig).set({ ...data, updatedAt: new Date() }).where(and(eq(feeConfig.id, id), eq(feeConfig.tenantId, tenantId)));
}

export async function deleteFeeConfig(id: number, tenantId: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(feeConfig).where(and(eq(feeConfig.id, id), eq(feeConfig.tenantId, tenantId)));
}

// ─────────────────────────────────────────────
// REFRESH TOKEN HELPERS
// ─────────────────────────────────────────────

export async function createRefreshToken(userId: number, tokenHash: string, expiresAt: Date, ipAddress?: string, userAgent?: string) {
  const db = await getDb();
  if (!db) return;
  await db.insert(refreshTokens).values({ userId, tokenHash, expiresAt, ipAddress: ipAddress ?? null, userAgent: userAgent ?? null });
}

export async function getRefreshToken(tokenHash: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(refreshTokens).where(and(eq(refreshTokens.tokenHash, tokenHash), eq(refreshTokens.isRevoked, false))).limit(1);
  return result[0];
}

export async function revokeRefreshToken(tokenHash: string) {
  const db = await getDb();
  if (!db) return;
  await db.update(refreshTokens).set({ isRevoked: true }).where(eq(refreshTokens.tokenHash, tokenHash));
}

export async function revokeAllUserRefreshTokens(userId: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(refreshTokens).set({ isRevoked: true }).where(eq(refreshTokens.userId, userId));
}

// ─────────────────────────────────────────────
// AUDIT LOG HELPERS
// ─────────────────────────────────────────────

export async function createAuditLog(data: InsertAuditLog) {
  const db = await getDb();
  if (!db) return;
  try {
    await db.insert(auditLog).values(data);
  } catch (e) {
    console.error("[AuditLog] Failed to write audit log:", e);
  }
}

export async function listAuditLogs(tenantId: number, opts?: {
  entityType?: string; entityId?: string; userId?: number; action?: string;
  page?: number; limit?: number;
}) {
  const db = await getDb();
  if (!db) return { data: [], total: 0 };
  const page = opts?.page ?? 1;
  const limit = opts?.limit ?? 50;
  const offset = (page - 1) * limit;

  const conditions = [eq(auditLog.tenantId, tenantId)];
  if (opts?.entityType) conditions.push(eq(auditLog.entityType, opts.entityType));
  if (opts?.entityId) conditions.push(eq(auditLog.entityId, opts.entityId));
  if (opts?.userId) conditions.push(eq(auditLog.userId, opts.userId));
  if (opts?.action) conditions.push(eq(auditLog.action, opts.action));

  const data = await db.select().from(auditLog).where(and(...conditions)).limit(limit).offset(offset).orderBy(desc(auditLog.createdAt));
  const [{ count }] = await db.select({ count: sql<number>`count(*)` }).from(auditLog).where(and(...conditions));
  return { data, total: Number(count) };
}

/// ─────────────────────────────────────────────
// LOAN PRODUCTS HELPERS
// ─────────────────────────────────────────────
export async function listLoanProducts(tenantId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(loanProducts)
    .where(eq(loanProducts.tenantId, tenantId))
    .orderBy(loanProducts.sortOrder, loanProducts.name);
}

export async function getLoanProductById(id: number, tenantId: number) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(loanProducts)
    .where(and(eq(loanProducts.id, id), eq(loanProducts.tenantId, tenantId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function createLoanProduct(data: InsertLoanProduct) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  const result = await db.insert(loanProducts).values(data);
  return result[0];
}

export async function updateLoanProduct(id: number, tenantId: number, data: Partial<InsertLoanProduct>) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  await db.update(loanProducts)
    .set({ ...data, updatedAt: new Date() })
    .where(and(eq(loanProducts.id, id), eq(loanProducts.tenantId, tenantId)));
}

export async function deleteLoanProduct(id: number, tenantId: number) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  await db.delete(loanProducts)
    .where(and(eq(loanProducts.id, id), eq(loanProducts.tenantId, tenantId)));
}

// ─────────────────────────────────────────────
// PRODUCT DOCUMENT TEMPLATES
// ─────────────────────────────────────────────
export async function listProductDocTemplates(tenantId: number, productCode: string) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(productDocumentTemplates)
    .where(and(eq(productDocumentTemplates.tenantId, tenantId), eq(productDocumentTemplates.productCode, productCode)))
    .orderBy(productDocumentTemplates.sortOrder, productDocumentTemplates.name);
}
export async function createProductDocTemplate(data: InsertProductDocumentTemplate) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  const result = await db.insert(productDocumentTemplates).values(data);
  return result[0];
}
export async function deleteProductDocTemplate(id: number, tenantId: number) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  await db.delete(productDocumentTemplates)
    .where(and(eq(productDocumentTemplates.id, id), eq(productDocumentTemplates.tenantId, tenantId)));
}
export async function reorderProductDocTemplates(tenantId: number, orderedIds: number[]) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  await Promise.all(orderedIds.map((id, index) =>
    db.update(productDocumentTemplates)
      .set({ sortOrder: index })
      .where(and(eq(productDocumentTemplates.id, id), eq(productDocumentTemplates.tenantId, tenantId)))
  ));
}
// ─────────────────────────────────────────────
// PRODUCT CONDITION TEMPLATES
// ─────────────────────────────────────────────
export async function listProductCondTemplates(tenantId: number, productCode: string) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(productConditionTemplates)
    .where(and(eq(productConditionTemplates.tenantId, tenantId), eq(productConditionTemplates.productCode, productCode)))
    .orderBy(productConditionTemplates.sortOrder, productConditionTemplates.title);
}
export async function createProductCondTemplate(data: InsertProductConditionTemplate) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  const result = await db.insert(productConditionTemplates).values(data);
  return result[0];
}
export async function deleteProductCondTemplate(id: number, tenantId: number) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  await db.delete(productConditionTemplates)
    .where(and(eq(productConditionTemplates.id, id), eq(productConditionTemplates.tenantId, tenantId)));
}
export async function reorderProductCondTemplates(tenantId: number, orderedIds: number[]) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  await Promise.all(orderedIds.map((id, index) =>
    db.update(productConditionTemplates)
      .set({ sortOrder: index })
      .where(and(eq(productConditionTemplates.id, id), eq(productConditionTemplates.tenantId, tenantId)))
  ));
}
export async function bulkImportDocTemplates(tenantId: number, productCode: string, rows: Array<{ name: string; documentType: string; isRequired: boolean; notes?: string; sortOrder?: number }>) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  // If any row provides an explicit sortOrder, use those values directly (after normalising to 0-based).
  // Otherwise fall back to appending after the current max.
  const hasExplicitOrder = rows.some(r => r.sortOrder !== undefined && r.sortOrder !== null);
  let baseOrder = 0;
  if (!hasExplicitOrder) {
    const existing = await db.select({ sortOrder: productDocumentTemplates.sortOrder })
      .from(productDocumentTemplates)
      .where(and(eq(productDocumentTemplates.tenantId, tenantId), eq(productDocumentTemplates.productCode, productCode)))
      .orderBy(productDocumentTemplates.sortOrder);
    baseOrder = existing.length > 0 ? Math.max(...existing.map(e => e.sortOrder ?? 0)) + 1 : 0;
  }
  const values = rows.map((r, i) => ({
    tenantId, productCode, name: r.name, documentType: r.documentType, isRequired: r.isRequired, notes: r.notes ?? null,
    sortOrder: hasExplicitOrder ? (r.sortOrder ?? i) : baseOrder + i,
  }));
  if (values.length > 0) await db.insert(productDocumentTemplates).values(values);
  return values.length;
}
export async function bulkImportCondTemplates(tenantId: number, productCode: string, rows: Array<{ title: string; conditionType: string; priority: string; description?: string; sortOrder?: number }>) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  const hasExplicitOrder = rows.some(r => r.sortOrder !== undefined && r.sortOrder !== null);
  let baseOrder = 0;
  if (!hasExplicitOrder) {
    const existing = await db.select({ sortOrder: productConditionTemplates.sortOrder })
      .from(productConditionTemplates)
      .where(and(eq(productConditionTemplates.tenantId, tenantId), eq(productConditionTemplates.productCode, productCode)))
      .orderBy(productConditionTemplates.sortOrder);
    baseOrder = existing.length > 0 ? Math.max(...existing.map(e => e.sortOrder ?? 0)) + 1 : 0;
  }
  const values = rows.map((r, i) => ({
    tenantId, productCode, title: r.title, conditionType: r.conditionType as "ptd"|"ptc"|"ptp",
    priority: r.priority as "low"|"medium"|"high", description: r.description ?? null,
    sortOrder: hasExplicitOrder ? (r.sortOrder ?? i) : baseOrder + i,
  }));
  if (values.length > 0) await db.insert(productConditionTemplates).values(values);
  return values.length;
}
export async function copyTemplatesFromProduct(tenantId: number, sourceCode: string, targetCode: string) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  const sourceDocs = await listProductDocTemplates(tenantId, sourceCode);
  const sourceConds = await listProductCondTemplates(tenantId, sourceCode);
  if (sourceDocs.length > 0) {
    await db.insert(productDocumentTemplates).values(
      sourceDocs.map((d, i) => ({ tenantId, productCode: targetCode, name: d.name, documentType: d.documentType, category: d.category, isRequired: d.isRequired, notes: d.notes, sortOrder: i }))
    );
  }
  if (sourceConds.length > 0) {
    await db.insert(productConditionTemplates).values(
      sourceConds.map((c, i) => ({ tenantId, productCode: targetCode, title: c.title, conditionType: c.conditionType, category: c.category, priority: c.priority, description: c.description, sortOrder: i }))
    );
  }
  return { docsCopied: sourceDocs.length, condsCopied: sourceConds.length };
}
export async function checkProductEligibilityViolations(deal: { productType: string; loanAmount: string; ltv: string | null; creditScore: number | null; termMonths: number | null }, tenantId: number): Promise<string[]> {
  const rule = await getProductEligibilityRule(tenantId, deal.productType);
  if (!rule) return [];
  const violations: string[] = [];
  const loanAmt = Number(deal.loanAmount);
  const ltv = deal.ltv != null ? Number(deal.ltv) : null;
  if (rule.maxLtv != null && ltv != null && ltv > Number(rule.maxLtv)) violations.push(`LTV ${ltv}% exceeds product max of ${rule.maxLtv}%`);
  if (rule.minCreditScore != null && deal.creditScore != null && deal.creditScore < rule.minCreditScore) violations.push(`Credit score ${deal.creditScore} is below product minimum of ${rule.minCreditScore}`);
  if (rule.minLoanAmount != null && loanAmt < Number(rule.minLoanAmount)) violations.push(`Loan amount $${loanAmt.toLocaleString()} is below product minimum of $${Number(rule.minLoanAmount).toLocaleString()}`);
  if (rule.maxLoanAmount != null && loanAmt > Number(rule.maxLoanAmount)) violations.push(`Loan amount $${loanAmt.toLocaleString()} exceeds product maximum of $${Number(rule.maxLoanAmount).toLocaleString()}`);
  if (rule.minTermMonths != null && deal.termMonths != null && deal.termMonths < rule.minTermMonths) violations.push(`Term ${deal.termMonths} months is below product minimum of ${rule.minTermMonths} months`);
  if (rule.maxTermMonths != null && deal.termMonths != null && deal.termMonths > rule.maxTermMonths) violations.push(`Term ${deal.termMonths} months exceeds product maximum of ${rule.maxTermMonths} months`);
  return violations;
}
// ─────────────────────────────────────────────
// PRODUCT ELIGIBILITY RULES
// ─────────────────────────────────────────────
export async function getProductEligibilityRule(tenantId: number, productCode: string) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(productEligibilityRules)
    .where(and(eq(productEligibilityRules.tenantId, tenantId), eq(productEligibilityRules.productCode, productCode)))
    .limit(1);
  return rows[0] ?? null;
}
export async function listProductEligibilityRules(tenantId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(productEligibilityRules)
    .where(eq(productEligibilityRules.tenantId, tenantId));
}
export async function upsertProductEligibilityRule(tenantId: number, productCode: string, data: Partial<InsertProductEligibilityRule>) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  const existing = await getProductEligibilityRule(tenantId, productCode);
  if (existing) {
    await db.update(productEligibilityRules)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(productEligibilityRules.tenantId, tenantId), eq(productEligibilityRules.productCode, productCode)));
  } else {
    await db.insert(productEligibilityRules).values({ tenantId, productCode, ...data });
  }
}
export async function deleteProductEligibilityRule(tenantId: number, productCode: string) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  await db.delete(productEligibilityRules)
    .where(and(eq(productEligibilityRules.tenantId, tenantId), eq(productEligibilityRules.productCode, productCode)));
}
// ─────────────────────────────────────────────
// PRODUCT USAGE ANALYTICS
// ─────────────────────────────────────────────
export async function getProductUsageStats(tenantId: number) {
  const db = await getDb();
  if (!db) return [];
  // Count deals per productType for this tenant
  const { deals } = await import("../drizzle/schema");
  const rows = await db
    .select({ productType: deals.productType, count: sql<number>`count(*)` })
    .from(deals)
    .where(eq(deals.tenantId, tenantId))
    .groupBy(deals.productType);
  return rows;
}
// ─────────────────────────────────────────────
// PRODUCT FEE DEFAULTS
// ─────────────────────────────────────────────
export async function listProductFeeDefaults(tenantId: number, productCode: string) {
  const db = await getDb();
  if (!db) return [];
  const { productFeeDefaults, users: usersTable } = await import("../drizzle/schema");
  return db.select({
    id: productFeeDefaults.id,
    tenantId: productFeeDefaults.tenantId,
    productCode: productFeeDefaults.productCode,
    feeName: productFeeDefaults.feeName,
    feeType: productFeeDefaults.feeType,
    feeValue: productFeeDefaults.feeValue,
    feeCategory: productFeeDefaults.feeCategory,
    isRequired: productFeeDefaults.isRequired,
    sortOrder: productFeeDefaults.sortOrder,
    notes: productFeeDefaults.notes,
    updatedByUserId: productFeeDefaults.updatedByUserId,
    createdAt: productFeeDefaults.createdAt,
    updatedAt: productFeeDefaults.updatedAt,
    updatedByName: usersTable.name,
  })
    .from(productFeeDefaults)
    .leftJoin(usersTable, eq(productFeeDefaults.updatedByUserId, usersTable.id))
    .where(and(eq(productFeeDefaults.tenantId, tenantId), eq(productFeeDefaults.productCode, productCode)))
    .orderBy(productFeeDefaults.sortOrder);
}
export async function createProductFeeDefault(data: { tenantId: number; productCode: string; feeName: string; feeType: "percent" | "flat"; feeValue: string; feeCategory: "origination" | "processing" | "doc_prep" | "underwriting" | "appraisal" | "title" | "other"; isRequired?: boolean; sortOrder?: number; notes?: string }) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  const { productFeeDefaults } = await import("../drizzle/schema");
  const [result] = await db.insert(productFeeDefaults).values(data);
  return result;
}
export async function updateProductFeeDefault(id: number, tenantId: number, data: Partial<{ feeName: string; feeType: "percent" | "flat"; feeValue: string; feeCategory: "origination" | "processing" | "doc_prep" | "underwriting" | "appraisal" | "title" | "other"; isRequired: boolean; sortOrder: number; notes: string; updatedByUserId: number }>) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  const { productFeeDefaults } = await import("../drizzle/schema");
  await db.update(productFeeDefaults).set(data).where(and(eq(productFeeDefaults.id, id), eq(productFeeDefaults.tenantId, tenantId)));
}
export async function deleteProductFeeDefault(id: number, tenantId: number) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  const { productFeeDefaults } = await import("../drizzle/schema");
  await db.delete(productFeeDefaults).where(and(eq(productFeeDefaults.id, id), eq(productFeeDefaults.tenantId, tenantId)));
}
export async function seedProductFeeDefaultsIntoDeal(dealId: number, tenantId: number, productCode: string, loanAmount: number) {
  const db = await getDb();
  if (!db) return;
  const feeDefaults = await listProductFeeDefaults(tenantId, productCode);
  if (feeDefaults.length === 0) return;
  // Map fee defaults into the otherFees JSON array on the deals table
  const { deals } = await import("../drizzle/schema");
  // Fetch existing otherFees first to merge
  const existing = await db.select({ otherFees: deals.otherFees }).from(deals)
    .where(and(eq(deals.id, dealId), eq(deals.tenantId, tenantId))).limit(1);
  const existingFees: Array<{ name: string; amount: number; isPercent: boolean }> = existing[0]?.otherFees ?? [];
  const newFees = feeDefaults.map(fd => ({
    name: fd.feeName,
    amount: fd.feeType === "percent" ? Number(fd.feeValue) : Number(fd.feeValue),
    isPercent: fd.feeType === "percent",
  }));
  await db.update(deals)
    .set({ otherFees: [...existingFees, ...newFees] })
    .where(and(eq(deals.id, dealId), eq(deals.tenantId, tenantId)));
}
// ─────────────────────────────────────────────
// SEED HELPERS
// ─────────────────────────────────────────────
export async function seedSystemRolesAndPermissions() {
  const db = await getDb();
  if (!db) return;

  // Check if already seeded
  const existing = await db.select().from(roles).where(eq(roles.isSystem, true)).limit(1);
  if (existing.length > 0) return;

  // Seed system roles
  const systemRoles = [
    { name: "System Admin", code: "SA", description: "Full system access across all tenants", isSystem: true },
    { name: "Tenant Admin", code: "TA", description: "Full access within a tenant", isSystem: true },
    { name: "Loan Officer", code: "LO", description: "Create and manage loan applications", isSystem: true },
    { name: "Underwriter", code: "UW", description: "Review and underwrite loan applications", isSystem: true },
    { name: "Closer/Funder", code: "CL", description: "Close and fund approved loans", isSystem: true },
    { name: "Servicing Specialist", code: "SV", description: "Manage active loans and payments", isSystem: true },
    { name: "Fund Manager", code: "FM", description: "Manage funds and investor allocations", isSystem: true },
    { name: "Compliance/Auditor", code: "CO", description: "Read-only access for compliance and auditing", isSystem: true },
    { name: "Borrower", code: "BO", description: "Borrower portal access", isSystem: true },
    { name: "Investor", code: "IN", description: "Investor portal access", isSystem: true },
  ];

  for (const role of systemRoles) {
    await db.insert(roles).values(role).onDuplicateKeyUpdate({ set: { name: role.name } });
  }

  // Seed permissions
  const permissionList = [
    // Admin module
    { name: "View Users", code: "admin:users:read", module: "admin", action: "read" as const, description: "View user list and profiles" },
    { name: "Create Users", code: "admin:users:create", module: "admin", action: "create" as const, description: "Create new users" },
    { name: "Update Users", code: "admin:users:update", module: "admin", action: "update" as const, description: "Update user details" },
    { name: "Delete Users", code: "admin:users:delete", module: "admin", action: "delete" as const, description: "Disable or delete users" },
    { name: "Manage Roles", code: "admin:roles:execute", module: "admin", action: "execute" as const, description: "Create, update, delete roles" },
    { name: "Assign Permissions", code: "admin:permissions:execute", module: "admin", action: "execute" as const, description: "Assign permissions to roles" },
    { name: "View Audit Log", code: "admin:audit:read", module: "admin", action: "read" as const, description: "View system audit log" },
    { name: "Manage Tenant Config", code: "admin:tenant:execute", module: "admin", action: "execute" as const, description: "Configure tenant settings" },
    // Config module
    { name: "View Products", code: "config:products:read", module: "config", action: "read" as const, description: "View product configurations" },
    { name: "Manage Products", code: "config:products:execute", module: "config", action: "execute" as const, description: "Create and update product configurations" },
    { name: "View Fees", code: "config:fees:read", module: "config", action: "read" as const, description: "View fee configurations" },
    { name: "Manage Fees", code: "config:fees:execute", module: "config", action: "execute" as const, description: "Create and update fee configurations" },
    // Origination module
    { name: "View Leads", code: "origination:leads:read", module: "origination", action: "read" as const },
    { name: "Create Leads", code: "origination:leads:create", module: "origination", action: "create" as const },
    { name: "Update Leads", code: "origination:leads:update", module: "origination", action: "update" as const },
    { name: "View Deals", code: "origination:deals:read", module: "origination", action: "read" as const },
    { name: "Create Deals", code: "origination:deals:create", module: "origination", action: "create" as const },
    { name: "Update Deals", code: "origination:deals:update", module: "origination", action: "update" as const },
    { name: "Approve Deals", code: "origination:deals:approve", module: "origination", action: "approve" as const },
    // Servicing module
    { name: "View Loans", code: "servicing:loans:read", module: "servicing", action: "read" as const },
    { name: "Post Payments", code: "servicing:payments:create", module: "servicing", action: "create" as const },
    { name: "Reverse Payments", code: "servicing:payments:execute", module: "servicing", action: "execute" as const },
    { name: "Manage Collections", code: "servicing:collections:execute", module: "servicing", action: "execute" as const },
    // Fund module
    { name: "View Funds", code: "fund:funds:read", module: "fund", action: "read" as const },
    { name: "Manage Funds", code: "fund:funds:execute", module: "fund", action: "execute" as const },
    { name: "View Investors", code: "fund:investors:read", module: "fund", action: "read" as const },
    { name: "Manage Investors", code: "fund:investors:execute", module: "fund", action: "execute" as const },
    // Broker module
    { name: "View Brokers", code: "origination:brokers:read", module: "origination", action: "read" as const },
    { name: "Create Brokers", code: "origination:brokers:create", module: "origination", action: "create" as const },
    { name: "Update Brokers", code: "origination:brokers:update", module: "origination", action: "update" as const },
    { name: "Export Brokers", code: "origination:brokers:export", module: "origination", action: "execute" as const },
    { name: "View Brokerages", code: "origination:brokerages:read", module: "origination", action: "read" as const },
    { name: "Create Brokerages", code: "origination:brokerages:create", module: "origination", action: "create" as const },
    { name: "Update Brokerages", code: "origination:brokerages:update", module: "origination", action: "update" as const },
    { name: "View Commissions", code: "origination:commissions:read", module: "origination", action: "read" as const },
    { name: "Mark Commissions Paid", code: "origination:commissions:mark_paid", module: "origination", action: "execute" as const },
    { name: "Assign Broker to Deal", code: "origination:deals:assign_broker", module: "origination", action: "execute" as const },
    { name: "Override Broker Fee", code: "origination:deals:override_broker_fee", module: "origination", action: "execute" as const },
  ];

  for (const perm of permissionList) {
    await db.insert(permissions).values(perm).onDuplicateKeyUpdate({ set: { name: perm.name } });
  }
}

// ─── HMDA Validation Snapshot helpers ────────────────────────────────────────

export async function getValidationSnapshots(tenantId: number, filingYear: number, limitWeeks = 8) {
  const db = await getDb();
  if (!db) return [];
  const { hmdaValidationSnapshots } = await import("../drizzle/schema");
  const rows = await db
    .select()
    .from(hmdaValidationSnapshots)
    .where(and(eq(hmdaValidationSnapshots.tenantId, tenantId), eq(hmdaValidationSnapshots.filingYear, filingYear)))
    .orderBy(desc(hmdaValidationSnapshots.snapshotDate))
    .limit(limitWeeks);
  return rows.reverse();
}

export async function saveValidationSnapshot(
  tenantId: number,
  filingYear: number,
  stats: { totalRecords: number; validRecords: number; invalidRecords: number; avgCompleteness: number },
) {
  const db = await getDb();
  if (!db) return;
  const { hmdaValidationSnapshots } = await import("../drizzle/schema");
  await db.insert(hmdaValidationSnapshots).values({
    tenantId,
    filingYear,
    snapshotDate: new Date(),
    totalRecords: stats.totalRecords,
    validRecords: stats.validRecords,
    invalidRecords: stats.invalidRecords,
    avgCompleteness: String(stats.avgCompleteness.toFixed(2)),
  });
}

// ── Tenant Activity Stamp ────────────────────────────────────────────────────
/**
 * Fire-and-forget: update tenants.lastActiveAt to NOW() for the given tenant.
 * Called after any significant tenant action (deal created, loan activated, payment posted).
 * Errors are swallowed so they never block the primary operation.
 */
export async function stampTenantActivity(tenantId: number): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    await db
      .update(tenants)
      .set({ lastActiveAt: new Date() })
      .where(eq(tenants.id, tenantId));
  } catch (err: any) {
    console.warn("[stampTenantActivity] Failed to stamp tenant activity:", err?.message);
  }
}
