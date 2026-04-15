import { z } from "zod";
import { notifyOwner } from "./notification";
import { adminProcedure, publicProcedure, router } from "./trpc";
import { buildTenantDigest } from "../pending-deals-digest";

export const systemRouter = router({
  health: publicProcedure
    .input(
      z.object({
        timestamp: z.number().min(0, "timestamp cannot be negative"),
      })
    )
    .query(() => ({
      ok: true,
    })),

  notifyOwner: adminProcedure
    .input(
      z.object({
        title: z.string().min(1, "title is required"),
        content: z.string().min(1, "content is required"),
      })
    )
    .mutation(async ({ input }) => {
      const delivered = await notifyOwner(input);
      return {
        success: delivered,
      } as const;
    }),

  // ── Send Test Digest ──────────────────────────────────────────────────────
  // Allows admins to preview the daily deals digest notification immediately
  // without waiting for the scheduled cron to fire.
  sendTestDigest: adminProcedure
    .mutation(async ({ ctx }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) return { success: false, message: "No tenant configured" };

      const digest = await buildTenantDigest(tenantId);
      if (!digest) {
        return {
          success: false,
          message: "No pending deals found in the configured stages — nothing to send.",
        };
      }

      const lines = digest.byStage
        .map((s) => `  • ${s.stage}: ${s.count} deal${s.count !== 1 ? "s" : ""}`)
        .join("\n");

      const content = [
        `TEST DIGEST — ${new Date().toLocaleString()}`,
        "",
        `Pending deals requiring attention for ${digest.tenantName}:`,
        "",
        `Total: ${digest.totalPending} deal${digest.totalPending !== 1 ? "s" : ""}`,
        "",
        lines,
        "",
        "This is a test send triggered manually from Tenant Settings.",
      ].join("\n");

      const delivered = await notifyOwner({
        title: `[TEST] Daily Deals Digest — ${digest.tenantName}`,
        content,
      });

      return {
        success: delivered,
        message: delivered
          ? `Test digest sent — ${digest.totalPending} pending deal${digest.totalPending !== 1 ? "s" : ""} found.`
          : "Notification service temporarily unavailable.",
      };
    }),
});
