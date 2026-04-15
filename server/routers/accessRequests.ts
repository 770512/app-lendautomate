/**
 * accessRequests.ts
 *
 * tRPC router for stage gate access request management.
 * Admins can list pending requests, approve (mark resolved), or dismiss them.
 * On resolution, an email is sent to the requester via the configured email provider.
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb, requireDb, createAuditLog } from "../db";
import { accessRequests, users, roles } from "../../drizzle/schema";
import { eq, and, desc, inArray } from "drizzle-orm";
import { assignRoleToUser, getUserRoles } from "../db";
import { sendEmail } from "../_core/email";

// ─── helpers ────────────────────────────────────────────────────────────────

function humaniseStage(stage: string): string {
  return stage.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function buildResolutionEmailHtml(opts: {
  requesterName: string;
  stageName: string;
  resolution: "approved" | "dismissed";
  adminNotes?: string;
}): string {
  const { requesterName, stageName, resolution, adminNotes } = opts;
  const isApproved = resolution === "approved";
  const headline = isApproved
    ? `Your request to access the <strong>${stageName}</strong> stage has been <span style="color:#16a34a">approved</span>.`
    : `Your request to access the <strong>${stageName}</strong> stage has been <span style="color:#dc2626">dismissed</span>.`;

  const bodyText = isApproved
    ? `An administrator has granted your request. Your account may now be assigned the Loan Officer (LO) or Underwriter (UW) role to advance deals past the ${stageName} stage. Please contact your administrator to complete the role assignment.`
    : `An administrator has reviewed your request and decided not to grant access at this time. If you believe this is an error, please reach out to your administrator directly.`;

  const notesSection = adminNotes
    ? `<tr><td style="padding:16px 24px 0;color:#374151;font-size:14px;"><strong>Administrator notes:</strong><br/><span style="color:#6b7280">${adminNotes}</span></td></tr>`
    : "";

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"/></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:Inter,system-ui,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;padding:40px 0;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;border:1px solid #e5e7eb;overflow:hidden;">
        <!-- Header -->
        <tr><td style="background:#0f172a;padding:24px 24px;text-align:left;">
          <span style="color:#ffffff;font-size:18px;font-weight:700;letter-spacing:-0.3px;">LendAutomate</span>
          <span style="color:#94a3b8;font-size:13px;margin-left:8px;">Stage Access Request</span>
        </td></tr>
        <!-- Body -->
        <tr><td style="padding:32px 24px 8px;color:#111827;font-size:16px;line-height:1.6;">
          Hi ${requesterName},<br/><br/>
          ${headline}
        </td></tr>
        <tr><td style="padding:16px 24px 0;color:#374151;font-size:14px;line-height:1.7;">
          ${bodyText}
        </td></tr>
        ${notesSection}
        <!-- Footer -->
        <tr><td style="padding:32px 24px 24px;border-top:1px solid #f3f4f6;margin-top:24px;color:#9ca3af;font-size:12px;">
          This is an automated notification from LendAutomate. Please do not reply to this email.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

async function sendResolutionEmail(opts: {
  requesterEmail: string;
  requesterName: string;
  stageName: string;
  resolution: "approved" | "dismissed";
  adminNotes?: string;
}): Promise<void> {
  const subject = opts.resolution === "approved"
    ? `Stage Access Approved — ${opts.stageName}`
    : `Stage Access Request Update — ${opts.stageName}`;

  const result = await sendEmail({
    to: opts.requesterEmail,
    subject,
    html: buildResolutionEmailHtml(opts),
  });

  if (!result.sent) {
    console.warn(`[AccessRequests] Failed to send resolution email to ${opts.requesterEmail}: ${result.error}`);
  } else {
    console.log(`[AccessRequests] Resolution email sent to ${opts.requesterEmail} (id: ${result.id})`);
  }
}

// ─── router ─────────────────────────────────────────────────────────────────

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

      const db = await requireDb();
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
        stageLabel: humaniseStage(r.targetStage),
      }));
    }),

  /**
   * Resolve (approve or dismiss) an access request.
   * Only admins can resolve requests.
   * Sends a resolution email to the requester.
   */
  resolve: protectedProcedure
    .input(
      z.object({
        id: z.number().int().positive(),
        resolution: z.enum(["approved", "dismissed"]),
        adminNotes: z.string().max(500).optional(),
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

      const db = await requireDb();

      // Fetch the request with requester info for the email
      const [existing] = await db
        .select({
          id: accessRequests.id,
          status: accessRequests.status,
          targetStage: accessRequests.targetStage,
          requesterId: accessRequests.requesterId,
          requesterName: users.name,
          requesterEmail: users.email,
        })
        .from(accessRequests)
        .leftJoin(users, eq(accessRequests.requesterId, users.id))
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

      // Fire resolution email (non-blocking — don't fail the mutation if email fails)
      if (existing.requesterEmail) {
        void sendResolutionEmail({
          requesterEmail: existing.requesterEmail,
          requesterName: existing.requesterName ?? "Team Member",
          stageName: humaniseStage(existing.targetStage),
          resolution: input.resolution,
          adminNotes: input.adminNotes,
        });
      }

      // Write audit log entry (non-blocking)
      void createAuditLog({
        tenantId,
        userId: user.id,
        userEmail: user.email ?? undefined,
        entityType: "access_request",
        entityId: String(input.id),
        action: input.resolution === "approved" ? "access_request_approved" : "access_request_dismissed",
        before: { status: "pending", targetStage: existing.targetStage },
        after: { status: input.resolution, resolvedById: user.id, adminNotes: input.adminNotes ?? null },
        metadata: {
          requesterId: existing.requesterId,
          requesterName: existing.requesterName,
          targetStage: existing.targetStage,
          adminNotes: input.adminNotes ?? null,
        },
      });

      return { success: true, id: input.id, resolution: input.resolution };
    }),

  /**
   * Bulk resolve multiple access requests.
   * Sends resolution emails to all affected requesters.
   */
  bulkResolve: protectedProcedure
    .input(
      z.object({
        ids: z.array(z.number().int().positive()).min(1).max(100),
        resolution: z.enum(["approved", "dismissed"]),
        adminNotes: z.string().max(500).optional(),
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

      const db = await requireDb();

      // Fetch all pending requests with requester info before updating
      const pendingRows = await db
        .select({
          id: accessRequests.id,
          targetStage: accessRequests.targetStage,
          requesterName: users.name,
          requesterEmail: users.email,
        })
        .from(accessRequests)
        .leftJoin(users, eq(accessRequests.requesterId, users.id))
        .where(
          and(
            inArray(accessRequests.id, input.ids),
            eq(accessRequests.tenantId, tenantId),
            eq(accessRequests.status, "pending")
          )
        );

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

      // Fire resolution emails for all affected requesters (non-blocking)
      for (const row of pendingRows) {
        if (row.requesterEmail) {
          void sendResolutionEmail({
            requesterEmail: row.requesterEmail,
            requesterName: row.requesterName ?? "Team Member",
            stageName: humaniseStage(row.targetStage),
            resolution: input.resolution,
            adminNotes: input.adminNotes,
          });
        }
      }

      // Write bulk audit log entries (non-blocking)
      for (const row of pendingRows) {
        void createAuditLog({
          tenantId,
          userId: user.id,
          userEmail: user.email ?? undefined,
          entityType: "access_request",
          entityId: String(row.id),
          action: input.resolution === "approved" ? "access_request_approved" : "access_request_dismissed",
          before: { status: "pending", targetStage: row.targetStage },
          after: { status: input.resolution, resolvedById: user.id, adminNotes: input.adminNotes ?? null },
          metadata: {
            bulkOperation: true,
            totalInBatch: pendingRows.length,
            requesterName: row.requesterName,
            targetStage: row.targetStage,
          },
        });
      }

      return { success: true, count: pendingRows.length, resolution: input.resolution };
    }),

  /**
   * Grant the LO or UW role directly to the requester from the access request queue.
   * Resolves the request as approved and assigns the role in one operation.
   */
  grantRole: protectedProcedure
    .input(
      z.object({
        requestId: z.number().int().positive(),
        roleCode: z.enum(["LO", "UW"]),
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
          message: "Only admins can grant roles.",
        });
      }

      const db = await requireDb();

      // Fetch the access request with requester info
      const [existing] = await db
        .select({
          id: accessRequests.id,
          status: accessRequests.status,
          targetStage: accessRequests.targetStage,
          requesterId: accessRequests.requesterId,
          requesterName: users.name,
          requesterEmail: users.email,
        })
        .from(accessRequests)
        .leftJoin(users, eq(accessRequests.requesterId, users.id))
        .where(
          and(
            eq(accessRequests.id, input.requestId),
            eq(accessRequests.tenantId, tenantId)
          )
        )
        .limit(1);

      if (!existing) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Access request not found." });
      }

      // Look up the role by code (system roles are shared across tenants)
      const [targetRole] = await db
        .select({ id: roles.id, name: roles.name, code: roles.code })
        .from(roles)
        .where(eq(roles.code, input.roleCode))
        .limit(1);

      if (!targetRole) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Role '${input.roleCode}' not found. Ensure system roles are seeded.`,
        });
      }

      // Check if the user already has this role to avoid duplicates
      const existingRoles = await getUserRoles(existing.requesterId, tenantId);
      const alreadyHasRole = existingRoles.some((ur) => ur.role.code === input.roleCode);

      if (!alreadyHasRole) {
        await assignRoleToUser(existing.requesterId, targetRole.id, tenantId, "global");
      }

      // Mark the request as approved if still pending
      if (existing.status === "pending") {
        await db
          .update(accessRequests)
          .set({
            status: "approved",
            resolvedById: user.id,
            resolvedAt: new Date(),
          })
          .where(eq(accessRequests.id, input.requestId));
      }

      // Send approval email (non-blocking)
      if (existing.requesterEmail) {
        void sendResolutionEmail({
          requesterEmail: existing.requesterEmail,
          requesterName: existing.requesterName ?? "Team Member",
          stageName: humaniseStage(existing.targetStage),
          resolution: "approved",
          adminNotes: `The ${targetRole.name} (${input.roleCode}) role has been granted to your account. You can now advance deals past the ${humaniseStage(existing.targetStage)} stage.`,
        });
      }

      // Write audit log entry for role grant (non-blocking)
      void createAuditLog({
        tenantId,
        userId: user.id,
        userEmail: user.email ?? undefined,
        entityType: "user_role",
        entityId: String(existing.requesterId),
        action: "role_granted_via_access_request",
        before: { roles: [] },
        after: { roleCode: input.roleCode, roleName: targetRole.name, alreadyHadRole: alreadyHasRole },
        metadata: {
          accessRequestId: input.requestId,
          targetStage: existing.targetStage,
          requesterName: existing.requesterName,
          requesterEmail: existing.requesterEmail,
          roleCode: input.roleCode,
          roleName: targetRole.name,
          alreadyHadRole: alreadyHasRole,
        },
      });

      return {
        success: true,
        requestId: input.requestId,
        roleGranted: input.roleCode,
        alreadyHadRole: alreadyHasRole,
      };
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

    const db = await requireDb();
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
