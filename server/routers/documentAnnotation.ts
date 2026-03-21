/**
 * Document Annotation Router
 * Sprints 511-515
 */
import { z } from "zod";
import { eq, and, asc } from "drizzle-orm";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { documentAnnotation } from "../../drizzle/schema";

// ─── Sprint 511: addAnnotation ────────────────────────────────────────────────
// Sprint 511: addAnnotation — insert a new highlight or comment annotation for a document.
// Sprint 512: validates jobId, annotationType, page, position (x/y/width/height), selectedText, comment.
// Sprint 513: associates the annotation with the current user (createdBy) and tenant.
const addAnnotation = protectedProcedure
  .input(
    z.object({
      jobId: z.number(),
      annotationType: z.enum(["highlight", "comment"]).default("highlight"),
      page: z.number().int().min(1).default(1),
      position: z.object({
        x: z.number(),
        y: z.number(),
        width: z.number(),
        height: z.number(),
      }),
      selectedText: z.string().optional(),
      comment: z.string().optional(),
    })
  )
  .mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new Error("DB unavailable");
    const tenantId = ctx.user.tenantId!;
    // Sprint 513: insert annotation with createdBy = current user
    await db.insert(documentAnnotation).values({
      jobId: input.jobId,
      tenantId,
      createdBy: ctx.user.id,
      annotationType: input.annotationType,
      page: input.page,
      position: input.position,
      selectedText: input.selectedText ?? null,
      comment: input.comment ?? null,
    });
    return { success: true };
  });

// ─── Sprint 514: listAnnotations ──────────────────────────────────────────────
// Sprint 514: listAnnotations — return all annotations for a given jobId, ordered by page asc.
const listAnnotations = protectedProcedure
  .input(z.object({ jobId: z.number() }))
  .query(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) return [];
    const tenantId = ctx.user.tenantId!;
    return db
      .select()
      .from(documentAnnotation)
      .where(
        and(
          eq(documentAnnotation.jobId, input.jobId),
          eq(documentAnnotation.tenantId, tenantId)
        )
      )
      .orderBy(asc(documentAnnotation.page), asc(documentAnnotation.createdAt));
  });

// ─── Sprint 515: deleteAnnotation ────────────────────────────────────────────
// Sprint 515: deleteAnnotation — remove an annotation by id (only by creator).
const deleteAnnotation = protectedProcedure
  .input(z.object({ id: z.number() }))
  .mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new Error("DB unavailable");
    await db
      .delete(documentAnnotation)
      .where(
        and(
          eq(documentAnnotation.id, input.id),
          eq(documentAnnotation.createdBy, ctx.user.id)
        )
      );
    return { success: true };
  });

export const documentAnnotationRouter = router({
  addAnnotation,
  listAnnotations,
  deleteAnnotation,
});
