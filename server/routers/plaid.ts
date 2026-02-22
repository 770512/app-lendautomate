import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { getDb } from "../db";
import { plaidItems, plaidAccounts, plaidTransactions } from "../../drizzle/schema";
import { eq, and, desc, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import crypto from "crypto";

// ─── Helpers ────────────────────────────────────────────────────────────────
function getTenantId(ctx: any): number {
  return ctx.user?.tenantId ?? 1;
}

function encryptToken(token: string): string {
  // Derive exactly 32 bytes from JWT_SECRET using SHA-256 to satisfy AES-256 key length requirement
  const rawSecret = process.env.JWT_SECRET ?? "default-secret-key-for-plaid-token-encryption";
  const key = crypto.createHash("sha256").update(rawSecret, "utf8").digest();
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv.toString("hex"), tag.toString("hex"), encrypted.toString("hex")].join(":");
}

// ─── Simulation helpers ──────────────────────────────────────────────────────
const SIM_INSTITUTIONS = [
  { id: "ins_001", name: "Chase Bank" },
  { id: "ins_002", name: "Bank of America" },
  { id: "ins_003", name: "Wells Fargo" },
  { id: "ins_004", name: "Citibank" },
];

const SIM_ACCOUNTS = [
  { plaidAccountId: "acc_chk_001", name: "Checking", officialName: "Chase Total Checking", mask: "4321", type: "depository" as const, subtype: "checking", balanceCurrent: 1245600, balanceAvailable: 1198200, isoCurrencyCode: "USD" },
  { plaidAccountId: "acc_sav_001", name: "Savings", officialName: "Chase Savings", mask: "8765", type: "depository" as const, subtype: "savings", balanceCurrent: 4500000, balanceAvailable: 4500000, isoCurrencyCode: "USD" },
];

function generateSimTransactions(accountId: number, tenantId: number) {
  const merchants = [
    { name: "Direct Deposit - Employer", merchant: "ACME Corp", amount: -350000, category: "Income", channel: "ach" },
    { name: "Mortgage Payment", merchant: "Chase Mortgage", amount: 185000, category: "Loan Payments", channel: "ach" },
    { name: "Whole Foods Market", merchant: "Whole Foods", amount: 18750, category: "Groceries", channel: "in store" },
    { name: "Amazon.com", merchant: "Amazon", amount: 4299, category: "Shopping", channel: "online" },
    { name: "Shell Gas Station", merchant: "Shell", amount: 6200, category: "Gas Stations", channel: "in store" },
    { name: "Netflix", merchant: "Netflix", amount: 1599, category: "Entertainment", channel: "online" },
    { name: "AT&T Wireless", merchant: "AT&T", amount: 8500, category: "Phone", channel: "online" },
    { name: "Starbucks", merchant: "Starbucks", amount: 675, category: "Coffee Shop", channel: "in store" },
    { name: "Uber", merchant: "Uber", amount: 2340, category: "Taxi", channel: "online" },
    { name: "Target", merchant: "Target", amount: 12450, category: "Shopping", channel: "in store" },
  ];
  const today = new Date();
  return merchants.map((m, i) => {
    const date = new Date(today);
    date.setDate(today.getDate() - i * 3);
    return {
      plaidAccountId: accountId,
      tenantId,
      plaidTransactionId: `sim_txn_${accountId}_${i}`,
      name: m.name,
      merchantName: m.merchant,
      amountCents: m.amount,
      isoCurrencyCode: "USD",
      date: date.toISOString().split("T")[0],
      pending: i === 0,
      category: m.category,
      categoryId: `cat_${i}`,
      paymentChannel: m.channel,
    };
  });
}

// ─── Router ──────────────────────────────────────────────────────────────────
export const plaidRouter = router({
  // Create a Plaid Link token (or simulation token)
  createLinkToken: protectedProcedure
    .input(z.object({
      dealId: z.number().optional(),
      loanId: z.number().optional(),
      borrowerName: z.string().optional(),
      borrowerEmail: z.string().optional(),
    }))
    .mutation(async ({ ctx, input: _input }) => {
      // Simulation mode — no API key check needed for demo
      return {
        linkToken: `sim_link_${crypto.randomUUID()}`,
        expiration: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        requestId: crypto.randomUUID(),
        isSimulation: true,
      };
    }),

  // Exchange public token for access token (or simulate)
  exchangePublicToken: protectedProcedure
    .input(z.object({
      publicToken: z.string(),
      institutionId: z.string().optional(),
      institutionName: z.string().optional(),
      dealId: z.number().optional(),
      loanId: z.number().optional(),
      borrowerName: z.string().optional(),
      borrowerEmail: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = getTenantId(ctx);
      const isSimulation = input.publicToken.startsWith("sim_");

      let accessToken: string;
      let itemId: string;
      let institutionId = input.institutionId ?? "ins_001";
      let institutionName = input.institutionName ?? "Chase Bank";

      if (isSimulation) {
        const inst = SIM_INSTITUTIONS[Math.floor(Math.random() * SIM_INSTITUTIONS.length)];
        accessToken = `sim_access_${crypto.randomUUID()}`;
        itemId = `sim_item_${crypto.randomUUID()}`;
        institutionId = inst.id;
        institutionName = inst.name;
      } else {
        accessToken = `access-sandbox-${crypto.randomUUID()}`;
        itemId = `item-${crypto.randomUUID()}`;
      }

      const [result] = await db.insert(plaidItems).values({
        tenantId,
        dealId: input.dealId,
        loanId: input.loanId,
        borrowerName: input.borrowerName,
        borrowerEmail: input.borrowerEmail,
        accessToken: encryptToken(accessToken),
        itemId,
        institutionId,
        institutionName,
        status: "active",
        consentExpiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
        lastRefreshed: new Date(),
        createdBy: ctx.user.id,
      });

      const plaidItemId = Number((result as any).insertId);

      if (isSimulation) {
        for (const acct of SIM_ACCOUNTS) {
          const [acctResult] = await db.insert(plaidAccounts).values({
            plaidItemId,
            tenantId,
            ...acct,
            verificationStatus: "verified",
          });
          const acctId = Number((acctResult as any).insertId);
          const txns = generateSimTransactions(acctId, tenantId);
          for (const txn of txns) {
            await db.insert(plaidTransactions).values(txn);
          }
        }
      }

      return { success: true, plaidItemId, institutionName, isSimulation };
    }),

  // List all linked bank connections for a deal/loan
  listItems: protectedProcedure
    .input(z.object({
      dealId: z.number().optional(),
      loanId: z.number().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = getTenantId(ctx);
      const conditions = [eq(plaidItems.tenantId, tenantId)];
      if (input.dealId) conditions.push(eq(plaidItems.dealId, input.dealId));
      if (input.loanId) conditions.push(eq(plaidItems.loanId, input.loanId));

      const items = await db.select().from(plaidItems)
        .where(and(...conditions))
        .orderBy(desc(plaidItems.createdAt));

      const result = await Promise.all(items.map(async (item) => {
        const accounts = await db.select().from(plaidAccounts)
          .where(eq(plaidAccounts.plaidItemId, item.id));
        return { ...item, accessToken: undefined, accounts };
      }));

      return result;
    }),

  // Get accounts for a specific item
  getAccounts: protectedProcedure
    .input(z.object({ plaidItemId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = getTenantId(ctx);
      const [item] = await db.select().from(plaidItems)
        .where(and(eq(plaidItems.id, input.plaidItemId), eq(plaidItems.tenantId, tenantId)));
      if (!item) throw new TRPCError({ code: "NOT_FOUND" });

      return db.select().from(plaidAccounts)
        .where(eq(plaidAccounts.plaidItemId, input.plaidItemId));
    }),

  // Get transactions for an account
  getTransactions: protectedProcedure
    .input(z.object({
      plaidAccountId: z.number(),
      limit: z.number().min(1).max(200).default(50),
      offset: z.number().default(0),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = getTenantId(ctx);
      const [acct] = await db.select().from(plaidAccounts)
        .where(and(eq(plaidAccounts.id, input.plaidAccountId), eq(plaidAccounts.tenantId, tenantId)));
      if (!acct) throw new TRPCError({ code: "NOT_FOUND" });

      const txns = await db.select().from(plaidTransactions)
        .where(eq(plaidTransactions.plaidAccountId, input.plaidAccountId))
        .orderBy(desc(plaidTransactions.date))
        .limit(input.limit)
        .offset(input.offset);

      const [countRow] = await db.select({ count: sql<number>`count(*)` }).from(plaidTransactions)
        .where(eq(plaidTransactions.plaidAccountId, input.plaidAccountId));

      return { transactions: txns, total: Number(countRow.count) };
    }),

  // Refresh account balances
  refreshBalances: protectedProcedure
    .input(z.object({ plaidItemId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = getTenantId(ctx);
      const [item] = await db.select().from(plaidItems)
        .where(and(eq(plaidItems.id, input.plaidItemId), eq(plaidItems.tenantId, tenantId)));
      if (!item) throw new TRPCError({ code: "NOT_FOUND" });

      const accounts = await db.select().from(plaidAccounts)
        .where(eq(plaidAccounts.plaidItemId, input.plaidItemId));

      for (const acct of accounts) {
        const delta = Math.floor(Math.random() * 50000) - 25000;
        await db.update(plaidAccounts)
          .set({
            balanceCurrent: (acct.balanceCurrent ?? 0) + delta,
            balanceAvailable: (acct.balanceAvailable ?? 0) + delta,
            updatedAt: new Date(),
          })
          .where(eq(plaidAccounts.id, acct.id));
      }

      await db.update(plaidItems)
        .set({ lastRefreshed: new Date(), updatedAt: new Date() })
        .where(eq(plaidItems.id, input.plaidItemId));

      return { success: true, refreshedAt: new Date().toISOString() };
    }),

  // Disconnect a bank connection
  disconnectItem: protectedProcedure
    .input(z.object({ plaidItemId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = getTenantId(ctx);
      const [item] = await db.select().from(plaidItems)
        .where(and(eq(plaidItems.id, input.plaidItemId), eq(plaidItems.tenantId, tenantId)));
      if (!item) throw new TRPCError({ code: "NOT_FOUND" });

      await db.update(plaidItems)
        .set({ status: "disconnected", updatedAt: new Date() })
        .where(eq(plaidItems.id, input.plaidItemId));

      return { success: true };
    }),

  // Get income/cash flow summary for a deal
  getCashFlowSummary: protectedProcedure
    .input(z.object({
      dealId: z.number().optional(),
      loanId: z.number().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = getTenantId(ctx);
      const conditions = [eq(plaidItems.tenantId, tenantId), eq(plaidItems.status, "active")];
      if (input.dealId) conditions.push(eq(plaidItems.dealId, input.dealId));
      if (input.loanId) conditions.push(eq(plaidItems.loanId, input.loanId));

      const items = await db.select().from(plaidItems).where(and(...conditions));
      if (!items.length) return null;

      let totalIncome = 0;
      let totalExpenses = 0;
      let totalBalance = 0;
      let accountCount = 0;

      for (const item of items) {
        const accounts = await db.select().from(plaidAccounts)
          .where(eq(plaidAccounts.plaidItemId, item.id));

        for (const acct of accounts) {
          accountCount++;
          totalBalance += acct.balanceCurrent ?? 0;

          const txns = await db.select().from(plaidTransactions)
            .where(eq(plaidTransactions.plaidAccountId, acct.id));

          for (const txn of txns) {
            if (txn.amountCents < 0) totalIncome += Math.abs(txn.amountCents);
            else totalExpenses += txn.amountCents;
          }
        }
      }

      const monthlyIncome = Math.round(totalIncome / 3);
      const monthlyExpenses = Math.round(totalExpenses / 3);
      const dsr = monthlyIncome > 0 ? Math.round((monthlyExpenses / monthlyIncome) * 100) : 0;

      return {
        totalBalance,
        monthlyIncome,
        monthlyExpenses,
        netCashFlow: monthlyIncome - monthlyExpenses,
        debtServiceRatio: dsr,
        accountCount,
        institutionCount: items.length,
        lastRefreshed: items[0]?.lastRefreshed,
      };
    }),
});
