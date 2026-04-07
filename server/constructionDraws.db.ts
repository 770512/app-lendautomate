import { and, eq, sql } from "drizzle-orm";
import { getDb } from "./db";
import {
  constructionDraws,
  loans,
  type ConstructionDraw,
  type InsertConstructionDraw,
} from "../../drizzle/schema";

// ─── Create ───────────────────────────────────────────────────────────────────

export async function createDraw(data: InsertConstructionDraw): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const [result] = await db.insert(constructionDraws).values(data);
  return result.insertId as number;
}

// ─── Read ─────────────────────────────────────────────────────────────────────

export async function getDrawById(
  id: number,
  tenantId: number
): Promise<ConstructionDraw | null> {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const rows = await db
    .select()
    .from(constructionDraws)
    .where(and(eq(constructionDraws.id, id), eq(constructionDraws.tenantId, tenantId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function listDrawsByLoan(
  loanId: number,
  tenantId: number
): Promise<ConstructionDraw[]> {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db
    .select()
    .from(constructionDraws)
    .where(and(eq(constructionDraws.loanId, loanId), eq(constructionDraws.tenantId, tenantId)))
    .orderBy(constructionDraws.drawNumber);
}

// ─── Update ───────────────────────────────────────────────────────────────────

export async function updateDraw(
  id: number,
  tenantId: number,
  patch: Partial<Omit<ConstructionDraw, "id" | "tenantId" | "loanId" | "dealId" | "createdAt">>
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db
    .update(constructionDraws)
    .set({ ...patch, updatedAt: new Date() })
    .where(and(eq(constructionDraws.id, id), eq(constructionDraws.tenantId, tenantId)));
}

// ─── Stats ────────────────────────────────────────────────────────────────────

export interface DrawStats {
  totalBudget: number;        // loan.constructionBudget
  holdbackBalance: number;    // loan.holdbackBalance (remaining undisbursed)
  totalDisbursed: number;     // sum of disbursedAmount where status = 'disbursed'
  totalApproved: number;      // sum of approvedAmount where status = 'approved'
  drawCount: number;          // total draws on this loan
  disbursedCount: number;     // draws with status = 'disbursed'
  maxDraws: number | null;    // loan.numberOfDraws (null = unlimited)
}

export async function getDrawStats(loanId: number, tenantId: number): Promise<DrawStats> {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  // Fetch loan for budget / holdback
  const loanRows = await db
    .select({
      constructionBudget: loans.constructionBudget,
      holdbackBalance: loans.holdbackBalance,
      numberOfDraws: loans.numberOfDraws,
    })
    .from(loans)
    .where(and(eq(loans.id, loanId), eq(loans.tenantId, tenantId)))
    .limit(1);
  const loan = loanRows[0];

  // Aggregate draws
  const aggRows = await db
    .select({
      totalDisbursed: sql<string>`COALESCE(SUM(CASE WHEN ${constructionDraws.status} = 'disbursed' THEN ${constructionDraws.disbursedAmount} ELSE 0 END), 0)`,
      totalApproved: sql<string>`COALESCE(SUM(CASE WHEN ${constructionDraws.status} = 'approved' THEN ${constructionDraws.approvedAmount} ELSE 0 END), 0)`,
      drawCount: sql<number>`COUNT(*)`,
      disbursedCount: sql<number>`SUM(CASE WHEN ${constructionDraws.status} = 'disbursed' THEN 1 ELSE 0 END)`,
    })
    .from(constructionDraws)
    .where(and(eq(constructionDraws.loanId, loanId), eq(constructionDraws.tenantId, tenantId)));

  const agg = aggRows[0];

  return {
    totalBudget: parseFloat(loan?.constructionBudget ?? "0"),
    holdbackBalance: parseFloat(loan?.holdbackBalance ?? "0"),
    totalDisbursed: parseFloat(agg?.totalDisbursed ?? "0"),
    totalApproved: parseFloat(agg?.totalApproved ?? "0"),
    drawCount: Number(agg?.drawCount ?? 0),
    disbursedCount: Number(agg?.disbursedCount ?? 0),
    maxDraws: loan?.numberOfDraws ?? null,
  };
}

// ─── Next draw number ─────────────────────────────────────────────────────────

export async function getNextDrawNumber(loanId: number, tenantId: number): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const rows = await db
    .select({ maxNum: sql<number>`COALESCE(MAX(${constructionDraws.drawNumber}), 0)` })
    .from(constructionDraws)
    .where(and(eq(constructionDraws.loanId, loanId), eq(constructionDraws.tenantId, tenantId)));
  return Number(rows[0]?.maxNum ?? 0) + 1;
}
