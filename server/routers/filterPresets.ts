import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { filterPresets } from "../../drizzle/schema";
import { eq, and } from "drizzle-orm";

export const filterPresetsRouter = router({
  // List all presets for the current user on a given page
  list: protectedProcedure
    .input(z.object({ page: z.string().min(1).max(64) }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      const userId = (ctx.user as any).id;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await getDb();
      const rows = await db
        .select()
        .from(filterPresets)
        .where(
          and(
            eq(filterPresets.tenantId, tenantId),
            eq(filterPresets.userId, userId),
            eq(filterPresets.page, input.page)
          )
        )
        .orderBy(filterPresets.createdAt);
      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        filters: JSON.parse(r.filters) as Record<string, unknown>,
        createdAt: r.createdAt,
      }));
    }),

  // Save a new named preset
  save: protectedProcedure
    .input(
      z.object({
        page: z.string().min(1).max(64),
        name: z.string().min(1).max(128),
        filters: z.record(z.string(), z.unknown()),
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
      });
      return { id: (result as any).insertId, name: input.name };
    }),

  // Rename an existing preset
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

  // Delete a preset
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
