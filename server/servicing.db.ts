import { and, asc, desc, eq, gte, lte, sql } from "drizzle-orm";
import { getDb } from "./db";
import {
  InsertLoan,
  InsertLoanFee,
  InsertLoanSchedule,
  InsertPaymentLedger,
  InsertPaymentTransaction,
  delinquencyNotices,
  loanFees,
  loanSchedule,
  loans,
  paymentLedger,
  paymentTransactions,
} from "../drizzle/schema";

// ─────────────────────────────────────────────
// LOANS
// ─────────────────────────────────────────────

export async function createLoan(data: InsertLoan) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const [result] = await db.insert(loans).values(data);
  return result.insertId as number;
}

export async function getLoanById(id: number, tenantId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const rows = await db.select().from(loans)
    .where(and(eq(loans.id, id), eq(loans.tenantId, tenantId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function getLoanByDealId(dealId: number, tenantId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const rows = await db.select().from(loans)
    .where(and(eq(loans.dealId, dealId), eq(loans.tenantId, tenantId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function listLoans(tenantId: number, opts: {
  status?: string;
  assignedSV?: number;
  limit?: number;
  offset?: number;
  maturingSoon?: boolean;
  maturingSoonDays?: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  const conditions = [eq(loans.tenantId, tenantId)];
  if (opts.status) conditions.push(eq(loans.status, opts.status as typeof loans.status._.data));
  if (opts.assignedSV) conditions.push(eq(loans.assignedSV, opts.assignedSV));
  if (opts.maturingSoon) {
    const days = opts.maturingSoonDays ?? 30;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() + days);
    const now = new Date();
    conditions.push(sql`${loans.maturityDate} <= ${cutoff}`);
    conditions.push(sql`${loans.maturityDate} >= ${now}`);
    conditions.push(sql`${loans.status} NOT IN ('paid_off', 'charged_off')`);
  }

  const rows = await db.select({
    id: loans.id,
    tenantId: loans.tenantId,
    dealId: loans.dealId,
    loanNumber: loans.loanNumber,
    status: loans.status,
    productType: loans.productType,
    borrowerFirstName: loans.borrowerFirstName,
    borrowerLastName: loans.borrowerLastName,
    borrowerEmail: loans.borrowerEmail,
    borrowerPhone: loans.borrowerPhone,
    currentPrincipal: loans.currentPrincipal,
    originalPrincipal: loans.originalPrincipal,
    interestRate: loans.interestRate,
    maturityDate: loans.maturityDate,
    fundedDate: loans.fundedDate,
    nextPaymentDate: loans.nextPaymentDate,
    daysDelinquent: loans.daysDelinquent,
    accruedInterest: loans.accruedInterest,
    propertyState: loans.propertyState,
    propertyAddress: loans.propertyAddress,
    propertyCity: loans.propertyCity,
    propertyZip: loans.propertyZip,
    ltv: loans.ltv,
    assignedSV: loans.assignedSV,
    createdAt: loans.createdAt,
    updatedAt: loans.updatedAt,
    lastNoticeSentAt: sql<string | null>`(SELECT MAX(dn.sentAt) FROM delinquency_notices dn WHERE dn.loanId = ${loans.id} AND dn.tenantId = ${loans.tenantId})`,
  }).from(loans)
    .where(and(...conditions))
    .orderBy(desc(loans.createdAt))
    .limit(opts.limit ?? 50)
    .offset(opts.offset ?? 0);

  const [countRow] = await db.select({ count: sql<number>`count(*)` }).from(loans)
    .where(and(...conditions));

  return { loans: rows, total: Number(countRow?.count ?? 0) };
}

export async function updateLoan(id: number, tenantId: number, data: Partial<InsertLoan>) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(loans).set(data).where(and(eq(loans.id, id), eq(loans.tenantId, tenantId)));
}

// ─── DELINQUENCY DRILL-DOWN ──────────────────────────────────────────────────
export async function getDelinquentScheduleItems(tenantId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const today = new Date();
  const rows = await db
    .select({
      scheduleId: loanSchedule.id,
      loanId: loanSchedule.loanId,
      periodNumber: loanSchedule.periodNumber,
      dueDate: loanSchedule.dueDate,
      totalDue: loanSchedule.totalDue,
      principalDue: loanSchedule.principalDue,
      interestDue: loanSchedule.interestDue,
      paidAmount: loanSchedule.paidAmount,
      status: loanSchedule.status,
      lateFeeAssessed: loanSchedule.lateFeeAssessed,
      loanNumber: loans.loanNumber,
      borrowerFirstName: loans.borrowerFirstName,
      borrowerLastName: loans.borrowerLastName,
      borrowerEmail: loans.borrowerEmail,
      borrowerPhone: loans.borrowerPhone,
      loanStatus: loans.status,
      daysDelinquent: loans.daysDelinquent,
      currentPrincipal: loans.currentPrincipal,
      lastNoticeSentAt: sql<string | null>`(SELECT MAX(dn.sentAt) FROM delinquency_notices dn WHERE dn.loanId = ${loanSchedule.loanId} AND dn.tenantId = ${loanSchedule.tenantId})`,
    })
    .from(loanSchedule)
    .innerJoin(loans, eq(loanSchedule.loanId, loans.id))
    .where(
      and(
        eq(loanSchedule.tenantId, tenantId),
        sql`${loanSchedule.status} IN ('late', 'missed')`,
      )
    )
    .orderBy(asc(loanSchedule.dueDate));

  return rows.map((r) => ({
    ...r,
    daysPastDue: Math.max(0, Math.floor((today.getTime() - new Date(r.dueDate).getTime()) / 86_400_000)),
    outstanding: Math.max(0, parseFloat(r.totalDue) - parseFloat(r.paidAmount ?? "0")),
  }));
}

export async function getLoanStatusBreakdown(tenantId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.select({
    status: loans.status,
    count: sql<number>`count(*)`,
    totalPrincipal: sql<number>`sum(currentPrincipal)`,
  }).from(loans)
    .where(eq(loans.tenantId, tenantId))
    .groupBy(loans.status);
}

export async function getLoanStats(tenantId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  const [stats] = await db.select({
    totalLoans: sql<number>`count(*)`,
    activeLoans: sql<number>`sum(case when status = 'active' then 1 else 0 end)`,
    delinquentLoans: sql<number>`sum(case when status = 'delinquent' then 1 else 0 end)`,
    totalPortfolio: sql<number>`sum(currentPrincipal)`,
    totalAccruedInterest: sql<number>`sum(accruedInterest)`,
  }).from(loans).where(eq(loans.tenantId, tenantId));

  return stats;
}

// ─────────────────────────────────────────────
// LOAN SCHEDULE
// ─────────────────────────────────────────────

export async function bulkInsertSchedule(periods: InsertLoanSchedule[]) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  if (periods.length === 0) return;
  // Insert in batches of 100
  for (let i = 0; i < periods.length; i += 100) {
    await db.insert(loanSchedule).values(periods.slice(i, i + 100));
  }
}

export async function getScheduleByLoan(loanId: number, tenantId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.select().from(loanSchedule)
    .where(and(eq(loanSchedule.loanId, loanId), eq(loanSchedule.tenantId, tenantId)))
    .orderBy(asc(loanSchedule.periodNumber));
}

export async function getNextDueSchedulePeriod(loanId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const rows = await db.select().from(loanSchedule)
    .where(and(
      eq(loanSchedule.loanId, loanId),
      sql`${loanSchedule.status} IN ('upcoming', 'due', 'partial', 'late')`
    ))
    .orderBy(asc(loanSchedule.periodNumber))
    .limit(1);
  return rows[0] ?? null;
}

export async function updateSchedulePeriod(id: number, data: Partial<InsertLoanSchedule>) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(loanSchedule).set(data).where(eq(loanSchedule.id, id));
}

// ─────────────────────────────────────────────
// PAYMENT TRANSACTIONS
// ─────────────────────────────────────────────

export async function createTransaction(data: InsertPaymentTransaction) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const [result] = await db.insert(paymentTransactions).values(data);
  return result.insertId as number;
}

export async function getTransactionById(id: number, tenantId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const rows = await db.select().from(paymentTransactions)
    .where(and(eq(paymentTransactions.id, id), eq(paymentTransactions.tenantId, tenantId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function listTransactions(loanId: number, tenantId: number, opts: {
  limit?: number;
  offset?: number;
  fromDate?: Date;
  toDate?: Date;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  const conditions = [
    eq(paymentTransactions.loanId, loanId),
    eq(paymentTransactions.tenantId, tenantId),
  ];
  if (opts.fromDate) conditions.push(gte(paymentTransactions.paymentDate, opts.fromDate));
  if (opts.toDate) conditions.push(lte(paymentTransactions.paymentDate, opts.toDate));

  const rows = await db.select().from(paymentTransactions)
    .where(and(...conditions))
    .orderBy(desc(paymentTransactions.paymentDate))
    .limit(opts.limit ?? 50)
    .offset(opts.offset ?? 0);

  const [countRow] = await db.select({ count: sql<number>`count(*)` })
    .from(paymentTransactions).where(and(...conditions));

  return { transactions: rows, total: Number(countRow?.count ?? 0) };
}

export async function updateTransaction(id: number, tenantId: number, data: Partial<InsertPaymentTransaction>) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(paymentTransactions).set(data)
    .where(and(eq(paymentTransactions.id, id), eq(paymentTransactions.tenantId, tenantId)));
}

// ─────────────────────────────────────────────
// PAYMENT LEDGER
// ─────────────────────────────────────────────

export async function createLedgerEntry(data: InsertPaymentLedger) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const [result] = await db.insert(paymentLedger).values(data);
  return result.insertId as number;
}

export async function getLedgerByLoan(loanId: number, tenantId: number, opts: {
  limit?: number;
  offset?: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  const conditions = [
    eq(paymentLedger.loanId, loanId),
    eq(paymentLedger.tenantId, tenantId),
  ];

  const rows = await db.select().from(paymentLedger)
    .where(and(...conditions))
    .orderBy(desc(paymentLedger.entryDate))
    .limit(opts.limit ?? 100)
    .offset(opts.offset ?? 0);

  const [countRow] = await db.select({ count: sql<number>`count(*)` })
    .from(paymentLedger).where(and(...conditions));

  return { entries: rows, total: Number(countRow?.count ?? 0) };
}

// ─────────────────────────────────────────────
// LOAN FEES
// ─────────────────────────────────────────────

export async function createLoanFee(data: InsertLoanFee) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const [result] = await db.insert(loanFees).values(data);
  return result.insertId as number;
}

export async function getLoanFeeById(id: number, tenantId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const rows = await db.select().from(loanFees)
    .where(and(eq(loanFees.id, id), eq(loanFees.tenantId, tenantId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function listLoanFees(loanId: number, tenantId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.select().from(loanFees)
    .where(and(eq(loanFees.loanId, loanId), eq(loanFees.tenantId, tenantId)))
    .orderBy(desc(loanFees.assessedDate));
}

export async function getOutstandingFeesTotal(loanId: number): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const [row] = await db.select({
    total: sql<number>`coalesce(sum(amount - coalesce(paidAmount, 0) - coalesce(waivedAmount, 0)), 0)`
  }).from(loanFees)
    .where(and(
      eq(loanFees.loanId, loanId),
      sql`${loanFees.status} IN ('outstanding', 'partial')`
    ));
  return Number(row?.total ?? 0);
}

export async function updateLoanFee(id: number, tenantId: number, data: Partial<InsertLoanFee>) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(loanFees).set(data)
    .where(and(eq(loanFees.id, id), eq(loanFees.tenantId, tenantId)));
}

// ─── MATURITY ALERTS ─────────────────────────────────────────────────────────
export async function getMaturityAlerts(tenantId: number, daysAhead = 30) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const now = new Date();
  const cutoff = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000);
  const rows = await db
    .select({
      id: loans.id,
      loanNumber: loans.loanNumber,
      borrowerFirstName: loans.borrowerFirstName,
      borrowerLastName: loans.borrowerLastName,
      currentPrincipal: loans.currentPrincipal,
      maturityDate: loans.maturityDate,
      status: loans.status,
      productType: loans.productType,
      interestRate: loans.interestRate,
    })
    .from(loans)
    .where(
      and(
        eq(loans.tenantId, tenantId),
        sql`${loans.status} IN ('active', 'delinquent')`,
        gte(loans.maturityDate, now),
        lte(loans.maturityDate, cutoff),
      )
    )
    .orderBy(asc(loans.maturityDate));

  return rows.map((r) => {
    const daysToMaturity = Math.ceil(
      (new Date(r.maturityDate).getTime() - now.getTime()) / 86_400_000
    );
    return {
      id: r.id,
      loanNumber: r.loanNumber,
      borrowerName: `${r.borrowerFirstName} ${r.borrowerLastName}`,
      currentPrincipal: parseFloat(r.currentPrincipal ?? "0"),
      maturityDate: r.maturityDate,
      daysToMaturity,
      status: r.status,
      productType: r.productType,
      interestRate: parseFloat(r.interestRate ?? "0"),
    };
  });
}

// ─── LOAN EXTENSION ──────────────────────────────────────────────────────────
export async function extendLoan(params: {
  loanId: number;
  tenantId: number;
  newMaturityDate: Date;
  reason: string;
  extensionMonths: number;
  performedBy: number;
  generateSchedulePeriods: import("../drizzle/schema").InsertLoanSchedule[];
}) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  const { loanId, tenantId, newMaturityDate, reason, extensionMonths, performedBy, generateSchedulePeriods } = params;

  // 1. Find the last paid/partial period number so we know where to start the new tail
  const [lastPaidRow] = await db
    .select({ maxPeriod: sql<number>`max(periodNumber)` })
    .from(loanSchedule)
    .where(
      and(
        eq(loanSchedule.loanId, loanId),
        eq(loanSchedule.tenantId, tenantId),
        sql`${loanSchedule.status} IN ('paid', 'partial')`
      )
    );
  const lastPaidPeriod = Number(lastPaidRow?.maxPeriod ?? 0);

  // 2. Delete all future unpaid periods (upcoming, due, late, missed) after the last paid period
  await db
    .delete(loanSchedule)
    .where(
      and(
        eq(loanSchedule.loanId, loanId),
        eq(loanSchedule.tenantId, tenantId),
        sql`${loanSchedule.status} IN ('upcoming', 'due', 'late', 'missed')`,
        sql`${loanSchedule.periodNumber} > ${lastPaidPeriod}`
      )
    );

  // 3. Insert regenerated schedule periods
  if (generateSchedulePeriods.length > 0) {
    for (let i = 0; i < generateSchedulePeriods.length; i += 100) {
      await db.insert(loanSchedule).values(generateSchedulePeriods.slice(i, i + 100));
    }
  }

  // 4. Update loan maturity date and term months
  await db.update(loans)
    .set({
      maturityDate: newMaturityDate,
      termMonths: sql`${loans.termMonths} + ${extensionMonths}`,
      updatedAt: new Date(),
    })
    .where(and(eq(loans.id, loanId), eq(loans.tenantId, tenantId)));

  // 5. Write audit ledger entry (adjustment type)
  const [loanRow] = await db
    .select({ currentPrincipal: loans.currentPrincipal })
    .from(loans)
    .where(and(eq(loans.id, loanId), eq(loans.tenantId, tenantId)))
    .limit(1);
  const balance = loanRow?.currentPrincipal ?? "0.00";

  await db.insert(paymentLedger).values({
    loanId,
    tenantId,
    entryType: "adjustment",
    debit: "0.00",
    credit: "0.00",
    runningBalance: balance,
    description: `Maturity extended by ${extensionMonths} month${extensionMonths !== 1 ? "s" : ""} to ${newMaturityDate.toISOString().split("T")[0]}. Reason: ${reason}. Performed by user #${performedBy}.`,
    entryDate: new Date(),
  });
}
