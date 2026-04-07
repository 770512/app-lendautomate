import { and, asc, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import {
  InsertLead,
  InsertLeadActivity,
  InsertLeadNote,
  leadActivities,
  leadImportLogs,
  leadNotes,
  leads,
  users,
} from "../../drizzle/schema";
import { getDb } from "./db";

// ─────────────────────────────────────────────
// LEAD STATUS TRANSITION MAP
// ─────────────────────────────────────────────
export const LEAD_STATUS_TRANSITIONS: Record<string, string[]> = {
  new: ["contacted", "qualified", "lost", "duplicate"],
  contacted: ["qualified", "proposal_sent", "lost", "duplicate"],
  qualified: ["proposal_sent", "negotiating", "converted", "lost"],
  proposal_sent: ["negotiating", "qualified", "converted", "lost"],
  negotiating: ["converted", "lost"],
  converted: [], // terminal
  lost: ["new"], // can be re-opened
  duplicate: [], // terminal
};

export function isValidStatusTransition(from: string, to: string): boolean {
  return LEAD_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

// ─────────────────────────────────────────────
// LEAD CRUD
// ─────────────────────────────────────────────

export async function createLead(data: InsertLead): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(leads).values(data);
  return (result as any).insertId as number;
}

export async function getLeadById(id: number, tenantId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select({
      lead: leads,
      assigneeName: users.name,
      assigneeEmail: users.email,
    })
    .from(leads)
    .leftJoin(users, eq(leads.assignedTo, users.id))
    .where(and(eq(leads.id, id), eq(leads.tenantId, tenantId)))
    .limit(1);
  return result[0];
}

export async function listLeads(
  tenantId: number,
  opts?: {
    status?: string;
    assignedTo?: number;
    productType?: string;
    priority?: string;
    source?: string;
    search?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortDir?: "asc" | "desc";
  }
) {
  const db = await getDb();
  if (!db) return { data: [], total: 0 };

  const page = opts?.page ?? 1;
  const limit = Math.min(opts?.limit ?? 20, 100);
  const offset = (page - 1) * limit;

  const conditions = [eq(leads.tenantId, tenantId), sql`${leads.deletedAt} IS NULL`];

  if (opts?.status) conditions.push(eq(leads.status, opts.status as any));
  if (opts?.assignedTo) conditions.push(eq(leads.assignedTo, opts.assignedTo));
  if (opts?.productType) conditions.push(eq(leads.productType, opts.productType as any));
  if (opts?.priority) conditions.push(eq(leads.priority, opts.priority as any));
  if (opts?.source) conditions.push(eq(leads.source, opts.source as any));
  if (opts?.search) {
    conditions.push(
      or(
        like(leads.firstName, `%${opts.search}%`),
        like(leads.lastName, `%${opts.search}%`),
        like(leads.email, `%${opts.search}%`),
        like(leads.phone, `%${opts.search}%`),
        like(leads.companyName, `%${opts.search}%`),
        like(leads.propertyAddress, `%${opts.search}%`)
      )!
    );
  }

  const orderCol =
    opts?.sortBy === "name"
      ? leads.firstName
      : opts?.sortBy === "amount"
      ? leads.requestedAmount
      : opts?.sortBy === "priority"
      ? leads.priority
      : leads.createdAt;

  const orderFn = opts?.sortDir === "asc" ? asc : desc;

  const data = await db
    .select({
      id: leads.id,
      tenantId: leads.tenantId,
      assignedTo: leads.assignedTo,
      firstName: leads.firstName,
      lastName: leads.lastName,
      email: leads.email,
      phone: leads.phone,
      companyName: leads.companyName,
      loanPurpose: leads.loanPurpose,
      productType: leads.productType,
      requestedAmount: leads.requestedAmount,
      propertyAddress: leads.propertyAddress,
      propertyType: leads.propertyType,
      propertyValue: leads.propertyValue,
      ltv: leads.ltv,
      creditScore: leads.creditScore,
      source: leads.source,
      status: leads.status,
      priority: leads.priority,
      tags: leads.tags,
      followUpAt: leads.followUpAt,
      lastContactedAt: leads.lastContactedAt,
      convertedAt: leads.convertedAt,
      convertedDealId: leads.convertedDealId,
      createdAt: leads.createdAt,
      updatedAt: leads.updatedAt,
      assigneeName: users.name,
      assigneeEmail: users.email,
    })
    .from(leads)
    .leftJoin(users, eq(leads.assignedTo, users.id))
    .where(and(...conditions))
    .orderBy(orderFn(orderCol))
    .limit(limit)
    .offset(offset);

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(leads)
    .where(and(...conditions));

  return { data, total: Number(count), page, limit };
}

export async function updateLead(id: number, tenantId: number, data: Partial<InsertLead>) {
  const db = await getDb();
  if (!db) return;
  await db
    .update(leads)
    .set({ ...data, updatedAt: new Date() })
    .where(and(eq(leads.id, id), eq(leads.tenantId, tenantId)));
}

export async function deleteLead(id: number, tenantId: number) {
  const db = await getDb();
  if (!db) return;
  // Soft delete — sets deletedAt timestamp; excluded from all list queries
  await db
    .update(leads)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(leads.id, id), eq(leads.tenantId, tenantId)));
}

export async function restoreLead(id: number, tenantId: number) {
  const db = await getDb();
  if (!db) return;
  await db
    .update(leads)
    .set({ deletedAt: null, updatedAt: new Date() })
    .where(and(eq(leads.id, id), eq(leads.tenantId, tenantId)));
}

// Count leads by status for pipeline view
export async function countLeadsByStatus(tenantId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({ status: leads.status, count: sql<number>`count(*)` })
    .from(leads)
    .where(eq(leads.tenantId, tenantId))
    .groupBy(leads.status);
}

// ─────────────────────────────────────────────
// LEAD ACTIVITIES
// ─────────────────────────────────────────────

export async function addLeadActivity(data: InsertLeadActivity): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(leadActivities).values(data);
  return (result as any).insertId as number;
}

export async function listLeadActivities(leadId: number, tenantId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(leadActivities)
    .where(and(eq(leadActivities.leadId, leadId), eq(leadActivities.tenantId, tenantId)))
    .orderBy(desc(leadActivities.createdAt));
}

// ─────────────────────────────────────────────
// LEAD NOTES
// ─────────────────────────────────────────────

export async function addLeadNote(data: InsertLeadNote): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(leadNotes).values(data);
  return (result as any).insertId as number;
}

export async function listLeadNotes(leadId: number, tenantId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(leadNotes)
    .where(and(eq(leadNotes.leadId, leadId), eq(leadNotes.tenantId, tenantId)))
    .orderBy(desc(leadNotes.isPinned), desc(leadNotes.createdAt));
}

export async function updateLeadNote(id: number, leadId: number, tenantId: number, data: { content?: string; isPinned?: boolean }) {
  const db = await getDb();
  if (!db) return;
  await db
    .update(leadNotes)
    .set({ ...data, updatedAt: new Date() })
    .where(and(eq(leadNotes.id, id), eq(leadNotes.leadId, leadId), eq(leadNotes.tenantId, tenantId)));
}

export async function deleteLeadNote(id: number, leadId: number, tenantId: number) {
  const db = await getDb();
  if (!db) return;
  await db
    .delete(leadNotes)
    .where(and(eq(leadNotes.id, id), eq(leadNotes.leadId, leadId), eq(leadNotes.tenantId, tenantId)));
}

// ─────────────────────────────────────────────
// IMPORT HELPERS (used by bulkImport + reRunFailedImport)
// ─────────────────────────────────────────────

/**
 * Returns the set of emails that already exist in the leads table for a given tenant.
 * Used by bulkImport and reRunFailedImport for deduplication.
 */
export async function getExistingEmailsForTenant(
  tenantId: number,
  emails: string[]
): Promise<Set<string>> {
  const db = await getDb();
  if (!db || emails.length === 0) return new Set();
  const existing = await db
    .select({ email: leads.email })
    .from(leads)
    .where(and(eq(leads.tenantId, tenantId), inArray(leads.email, emails)));
  const set = new Set<string>();
  existing.forEach((r) => { if (r.email) set.add(r.email.toLowerCase().trim()); });
  return set;
}

/**
 * Fetches a single import log row by id + tenantId.
 */
export async function getImportLogById(
  id: number,
  tenantId: number
) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(leadImportLogs)
    .where(and(eq(leadImportLogs.id, id), eq(leadImportLogs.tenantId, tenantId)))
    .limit(1);
  return result[0];
}

/**
 * Updates an existing import log row (used by reRunFailedImport to patch counts).
 */
export async function updateImportLog(
  id: number,
  tenantId: number,
  data: { importedCount?: number; failedCount?: number; failedRows?: string | null; errors?: string | null }
) {
  const db = await getDb();
  if (!db) return;
  await db
    .update(leadImportLogs)
    .set(data)
    .where(and(eq(leadImportLogs.id, id), eq(leadImportLogs.tenantId, tenantId)));
}
