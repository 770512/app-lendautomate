import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "./db";
import {
  capitalCallResponses,
  capitalCalls,
  distributionAllocations,
  distributions,
  fundLoans,
  fundNavHistory,
  funds,
  investorSubscriptions,
  investors,
  loans,
} from "../../drizzle/schema";

// ─── FUNDS ───────────────────────────────────────────────────────────────────

export async function createFund(data: {
  tenantId: number;
  name: string;
  description?: string;
  fundType: "mortgage_fund" | "syndication" | "reit" | "private_credit";
  currency: "USD" | "CAD";
  jurisdiction: "US" | "CA";
  targetSize: string;
  managementFeeRate?: string;
  performanceFeeRate?: string;
  hurdleRate?: string;
  inceptionDate: Date;
  managedBy?: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(funds).values({
    ...data,
    status: "pending",
  });
  return result.insertId as number;
}

export async function getFundById(id: number, tenantId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const rows = await db.select().from(funds).where(and(eq(funds.id, id), eq(funds.tenantId, tenantId))).limit(1);
  return rows[0] ?? null;
}

export async function listFunds(params: { tenantId: number; status?: string } | number, status?: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const tenantId = typeof params === "object" ? params.tenantId : params;
  const effectiveStatus = typeof params === "object" ? params.status : status;
  const conditions = [eq(funds.tenantId, tenantId)];
  if (effectiveStatus) conditions.push(eq(funds.status, effectiveStatus as "active" | "closed" | "winding_down" | "pending"));
  return db.select().from(funds).where(and(...conditions)).orderBy(desc(funds.createdAt));
}

export async function updateFund(id: number, tenantId: number, data: Partial<{
  name: string;
  description: string;
  status: "active" | "closed" | "winding_down" | "pending";
  targetSize: string;
  managementFeeRate: string;
  performanceFeeRate: string;
  hurdleRate: string;
  closingDate: Date;
  managedBy: number;
  navPerUnit: string;
  totalUnits: string;
  totalNav: string;
  committedCapital: string;
  calledCapital: string;
}>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(funds).set(data).where(and(eq(funds.id, id), eq(funds.tenantId, tenantId)));
  const rows = await db.select().from(funds).where(and(eq(funds.id, id), eq(funds.tenantId, tenantId))).limit(1);
  return rows[0] ?? null;
}

// ─── FUND LOANS ──────────────────────────────────────────────────────────────

export async function addLoanToFund(data: {
  fundId: number;
  loanId: number;
  allocationPct: string;
  allocatedAmount: string;
  addedBy: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(fundLoans).values({ ...data, status: "active" });
  return result.insertId as number;
}

export async function getFundLoans(fundId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db
    .select({
      id: fundLoans.id,
      fundId: fundLoans.fundId,
      loanId: fundLoans.loanId,
      allocationPct: fundLoans.allocationPct,
      allocatedAmount: fundLoans.allocatedAmount,
      status: fundLoans.status,
      addedAt: fundLoans.addedAt,
      loanNumber: loans.loanNumber,
      borrowerFirstName: loans.borrowerFirstName,
      borrowerLastName: loans.borrowerLastName,
      currentPrincipal: loans.currentPrincipal,
      loanStatus: loans.status,
    })
    .from(fundLoans)
    .leftJoin(loans, eq(fundLoans.loanId, loans.id))
    .where(and(eq(fundLoans.fundId, fundId), eq(fundLoans.status, "active")));
}

// ─── INVESTORS ───────────────────────────────────────────────────────────────

export async function createInvestor(data: {
  tenantId: number;
  name: string;
  email: string;
  phone?: string;
  investorType: "individual" | "joint" | "corporate" | "trust" | "ira" | "pension";
  taxCountry: "US" | "CA" | "other";
  taxId?: string;
  withholdingRate?: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankRoutingNumber?: string;
  address?: string;
  notes?: string;
  createdBy: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(investors).values({ ...data, status: "active" });
  return result.insertId as number;
}

export async function getInvestorById(id: number, tenantId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const rows = await db.select().from(investors).where(and(eq(investors.id, id), eq(investors.tenantId, tenantId))).limit(1);
  return rows[0] ?? null;
}

export async function listInvestors(params: { tenantId: number; status?: string; kycStatus?: string } | number, filters?: { status?: string; kycStatus?: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const tenantId = typeof params === "object" ? params.tenantId : params;
  const effectiveFilters = typeof params === "object" ? params : filters;
  const conditions = [eq(investors.tenantId, tenantId)];
  if (effectiveFilters?.status) conditions.push(eq(investors.status, effectiveFilters.status as "active" | "inactive" | "suspended"));
  if (effectiveFilters?.kycStatus) conditions.push(eq(investors.kycStatus, effectiveFilters.kycStatus as "pending" | "approved" | "rejected" | "expired"));
  return db.select().from(investors).where(and(...conditions)).orderBy(desc(investors.createdAt));
}

export async function updateInvestor(id: number, tenantId: number, data: Partial<{
  name: string;
  email: string;
  phone: string;
  accreditedStatus: "accredited" | "non_accredited" | "pending_review" | "expired";
  kycStatus: "pending" | "approved" | "rejected" | "expired";
  kycApprovedAt: Date;
  kycExpiresAt: Date;
  taxId: string;
  withholdingRate: string;
  bankName: string;
  bankAccountNumber: string;
  bankRoutingNumber: string;
  address: string;
  notes: string;
  status: "active" | "inactive" | "suspended";
}>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(investors).set(data).where(and(eq(investors.id, id), eq(investors.tenantId, tenantId)));
}

// ─── SUBSCRIPTIONS ───────────────────────────────────────────────────────────

export async function createSubscription(data: {
  investorId: number;
  fundId: number;
  committedAmount: string;
  subscriptionDate: Date;
  dripEnabled?: boolean;
  preferredReturnRate?: string;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(investorSubscriptions).values({ ...data, status: "pending" });
  return result.insertId as number;
}

export async function getSubscriptionById(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const rows = await db.select().from(investorSubscriptions).where(eq(investorSubscriptions.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function listSubscriptionsByFund(fundId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db
    .select({
      id: investorSubscriptions.id,
      investorId: investorSubscriptions.investorId,
      fundId: investorSubscriptions.fundId,
      committedAmount: investorSubscriptions.committedAmount,
      fundedAmount: investorSubscriptions.fundedAmount,
      unitsOwned: investorSubscriptions.unitsOwned,
      ownershipPct: investorSubscriptions.ownershipPct,
      status: investorSubscriptions.status,
      subscriptionDate: investorSubscriptions.subscriptionDate,
      fundedDate: investorSubscriptions.fundedDate,
      dripEnabled: investorSubscriptions.dripEnabled,
      investorName: investors.name,
      investorEmail: investors.email,
    })
    .from(investorSubscriptions)
    .leftJoin(investors, eq(investorSubscriptions.investorId, investors.id))
    .where(eq(investorSubscriptions.fundId, fundId))
    .orderBy(desc(investorSubscriptions.subscriptionDate));
}

export async function updateSubscription(id: number, data: Partial<{
  status: "pending" | "active" | "redeemed" | "cancelled";
  fundedAmount: string;
  unitsOwned: string;
  ownershipPct: string;
  fundedDate: Date;
  redemptionDate: Date;
  dripEnabled: boolean;
}>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(investorSubscriptions).set(data).where(eq(investorSubscriptions.id, id));
}

// ─── CAPITAL CALLS ───────────────────────────────────────────────────────────

export async function createCapitalCall(data: {
  fundId: number;
  callNumber: number;
  totalAmount: string;
  dueDate: Date;
  notes?: string;
  issuedBy: number;
  callDate?: Date;
  amountCalled?: string;
  description?: string;
  tenantId?: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(capitalCalls).values({ ...data, status: "draft" });
  return result.insertId as number;
}

export async function getCapitalCallById(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const rows = await db.select().from(capitalCalls).where(eq(capitalCalls.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function listCapitalCallsByFund(fundId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.select().from(capitalCalls).where(eq(capitalCalls.fundId, fundId)).orderBy(desc(capitalCalls.createdAt));
}

export async function issueCapitalCall(id: number, issuedBy: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(capitalCalls).set({ status: "issued", issuedAt: new Date(), issuedBy }).where(eq(capitalCalls.id, id));
}

export async function createCapitalCallResponses(callId: number, subscriptions: Array<{
  investorId: number;
  subscriptionId: number;
  amountDue: string;
}>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  if (subscriptions.length === 0) return;
  await db.insert(capitalCallResponses).values(
    subscriptions.map((s) => ({ capitalCallId: callId, ...s, status: "pending" as const }))
  );
}

export async function recordCapitalCallPayment(responseId: number, amountPaid: string, paymentReference?: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const rows = await db.select().from(capitalCallResponses).where(eq(capitalCallResponses.id, responseId)).limit(1);
  const response = rows[0];
  if (!response) throw new Error("Capital call response not found");
  const totalPaid = parseFloat(response.amountPaid) + parseFloat(amountPaid);
  const amountDue = parseFloat(response.amountDue);
  const newStatus = totalPaid >= amountDue ? "paid" : "partial";
  await db.update(capitalCallResponses).set({
    amountPaid: totalPaid.toFixed(2),
    paidDate: newStatus === "paid" ? new Date() : undefined,
    status: newStatus,
    paymentReference,
  }).where(eq(capitalCallResponses.id, responseId));
  return { totalPaid, amountDue, status: newStatus };
}

export async function getCapitalCallResponses(capitalCallId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db
    .select({
      id: capitalCallResponses.id,
      capitalCallId: capitalCallResponses.capitalCallId,
      investorId: capitalCallResponses.investorId,
      subscriptionId: capitalCallResponses.subscriptionId,
      amountDue: capitalCallResponses.amountDue,
      amountPaid: capitalCallResponses.amountPaid,
      paidDate: capitalCallResponses.paidDate,
      status: capitalCallResponses.status,
      paymentReference: capitalCallResponses.paymentReference,
      investorName: investors.name,
      investorEmail: investors.email,
    })
    .from(capitalCallResponses)
    .leftJoin(investors, eq(capitalCallResponses.investorId, investors.id))
    .where(eq(capitalCallResponses.capitalCallId, capitalCallId));
}

// ─── DISTRIBUTIONS ───────────────────────────────────────────────────────────

export async function createDistribution(data: {
  fundId: number;
  distributionType: "interest" | "principal_return" | "capital_gain" | "return_of_capital" | "special";
  periodStart: Date;
  periodEnd: Date;
  totalAmount: string;
  declaredDate: Date;
  notes?: string;
  createdBy: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(distributions).values({ ...data, status: "draft" });
  return result.insertId as number;
}

export async function getDistributionById(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const rows = await db.select().from(distributions).where(eq(distributions.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function listDistributionsByFund(fundId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.select().from(distributions).where(eq(distributions.fundId, fundId)).orderBy(desc(distributions.declaredDate));
}

export async function updateDistribution(id: number, data: Partial<{
  status: "draft" | "calculated" | "approved" | "processing" | "paid" | "cancelled";
  totalDripAmount: string;
  totalCashAmount: string;
  approvedBy: number;
  approvedAt: Date;
  paymentDate: Date;
}>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(distributions).set(data).where(eq(distributions.id, id));
}

export async function createDistributionAllocations(distId: number, allocations: Array<{
  investorId: number;
  subscriptionId: number;
  ownershipPct: string;
  grossAmount: string;
  taxWithheld: string;
  netAmount: string;
  dripUnits: string;
  dripAmount: string;
  cashAmount: string;
  paymentMethod: "ach" | "wire" | "check" | "drip";
}>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  if (allocations.length === 0) return;
  await db.insert(distributionAllocations).values(
    allocations.map((a) => ({ distributionId: distId, ...a, status: "pending" as const }))
  );
}

export async function getDistributionAllocations(distributionId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db
    .select({
      id: distributionAllocations.id,
      distributionId: distributionAllocations.distributionId,
      investorId: distributionAllocations.investorId,
      subscriptionId: distributionAllocations.subscriptionId,
      ownershipPct: distributionAllocations.ownershipPct,
      grossAmount: distributionAllocations.grossAmount,
      taxWithheld: distributionAllocations.taxWithheld,
      netAmount: distributionAllocations.netAmount,
      dripUnits: distributionAllocations.dripUnits,
      dripAmount: distributionAllocations.dripAmount,
      cashAmount: distributionAllocations.cashAmount,
      paymentMethod: distributionAllocations.paymentMethod,
      status: distributionAllocations.status,
      paidDate: distributionAllocations.paidDate,
      investorName: investors.name,
      investorEmail: investors.email,
    })
    .from(distributionAllocations)
    .leftJoin(investors, eq(distributionAllocations.investorId, investors.id))
    .where(eq(distributionAllocations.distributionId, distributionId));
}

export async function markAllocationPaid(id: number, paymentReference?: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(distributionAllocations).set({ status: "paid", paidDate: new Date(), paymentReference }).where(eq(distributionAllocations.id, id));
}

// ─── NAV ENGINE ──────────────────────────────────────────────────────────────

export async function calculateAndSaveNav(fundId: number, calculatedBy: number, notes?: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // Get fund
  const fundRows = await db.select().from(funds).where(eq(funds.id, fundId)).limit(1);
  const fund = fundRows[0];
  if (!fund) throw new Error("Fund not found");

  // Get active loans in fund
  const activeLoans = await db
    .select({ currentPrincipal: loans.currentPrincipal, accruedInterest: loans.accruedInterest })
    .from(fundLoans)
    .leftJoin(loans, eq(fundLoans.loanId, loans.id))
    .where(and(eq(fundLoans.fundId, fundId), eq(fundLoans.status, "active")));

    const totalLoanBalance = activeLoans.reduce((sum, l) => sum + parseFloat(l.currentPrincipal ?? "0"), 0);
  const accruedInterest = activeLoans.reduce((sum, l) => sum + parseFloat(l.accruedInterest ?? "0"), 0);
  const totalLoans = activeLoans.length;

  // NAV = called capital + accrued interest - outstanding fees (simplified)
  const calledCapital = parseFloat(fund.calledCapital);
  const totalNav = calledCapital + accruedInterest;
  const totalUnits = parseFloat(fund.totalUnits);
  const navPerUnit = totalUnits > 0 ? totalNav / totalUnits : 1.0;

  // Save NAV snapshot
  await db.insert(fundNavHistory).values({
    fundId,
    navPerUnit: navPerUnit.toFixed(6),
    totalNav: totalNav.toFixed(2),
    totalUnits: totalUnits.toFixed(6),
    totalLoans,
    totalLoanBalance: totalLoanBalance.toFixed(2),
    accruedInterest: accruedInterest.toFixed(2),
    outstandingFees: "0.00",
    calculatedBy,
    notes,
  });

  // Update fund record
  await db.update(funds).set({
    navPerUnit: navPerUnit.toFixed(6),
    totalNav: totalNav.toFixed(2),
  }).where(eq(funds.id, fundId));

  return { navPerUnit, totalNav, totalUnits, totalLoans, totalLoanBalance, accruedInterest };
}

export async function getNavHistory(fundId: number, limit = 12) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.select().from(fundNavHistory).where(eq(fundNavHistory.fundId, fundId)).orderBy(desc(fundNavHistory.calculatedAt)).limit(limit);
}

// ─── DISTRIBUTION ENGINE ─────────────────────────────────────────────────────

export interface DistributionAllocationInput {
  investorId: number;
  subscriptionId: number;
  ownershipPct: number;
  grossAmount: number;
  withholdingRate: number;
  dripEnabled: boolean;
  navPerUnit: number;
}

export function calculateDistributionAllocations(
  totalAmount: number,
  navPerUnit: number,
  subscriptions: DistributionAllocationInput[]
): Array<{
  investorId: number;
  subscriptionId: number;
  ownershipPct: string;
  grossAmount: string;
  taxWithheld: string;
  netAmount: string;
  dripUnits: string;
  dripAmount: string;
  cashAmount: string;
  paymentMethod: "ach" | "drip";
}> {
  return subscriptions.map((sub) => {
    const gross = totalAmount * sub.ownershipPct;
    const taxWithheld = gross * sub.withholdingRate;
    const net = gross - taxWithheld;
    const dripAmount = sub.dripEnabled ? net : 0;
    const cashAmount = net - dripAmount;
    const dripUnits = navPerUnit > 0 ? dripAmount / navPerUnit : 0;
    return {
      investorId: sub.investorId,
      subscriptionId: sub.subscriptionId,
      ownershipPct: sub.ownershipPct.toFixed(6),
      grossAmount: gross.toFixed(2),
      taxWithheld: taxWithheld.toFixed(2),
      netAmount: net.toFixed(2),
      dripUnits: dripUnits.toFixed(6),
      dripAmount: dripAmount.toFixed(2),
      cashAmount: cashAmount.toFixed(2),
      paymentMethod: sub.dripEnabled ? "drip" : "ach",
    };
  });
}

// ─── FUND STATS ──────────────────────────────────────────────────────────────

export async function getFundStats(tenantId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const allFunds = await db.select().from(funds).where(eq(funds.tenantId, tenantId));
  const totalFunds = allFunds.length;
  const activeFunds = allFunds.filter((f) => f.status === "active").length;
  const totalAUM = allFunds.reduce((sum, f) => sum + parseFloat(f.totalNav ?? "0"), 0);
  const totalCommitted = allFunds.reduce((sum, f) => sum + parseFloat(f.committedCapital ?? "0"), 0);
  const allInvestors = await db.select({ id: investors.id }).from(investors).where(eq(investors.tenantId, tenantId));
  return { totalFunds, activeFunds, totalAUM, totalCommitted, totalInvestors: allInvestors.length };
}

export async function getNextCapitalCallNumber(fundId: number): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const rows = await db
    .select({ maxNum: sql<number>`MAX(callNumber)` })
    .from(capitalCalls)
    .where(eq(capitalCalls.fundId, fundId));
  return (rows[0]?.maxNum ?? 0) + 1;
}

export async function getInvestorPortalData(investorId: number, tenantId: number) {
  const db = await getDb();
  const investor = await getInvestorById(investorId, tenantId);
  if (!investor || !db) return null;
  const subs = await db
    .select()
    .from(investorSubscriptions)
    .leftJoin(funds, eq(investorSubscriptions.fundId, funds.id))
    .where(eq(investorSubscriptions.investorId, investorId));
  const allocs = await db
    .select()
    .from(distributionAllocations)
    .leftJoin(distributions, eq(distributionAllocations.distributionId, distributions.id))
    .where(eq(distributionAllocations.investorId, investorId));
  // Capital call responses for this investor
  const capitalCallRows = await db
    .select()
    .from(capitalCallResponses)
    .leftJoin(capitalCalls, eq(capitalCallResponses.capitalCallId, capitalCalls.id))
    .where(eq(capitalCallResponses.investorId, investorId))
    .orderBy(desc(capitalCalls.dueDate));
  // NAV history for each fund this investor is subscribed to (last 24 data points)
  const fundIds = Array.from(new Set(subs.map(r => r.investor_subscriptions.fundId)));
  const navHistoryByFund: Record<number, Array<{ calculatedAt: Date; navPerUnit: string; totalNav: string }>> = {};
  for (const fid of fundIds) {
    const rows = await db
      .select({ calculatedAt: fundNavHistory.calculatedAt, navPerUnit: fundNavHistory.navPerUnit, totalNav: fundNavHistory.totalNav })
      .from(fundNavHistory)
      .where(eq(fundNavHistory.fundId, fid))
      .orderBy(desc(fundNavHistory.calculatedAt))
      .limit(24);
    navHistoryByFund[fid] = rows;
  }
  const totalCommitted = subs.reduce((s, r) => s + parseFloat(r.investor_subscriptions.committedAmount ?? "0"), 0);
  const totalFunded = subs.reduce((s, r) => s + parseFloat(r.investor_subscriptions.fundedAmount ?? "0"), 0);
  const totalDistributed = allocs.reduce((s, r) => s + parseFloat(r.distribution_allocations.grossAmount ?? "0"), 0);
  const totalUnits = subs.reduce((s, r) => s + parseFloat(r.investor_subscriptions.unitsOwned ?? "0"), 0);
  const pendingCapitalCalls = capitalCallRows
    .filter(r => r.capital_call_responses.status !== "paid" && r.capital_call_responses.status !== "waived")
    .reduce((s, r) => s + parseFloat(r.capital_call_responses.amountDue ?? "0"), 0);
  return {
    investor,
    subscriptions: subs.map(r => ({ ...r.investor_subscriptions, fund: r.funds })),
    distributions: allocs.map(r => ({ ...r.distribution_allocations, distribution: r.distributions })),
    capitalCalls: capitalCallRows.map(r => ({ ...r.capital_call_responses, call: r.capital_calls })),
    navHistoryByFund,
    summary: { totalCommitted, totalFunded, totalDistributed, totalUnits, pendingCapitalCalls },
  };
}

// ─── BULK CAPITAL CALL ACTIONS ──────────────────────────────────────────────
export async function bulkMarkCapitalCallPaid(
  capitalCallId: number,
  paymentReference?: string,
): Promise<{ updated: number; alreadyPaid: number }> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // Fetch all unpaid/partial responses for this capital call
  const responses = await db
    .select()
    .from(capitalCallResponses)
    .where(
      and(
        eq(capitalCallResponses.capitalCallId, capitalCallId),
        sql`${capitalCallResponses.status} IN ('pending', 'partial')`,
      )
    );

  const alreadyPaid = (await db
    .select()
    .from(capitalCallResponses)
    .where(
      and(
        eq(capitalCallResponses.capitalCallId, capitalCallId),
        eq(capitalCallResponses.status, "paid"),
      )
    )).length;

  if (responses.length === 0) {
    return { updated: 0, alreadyPaid };
  }

  const now = new Date();
  let updated = 0;

  for (const response of responses) {
    const amountDue = parseFloat(response.amountDue);
    await db.update(capitalCallResponses).set({
      amountPaid: amountDue.toFixed(2),
      paidDate: now,
      status: "paid",
      paymentReference: paymentReference ?? null,
    }).where(eq(capitalCallResponses.id, response.id));
    updated++;
  }

  // Update the capital call status to fully_funded
  await db
    .update(capitalCalls)
    .set({ status: "fully_funded" })
    .where(eq(capitalCalls.id, capitalCallId));

  return { updated, alreadyPaid };
}

// ─── LATEST CAPITAL CALL PROGRESS (for fund list) ───────────────────────────
export async function getLatestCapitalCallProgressByTenant(tenantId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const rows = await db
    .select({
      fundId: capitalCalls.fundId,
      callId: capitalCalls.id,
      callNumber: capitalCalls.callNumber,
      totalAmount: capitalCalls.totalAmount,
      amountPaid: capitalCalls.amountPaid,
      status: capitalCalls.status,
      dueDate: capitalCalls.dueDate,
    })
    .from(capitalCalls)
    .where(
      and(
        eq(capitalCalls.tenantId, tenantId),
        sql`${capitalCalls.status} IN ('issued', 'partially_funded', 'fully_funded')`,
      )
    )
    .orderBy(desc(capitalCalls.createdAt));

  // Keep only the latest call per fund
  const latestByFund = new Map<number, typeof rows[0]>();
  for (const row of rows) {
    if (!latestByFund.has(row.fundId)) latestByFund.set(row.fundId, row);
  }
  return Array.from(latestByFund.values()).map((r) => ({
    fundId: r.fundId,
    callId: r.callId,
    callNumber: r.callNumber,
    totalAmount: parseFloat(r.totalAmount ?? "0"),
    amountPaid: parseFloat(r.amountPaid ?? "0"),
    status: r.status,
    dueDate: r.dueDate,
    pct: parseFloat(r.totalAmount ?? "0") > 0
      ? Math.min(100, Math.round((parseFloat(r.amountPaid ?? "0") / parseFloat(r.totalAmount ?? "0")) * 100))
      : 0,
  }));
}

// ─── UPCOMING CAPITAL CALLS (due within N days) ───────────────────────────
export async function getUpcomingCapitalCalls(tenantId: number, daysAhead = 14) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const now = new Date();
  const cutoff = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000);
  const rows = await db
    .select({
      id: capitalCalls.id,
      fundId: capitalCalls.fundId,
      fundName: funds.name,
      callNumber: capitalCalls.callNumber,
      totalAmount: capitalCalls.totalAmount,
      amountPaid: capitalCalls.amountPaid,
      status: capitalCalls.status,
      dueDate: capitalCalls.dueDate,
      description: capitalCalls.description,
    })
    .from(capitalCalls)
    .leftJoin(funds, eq(capitalCalls.fundId, funds.id))
    .where(
      and(
        eq(capitalCalls.tenantId, tenantId),
        sql`${capitalCalls.status} IN ('issued', 'partially_funded')`,
        sql`${capitalCalls.dueDate} >= ${now.toISOString().slice(0, 10)}`,
        sql`${capitalCalls.dueDate} <= ${cutoff.toISOString().slice(0, 10)}`,
      )
    )
    .orderBy(capitalCalls.dueDate);

  return rows.map((r) => {
    const total = parseFloat(r.totalAmount ?? "0");
    const paid = parseFloat(r.amountPaid ?? "0");
    const remaining = Math.max(0, total - paid);
    const daysUntilDue = Math.ceil((new Date(r.dueDate).getTime() - now.getTime()) / 86_400_000);
    return {
      id: r.id,
      fundId: r.fundId,
      fundName: r.fundName ?? "Unknown Fund",
      callNumber: r.callNumber,
      totalAmount: total,
      amountPaid: paid,
      remaining,
      pct: total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0,
      status: r.status,
      dueDate: r.dueDate,
      daysUntilDue,
      description: r.description,
    };
  });
}

// ─── ALIASES (for test compatibility) ────────────────────────────────────────
export async function listSubscriptions(params: { fundId: number }) {
  return listSubscriptionsByFund(params.fundId);
}
export async function listCapitalCalls(params: { fundId: number }) {
  return listCapitalCallsByFund(params.fundId);
}
export async function listDistributions(params: { fundId: number }) {
  return listDistributionsByFund(params.fundId);
}
export async function updateCapitalCall(id: number, data: Partial<{
  status: "draft" | "issued" | "partially_funded" | "fully_funded" | "cancelled";
  amountPaid: string;
  notes: string;
}>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(capitalCalls).set(data).where(eq(capitalCalls.id, id));
  const rows = await db.select().from(capitalCalls).where(eq(capitalCalls.id, id)).limit(1);
  return rows[0] ?? null;
}
