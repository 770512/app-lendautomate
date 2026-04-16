import { z } from "zod";
import { router, protectedProcedure, adminProcedure } from "../_core/trpc";
import { getDb, requireDb } from "../db";
import { helpVideos } from "../../drizzle/schema";
import { eq, and } from "drizzle-orm";

export const helpVideosRouter = router({
  // ─── List all videos for current tenant ───────────────────────────────────
  list: protectedProcedure
    .input(z.object({
      route: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      const where = input.route
        ? and(
            eq(helpVideos.tenantId, Number(ctx.user.tenantId!)),
            eq(helpVideos.route, input.route)
          )
        : eq(helpVideos.tenantId, Number(ctx.user.tenantId!));

      const videos = await db
        .select()
        .from(helpVideos)
        .where(where)
        .orderBy(helpVideos.displayOrder, helpVideos.createdAt);

      return videos;
    }),

  // ─── Create video (admin) ──────────────────────────────────────────────────
  create: adminProcedure
    .input(
      z.object({
        route: z.string(),
        sectionTitle: z.string().optional(),
        embedUrl: z.string().url(),
        title: z.string(),
        description: z.string().optional(),
        duration: z.string().optional(),
        thumbnailUrl: z.string().url().optional(),
        displayOrder: z.number().default(0),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const result = await db.insert(helpVideos).values({
        tenantId: ctx.user.tenantId!,
        ...input,
      });
      return { id: (result as any).insertId as number };
    }),

  // ─── Update video (admin) ──────────────────────────────────────────────────
  update: adminProcedure
    .input(
      z.object({
        id: z.number(),
        route: z.string().optional(),
        sectionTitle: z.string().optional().nullable(),
        embedUrl: z.string().url().optional(),
        title: z.string().optional(),
        description: z.string().optional().nullable(),
        duration: z.string().optional().nullable(),
        thumbnailUrl: z.string().url().optional().nullable(),
        displayOrder: z.number().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const { id, ...updates } = input;
      await db
        .update(helpVideos)
        .set(updates)
        .where(
          and(
            eq(helpVideos.id, id),
            eq(helpVideos.tenantId, Number(ctx.user.tenantId!))
          )
        );
      return { success: true };
    }),

  // ─── Delete video (admin) ──────────────────────────────────────────────────
  delete: adminProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      await db
        .delete(helpVideos)
        .where(
          and(
            eq(helpVideos.id, input.id),
            eq(helpVideos.tenantId, Number(ctx.user.tenantId!))
          )
        );
      return { success: true };
    }),

  // ─── Reorder videos (admin) ────────────────────────────────────────────────
  reorder: adminProcedure
    .input(
      z.object({
        updates: z.array(
          z.object({
            id: z.number(),
            displayOrder: z.number(),
          })
        ),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      for (const { id, displayOrder } of input.updates) {
        await db
          .update(helpVideos)
          .set({ displayOrder })
          .where(
            and(
              eq(helpVideos.id, id),
              eq(helpVideos.tenantId, Number(ctx.user.tenantId!))
            )
          );
      }
      return { success: true };
    }),
});
