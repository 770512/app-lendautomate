import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { filterPresets, userRoles } from "../../drizzle/schema";
import { eq, and, or } from "drizzle-orm";

/**
 * Sharing semantics:
 *   isShared = false                              → private (only owner sees it)
 *   isShared = true, sharedWithTeamIds = null     → broadcast to all tenant officers
 *   isShared = true, sharedWithTeamIds = "[\"uw\",\"lo\"]" → visible only to members of those teams
 *
 * Team membership is determined by user_roles.scopeType = 'team' and scopeId matching.
 * Since there is no dedicated teams table, scopeId strings from user_roles are used as
 * team identifiers (e.g. "underwriting", "origination", "east-coast").
 */

export const filterPresetsRouter = router({
  /**
   * List presets for the current user on a given page.
   * Returns own presets + any shared presets the user is entitled to see.
   */
  list: protectedProcedure
    .input(z.object({ page: z.string().min(1).max(64) }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      const userId = (ctx.user as any).id;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await getDb();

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

      return rows
        .filter((r) => {
          if (r.userId === userId) return true; // always include own
          if (!r.isShared) return false;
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
          ownedByMe: r.userId === userId,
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
      })
    )
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      const userId = (ctx.user as any).id;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await getDb();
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
      });
      return {
        id: (result as any).insertId,
        name: input.name,
        isShared: input.isShared,
        sharedWithTeamIds: input.sharedWithTeamIds,
      };
    }),

  /** Rename an existing preset (only the owner can rename). */
  rename: protectedProcedure
    .input(z.object({ id: z.number().int().positive(), name: z.string().min(1).max(128) }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      const userId = (ctx.user as any).id;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await getDb();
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
      })
    )
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      const userId = (ctx.user as any).id;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await getDb();

      // Verify ownership and capture previous state for undo
      const [existing] = await db
        .select({
          id: filterPresets.id,
          userId: filterPresets.userId,
          isShared: filterPresets.isShared,
          sharedWithTeamIds: filterPresets.sharedWithTeamIds,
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

      await db
        .update(filterPresets)
        .set({
          isShared: input.isShared,
          // Clear team scope when unsharing; set it when sharing
          sharedWithTeamIds: input.isShared
            ? (input.sharedWithTeamIds ? JSON.stringify(input.sharedWithTeamIds) : null)
            : null,
        })
        .where(eq(filterPresets.id, input.id));

      return {
        success: true,
        isShared: input.isShared,
        sharedWithTeamIds: input.sharedWithTeamIds,
        /** Previous state — pass back to toggleShare to undo */
        prev: { isShared: prevIsShared, sharedWithTeamIds: prevSharedWithTeamIds },
      };
    }),

  /** Delete a preset (only the owner can delete). */
  delete: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      const userId = (ctx.user as any).id;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await getDb();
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
