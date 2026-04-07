import { and, asc, desc, eq, like, or, sql, count, inArray } from "drizzle-orm";
import { getDb } from "./db";
import {
  deals, dealConditions, dealDocuments, dealTimeline, dealNotes,
  type Deal, type InsertDeal,
  type DealCondition, type InsertDealCondition,
  type DealDocument, type InsertDealDocument,
  type DealTimeline, type InsertDealTimeline,
  type DealNote, type InsertDealNote,
} from "../../drizzle/schema";

// ─── Loan Number Generator ────────────────────────────────────────────────────

export function generateLoanNumber(tenantId: number): string {
  const year = new Date().getFullYear();
  const random = Math.floor(Math.random() * 900000) + 100000;
  return `LN-${year}-${tenantId}-${random}`;
}

// ─── Stage Transition Validation ─────────────────────────────────────────────

const VALID_STAGE_TRANSITIONS: Record<string, string[]> = {
  application:          ["review", "processing", "withdrawn", "declined"],
  review:               ["processing", "application", "withdrawn", "declined"],
  processing:           ["underwriting", "application", "review", "withdrawn", "declined"],
  underwriting:         ["approved", "conditional_approval", "declined", "processing"],
  approved:             ["clear_to_close", "declined", "withdrawn"],
  conditional_approval: ["approved", "clear_to_close", "declined", "withdrawn"],
  clear_to_close:       ["closing", "declined", "withdrawn"],
  closing:              ["funded", "withdrawn"],
  funded:               [],
  withdrawn:            ["application"],
  declined:             ["application"],
};

export function isValidStageTransition(from: string, to: string): boolean {
  return VALID_STAGE_TRANSITIONS[from]?.includes(to) ?? false;
}

export function getAllowedNextStages(current: string): string[] {
  return VALID_STAGE_TRANSITIONS[current] ?? [];
}

// ─── Deal CRUD ────────────────────────────────────────────────────────────────

export async function createDeal(data: InsertDeal): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(deals).values(data);
  return Number((result as any)[0]?.insertId ?? 0);
}

export async function listDeals(
  tenantId: number,
  opts: {
    page?: number;
    limit?: number;
    stage?: string;
    productType?: string;
    assignedLO?: number;
    assignedUW?: number;
    search?: string;
    sortBy?: string;
    sortDir?: "asc" | "desc";
    eligibilityStatus?: string;
  } = {}
): Promise<{ data: Deal[]; total: number }> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const page = opts.page ?? 1;
  const limit = Math.min(opts.limit ?? 20, 100);
  const offset = (page - 1) * limit;

  const conditions = [eq(deals.tenantId, tenantId)];

  if (opts.stage) conditions.push(eq(deals.stage, opts.stage as any));
  if (opts.productType) conditions.push(eq(deals.productType, opts.productType as any));
  if (opts.assignedLO) conditions.push(eq(deals.assignedLO, opts.assignedLO));
  if (opts.assignedUW) conditions.push(eq(deals.assignedUW, opts.assignedUW));
  if (opts.eligibilityStatus) conditions.push(eq(deals.eligibilityStatus as any, opts.eligibilityStatus as any));
  if (opts.search) {
    conditions.push(
      or(
        like(deals.borrowerFirstName, `%${opts.search}%`),
        like(deals.borrowerLastName, `%${opts.search}%`),
        like(deals.borrowerEmail, `%${opts.search}%`),
        like(deals.loanNumber, `%${opts.search}%`),
        like(deals.propertyAddress, `%${opts.search}%`)
      )!
    );
  }

  const where = and(...conditions);

  const sortCol = opts.sortBy === "loanAmount" ? deals.loanAmount
    : opts.sortBy === "loanNumber" ? deals.loanNumber
    : opts.sortBy === "stage" ? deals.stage
    : deals.createdAt;

  const orderFn = opts.sortDir === "asc" ? asc : desc;

  const [data, [{ total }]] = await Promise.all([
    db.select().from(deals).where(where).orderBy(orderFn(sortCol)).limit(limit).offset(offset),
    db.select({ total: count() }).from(deals).where(where),
  ]);

  return { data, total: Number(total) };
}

export async function getDealById(dealId: number, tenantId: number): Promise<{ deal: Deal } | null> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.select().from(deals)
    .where(and(eq(deals.id, dealId), eq(deals.tenantId, tenantId)))
    .limit(1);

  if (!result[0]) return null;
  return { deal: result[0] };
}

export async function updateDeal(dealId: number, tenantId: number, data: Partial<InsertDeal>): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(deals).set(data).where(and(eq(deals.id, dealId), eq(deals.tenantId, tenantId)));
}

export async function countDealsByStage(tenantId: number): Promise<Array<{ stage: string; count: string }>> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db
    .select({ stage: deals.stage, count: sql<string>`count(*)` })
    .from(deals)
    .where(eq(deals.tenantId, tenantId))
    .groupBy(deals.stage);

  return result;
}

// ─── Conditions ───────────────────────────────────────────────────────────────

export async function addDealCondition(data: InsertDealCondition): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(dealConditions).values(data);
  return Number((result as any)[0]?.insertId ?? 0);
}

export async function listDealConditions(dealId: number, tenantId: number): Promise<DealCondition[]> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.select().from(dealConditions)
    .where(and(eq(dealConditions.dealId, dealId), eq(dealConditions.tenantId, tenantId)))
    .orderBy(asc(dealConditions.createdAt));
}

export async function getDealConditionById(conditionId: number, tenantId: number): Promise<DealCondition | null> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.select().from(dealConditions)
    .where(and(eq(dealConditions.id, conditionId), eq(dealConditions.tenantId, tenantId)))
    .limit(1);
  return result[0] ?? null;
}

export async function updateDealCondition(conditionId: number, tenantId: number, data: Partial<InsertDealCondition>): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(dealConditions).set(data)
    .where(and(eq(dealConditions.id, conditionId), eq(dealConditions.tenantId, tenantId)));
}

export async function deleteDealCondition(conditionId: number, tenantId: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(dealConditions)
    .where(and(eq(dealConditions.id, conditionId), eq(dealConditions.tenantId, tenantId)));
}

// ─── Documents ────────────────────────────────────────────────────────────────

export async function addDealDocument(data: InsertDealDocument): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(dealDocuments).values(data);
  return Number((result as any)[0]?.insertId ?? 0);
}

export async function listDealDocuments(dealId: number, tenantId: number): Promise<DealDocument[]> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.select().from(dealDocuments)
    .where(and(eq(dealDocuments.dealId, dealId), eq(dealDocuments.tenantId, tenantId)))
    .orderBy(asc(dealDocuments.createdAt));
}

export async function getDealDocumentById(docId: number, tenantId: number): Promise<DealDocument | null> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.select().from(dealDocuments)
    .where(and(eq(dealDocuments.id, docId), eq(dealDocuments.tenantId, tenantId)))
    .limit(1);
  return result[0] ?? null;
}

export async function updateDealDocument(docId: number, tenantId: number, data: Partial<InsertDealDocument>): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(dealDocuments).set(data)
    .where(and(eq(dealDocuments.id, docId), eq(dealDocuments.tenantId, tenantId)));
}

// ─── Timeline ─────────────────────────────────────────────────────────────────

export async function addDealTimeline(data: InsertDealTimeline): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(dealTimeline).values(data);
  return Number((result as any)[0]?.insertId ?? 0);
}

export async function listDealTimeline(dealId: number, tenantId: number): Promise<DealTimeline[]> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.select().from(dealTimeline)
    .where(and(eq(dealTimeline.dealId, dealId), eq(dealTimeline.tenantId, tenantId)))
    .orderBy(desc(dealTimeline.createdAt));
}

// ─── Notes ────────────────────────────────────────────────────────────────────

export async function addDealNote(data: InsertDealNote): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(dealNotes).values(data);
  return Number((result as any)[0]?.insertId ?? 0);
}

export async function listDealNotes(dealId: number, tenantId: number): Promise<DealNote[]> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.select().from(dealNotes)
    .where(and(eq(dealNotes.dealId, dealId), eq(dealNotes.tenantId, tenantId)))
    .orderBy(desc(dealNotes.isPinned), desc(dealNotes.createdAt));
}

export async function updateDealNote(noteId: number, tenantId: number, data: Partial<InsertDealNote>): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(dealNotes).set(data)
    .where(and(eq(dealNotes.id, noteId), eq(dealNotes.tenantId, tenantId)));
}

export async function deleteDealNote(noteId: number, tenantId: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(dealNotes)
    .where(and(eq(dealNotes.id, noteId), eq(dealNotes.tenantId, tenantId)));
}

// ─── Default Document Checklist ───────────────────────────────────────────────

export function getDefaultDocumentChecklist(productType: string): Array<{ name: string; documentType: string; category: string; isRequired: boolean }> {
  const common = [
    { name: "Loan Application", documentType: "loan_application", category: "borrower", isRequired: true },
    { name: "Government-Issued ID", documentType: "government_id", category: "borrower", isRequired: true },
    { name: "Credit Authorization", documentType: "credit_auth", category: "borrower", isRequired: true },
    { name: "Property Appraisal", documentType: "appraisal", category: "property", isRequired: true },
    { name: "Title Report / Commitment", documentType: "title_report", category: "legal", isRequired: true },
    { name: "Homeowners Insurance", documentType: "insurance", category: "property", isRequired: true },
    { name: "Purchase Agreement / HUD", documentType: "purchase_agreement", category: "legal", isRequired: false },
    { name: "Entity Documents (if applicable)", documentType: "entity_docs", category: "legal", isRequired: false },
    { name: "Bank Statements (3 months)", documentType: "bank_statements", category: "financial", isRequired: true },
    { name: "Signed Term Sheet", documentType: "term_sheet", category: "legal", isRequired: true },
  ];

  const productSpecific: Record<string, Array<{ name: string; documentType: string; category: string; isRequired: boolean }>> = {
    construction: [
      { name: "Construction Budget / Scope of Work", documentType: "construction_budget", category: "property", isRequired: true },
      { name: "Contractor License & Insurance", documentType: "contractor_docs", category: "property", isRequired: true },
      { name: "Construction Plans & Permits", documentType: "construction_plans", category: "property", isRequired: true },
      { name: "Draw Schedule", documentType: "draw_schedule", category: "financial", isRequired: true },
    ],
    rehab: [
      { name: "Rehab Budget / Scope of Work", documentType: "rehab_budget", category: "property", isRequired: true },
      { name: "Contractor Bids", documentType: "contractor_bids", category: "property", isRequired: true },
      { name: "After-Repair Value Appraisal", documentType: "arv_appraisal", category: "property", isRequired: true },
    ],
    commercial: [
      { name: "Rent Roll", documentType: "rent_roll", category: "financial", isRequired: true },
      { name: "Operating Statements (2 years)", documentType: "operating_statements", category: "financial", isRequired: true },
      { name: "Environmental Report", documentType: "environmental_report", category: "property", isRequired: false },
      { name: "Lease Agreements", documentType: "lease_agreements", category: "legal", isRequired: false },
    ],
  };

  return [...common, ...(productSpecific[productType] ?? [])];
}

// ─── Default Conditions ───────────────────────────────────────────────────────

export function getDefaultConditions(productType: string): Array<{ conditionType: "ptd" | "ptc" | "ptp"; category: string; title: string; description: string }> {
  const common = [
    { conditionType: "ptd" as const, category: "credit", title: "Satisfactory Credit Review", description: "Borrower credit report reviewed and approved by underwriter." },
    { conditionType: "ptd" as const, category: "property", title: "Appraisal Review & Approval", description: "Property appraisal reviewed and value confirmed by underwriter." },
    { conditionType: "ptd" as const, category: "title", title: "Clear Title Commitment", description: "Title report reviewed with no unacceptable liens or encumbrances." },
    { conditionType: "ptc" as const, category: "insurance", title: "Proof of Insurance with Lender Named as Mortgagee", description: "Homeowners/property insurance policy with lender listed as additional insured." },
    { conditionType: "ptc" as const, category: "legal", title: "Executed Loan Documents", description: "All loan documents signed and notarized." },
    { conditionType: "ptc" as const, category: "financial", title: "Verified Funds to Close", description: "Borrower funds for closing costs and down payment verified." },
  ];

  const productSpecific: Record<string, Array<{ conditionType: "ptd" | "ptc" | "ptp"; category: string; title: string; description: string }>> = {
    construction: [
      { conditionType: "ptd", category: "property", title: "Approved Construction Budget", description: "Construction budget reviewed and approved by underwriter." },
      { conditionType: "ptd", category: "property", title: "Licensed Contractor Verified", description: "General contractor license and insurance verified." },
      { conditionType: "ptc", category: "legal", title: "Signed Draw Schedule Agreement", description: "Borrower and contractor have signed the draw schedule." },
    ],
    rehab: [
      { conditionType: "ptd", category: "property", title: "Approved Rehab Budget", description: "Rehab scope of work and budget reviewed and approved." },
      { conditionType: "ptd", category: "property", title: "ARV Appraisal Reviewed", description: "After-repair value appraisal reviewed and confirmed." },
    ],
    commercial: [
      { conditionType: "ptd", category: "financial", title: "DSCR Analysis Completed", description: "Debt service coverage ratio calculated and meets minimum threshold." },
      { conditionType: "ptd", category: "financial", title: "Rent Roll Verified", description: "Current rent roll reviewed and tenant leases verified." },
    ],
  };

  return [...common, ...(productSpecific[productType] ?? [])];
}
