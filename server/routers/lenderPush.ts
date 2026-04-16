/**
 * lenderPush router — Web Push subscription management for lender-side users.
 * Mirrors the investorPortal push procedures but uses protectedProcedure (JWT auth).
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb, requireDb } from "../db";
import { lenderPushSubscriptions, lenderNotifications, lenderNotificationDigestPrefs } from "../../drizzle/schema";
import { eq, and, isNull, desc } from "drizzle-orm";
import { ENV } from "../_core/env";
import { sendPushNotification } from "../_core/webPush";

export const lenderPushRouter = router({
  /** Subscribe the current user's device to push notifications */
  subscribe: protectedProcedure
    .input(z.object({
      endpoint: z.string().url(),
      p256dh: z.string().min(1),
      auth: z.string().min(1),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      // Upsert by endpoint — update keys if already exists
      const existing = await db
        .select({ id: lenderPushSubscriptions.id })
        .from(lenderPushSubscriptions)
        .where(eq(lenderPushSubscriptions.endpoint, input.endpoint))
        .limit(1);

      if (existing.length > 0) {
        await db.update(lenderPushSubscriptions)
          .set({ p256dh: input.p256dh, auth: input.auth })
          .where(eq(lenderPushSubscriptions.id, existing[0].id));
      } else {
        await db.insert(lenderPushSubscriptions).values({
          userId: ctx.user.id,
          tenantId,
          endpoint: input.endpoint,
          p256dh: input.p256dh,
          auth: input.auth,
        });
      }
      return { subscribed: true };
    }),

  /** Unsubscribe the current user's device */
  unsubscribe: protectedProcedure
    .input(z.object({ endpoint: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      await db.delete(lenderPushSubscriptions)
        .where(
          and(
            eq(lenderPushSubscriptions.userId, Number(ctx.user.id)),
            eq(lenderPushSubscriptions.endpoint, input.endpoint)
          )
        );
      return { unsubscribed: true };
    }),

  /** Get push preferences for the current user (first subscription found) */
  getPreferences: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    const [sub] = await db
      .select()
      .from(lenderPushSubscriptions)
      .where(eq(lenderPushSubscriptions.userId, Number(ctx.user.id)))
      .limit(1);
    return sub ?? null;
  }),

  /** Update per-event toggles for the current user's subscriptions */
  updatePreferences: protectedProcedure
    .input(z.object({
      notifyNewDeals: z.boolean().optional(),
      notifyLoanPayments: z.boolean().optional(),
      notifyCapitalCallFunded: z.boolean().optional(),
      notifyDocUploads: z.boolean().optional(),
      quietHoursEnabled: z.boolean().optional(),
      quietHoursStart: z.number().int().min(0).max(23).optional(),
      quietHoursEnd: z.number().int().min(0).max(23).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const update: Record<string, number> = {};
      if (input.notifyNewDeals !== undefined) update.notifyNewDeals = input.notifyNewDeals ? 1 : 0;
      if (input.notifyLoanPayments !== undefined) update.notifyLoanPayments = input.notifyLoanPayments ? 1 : 0;
      if (input.notifyCapitalCallFunded !== undefined) update.notifyCapitalCallFunded = input.notifyCapitalCallFunded ? 1 : 0;
      if (input.notifyDocUploads !== undefined) update.notifyDocUploads = input.notifyDocUploads ? 1 : 0;
      if (input.quietHoursEnabled !== undefined) update.quietHoursEnabled = input.quietHoursEnabled ? 1 : 0;
      if (input.quietHoursStart !== undefined) update.quietHoursStart = input.quietHoursStart;
      if (input.quietHoursEnd !== undefined) update.quietHoursEnd = input.quietHoursEnd;
      if (Object.keys(update).length === 0) return { updated: false };
      await db.update(lenderPushSubscriptions)
        .set(update)
        .where(eq(lenderPushSubscriptions.userId, Number(ctx.user.id)));
      return { updated: true };
    }),

  /** Returns the VAPID public key for the frontend to use when subscribing */
  getVapidPublicKey: protectedProcedure.query(() => {
    return { vapidPublicKey: ENV.vapidPublicKey ?? "" };
  }),

  /** Send a test push notification to the current user's subscribed devices */
  sendTestNotification: protectedProcedure.mutation(async ({ ctx }) => {
    const db = await requireDb();
    const subs = await db
      .select()
      .from(lenderPushSubscriptions)
      .where(eq(lenderPushSubscriptions.userId, Number(ctx.user.id)));
    if (!subs.length) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "No push subscription found. Enable notifications first." });
    }
    let sent = 0;
    for (const sub of subs) {
      const result = await sendPushNotification(
        { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
        {
          title: "Test Notification",
          body: "Push notifications are working correctly on this device.",
          url: "/notifications",
          icon: "/icons/icon-192.png",
          badge: "/icons/icon-192.png",
          tag: "test-notification",
        }
      );
      if (result.ok) sent++;
    }
    return { sent, total: subs.length };
  }),

  /** Get unread notification count for the sidebar badge */
  getUnreadNotificationCount: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    const rows = await db
      .select({ id: lenderNotifications.id })
      .from(lenderNotifications)
      .where(
        and(
          eq(lenderNotifications.userId, Number(ctx.user.id)),
          isNull(lenderNotifications.readAt)
        )
      );
    return { count: rows.length };
  }),

  /** Get last 30 notifications for the current user */
  getNotificationHistory: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    const rows = await db
      .select()
      .from(lenderNotifications)
      .where(eq(lenderNotifications.userId, Number(ctx.user.id)))
      .orderBy(desc(lenderNotifications.createdAt))
      .limit(30);
    return { notifications: rows };
  }),

  /** Mark notifications as read */
  markNotificationsRead: protectedProcedure
    .input(z.object({ ids: z.array(z.number()).optional() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const now = new Date();
      if (input.ids && input.ids.length > 0) {
        for (const id of input.ids) {
          await db.update(lenderNotifications)
            .set({ readAt: now })
            .where(and(eq(lenderNotifications.id, id), eq(lenderNotifications.userId, Number(ctx.user.id))));
        }
      } else {
        // Mark all unread
        await db.update(lenderNotifications)
          .set({ readAt: now })
          .where(
            and(
              eq(lenderNotifications.userId, Number(ctx.user.id)),
              isNull(lenderNotifications.readAt)
            )
          );
      }
      return { marked: true };
    }),

  /** Get the current user's digest preference */
  getDigestPreference: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    const tenantId = ctx.user.tenantId! ?? ctx.user.id;
    const pref = await db
      .select()
      .from(lenderNotificationDigestPrefs)
      .where(
        and(
          eq(lenderNotificationDigestPrefs.userId, Number(ctx.user.id)),
          eq(lenderNotificationDigestPrefs.tenantId, tenantId)
        )
      )
      .limit(1)
      .then(r => r[0]);
    return { preference: pref || { digestFrequency: "disabled", lastDigestSentAt: null } };
  }),

  /** Update the current user's digest preference */
  updateDigestPreference: protectedProcedure
    .input(z.object({
      digestFrequency: z.enum(["daily", "weekly", "disabled"]),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const existing = await db
        .select({ id: lenderNotificationDigestPrefs.id })
        .from(lenderNotificationDigestPrefs)
        .where(
          and(
            eq(lenderNotificationDigestPrefs.userId, Number(ctx.user.id)),
            eq(lenderNotificationDigestPrefs.tenantId, tenantId)
          )
        )
        .limit(1);
      if (existing.length > 0) {
        await db.update(lenderNotificationDigestPrefs)
          .set({ digestFrequency: input.digestFrequency })
          .where(eq(lenderNotificationDigestPrefs.id, existing[0].id));
      } else {
        await db.insert(lenderNotificationDigestPrefs).values({
          userId: ctx.user.id,
          tenantId,
          digestFrequency: input.digestFrequency,
        });
      }
      return { updated: true };
    }),

  /** Unsubscribe from digest emails */
  unsubscribeFromDigest: protectedProcedure.mutation(async ({ ctx }) => {
    const db = await requireDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    const tenantId = ctx.user.tenantId! ?? ctx.user.id;
    await db.update(lenderNotificationDigestPrefs)
      .set({ digestFrequency: "disabled" })
      .where(
        and(
          eq(lenderNotificationDigestPrefs.userId, Number(ctx.user.id)),
          eq(lenderNotificationDigestPrefs.tenantId, tenantId)
        )
      );
    return { unsubscribed: true };
  }),
});
