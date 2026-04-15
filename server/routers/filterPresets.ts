import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb, requireDb } from "../db";
import { filterPresets, filterPresetUses, userRoles } from "../../drizzle/schema";
import { eq, and, or, sql, inArray, desc, count, gte } from "drizzle-orm";
import { users } from "../../drizzle/schema";

/**
 * Sharing semantics:
 *   isShared = false                              → private (only owner sees it)
 *   isShared = true, sharedWithTeamIds = null     → broadcast to all tenant officers
 *   isShared = true, sharedWithTeamIds = "[\"uw\",\"lo\"]" → visible only to members of those teams
 *
 * Expiry semantics:
 *   expiresAt = null   → no expiry (preset lives indefinitely)
 *   expiresAt = <date> → preset is hidden from shared views after this date (owner still sees it)
 *
 * Team membership is determined by user_roles.scopeType = 'team' and scopeId matching.
 */

export const filterPresetsRouter = router({
  /**
   * List presets for the current user on a given page.
   * Returns own presets + any shared presets the user is entitled to see.
   * Expired shared presets are hidden from non-owners.
   */
  list: protectedProcedure
    .input(z.object({ page: z.string().min(1).max(64) }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      const userId = (ctx.user as any).id;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await requireDb();

      // Fetch own presets OR any shared presets from the same tenant
      const rows = await db
        .select()
        .from(filterPresets)
        .where(
          and(
            eq(filterPresets.tenantId, tenantId),
            eq(filterPresets.page, input.page),
            or(
              eq(filterPresets.userId, userId),
              eq(filterPresets.isShared, true)
            )
          )
        )
        .orderBy(filterPresets.createdAt);

      // Resolve user's team scopeIds for team-scoped filtering
      const userRoleRows = await db
        .select({ scopeId: userRoles.scopeId })
        .from(userRoles)
        .where(and(eq(userRoles.userId, userId), eq(userRoles.tenantId, tenantId)));
      const myTeamIds = new Set(
        userRoleRows.map((r) => r.scopeId).filter((s): s is string => !!s)
      );

      // Fetch usage counts for all returned presets
      const presetIds = rows.map((r) => r.id);
      let usageCounts: Record<number, number> = {};
      if (presetIds.length > 0) {
        const usageRows = await db
          .select({
            presetId: filterPresetUses.presetId,
            count: sql<number>`COUNT(*)`.as("count"),
          })
          .from(filterPresetUses)
          .where(inArray(filterPresetUses.presetId, presetIds))
          .groupBy(filterPresetUses.presetId);
        for (const row of usageRows) {
          usageCounts[row.presetId] = Number(row.count);
        }
      }

      const now = new Date();

      return rows
        .filter((r) => {
          if (r.userId === userId) return true; // always include own (even expired)
          if (!r.isShared) return false;
          // Hide expired shared presets from non-owners
          if (r.expiresAt && r.expiresAt < now) return false;
          if (r.sharedWithTeamIds === null) return true; // broadcast to all tenant
          try {
            const teamIds: string[] = JSON.parse(r.sharedWithTeamIds);
            return teamIds.some((tid) => myTeamIds.has(tid));
          } catch {
            return false;
          }
        })
        .map((r) => ({
          id: r.id,
          name: r.name,
          filters: JSON.parse(r.filters) as Record<string, unknown>,
          isShared: r.isShared,
          sharedWithTeamIds: r.sharedWithTeamIds
            ? (JSON.parse(r.sharedWithTeamIds) as string[])
            : null,
          expiresAt: r.expiresAt ?? null,
          isExpired: r.expiresAt ? r.expiresAt < now : false,
          ownedByMe: r.userId === userId,
          useCount: usageCounts[r.id] ?? 0,
          createdAt: r.createdAt,
        }));
    }),

  /** Save a new named preset. */
  save: protectedProcedure
    .input(
      z.object({
        page: z.string().min(1).max(64),
        name: z.string().min(1).max(128),
        filters: z.record(z.string(), z.unknown()),
        isShared: z.boolean().default(false),
        /** null = broadcast to all tenant; string[] = restrict to specific team scopeIds */
        sharedWithTeamIds: z.array(z.string()).nullable().default(null),
        /** Optional expiry date for shared presets (ISO string or null) */
        expiresAt: z.string().datetime().nullable().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      const userId = (ctx.user as any).id;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await requireDb();
      const [result] = await db.insert(filterPresets).values({
        tenantId,
        userId,
        page: input.page,
        name: input.name,
        filters: JSON.stringify(input.filters),
        isShared: input.isShared,
        sharedWithTeamIds: input.sharedWithTeamIds
          ? JSON.stringify(input.sharedWithTeamIds)
          : null,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      });
      return {
        id: (result as any).insertId,
        name: input.name,
        isShared: input.isShared,
        sharedWithTeamIds: input.sharedWithTeamIds,
        expiresAt: input.expiresAt ?? null,
      };
    }),

  /** Rename an existing preset (only the owner can rename). */
  rename: protectedProcedure
    .input(z.object({ id: z.number().int().positive(), name: z.string().min(1).max(128) }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      const userId = (ctx.user as any).id;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await requireDb();
      await db
        .update(filterPresets)
        .set({ name: input.name })
        .where(
          and(
            eq(filterPresets.id, input.id),
            eq(filterPresets.tenantId, tenantId),
            eq(filterPresets.userId, userId)
          )
        );
      return { success: true };
    }),

  /**
   * Renew a preset's expiry (extend or clear it).
   * Only the owner can renew.
   */
  renew: protectedProcedure
    .input(
      z.object({
        id: z.number().int().positive(),
        /** New expiry date (ISO string) or null to remove expiry */
        expiresAt: z.string().datetime().nullable(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      const userId = (ctx.user as any).id;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await requireDb();
      await db
        .update(filterPresets)
        .set({ expiresAt: input.expiresAt ? new Date(input.expiresAt) : null })
        .where(
          and(
            eq(filterPresets.id, input.id),
            eq(filterPresets.tenantId, tenantId),
            eq(filterPresets.userId, userId)
          )
        );
      return { success: true, expiresAt: input.expiresAt };
    }),

  /**
   * Toggle the isShared flag and optionally set sharedWithTeamIds.
   * Only the owner can share/unshare their own preset.
   * Returns the previous state so the caller can issue an undo.
   */
  toggleShare: protectedProcedure
    .input(
      z.object({
        id: z.number().int().positive(),
        isShared: z.boolean(),
        /** null = broadcast to all tenant; string[] = restrict to specific teams */
        sharedWithTeamIds: z.array(z.string()).nullable().default(null),
        /** Optional expiry when sharing */
        expiresAt: z.string().datetime().nullable().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      const userId = (ctx.user as any).id;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await requireDb();

      // Verify ownership and capture previous state for undo
      const [existing] = await db
        .select({
          id: filterPresets.id,
          userId: filterPresets.userId,
          isShared: filterPresets.isShared,
          sharedWithTeamIds: filterPresets.sharedWithTeamIds,
          expiresAt: filterPresets.expiresAt,
        })
        .from(filterPresets)
        .where(
          and(
            eq(filterPresets.id, input.id),
            eq(filterPresets.tenantId, tenantId),
            eq(filterPresets.userId, userId)
          )
        );
      if (!existing) {
        throw new TRPCError({ code: "FORBIDDEN", message: "You can only share your own presets" });
      }

      const prevIsShared = existing.isShared;
      const prevSharedWithTeamIds = existing.sharedWithTeamIds
        ? (JSON.parse(existing.sharedWithTeamIds) as string[])
        : null;
      const prevExpiresAt = existing.expiresAt ?? null;

      await db
        .update(filterPresets)
        .set({
          isShared: input.isShared,
          sharedWithTeamIds: input.isShared
            ? (input.sharedWithTeamIds ? JSON.stringify(input.sharedWithTeamIds) : null)
            : null,
          expiresAt: input.isShared
            ? (input.expiresAt ? new Date(input.expiresAt) : null)
            : null,
        })
        .where(eq(filterPresets.id, input.id));

      return {
        success: true,
        isShared: input.isShared,
        sharedWithTeamIds: input.sharedWithTeamIds,
        expiresAt: input.expiresAt ?? null,
        /** Previous state — pass back to toggleShare to undo */
        prev: {
          isShared: prevIsShared,
          sharedWithTeamIds: prevSharedWithTeamIds,
          expiresAt: prevExpiresAt ? prevExpiresAt.toISOString() : null,
        },
      };
    }),

  /**
   * Log a preset application event (called whenever a preset is applied).
   * Used to compute "Used N times" badge.
   */
  logUse: protectedProcedure
    .input(z.object({ presetId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      const userId = (ctx.user as any).id;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await requireDb();
      // Verify the preset exists and belongs to this tenant
      const [existing] = await db
        .select()
        .from(filterPresets)
        .where(
          and(
            eq(filterPresets.id, input.presetId),
            eq(filterPresets.tenantId, tenantId)
          )
        )
        .limit(1);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Preset not found" });
      await db.insert(filterPresetUses).values({
        presetId: input.presetId,
        userId,
        tenantId,
      });
      return { success: true };
    }),

  /**
   * Top Presets leaderboard — returns the top N presets by use count for the tenant.
   * Used on the Analytics / IAM page to surface the most valuable filter combinations.
   */
  topPresets: protectedProcedure
    .input(
      z.object({
        limit: z.number().int().min(1).max(50).default(10),
        page: z.enum(["loans", "deals", "all"]).default("all"),
        /**
         * Time-range window in days.
         * 7 = last 7 days, 30 = last 30 days, 90 = last 90 days, 0 = all time.
         */
        days: z.number().int().min(0).max(365).default(0),
      })
    )
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });

      const db = await requireDb();

      const presetConditions = [eq(filterPresets.tenantId, tenantId)];
      if (input.page !== "all") {
        presetConditions.push(eq(filterPresets.page, input.page));
      }

      // Build time-range filter on filter_preset_uses.createdAt
      const usageConditions = input.days > 0
        ? [gte(filterPresetUses.createdAt, new Date(Date.now() - input.days * 24 * 60 * 60 * 1000))]
        : [];

      // When a time-range is active we need to count only uses within the window.
      // We achieve this with a conditional count: COUNT(CASE WHEN uses.created_at >= cutoff THEN 1 END)
      const useCountExpr = input.days > 0
        ? sql<number>`COUNT(CASE WHEN ${filterPresetUses.createdAt} >= ${new Date(Date.now() - input.days * 24 * 60 * 60 * 1000)} THEN 1 END)`.as("use_count")
        : count(filterPresetUses.id);

      const rows = await db
        .select({
          id: filterPresets.id,
          name: filterPresets.name,
          page: filterPresets.page,
          isShared: filterPresets.isShared,
          expiresAt: filterPresets.expiresAt,
          ownerName: users.name,
          ownerEmail: users.email,
          useCount: useCountExpr,
        })
        .from(filterPresets)
        .leftJoin(filterPresetUses, eq(filterPresets.id, filterPresetUses.presetId))
        .leftJoin(users, eq(filterPresets.userId, users.id))
        .where(and(...presetConditions))
        .groupBy(
          filterPresets.id,
          filterPresets.name,
          filterPresets.page,
          filterPresets.isShared,
          filterPresets.expiresAt,
          users.name,
          users.email
        )
        .orderBy(desc(useCountExpr))
        .limit(input.limit);

      return rows.map((r, i) => ({
        ...r,
        useCount: Number(r.useCount),
        rank: i + 1,
        timeRangeDays: input.days,
      }));
    }),

  /**
   * Usage heatmap: returns per-day-of-week and per-hour-of-day use counts
   * for a specific preset over the last N days (default 90).
   * Used by the TopPresetsLeaderboard to render a calendar-style heatmap.
   */
  getUsageHeatmap: protectedProcedure
    .input(
      z.object({
        presetId: z.number().int().positive(),
        days: z.number().int().min(7).max(365).default(90),
      })
    )
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });

      const db = await requireDb();
      const cutoff = new Date(Date.now() - input.days * 24 * 60 * 60 * 1000);

      // Verify the preset belongs to this tenant
      const [preset] = await db
        .select({ id: filterPresets.id })
        .from(filterPresets)
        .where(and(eq(filterPresets.id, input.presetId), eq(filterPresets.tenantId, tenantId)))
        .limit(1);

      if (!preset) throw new TRPCError({ code: "NOT_FOUND" });

      // Aggregate by day-of-week (0=Sun … 6=Sat) using DAYOFWEEK (MySQL: 1=Sun, 7=Sat → subtract 1)
      const byDow = await db
        .select({
          dow: sql<number>`DAYOFWEEK(${filterPresetUses.createdAt}) - 1`.as("dow"),
          count: count(filterPresetUses.id).as("count"),
        })
        .from(filterPresetUses)
        .where(
          and(
            eq(filterPresetUses.presetId, input.presetId),
            gte(filterPresetUses.createdAt, cutoff)
          )
        )
        .groupBy(sql`DAYOFWEEK(${filterPresetUses.createdAt})`);

      // Aggregate by hour-of-day (0–23)
      const byHour = await db
        .select({
          hour: sql<number>`HOUR(${filterPresetUses.createdAt})`.as("hour"),
          count: count(filterPresetUses.id).as("count"),
        })
        .from(filterPresetUses)
        .where(
          and(
            eq(filterPresetUses.presetId, input.presetId),
            gte(filterPresetUses.createdAt, cutoff)
          )
        )
        .groupBy(sql`HOUR(${filterPresetUses.createdAt})`);

      // Build full 7-slot DOW array (0–6) and 24-slot hour array (0–23)
      const dowMap = new Map(byDow.map((r) => [Number(r.dow), Number(r.count)]));
      const hourMap = new Map(byHour.map((r) => [Number(r.hour), Number(r.count)]));

      const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      const dowData = DAYS.map((label, i) => ({ label, count: dowMap.get(i) ?? 0 }));
      const hourData = Array.from({ length: 24 }, (_, h) => ({
        label: h === 0 ? "12am" : h < 12 ? `${h}am` : h === 12 ? "12pm" : `${h - 12}pm`,
        count: hourMap.get(h) ?? 0,
      }));

      return {
        presetId: input.presetId,
        days: input.days,
        totalUses: byDow.reduce((s, r) => s + Number(r.count), 0),
        byDayOfWeek: dowData,
        byHourOfDay: hourData,
      };
    }),

  /**
   * Get individual usage events for a preset, optionally filtered by dayOfWeek or hourOfDay.
   * Used by the heatmap drill-down sheet in TopPresetsLeaderboard.
   */
  getUsageDetail: protectedProcedure
    .input(
      z.object({
        presetId: z.number().int().positive(),
        dayOfWeek: z.number().int().min(0).max(6).optional(), // 0=Sunday
        hourOfDay: z.number().int().min(0).max(23).optional(),
        limit: z.number().int().min(1).max(100).default(50),
        offset: z.number().int().min(0).default(0),
      })
    )
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await requireDb();

      // Verify the preset belongs to this tenant
      const [preset] = await db
        .select({ id: filterPresets.id, name: filterPresets.name })
        .from(filterPresets)
        .where(and(eq(filterPresets.id, input.presetId), eq(filterPresets.tenantId, tenantId)))
        .limit(1);
      if (!preset) throw new TRPCError({ code: "NOT_FOUND" });

      const conditions: ReturnType<typeof eq>[] = [
        eq(filterPresetUses.presetId, input.presetId),
      ];

      if (input.dayOfWeek !== undefined) {
        conditions.push(
          sql`DAYOFWEEK(${filterPresetUses.usedAt}) - 1 = ${input.dayOfWeek}` as any
        );
      }
      if (input.hourOfDay !== undefined) {
        conditions.push(
          sql`HOUR(${filterPresetUses.usedAt}) = ${input.hourOfDay}` as any
        );
      }

      const rows = await db
        .select({
          id: filterPresetUses.id,
          usedAt: filterPresetUses.usedAt,
          page: filterPresetUses.page,
          userId: filterPresetUses.userId,
          userName: users.name,
          userEmail: users.email,
        })
        .from(filterPresetUses)
        .leftJoin(users, eq(filterPresetUses.userId, users.id))
        .where(and(...conditions))
        .orderBy(desc(filterPresetUses.usedAt))
        .limit(input.limit)
        .offset(input.offset);

      const [{ total }] = await db
        .select({ total: count() })
        .from(filterPresetUses)
        .where(and(...conditions));

      return {
        presetId: input.presetId,
        presetName: preset.name,
        rows,
        total: Number(total),
        limit: input.limit,
        offset: input.offset,
      };
    }),

  /** Delete a preset (only the owner can delete). */
  delete: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      const userId = (ctx.user as any).id;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await requireDb();
      await db
        .delete(filterPresets)
        .where(
          and(
            eq(filterPresets.id, input.id),
            eq(filterPresets.tenantId, tenantId),
            eq(filterPresets.userId, userId)
          )
        );
      return { success: true };
    }),
});
