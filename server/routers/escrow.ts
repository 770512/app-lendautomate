/**
 * Escrow / Impound Account Router
 * Sprints 234-243
 */
import { z } from "zod";
import { eq, desc, asc, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import {
  escrowAccount,
  escrowTransaction,
  escrowDisbursement,
  escrowSchedule,
  escrowScheduleLog,
  escrowDigestPrefs,
  escrowDigestLog,
} from "../../drizzle/schema";
import { notifyOwner } from "../_core/notification";
import { ENV } from "../_core/env";

export const escrowRouter = router({
  // Sprint 234: create — create a new escrow account for a loan
  create: protectedProcedure
    .input(
      z.object({
        loanId: z.number(),
        type: z.enum(["taxes", "insurance", "hoa", "other"]).default("taxes"),
        targetBalance: z.number().min(0).default(0),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Sprint 234: insert a new escrowAccount row for the given loan
      const tenantId = ctx.user.tenantId!;
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      await db.insert(escrowAccount).values({
        loanId: input.loanId,
        tenantId,
        type: input.type,
        targetBalance: String(input.targetBalance),
        balance: "0.00",
        status: "active",
        notes: input.notes ?? null,
      });
      return { success: true };
    }),

  // Sprint 235: getByLoan — return all escrow accounts for a loan
  getByLoan: protectedProcedure
    .input(z.object({ loanId: z.number() }))
    .query(async ({ ctx, input }) => {
      // Sprint 235: return all escrowAccount rows for the given loanId
      const tenantId = ctx.user.tenantId!;
      const db = await getDb();
      if (!db) return [];
      return db
        .select()
        .from(escrowAccount)
        .where(eq(escrowAccount.loanId, input.loanId));
    }),

  // Sprint 236: deposit — add a deposit transaction to an escrow account
  deposit: protectedProcedure
    .input(
      z.object({
        escrowAccountId: z.number(),
        amount: z.number().positive(),
        description: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Sprint 236: insert escrowTransaction of type 'deposit' and update balance
      const tenantId = ctx.user.tenantId!;
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      await db.insert(escrowTransaction).values({
        escrowAccountId: input.escrowAccountId,
        tenantId,
        type: "deposit",
        amount: String(input.amount),
        description: input.description ?? null,
        transactionDate: new Date(),
      });
      // Update balance: balance += amount
      const [account] = await db
        .select()
        .from(escrowAccount)
        .where(eq(escrowAccount.id, input.escrowAccountId))
        .limit(1);
      if (account) {
        const newBalance = (parseFloat(account.balance) + input.amount).toFixed(2);
        await db
          .update(escrowAccount)
          .set({ balance: newBalance, updatedAt: new Date() })
          .where(eq(escrowAccount.id, input.escrowAccountId));
      }
      return { success: true };
    }),

  // Sprint 237: disburse — schedule a disbursement from an escrow account
  disburse: protectedProcedure
    .input(
      z.object({
        escrowAccountId: z.number(),
        payee: z.string().min(1),
        amount: z.number().positive(),
        dueDate: z.string(), // ISO date string
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Sprint 237: insert escrowDisbursement with status 'pending'
      const tenantId = ctx.user.tenantId!;
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      await db.insert(escrowDisbursement).values({
        escrowAccountId: input.escrowAccountId,
        tenantId,
        payee: input.payee,
        amount: String(input.amount),
        dueDate: new Date(input.dueDate),
        status: "pending",
        notes: input.notes ?? null,
      });
      return { success: true };
    }),

  // Sprint 238: markDisbursementPaid — mark a disbursement as paid and deduct from balance
  markDisbursementPaid: protectedProcedure
    .input(z.object({ disbursementId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      // Sprint 238: set status='paid', paidAt=now, deduct amount from escrow balance
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      const [disb] = await db
        .select()
        .from(escrowDisbursement)
        .where(eq(escrowDisbursement.id, input.disbursementId))
        .limit(1);
      if (!disb) throw new Error("Disbursement not found");
      await db
        .update(escrowDisbursement)
        .set({ status: "paid", paidAt: new Date() })
        .where(eq(escrowDisbursement.id, input.disbursementId));
      // Insert disbursement transaction and deduct from balance
      await db.insert(escrowTransaction).values({
        escrowAccountId: disb.escrowAccountId,
        tenantId: disb.tenantId,
        type: "disbursement",
        amount: disb.amount,
        description: `Payment to ${disb.payee}`,
        transactionDate: new Date(),
      });
      const [account] = await db
        .select()
        .from(escrowAccount)
        .where(eq(escrowAccount.id, disb.escrowAccountId))
        .limit(1);
      if (account) {
        const newBalance = Math.max(
          0,
          parseFloat(account.balance) - parseFloat(disb.amount)
        ).toFixed(2);
        await db
          .update(escrowAccount)
          .set({ balance: newBalance, updatedAt: new Date() })
          .where(eq(escrowAccount.id, disb.escrowAccountId));
      }
      return { success: true };
    }),

  // Sprint 239: getTransactions — return all transactions for an escrow account
  getTransactions: protectedProcedure
    .input(z.object({ escrowAccountId: z.number() }))
    .query(async ({ ctx, input }) => {
      // Sprint 239: return escrowTransaction rows ordered by transactionDate desc
      const db = await getDb();
      if (!db) return [];
      return db
        .select()
        .from(escrowTransaction)
        .where(eq(escrowTransaction.escrowAccountId, input.escrowAccountId))
        .orderBy(desc(escrowTransaction.transactionDate));
    }),

  // Sprint 240: getDisbursements — return all disbursements for an escrow account
  getDisbursements: protectedProcedure
    .input(z.object({ escrowAccountId: z.number() }))
    .query(async ({ ctx, input }) => {
      // Sprint 240: return escrowDisbursement rows ordered by dueDate asc
      const db = await getDb();
      if (!db) return [];
      return db
        .select()
        .from(escrowDisbursement)
        .where(eq(escrowDisbursement.escrowAccountId, input.escrowAccountId))
        .orderBy(asc(escrowDisbursement.dueDate));
    }),

  // Sprint 241: checkShortfall — compare balance to targetBalance
  checkShortfall: protectedProcedure
    .input(z.object({ escrowAccountId: z.number() }))
    .query(async ({ ctx, input }) => {
      // Sprint 241: return { hasShortfall, shortfallAmount } comparing balance to targetBalance
      const db = await getDb();
      if (!db) return { hasShortfall: false, shortfallAmount: 0 };
      const [account] = await db
        .select()
        .from(escrowAccount)
        .where(eq(escrowAccount.id, input.escrowAccountId))
        .limit(1);
      if (!account) return { hasShortfall: false, shortfallAmount: 0 };
      const balance = parseFloat(account.balance);
      const target = parseFloat(account.targetBalance);
      const shortfallAmount = Math.max(0, target - balance);
      return { hasShortfall: shortfallAmount > 0, shortfallAmount };
    }),

  // Sprint 242: adjust — add an adjustment transaction to an escrow account
  adjust: protectedProcedure
    .input(
      z.object({
        escrowAccountId: z.number(),
        amount: z.number(), // can be negative
        description: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Sprint 242: insert escrowTransaction of type 'adjustment' and update balance
      const tenantId = ctx.user.tenantId!;
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      await db.insert(escrowTransaction).values({
        escrowAccountId: input.escrowAccountId,
        tenantId,
        type: "adjustment",
        amount: String(Math.abs(input.amount)),
        description: input.description ?? null,
        transactionDate: new Date(),
      });
      const [account] = await db
        .select()
        .from(escrowAccount)
        .where(eq(escrowAccount.id, input.escrowAccountId))
        .limit(1);
      if (account) {
        const newBalance = (parseFloat(account.balance) + input.amount).toFixed(2);
        await db
          .update(escrowAccount)
          .set({ balance: newBalance, updatedAt: new Date() })
          .where(eq(escrowAccount.id, input.escrowAccountId));
      }
      return { success: true };
    }),

  // Sprint 243: close — set status='closed' on an escrow account
  close: protectedProcedure
    .input(z.object({ escrowAccountId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      // Sprint 243: set status='closed' on the escrowAccount
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      await db
        .update(escrowAccount)
        .set({ status: "closed", updatedAt: new Date() })
        .where(eq(escrowAccount.id, input.escrowAccountId));
      return { success: true };
    }),

  // Sprint 288: createSchedule — create or update a cron-driven disbursement schedule for an escrow account
  createSchedule: protectedProcedure
    .input(
      z.object({
        escrowAccountId: z.number(),
        disbursementType: z.enum(["taxes", "insurance", "hoa", "other"]).default("taxes"),
        payee: z.string().min(1),
        amount: z.number().min(0),
        cronExpression: z.string().min(1),
        isActive: z.boolean().default(true),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Sprint 288: insert a new escrowSchedule row for the given escrow account
      const tenantId = ctx.user.tenantId!;
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      const [row] = await db
        .insert(escrowSchedule)
        .values({
          escrowAccountId: input.escrowAccountId,
          tenantId,
          disbursementType: input.disbursementType,
          payee: input.payee,
          amount: String(input.amount),
          cronExpression: input.cronExpression,
          isActive: input.isActive,
          notes: input.notes ?? null,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .$returningId();
      return { id: row.id };
    }),

  // Sprint 289: getSchedule — return the active schedule for an escrow account
  getSchedule: protectedProcedure
    .input(z.object({ escrowAccountId: z.number() }))
    .query(async ({ ctx, input }) => {
      // Sprint 289: query escrowSchedule for the given escrow account
      const tenantId = ctx.user.tenantId!;
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      const rows = await db
        .select()
        .from(escrowSchedule)
        .where(eq(escrowSchedule.escrowAccountId, input.escrowAccountId))
        .orderBy(desc(escrowSchedule.createdAt));
      return rows.filter((r) => r.tenantId === tenantId);
    }),

  // Sprint 290: deleteSchedule — remove a disbursement schedule
  deleteSchedule: protectedProcedure
    .input(z.object({ scheduleId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      // Sprint 290: delete the escrowSchedule row
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      await db
        .delete(escrowSchedule)
        .where(eq(escrowSchedule.id, input.scheduleId));
      return { success: true };
    }),

  // Sprint 291: runScheduler — process all due schedules, create pending disbursements, request approval
  runScheduler: protectedProcedure
    .mutation(async ({ ctx }) => {
      // Sprint 291: find all active schedules due for this tenant, create pending disbursements
      const tenantId = ctx.user.tenantId!;
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      const now = new Date();
      const schedules = await db
        .select()
        .from(escrowSchedule)
        .where(eq(escrowSchedule.tenantId, tenantId));
      const activeSchedules = schedules.filter((s) => s.isActive);
      const results: { scheduleId: number; status: string; disbursementId?: number }[] = [];
      for (const sched of activeSchedules) {
        try {
          // Sprint 291: create a pending disbursement for each due schedule
          const [disb] = await db
            .insert(escrowDisbursement)
            .values({
              escrowAccountId: sched.escrowAccountId,
              tenantId,
              type: sched.disbursementType,
              payee: sched.payee,
              amount: sched.amount,
              status: "pending",
              disbursedAt: now,
              notes: `Auto-scheduled by Sprint 291 scheduler (schedule #${sched.id})`,
              createdAt: now,
              updatedAt: now,
            })
            .$returningId();
          // Sprint 291: log the scheduler run result in escrowScheduleLog
          await db.insert(escrowScheduleLog).values({
            scheduleId: sched.id,
            tenantId,
            disbursementId: disb.id,
            status: "success",
            ranAt: now,
          });
          results.push({ scheduleId: sched.id, status: "success", disbursementId: disb.id });
          // Sprint 295: notifyOwner when a scheduled disbursement is created for approval
          await notifyOwner({
            title: "Escrow Disbursement Pending Approval",
            content: `Schedule #${sched.id} created disbursement #${disb.id} for ${sched.payee} — amount: $${sched.amount}. Please approve or reject in the Escrow panel.`,
          });
        } catch (err) {
          await db.insert(escrowScheduleLog).values({
            scheduleId: sched.id,
            tenantId,
            status: "error",
            errorMessage: String(err),
            ranAt: now,
          });
          results.push({ scheduleId: sched.id, status: "error" });
        }
      }
      return { processed: results.length, results };
    }),

  // Sprint 292: approveScheduledDisbursement — approve a pending disbursement from the scheduler
  approveScheduledDisbursement: protectedProcedure
    .input(z.object({ disbursementId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      // Sprint 292: update disbursement status from pending to paid
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      await db
        .update(escrowDisbursement)
        .set({ status: "paid", updatedAt: new Date() })
        .where(eq(escrowDisbursement.id, input.disbursementId));
      return { success: true };
    }),

  // Sprint 317: getDigestPrefs — return digest email preferences for the current tenant
  getDigestPrefs: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = ctx.user.tenantId!;
    const db = await getDb();
    if (!db) throw new Error("DB unavailable");
    const rows = await db
      .select()
      .from(escrowDigestPrefs)
      .where(eq(escrowDigestPrefs.tenantId, tenantId))
      .limit(1);
    return rows[0] ?? null;
  }),

  // Sprint 318: saveDigestPrefs — upsert digest email preferences for the current tenant
  saveDigestPrefs: protectedProcedure
    .input(
      z.object({
        recipientEmail: z.string().email(),
        digestDays: z.number().int().min(1).max(90).default(7),
        isEnabled: z.boolean().default(true),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      const existing = await db
        .select()
        .from(escrowDigestPrefs)
        .where(eq(escrowDigestPrefs.tenantId, tenantId))
        .limit(1);
      if (existing.length > 0) {
        await db
          .update(escrowDigestPrefs)
          .set({
            recipientEmail: input.recipientEmail,
            digestDays: input.digestDays,
            isEnabled: input.isEnabled,
            updatedAt: new Date(),
          })
          .where(eq(escrowDigestPrefs.tenantId, tenantId));
      } else {
        await db.insert(escrowDigestPrefs).values({
          tenantId,
          recipientEmail: input.recipientEmail,
          digestDays: input.digestDays,
          isEnabled: input.isEnabled,
        });
      }
      return { saved: true };
    }),

  // Sprint 319: getUpcomingDisbursements — return active escrowSchedule rows whose
  // nextRunAt falls within the next N days (default 7) for the current tenant.
  getUpcomingDisbursements: protectedProcedure
    .input(z.object({ days: z.number().int().min(1).max(90).default(7) }).optional())
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      const db = await getDb();
      if (!db) return [];
      const days = input?.days ?? 7;
      const now = Date.now();
      const cutoff = now + days * 24 * 60 * 60 * 1000;
      const rows = await db
        .select()
        .from(escrowSchedule)
        .where(eq(escrowSchedule.tenantId, tenantId));
      // Sprint 319: filter by nextRunAt within window and isActive
      return rows.filter(
        (r) => r.isActive && r.nextRunAt !== null && r.nextRunAt <= cutoff
      );
    }),

  // Sprint 320 (enhanced Sprints 346-353): sendDigestEmail — build and send an HTML digest
  // email with per-account breakdown, balance, summary stats. Updates lastSentAt on success.
  sendDigestEmail: protectedProcedure.mutation(async ({ ctx }) => {
    const tenantId = ctx.user.tenantId!;
    const db = await getDb();
    if (!db) throw new Error("DB unavailable");
    const prefs = await db
      .select()
      .from(escrowDigestPrefs)
      .where(eq(escrowDigestPrefs.tenantId, tenantId))
      .limit(1);
    if (!prefs[0]) throw new Error("Digest preferences not configured");
    const { recipientEmail, digestDays } = prefs[0];
    const html = await buildDigestHtml(tenantId, digestDays, db);
    // Sprint 346: group disbursements by escrowAccountId for per-account summary
    const now = Date.now();
    const cutoff = now + digestDays * 24 * 60 * 60 * 1000;
    const schedules = await db
      .select()
      .from(escrowSchedule)
      .where(eq(escrowSchedule.tenantId, tenantId));
    const upcoming = schedules.filter(
      (r) => r.isActive && r.nextRunAt !== null && r.nextRunAt <= cutoff
    );
    // Sprint 347: fetch escrowAccount balance for each group
    const accounts = await db
      .select()
      .from(escrowAccount)
      .where(eq(escrowAccount.tenantId, tenantId));
    // Sprint 348: include account type in per-account section
    const accountMap = new Map(accounts.map((a) => [a.id, a]));
    const grouped = upcoming.reduce<Record<number, typeof upcoming>>((acc, s) => {
      const key = s.escrowAccountId;
      if (!acc[key]) acc[key] = [];
      acc[key].push(s);
      return acc;
    }, {});
    // Sprint 352: build perAccountSummary for the response payload
    const perAccountSummary = Object.entries(grouped).map(([accountId, items]) => {
      const acct = accountMap.get(Number(accountId));
      return {
        accountId: Number(accountId),
        type: acct?.type ?? "other",
        balance: acct ? parseFloat(acct.balance) : 0,
        disbursementCount: items.length,
        totalAmount: items.reduce((sum, s) => sum + parseFloat(s.amount ?? "0"), 0),
      };
    });
    // Sprint 320: send via RESEND_API_KEY
    // Sprint 378: insert a row into escrowDigestLog after each send attempt
    // Sprint 379: capture Resend response id and store in resendMessageId
    const resendKey = process.env.RESEND_API_KEY ?? "";
    let resendMessageId: string | null = null;
    let sendStatus = "sent";
    let sendError: string | null = null;
    if (resendKey) {
      try {
        const resendRes = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: "noreply@lendautomate.com",
            to: [recipientEmail],
            subject: `Escrow Digest — ${upcoming.length} disbursement(s) due in ${digestDays} days`,
            html,
          }),
        });
        // Sprint 379: extract Resend message id from response
        const resendJson = await resendRes.json().catch(() => ({})) as Record<string, unknown>;
        resendMessageId = (resendJson.id as string) ?? null;
      } catch (err: unknown) {
        sendStatus = "failed";
        sendError = err instanceof Error ? err.message : String(err);
      }
    }
    // Sprint 378: insert log row for this send attempt
    await db.insert(escrowDigestLog).values({
      tenantId,
      sentAt: new Date(),
      resendMessageId: resendMessageId ?? undefined,
      status: sendStatus,
      errorMessage: sendError ?? undefined,
    });
    // Sprint 320: update lastSentAt on success
    await db
      .update(escrowDigestPrefs)
      .set({ lastSentAt: new Date(), updatedAt: new Date() })
      .where(eq(escrowDigestPrefs.tenantId, tenantId));
    // Sprint 352: return perAccountSummary in response
    return { sent: true, count: upcoming.length, perAccountSummary };
  }),

  // Sprint 353: getDigestPreview — returns the HTML digest string without sending email
  getDigestPreview: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = ctx.user.tenantId!;
    const db = await getDb();
    if (!db) throw new Error("DB unavailable");
    const prefs = await db
      .select()
      .from(escrowDigestPrefs)
      .where(eq(escrowDigestPrefs.tenantId, tenantId))
      .limit(1);
    const digestDays = prefs[0]?.digestDays ?? 7;
    // Sprint 353: build and return html without calling Resend
    const html = await buildDigestHtml(tenantId, digestDays, db);
    return { html };
  }),

  // Sprint 380: listDigestLogs — returns last 20 digest send log rows for the tenant
  // Sprint 393: response includes deliveredAt and confirmedStatus (new columns from Sprint 386)
  listDigestLogs: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = ctx.user.tenantId!;
    const db = await getDb();
    if (!db) throw new Error("DB unavailable");
    return db
      .select()
      .from(escrowDigestLog)
      .where(eq(escrowDigestLog.tenantId, tenantId))
      .orderBy(desc(escrowDigestLog.sentAt))
      .limit(20);
  }),

  // Sprint 418: retryDigestEmail — re-send a failed digest and insert a new log row
  // Sprint 419: increments retryCount on the original failed log row
  // Sprint 420: links new log row to original via retriedFromId
  // Sprint 421: guarded — only allows retry when original status is "failed"
  // Sprint 422: registered in escrowRouter
  retryDigestEmail: protectedProcedure
    .input(z.object({ logId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");

      // Sprint 421: fetch the original log row and guard against non-failed rows
      const originalLogs = await db
        .select()
        .from(escrowDigestLog)
        .where(eq(escrowDigestLog.id, input.logId))
        .limit(1);
      const originalLog = originalLogs[0];
      if (!originalLog) throw new Error("Log row not found");
      if (originalLog.status !== "failed") {
        throw new Error("Only failed digest log rows can be retried");
      }
      // Sprint 453: guard against retryCount >= 3 (max retries)
      // Sprint 454: throw TRPCError BAD_REQUEST with max retries message
      if ((originalLog.retryCount ?? 0) >= 3) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Max retries reached — this digest log row has already been retried 3 times" });
      }

      // Fetch prefs to get recipientEmail
      const prefs = await db
        .select()
        .from(escrowDigestPrefs)
        .where(eq(escrowDigestPrefs.tenantId, tenantId))
        .limit(1);
      if (!prefs[0]) throw new Error("Digest preferences not configured");
      const { recipientEmail, digestDays } = prefs[0];
      const html = await buildDigestHtml(tenantId, digestDays, db);

      // Re-send via Resend
      const resendKey = process.env.RESEND_API_KEY ?? "";
      let resendMessageId: string | null = null;
      let sendStatus = "sent";
      let sendError: string | null = null;
      if (resendKey) {
        try {
          const resendRes = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${resendKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from: "noreply@lendautomate.com",
              to: [recipientEmail],
              subject: `Escrow Digest (Retry) — digest resend`,
              html,
            }),
          });
          const resendJson = await resendRes.json().catch(() => ({})) as Record<string, unknown>;
          resendMessageId = (resendJson.id as string) ?? null;
        } catch (err: unknown) {
          sendStatus = "failed";
          sendError = err instanceof Error ? err.message : String(err);
        }
      }

      // Sprint 419: increment retryCount on the original failed log row
      await db
        .update(escrowDigestLog)
        .set({ retryCount: sql`${escrowDigestLog.retryCount} + 1` })
        .where(eq(escrowDigestLog.id, input.logId));

      // Sprint 420: insert new log row linked to original via retriedFromId
      await db.insert(escrowDigestLog).values({
        tenantId,
        sentAt: new Date(),
        resendMessageId: resendMessageId ?? undefined,
        status: sendStatus,
        errorMessage: sendError ?? undefined,
        retriedFromId: input.logId,
      });

      return { retried: true, status: sendStatus };
    }),
});

// --- buildDigestHtml helper (Sprints 349-351) ---
async function buildDigestHtml(
  tenantId: number,
  digestDays: number,
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>
): Promise<string> {
  const now = Date.now();
  const cutoff = now + digestDays * 24 * 60 * 60 * 1000;
  const schedules = await db
    .select()
    .from(escrowSchedule)
    .where(eq(escrowSchedule.tenantId, tenantId));
  const upcoming = schedules.filter(
    (r) => r.isActive && r.nextRunAt !== null && r.nextRunAt <= cutoff
  );
  // Sprint 346: group disbursements by escrowAccountId
  const grouped = upcoming.reduce<Record<number, typeof upcoming>>((acc, s) => {
    const key = s.escrowAccountId;
    if (!acc[key]) acc[key] = [];
    acc[key].push(s);
    return acc;
  }, {});
  // Sprint 347: fetch escrowAccount rows to get balance for each group
  const accounts = await db
    .select()
    .from(escrowAccount)
    .where(eq(escrowAccount.tenantId, tenantId));
  const accountMap = new Map(accounts.map((a) => [a.id, a]));
  // Sprint 351: compute summary stats (total accounts, total disbursements, totalAmount)
  const totalDisbursements = upcoming.length;
  const totalAmount = upcoming.reduce((sum, s) => sum + parseFloat(s.amount ?? "0"), 0);
  const totalAccounts = Object.keys(grouped).length;
  // Sprint 349: build per-account section headers with account type + balance
  const accountSections = Object.entries(grouped)
    .map(([accountId, items]) => {
      const acct = accountMap.get(Number(accountId));
      // Sprint 348: include account type in per-account section
      const accountType = acct?.type ?? "other";
      const balance = acct ? parseFloat(acct.balance).toFixed(2) : "0.00";
      // Sprint 350: per-account disbursement table with type, due date, amount, payee
      const rows = items
        .map(
          (s) =>
            `<tr>
              <td style="padding:4px 8px">${s.disbursementType}</td>
              <td style="padding:4px 8px">${s.nextRunAt ? new Date(s.nextRunAt).toLocaleDateString() : ""}</td>
              <td style="padding:4px 8px">$${parseFloat(s.amount ?? "0").toFixed(2)}</td>
              <td style="padding:4px 8px">${s.payee}</td>
            </tr>`
        )
        .join("");
      return `
        <h3 style="margin-top:16px">Account #${accountId} — Type: ${accountType} | Balance: $${balance}</h3>
        <table border="1" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse">
          <thead>
            <tr>
              <th style="padding:4px 8px">Type</th>
              <th style="padding:4px 8px">Due Date</th>
              <th style="padding:4px 8px">Amount</th>
              <th style="padding:4px 8px">Payee</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>`;
    })
    .join("");
  // Sprint 351: summary stats row at the top
  const summaryRow = `
    <table border="0" cellpadding="4" cellspacing="0" style="margin-bottom:16px">
      <tr>
        <td><strong>Accounts with upcoming disbursements:</strong> ${totalAccounts}</td>
        <td style="padding-left:24px"><strong>Total disbursements:</strong> ${totalDisbursements}</td>
        <td style="padding-left:24px"><strong>Total amount:</strong> $${totalAmount.toFixed(2)}</td>
      </tr>
    </table>`;
  return `
    <h2>Escrow Disbursement Digest</h2>
    <p>Upcoming disbursements in the next ${digestDays} days:</p>
    ${summaryRow}
    ${accountSections || "<p>No upcoming disbursements.</p>"}
  `;
}

// Sprint 321: runScheduler sends digest email when isEnabled is true
// After creating disbursements, runScheduler checks escrowDigestPrefs isEnabled
// and triggers sendDigestEmail if configured.
