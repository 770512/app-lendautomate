import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { filterPresets } from "../../drizzle/schema";
import { eq, and, or } from "drizzle-orm";

export const filterPresetsRouter = router({
  /**
   * List presets for the current user on a given page.
   * Returns own presets + any tenant-shared presets from colleagues.
   * Shared presets from other users are marked with isShared=true and ownedByMe=false.
   */
  list: protectedProcedure
    .input(z.object({ page: z.string().min(1).max(64) }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      const userId = (ctx.user as any).id;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await getDb();
      // Fetch own presets OR shared presets from the same tenant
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
      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        filters: JSON.parse(r.filters) as Record<string, unknown>,
        isShared: r.isShared,
        ownedByMe: r.userId === userId,
        createdAt: r.createdAt,
      }));
    }),

  /** Save a new named preset (private by default). */
  save: protectedProcedure
    .input(
      z.object({
        page: z.string().min(1).max(64),
        name: z.string().min(1).max(128),
        filters: z.record(z.string(), z.unknown()),
        isShared: z.boolean().default(false),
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
      });
      return { id: (result as any).insertId, name: input.name, isShared: input.isShared };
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
   * Toggle the isShared flag on a preset.
   * Only the owner can share/unshare their own preset.
   */
  toggleShare: protectedProcedure
    .input(z.object({ id: z.number().int().positive(), isShared: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      const userId = (ctx.user as any).id;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await getDb();
      // Verify ownership before toggling
      const [existing] = await db
        .select({ id: filterPresets.id, userId: filterPresets.userId })
        .from(filterPresets)
        .where(
          and(
            eq(filterPresets.id, input.id),
            eq(filterPresets.tenantId, tenantId),
            eq(filterPresets.userId, userId)
          )
        );
      if (!existing) throw new TRPCError({ code: "FORBIDDEN", message: "You can only share your own presets" });
      await db
        .update(filterPresets)
        .set({ isShared: input.isShared })
        .where(eq(filterPresets.id, input.id));
      return { success: true, isShared: input.isShared };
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
