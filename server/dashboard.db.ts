import { desc, eq, and, gte } from "drizzle-orm";
import { getDb } from "./db";
import {
  paymentTransactions,
  loans,
  dealTimeline,
  deals,
  capitalCalls,
  funds,
} from "../../drizzle/schema";

// ─── ACTIVITY TYPES ──────────────────────────────────────────────────────────
export type ActivityEvent = {
  id: string;           // unique key: "payment-123", "deal-456", "capital-789"
  type: "payment" | "deal_stage" | "capital_call" | "loan_activated";
  title: string;
  description: string;
  entityId: number;
  entityLabel: string;  // loan number, deal number, fund name
  amount?: number;
  createdAt: Date;
};

// ─── RECENT ACTIVITY ─────────────────────────────────────────────────────────
export async function getRecentActivity(tenantId: number, limit = 15): Promise<ActivityEvent[]> {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000); // last 90 days

  // 1. Recent payments (join loans to get loanNumber + borrower name)
  const payments = await db
    .select({
      id: paymentTransactions.id,
      amount: paymentTransactions.amount,
      transactionType: paymentTransactions.transactionType,
      paymentDate: paymentTransactions.paymentDate,
      createdAt: paymentTransactions.createdAt,
      loanId: paymentTransactions.loanId,
      loanNumber: loans.loanNumber,
      borrowerFirstName: loans.borrowerFirstName,
      borrowerLastName: loans.borrowerLastName,
    })
    .from(paymentTransactions)
    .innerJoin(loans, eq(paymentTransactions.loanId, loans.id))
    .where(
      and(
        eq(paymentTransactions.tenantId, tenantId),
        gte(paymentTransactions.createdAt, since),
        eq(paymentTransactions.status, "posted"),
      )
    )
    .orderBy(desc(paymentTransactions.createdAt))
    .limit(limit);

  // 2. Recent deal stage changes (only stage_change events)
  const stageChanges = await db
    .select({
      id: dealTimeline.id,
      title: dealTimeline.title,
      description: dealTimeline.description,
      createdAt: dealTimeline.createdAt,
      dealId: dealTimeline.dealId,
      loanNumber: deals.loanNumber,
      borrowerFirstName: deals.borrowerFirstName,
      borrowerLastName: deals.borrowerLastName,
    })
    .from(dealTimeline)
    .innerJoin(deals, eq(dealTimeline.dealId, deals.id))
    .where(
      and(
        eq(dealTimeline.tenantId, tenantId),
        gte(dealTimeline.createdAt, since),
        eq(dealTimeline.eventType, "stage_change"),
      )
    )
    .orderBy(desc(dealTimeline.createdAt))
    .limit(limit);

  // 3. Recent capital calls issued (join funds for name)
  const calls = await db
    .select({
      id: capitalCalls.id,
      totalAmount: capitalCalls.totalAmount,
      status: capitalCalls.status,
      callNumber: capitalCalls.callNumber,
      createdAt: capitalCalls.createdAt,
      fundId: capitalCalls.fundId,
      fundName: funds.name,
    })
    .from(capitalCalls)
    .innerJoin(funds, eq(capitalCalls.fundId, funds.id))
    .where(
      and(
        eq(funds.tenantId, tenantId),
        gte(capitalCalls.createdAt, since),
      )
    )
    .orderBy(desc(capitalCalls.createdAt))
    .limit(limit);

  // Combine and normalise into ActivityEvent
  const events: ActivityEvent[] = [];

  for (const p of payments) {
    const typeLabel = p.transactionType === "payoff" ? "Payoff received"
      : p.transactionType === "nsf_return" ? "NSF return"
      : p.transactionType === "reversal" ? "Payment reversed"
      : "Payment posted";
    events.push({
      id: `payment-${p.id}`,
      type: "payment",
      title: typeLabel,
      description: `${p.borrowerFirstName} ${p.borrowerLastName} — ${p.loanNumber}`,
      entityId: p.loanId,
      entityLabel: p.loanNumber,
      amount: parseFloat(p.amount),
      createdAt: p.createdAt,
    });
  }

  for (const s of stageChanges) {
    events.push({
      id: `deal-${s.id}`,
      type: "deal_stage",
      title: s.title,
      description: `${s.borrowerFirstName} ${s.borrowerLastName} — ${s.loanNumber}`,
      entityId: s.dealId,
      entityLabel: s.loanNumber,
      createdAt: s.createdAt,
    });
  }

  for (const c of calls) {
    events.push({
      id: `capital-${c.id}`,
      type: "capital_call",
      title: `Capital Call #${c.callNumber} ${c.status === "issued" ? "issued" : "created"}`,
      description: c.fundName,
      entityId: c.fundId,
      entityLabel: c.fundName,
      amount: parseFloat(c.totalAmount),
      createdAt: c.createdAt,
    });
  }

  // Sort all events by createdAt desc and return top `limit`
  events.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return events.slice(0, limit);
}
