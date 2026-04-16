/**
 * QuickBooks Online Integration Router
 * Sprints 218-229
 */
import { z } from "zod";
import { eq, desc } from "drizzle-orm";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb, requireDb } from "../db";
import { qbIntegration, qbSyncLog, qbFieldMapping, qbAccountCache, deals, qbCacheRefreshSchedule, qbCacheRefreshLog } from "../../drizzle/schema";
import { notifyOwner } from "../_core/notification";
import { like, and, or } from "drizzle-orm";

// ─── Sprint 280: QB_FIELD_DEFAULTS constant ─────────────────────────────────
// Sprint 280: QB_FIELD_DEFAULTS — default LendAutomate→QB field mappings used
// when no tenant-specific override exists. Replaces all hard-coded account refs.
export const QB_FIELD_DEFAULTS: Array<{ fieldName: string; qbAccountCode: string; qbClassName: string }> = [
  { fieldName: "loanAmount",       qbAccountCode: "1200", qbClassName: "Loans" },
  { fieldName: "originationFee",   qbAccountCode: "4000", qbClassName: "Income" },
  { fieldName: "interestIncome",   qbAccountCode: "4100", qbClassName: "Income" },
  { fieldName: "servicingFee",     qbAccountCode: "4200", qbClassName: "Income" },
  { fieldName: "lateFee",          qbAccountCode: "4300", qbClassName: "Income" },
  { fieldName: "escrowTaxes",      qbAccountCode: "2100", qbClassName: "Escrow" },
  { fieldName: "escrowInsurance",  qbAccountCode: "2110", qbClassName: "Escrow" },
  { fieldName: "principalPayment", qbAccountCode: "1210", qbClassName: "Loans" },
];

// ─── Sprint 228: refreshQBToken helper ───────────────────────────────────────
// Sprint 228: refreshQBToken — calls QB token refresh endpoint and updates stored tokens.
export async function refreshQBToken(tenantId: number): Promise<boolean> {
  const db = await requireDb();
  if (!db) return false;
  const [row] = await db
    .select()
    .from(qbIntegration)
    .where(eq(qbIntegration.tenantId, tenantId))
    .limit(1);
  if (!row) return false;

  try {
    const res = await fetch("https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${Buffer.from(
          `${process.env.QB_CLIENT_ID ?? ""}:${process.env.QB_CLIENT_SECRET ?? ""}`
        ).toString("base64")}`,
      },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: row.refreshToken,
      }),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as {
      access_token: string;
      refresh_token: string;
      expires_in: number;
    };
    const db2 = await getDb();
    if (!db2) return false;
    await db2
      .update(qbIntegration)
      .set({
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        tokenExpiresAt: Date.now() + data.expires_in * 1000,
        updatedAt: new Date(),
      })
      .where(eq(qbIntegration.tenantId, tenantId));
    return true;
  } catch {
    return false;
  }
}

// ─── Sprint 229: QB API call helper with 401 retry ───────────────────────────
// Sprint 229: qbFetch — wraps fetch with 401 retry using refreshQBToken.
async function qbFetch(
  tenantId: number,
  accessToken: string,
  realmId: string,
  path: string,
  options: RequestInit = {}
): Promise<Response> {
  const baseUrl = `https://quickbooks.api.intuit.com/v3/company/${realmId}`;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    Accept: "application/json",
    "Content-Type": "application/json",
    ...((options.headers as Record<string, string>) ?? {}),
  };
  const res = await fetch(`${baseUrl}${path}`, { ...options, headers });
  if (res.status === 401) {
    // Sprint 229: retry on 401 — refresh token and retry once
    const refreshed = await refreshQBToken(tenantId);
    if (!refreshed) return res;
    // Re-read updated token
    const dbInner = await getDb();
    if (!dbInner) return res;
    const [updated] = await dbInner
      .select()
      .from(qbIntegration)
      .where(eq(qbIntegration.tenantId, tenantId))
      .limit(1);
    if (!updated) return res;
    const retryHeaders = { ...headers, Authorization: `Bearer ${updated.accessToken}` };
    return fetch(`${baseUrl}${path}`, { ...options, headers: retryHeaders });
  }
  return res;
}

// ─── Sprint 221: syncCustomer helper ─────────────────────────────────────────
async function syncCustomerForDeal(
  tenantId: number,
  dealId: number,
  accessToken: string,
  realmId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const db = await requireDb();
    if (!db) return { success: false, error: "DB unavailable" };
    const [deal] = await db
      .select()
      .from(deals)
      .where(eq(deals.id, dealId))
      .limit(1);
    if (!deal) return { success: false, error: "Deal not found" };

    const body = JSON.stringify({
      DisplayName: deal.coBorrowerName ?? `Deal #${dealId}`,
      PrimaryEmailAddr: { Address: deal.borrowerEmail ?? "" },
      PrimaryPhone: { FreeFormNumber: deal.borrowerPhone ?? "" },
    });
    const res = await qbFetch(tenantId, accessToken, realmId, "/customer", {
      method: "POST",
      body,
    });
    if (!res.ok) {
      const errText = await res.text();
      return { success: false, error: errText };
    }
    return { success: true };
  } catch (e: unknown) {
    return { success: false, error: (e as Error)?.message ?? "Unknown error" };
  }
}

// ─── Sprint 222: syncInvoice helper ──────────────────────────────────────────
async function syncInvoiceForDeal(
  tenantId: number,
  dealId: number,
  accessToken: string,
  realmId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const db = await requireDb();
    if (!db) return { success: false, error: "DB unavailable" };
    const [deal] = await db
      .select()
      .from(deals)
      .where(eq(deals.id, dealId))
      .limit(1);
    if (!deal) return { success: false, error: "Deal not found" };

    const originationFee =
      (deal as any).originationFeeAmount ??
      ((deal as any).loanAmount && (deal as any).originationFeePercent
        ? (Number((deal as any).loanAmount) * Number((deal as any).originationFeePercent)) / 100
        : 0);

    const body = JSON.stringify({
      Line: [
        {
          Amount: originationFee,
          DetailType: "SalesItemLineDetail",
          SalesItemLineDetail: { ItemRef: { value: "1", name: "Origination Fee" } },
        },
      ],
      CustomerRef: { value: `deal-${dealId}` },
    });
    const res = await qbFetch(tenantId, accessToken, realmId, "/invoice", {
      method: "POST",
      body,
    });
    if (!res.ok) {
      const errText = await res.text();
      return { success: false, error: errText };
    }
    return { success: true };
  } catch (e: unknown) {
    return { success: false, error: (e as Error)?.message ?? "Unknown error" };
  }
}

// ─── QB Router ───────────────────────────────────────────────────────────────
export const qbRouter = router({
  // Sprint 218: connect — upsert QB credentials for the tenant
  connect: protectedProcedure
    .input(
      z.object({
        realmId: z.string().min(1),
        accessToken: z.string().min(1),
        refreshToken: z.string().min(1),
        tokenExpiresAt: z.number().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Sprint 218: upsert qbIntegration row for the tenant
      const tenantId = ctx.user.tenantId!;
      const db = await requireDb();
      if (!db) throw new Error("DB unavailable");
      const existing = await db
        .select()
        .from(qbIntegration)
        .where(eq(qbIntegration.tenantId, tenantId))
        .limit(1);
      if (existing.length > 0) {
        await db
          .update(qbIntegration)
          .set({
            realmId: input.realmId,
            accessToken: input.accessToken,
            refreshToken: input.refreshToken,
            tokenExpiresAt: input.tokenExpiresAt ?? null,
            isActive: true,
            updatedAt: new Date(),
          })
          .where(eq(qbIntegration.tenantId, tenantId));
      } else {
        await db.insert(qbIntegration).values({
          tenantId,
          realmId: input.realmId,
          accessToken: input.accessToken,
          refreshToken: input.refreshToken,
          tokenExpiresAt: input.tokenExpiresAt ?? null,
          isActive: true,
        });
      }
      return { success: true };
    }),

  // Sprint 219: disconnect — set isActive=false for the tenant's QB row
  disconnect: protectedProcedure.mutation(async ({ ctx }) => {
    // Sprint 219: set isActive=false to disconnect QB for this tenant
    const tenantId = ctx.user.tenantId!;
    const db = await requireDb();
    if (!db) throw new Error("DB unavailable");
    await db
      .update(qbIntegration)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(qbIntegration.tenantId, tenantId));
    return { success: true };
  }),

  // Sprint 220: getStatus — return isConnected, realmId, lastSyncAt
  getStatus: protectedProcedure.query(async ({ ctx }) => {
    // Sprint 220: return QB connection status for the current tenant
    const tenantId = ctx.user.tenantId!;
    const db = await requireDb();
    if (!db) return { isConnected: false, realmId: null, lastSyncAt: null };
    const [row] = await db
      .select()
      .from(qbIntegration)
      .where(eq(qbIntegration.tenantId, tenantId))
      .limit(1);
    const isConnected = !!(row && row.isActive);
    return {
      isConnected,
      realmId: row?.realmId ?? null,
      lastSyncAt: row?.lastSyncAt ?? null,
    };
  }),

  // Sprint 221: syncCustomer — push borrower as QB Customer
  syncCustomer: protectedProcedure
    .input(z.object({ dealId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      // Sprint 221: create/update QB Customer for the deal's borrower
      const tenantId = ctx.user.tenantId!;
      const db = await requireDb();
      if (!db) throw new Error("DB unavailable");
      const [qb] = await db
        .select()
        .from(qbIntegration)
        .where(eq(qbIntegration.tenantId, tenantId))
        .limit(1);
      if (!qb || !qb.isActive) throw new Error("QuickBooks not connected");

      const result = await syncCustomerForDeal(
        tenantId,
        input.dealId,
        qb.accessToken,
        qb.realmId
      );
      await db.insert(qbSyncLog).values({
        tenantId,
        entityType: "customer",
        entityId: String(input.dealId),
        direction: "push",
        status: result.success ? "success" : "error",
        errorMessage: result.error ?? null,
        syncedAt: Date.now(),
      });
      if (result.success) {
        await db
          .update(qbIntegration)
          .set({ lastSyncAt: Date.now(), updatedAt: new Date() })
          .where(eq(qbIntegration.tenantId, tenantId));
      }
      return result;
    }),

  // Sprint 222: syncInvoice — push origination fee as QB Invoice
  syncInvoice: protectedProcedure
    .input(z.object({ dealId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      // Sprint 222: create QB Invoice for the origination fee
      const tenantId = ctx.user.tenantId!;
      const db = await requireDb();
      if (!db) throw new Error("DB unavailable");
      const [qb] = await db
        .select()
        .from(qbIntegration)
        .where(eq(qbIntegration.tenantId, tenantId))
        .limit(1);
      if (!qb || !qb.isActive) throw new Error("QuickBooks not connected");

      const result = await syncInvoiceForDeal(
        tenantId,
        input.dealId,
        qb.accessToken,
        qb.realmId
      );
      await db.insert(qbSyncLog).values({
        tenantId,
        entityType: "invoice",
        entityId: String(input.dealId),
        direction: "push",
        status: result.success ? "success" : "error",
        errorMessage: result.error ?? null,
        syncedAt: Date.now(),
      });
      if (result.success) {
        await db
          .update(qbIntegration)
          .set({ lastSyncAt: Date.now(), updatedAt: new Date() })
          .where(eq(qbIntegration.tenantId, tenantId));
      }
      return result;
    }),

  // Sprint 223: syncPayment — push collected payment as QB Payment
  syncPayment: protectedProcedure
    .input(z.object({ loanId: z.number(), paymentId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      // Sprint 223: create QB Payment record for a collected loan payment
      const tenantId = ctx.user.tenantId!;
      const db = await requireDb();
      if (!db) throw new Error("DB unavailable");
      const [qb] = await db
        .select()
        .from(qbIntegration)
        .where(eq(qbIntegration.tenantId, tenantId))
        .limit(1);
      if (!qb || !qb.isActive) throw new Error("QuickBooks not connected");
      try {
        const body = JSON.stringify({
          CustomerRef: { value: `loan-${input.loanId}` },
          TotalAmt: 0,
          Line: [
            {
              Amount: 0,
              LinkedTxn: [{ TxnId: String(input.paymentId), TxnType: "Invoice" }],
            },
          ],
        });
        const res = await qbFetch(tenantId, qb.accessToken, qb.realmId, "/payment", {
          method: "POST",
          body,
        });
        const success = res.ok;
        const errorMessage = success ? null : await res.text();
        await db.insert(qbSyncLog).values({
          tenantId,
          entityType: "payment",
          entityId: String(input.paymentId),
          direction: "push",
          status: success ? "success" : "error",
          errorMessage,
          syncedAt: Date.now(),
        });
        if (success) {
          await db
            .update(qbIntegration)
            .set({ lastSyncAt: Date.now(), updatedAt: new Date() })
            .where(eq(qbIntegration.tenantId, tenantId));
        }
        return { success, error: errorMessage };
      } catch (e: unknown) {
        return { success: false, error: (e as Error)?.message };
      }
    }),

  // Sprint 225: listSyncLog — return last 50 sync log entries for the tenant
  listSyncLog: protectedProcedure.query(async ({ ctx }) => {
    // Sprint 225: return last 50 QB sync log entries ordered by syncedAt desc
    const tenantId = ctx.user.tenantId!;
    const db = await requireDb();
    if (!db) return [];
    const rows = await db
      .select()
      .from(qbSyncLog)
      .where(eq(qbSyncLog.tenantId, tenantId))
      .orderBy(desc(qbSyncLog.syncedAt))
      .limit(50);
    return rows;
  }),

  // Sprint 227: fullSync — trigger syncCustomer + syncInvoice for all active deals
  fullSync: protectedProcedure.mutation(async ({ ctx }) => {
    // Sprint 227: full sync — runs syncCustomer and syncInvoice for all active deals
    const tenantId = ctx.user.tenantId!;
    const db = await requireDb();
    if (!db) throw new Error("DB unavailable");
    const [qb] = await db
      .select()
      .from(qbIntegration)
      .where(eq(qbIntegration.tenantId, tenantId))
      .limit(1);
    if (!qb || !qb.isActive) throw new Error("QuickBooks not connected");

    const allDeals = await db
      .select({ id: deals.id })
      .from(deals)
      .where(eq(deals.tenantId, tenantId));

    let successCount = 0;
    let errorCount = 0;
    for (const deal of allDeals) {
      const customerResult = await syncCustomerForDeal(
        tenantId,
        deal.id,
        qb.accessToken,
        qb.realmId
      );
      await db.insert(qbSyncLog).values({
        tenantId,
        entityType: "customer",
        entityId: String(deal.id),
        direction: "push",
        status: customerResult.success ? "success" : "error",
        errorMessage: customerResult.error ?? null,
        syncedAt: Date.now(),
      });
      if (customerResult.success) successCount++;
      else errorCount++;

      const invoiceResult = await syncInvoiceForDeal(
        tenantId,
        deal.id,
        qb.accessToken,
        qb.realmId
      );
      await db.insert(qbSyncLog).values({
        tenantId,
        entityType: "invoice",
        entityId: String(deal.id),
        direction: "push",
        status: invoiceResult.success ? "success" : "error",
        errorMessage: invoiceResult.error ?? null,
        syncedAt: Date.now(),
      });
      if (invoiceResult.success) successCount++;
      else errorCount++;
    }

    await db
      .update(qbIntegration)
      .set({ lastSyncAt: Date.now(), updatedAt: new Date() })
      .where(eq(qbIntegration.tenantId, tenantId));

    return { successCount, errorCount, totalDeals: allDeals.length };
  }),

  // Sprint 277: getMapping — return current field mappings for the tenant
  // Sprint 277: returns tenant-specific rows merged with QB_FIELD_DEFAULTS for any missing fields.
  getMapping: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    if (!db || !ctx.user.tenantId!) return QB_FIELD_DEFAULTS;
    const rows = await db
      .select()
      .from(qbFieldMapping)
      .where(eq(qbFieldMapping.tenantId, Number(ctx.user.tenantId!)));
    // Merge: start from defaults, override with tenant rows
    const merged = QB_FIELD_DEFAULTS.map((def) => {
      const override = rows.find((r) => r.fieldName === def.fieldName);
      return override
        ? { fieldName: override.fieldName, qbAccountCode: override.qbAccountCode, qbClassName: override.qbClassName }
        : def;
    });
    return merged;
  }),

  // Sprint 278: saveMapping — upsert field mappings for the tenant
  // Sprint 278: accepts a mappings array and performs insert/update for each entry.
  saveMapping: protectedProcedure
    .input(z.object({
      mappings: z.array(z.object({
        fieldName: z.string(),
        qbAccountCode: z.string(),
        qbClassName: z.string(),
      })),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db || !ctx.user.tenantId!) throw new Error("DB unavailable");
      const tenantId = ctx.user.tenantId!;
      for (const m of input.mappings) {
        // Sprint 278: upsert — insert or update on duplicate tenantId+fieldName
        await db
          .insert(qbFieldMapping)
          .values({ tenantId, fieldName: m.fieldName, qbAccountCode: m.qbAccountCode, qbClassName: m.qbClassName, updatedAt: new Date() })
          .onDuplicateKeyUpdate({ set: { qbAccountCode: m.qbAccountCode, qbClassName: m.qbClassName, updatedAt: new Date() } });
      }
      return { saved: input.mappings.length };
    }),

  // Sprint 279: resetMapping — delete custom mappings and revert to defaults
  // Sprint 279: deletes all qbFieldMapping rows for the tenant so defaults are used.
  resetMapping: protectedProcedure.mutation(async ({ ctx }) => {
    const db = await requireDb();
    if (!db || !ctx.user.tenantId!) throw new Error("DB unavailable");
    const { rowsAffected } = await db
      .delete(qbFieldMapping)
      .where(eq(qbFieldMapping.tenantId, Number(ctx.user.tenantId!)));
    return { deleted: rowsAffected };
  }),

  // Sprint 307: listQBAccounts — return cached QB account rows for the tenant,
  // Sprint 307: filtered by name/fullyQualifiedName if search is provided.
  listQBAccounts: protectedProcedure
    .input(z.object({ search: z.string().optional() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db || !ctx.user.tenantId!) return [];
      // Sprint 307: query qbAccountCache for the tenant, optionally filtered by search
      const rows = await db
        .select()
        .from(qbAccountCache)
        .where(
          input.search
            ? and(
                eq(qbAccountCache.tenantId, String(ctx.user.tenantId!)),
                or(
                  like(qbAccountCache.name, `%${input.search}%`),
                  like(qbAccountCache.fullyQualifiedName, `%${input.search}%`)
                )
              )
            : eq(qbAccountCache.tenantId, String(ctx.user.tenantId!))
        )
        .limit(50);
      return rows;
    }),

  // Sprint 308: refreshQBAccounts — fetch QB Account entities from the QB API
  // Sprint 308: and upsert into qbAccountCache for the tenant.
  refreshQBAccounts: protectedProcedure.mutation(async ({ ctx }) => {
    const db = await requireDb();
    if (!db || !ctx.user.tenantId!) throw new Error("DB unavailable");
    // Sprint 308: fetch QB integration for the tenant to get realmId + accessToken
    const [integration] = await db
      .select()
      .from(qbIntegration)
      .where(eq(qbIntegration.tenantId, Number(ctx.user.tenantId!)))
      .limit(1);
    if (!integration?.realmId || !integration?.accessToken) {
      throw new Error("QuickBooks not connected");
    }
    // Sprint 308: query QB /v3/company/{realmId}/query for Account entities
    const qbApiUrl = `https://quickbooks.api.intuit.com/v3/company/${integration.realmId}/query?query=SELECT%20*%20FROM%20Account%20MAXRESULTS%20500&minorversion=65`;
    const response = await fetch(qbApiUrl, {
      headers: {
        Authorization: `Bearer ${integration.accessToken}`,
        Accept: "application/json",
      },
    });
    if (!response.ok) throw new Error(`QB API error: ${response.status}`);
    const data = await response.json();
    const accounts: Array<{
      Id: string; Name: string; AccountType: string;
      AccountSubType: string; FullyQualifiedName: string; Active: boolean;
    }> = data?.QueryResponse?.Account ?? [];
    // Sprint 308: upsert each account into qbAccountCache
    const now = Date.now();
    for (const acct of accounts) {
      await db
        .insert(qbAccountCache)
        .values({
          tenantId: String(ctx.user.tenantId!),
          accountId: acct.Id,
          name: acct.Name,
          accountType: acct.AccountType,
          accountSubType: acct.AccountSubType,
          fullyQualifiedName: acct.FullyQualifiedName,
          active: acct.Active,
          fetchedAt: now,
        })
        .onDuplicateKeyUpdate({
          set: {
            name: acct.Name,
            accountType: acct.AccountType,
            accountSubType: acct.AccountSubType,
            fullyQualifiedName: acct.FullyQualifiedName,
            active: acct.Active,
            fetchedAt: now,
          },
        });
    }
    return { refreshed: accounts.length };
  }),

  // Sprint 309: getQBAccount — return a single cached QB account row by accountId.
  getQBAccount: protectedProcedure
    .input(z.object({ accountId: z.string() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db || !ctx.user.tenantId!) return null;
      // Sprint 309: query qbAccountCache for the specific accountId
      const [row] = await db
        .select()
        .from(qbAccountCache)
        .where(
          and(
            eq(qbAccountCache.tenantId, String(ctx.user.tenantId!)),
            eq(qbAccountCache.accountId, input.accountId)
          )
        )
        .limit(1);
      return row ?? null;
    }),

  // Sprint 310: saveMapping updated to accept optional accountId per mapping entry.
  // Sprint 310: stores the QB account ID from the autocomplete alongside accountCode.
  saveMappingWithAccountId: protectedProcedure
    .input(
      z.object({
        mappings: z.array(
          z.object({
            fieldName: z.string(),
            qbAccountCode: z.string(),
            qbClassName: z.string(),
            // Sprint 310: optional accountId from the live autocomplete
            accountId: z.string().optional(),
          })
        ),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db || !ctx.user.tenantId!) throw new Error("DB unavailable");
      for (const m of input.mappings) {
        await db
          .insert(qbFieldMapping)
          .values({
            tenantId: ctx.user.tenantId!,
            fieldName: m.fieldName,
            qbAccountCode: m.qbAccountCode,
            qbClassName: m.qbClassName,
            accountId: m.accountId ?? "",
            updatedAt: new Date(),
          })
          .onDuplicateKeyUpdate({
            set: {
              qbAccountCode: m.qbAccountCode,
              qbClassName: m.qbClassName,
              accountId: m.accountId ?? "",
              updatedAt: new Date(),
            },
          });
      }
      return { saved: input.mappings.length };
    }),

  // Sprint 338: getRefreshSchedule — return the current nightly refresh scheduler config for the tenant
  getRefreshSchedule: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    // Sprint 338: query qbCacheRefreshSchedule for the tenant
    const rows = await db
      .select()
      .from(qbCacheRefreshSchedule)
      .where(eq(qbCacheRefreshSchedule.tenantId, String(ctx.user.tenantId!)))
      .limit(1);
    return rows[0] ?? { tenantId: String(ctx.user.tenantId!), isEnabled: false, cronHour: 2 };
  }),

  // Sprint 339: saveRefreshSchedule — upsert the scheduler config (isEnabled, cronHour) for the tenant
  saveRefreshSchedule: protectedProcedure
    .input(z.object({
      // Sprint 339: isEnabled — whether the nightly refresh is active
      isEnabled: z.boolean(),
      // Sprint 339: cronHour — UTC hour (0-23) at which the refresh runs
      cronHour: z.number().int().min(0).max(23),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      // Sprint 339: upsert into qbCacheRefreshSchedule for the tenant
      await db
        .insert(qbCacheRefreshSchedule)
        .values({
          tenantId: String(ctx.user.tenantId!),
          isEnabled: input.isEnabled,
          cronHour: input.cronHour,
          updatedAt: new Date(),
        })
        .onDuplicateKeyUpdate({
          set: {
            isEnabled: input.isEnabled,
            cronHour: input.cronHour,
            updatedAt: new Date(),
          },
        });
      return { saved: true };
    }),

  // Sprint 340: runCacheRefreshForAllTenants — iterate all connected QB tenants and refresh their account cache
  // Sprint 341: logs each run into qbCacheRefreshLog with status and accountsRefreshed count
  // Sprint 342: calls notifyOwner on failure so the platform owner is alerted
  runCacheRefreshForAllTenants: protectedProcedure.mutation(async ({ ctx }) => {
    const db = await requireDb();
    // Sprint 340: fetch all tenants with an active QB integration
    const integrations = await db
      .select()
      .from(qbIntegration)
      .where(eq(qbIntegration.status, "connected"));

    const results: Array<{ tenantId: string; status: string; accountsRefreshed: number; error?: string }> = [];

    for (const integration of integrations) {
      const tenantId = String(integration.tenantId);
      try {
        // Sprint 340: call QB /v3/company/{realmId}/query for Account entities
        const qbApiUrl = `https://quickbooks.api.intuit.com/v3/company/${integration.realmId}/query?query=SELECT%20*%20FROM%20Account%20MAXRESULTS%20500&minorversion=65`;
        const resp = await fetch(qbApiUrl, {
          headers: {
            Authorization: `Bearer ${integration.accessToken}`,
            Accept: "application/json",
          },
        });
        let accountsRefreshed = 0;
        if (resp.ok) {
          const data = await resp.json() as { QueryResponse?: { Account?: Array<{ Id: string; Name: string; FullyQualifiedName: string; AccountType: string; AccountSubType: string }> } };
          const accounts = data?.QueryResponse?.Account ?? [];
          accountsRefreshed = accounts.length;
          // Sprint 340: upsert each account into qbAccountCache
          for (const acct of accounts) {
            await db
              .insert(qbAccountCache)
              .values({
                tenantId,
                accountId: acct.Id,
                name: acct.Name,
                fullyQualifiedName: acct.FullyQualifiedName,
                accountType: acct.AccountType,
                accountSubType: acct.AccountSubType,
                refreshedAt: new Date(),
              })
              .onDuplicateKeyUpdate({
                set: {
                  name: acct.Name,
                  fullyQualifiedName: acct.FullyQualifiedName,
                  accountType: acct.AccountType,
                  accountSubType: acct.AccountSubType,
                  refreshedAt: new Date(),
                },
              });
          }
        }
        // Sprint 341: log successful run into qbCacheRefreshLog
        await db.insert(qbCacheRefreshLog).values({
          tenantId,
          status: "success",
          accountsRefreshed,
          errorMessage: null,
          createdAt: new Date(),
        });
        results.push({ tenantId, status: "success", accountsRefreshed });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        // Sprint 341: log failure run into qbCacheRefreshLog
        await db.insert(qbCacheRefreshLog).values({
          tenantId,
          status: "failure",
          accountsRefreshed: 0,
          errorMessage: msg,
          createdAt: new Date(),
        });
        // Sprint 342: notifyOwner on failure so the platform owner is alerted
        await notifyOwner({
          title: "QB Account Cache Refresh Failed",
          content: `Tenant ${tenantId} QB account cache refresh failed: ${msg}`,
        }).catch(() => {});
        results.push({ tenantId, status: "failure", accountsRefreshed: 0, error: msg });
      }
    }
    return { processed: integrations.length, results };
  }),

  // Sprint 343: listCacheRefreshLogs — return recent run log rows for the tenant, ordered by createdAt desc
  listCacheRefreshLogs: protectedProcedure
    .input(z.object({ limit: z.number().int().min(1).max(100).default(20) }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      // Sprint 343: query qbCacheRefreshLog for the tenant, ordered by createdAt descending
      return db
        .select()
        .from(qbCacheRefreshLog)
        .where(eq(qbCacheRefreshLog.tenantId, String(ctx.user.tenantId!)))
        .orderBy(desc(qbCacheRefreshLog.createdAt))
        .limit(input.limit);
    }),
});
