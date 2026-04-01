/**
 * accessRequests.ts
 *
 * tRPC router for stage gate access request management.
 * Admins can list pending requests, approve (mark resolved), or dismiss them.
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { accessRequests, users } from "../../drizzle/schema";
import { eq, and, desc, inArray } from "drizzle-orm";

export const accessRequestsRouter = router({
  /**
   * List access requests for the current tenant.
   * Admins see all; regular users see only their own.
   */
  list: protectedProcedure
    .input(
      z.object({
        status: z.enum(["pending", "approved", "dismissed", "all"]).default("pending"),
      })
    )
    .query(async ({ ctx, input }) => {
      const user = ctx.user as any;
      const tenantId = user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });

      const db = await getDb();
      const isAdmin =
        user.role === "admin" ||
        user.role === "super_admin" ||
        user.systemRole === "admin";

      const conditions = [eq(accessRequests.tenantId, tenantId)];
      if (input.status !== "all") {
        conditions.push(eq(accessRequests.status, input.status));
      }
      if (!isAdmin) {
        conditions.push(eq(accessRequests.requesterId, user.id));
      }

      const rows = await db
        .select({
          id: accessRequests.id,
          tenantId: accessRequests.tenantId,
          requesterId: accessRequests.requesterId,
          targetStage: accessRequests.targetStage,
          message: accessRequests.message,
          status: accessRequests.status,
          resolvedById: accessRequests.resolvedById,
          resolvedAt: accessRequests.resolvedAt,
          createdAt: accessRequests.createdAt,
          requesterName: users.name,
          requesterEmail: users.email,
        })
        .from(accessRequests)
        .leftJoin(users, eq(accessRequests.requesterId, users.id))
        .where(and(...conditions))
        .orderBy(desc(accessRequests.createdAt));

      return rows.map((r) => ({
        ...r,
        stageLabel: r.targetStage
          .replace(/_/g, " ")
          .replace(/\b\w/g, (c: string) => c.toUpperCase()),
      }));
    }),

  /**
   * Resolve (approve or dismiss) an access request.
   * Only admins can resolve requests.
   */
  resolve: protectedProcedure
    .input(
      z.object({
        id: z.number().int().positive(),
        resolution: z.enum(["approved", "dismissed"]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const user = ctx.user as any;
      const tenantId = user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });

      const isAdmin =
        user.role === "admin" ||
        user.role === "super_admin" ||
        user.systemRole === "admin";
      if (!isAdmin) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Only admins can resolve access requests.",
        });
      }

      const db = await getDb();

      // Verify the request belongs to this tenant
      const [existing] = await db
        .select({ id: accessRequests.id, status: accessRequests.status })
        .from(accessRequests)
        .where(
          and(
            eq(accessRequests.id, input.id),
            eq(accessRequests.tenantId, tenantId)
          )
        )
        .limit(1);

      if (!existing) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Access request not found." });
      }
      if (existing.status !== "pending") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "This request has already been resolved.",
        });
      }

      await db
        .update(accessRequests)
        .set({
          status: input.resolution,
          resolvedById: user.id,
          resolvedAt: new Date(),
        })
        .where(eq(accessRequests.id, input.id));

      return { success: true, id: input.id, resolution: input.resolution };
    }),

  /**
   * Bulk resolve multiple access requests.
   */
  bulkResolve: protectedProcedure
    .input(
      z.object({
        ids: z.array(z.number().int().positive()).min(1).max(100),
        resolution: z.enum(["approved", "dismissed"]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const user = ctx.user as any;
      const tenantId = user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });

      const isAdmin =
        user.role === "admin" ||
        user.role === "super_admin" ||
        user.systemRole === "admin";
      if (!isAdmin) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }

      const db = await getDb();
      await db
        .update(accessRequests)
        .set({
          status: input.resolution,
          resolvedById: user.id,
          resolvedAt: new Date(),
        })
        .where(
          and(
            inArray(accessRequests.id, input.ids),
            eq(accessRequests.tenantId, tenantId),
            eq(accessRequests.status, "pending")
          )
        );

      return { success: true, count: input.ids.length, resolution: input.resolution };
    }),

  /**
   * Count of pending access requests for the current tenant (for badge display).
   */
  pendingCount: protectedProcedure.query(async ({ ctx }) => {
    const user = ctx.user as any;
    const tenantId = user.tenantId;
    if (!tenantId) return { count: 0 };

    const isAdmin =
      user.role === "admin" ||
      user.role === "super_admin" ||
      user.systemRole === "admin";
    if (!isAdmin) return { count: 0 };

    const db = await getDb();
    const rows = await db
      .select({ id: accessRequests.id })
      .from(accessRequests)
      .where(
        and(
          eq(accessRequests.tenantId, tenantId),
          eq(accessRequests.status, "pending")
        )
      );

    return { count: rows.length };
  }),
});
