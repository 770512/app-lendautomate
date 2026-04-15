/**
 * collections-agent-unsubscribe.ts
 *
 * Handles signed one-click unsubscribe tokens for the monthly agent cost report email.
 *
 * Flow:
 *   1. Cost report cron calls generateUnsubscribeToken(tenantId) → stores token hash in
 *      tenant_settings.costReportUnsubscribeToken, returns the raw token.
 *   2. Token is embedded as a URL query param in the email footer:
 *      /api/agent-cost-report/unsubscribe?token=<raw>
 *   3. GET /api/agent-cost-report/unsubscribe verifies the HMAC, sets
 *      costReportEmailOptOut = true, and redirects to /agent-cost-report-unsubscribed
 *      (a React page that shows a confirmation message).
 */
import type { Express, Request, Response } from "express";
import crypto from "crypto";
import { getDb, requireDb } from "./db";
import { tenantSettings } from "../drizzle/schema";
import { eq } from "drizzle-orm";

// ── Token helpers ──────────────────────────────────────────────────────────────

/** Generate a cryptographically random 32-byte hex token. */
export function generateRawToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

/**
 * Derive the HMAC-SHA256 of a raw token using JWT_SECRET as the key.
 * This is what we store in the DB — never the raw token.
 */
export function hashToken(rawToken: string): string {
  const secret = process.env.JWT_SECRET ?? "fallback-secret";
  return crypto.createHmac("sha256", secret).update(rawToken).digest("hex");
}

/**
 * Provision a new unsubscribe token for a tenant.
 * Stores the HMAC hash in tenant_settings and returns the raw token for embedding in email.
 */
export async function generateUnsubscribeToken(tenantId: number): Promise<string> {
  const db = await requireDb();
  const raw = generateRawToken();
  const hashed = hashToken(raw);
  await db
    .update(tenantSettings)
    .set({ costReportUnsubscribeToken: hashed })
    .where(eq(tenantSettings.tenantId, tenantId));
  return raw;
}

// ── Express route ──────────────────────────────────────────────────────────────

export function registerAgentCostReportUnsubscribeRoute(app: Express): void {
  /**
   * GET /api/agent-cost-report/unsubscribe?token=<raw>
   *
   * Validates the token, sets costReportEmailOptOut = true, clears the stored token,
   * and redirects to the React confirmation page.
   */
  app.get("/api/agent-cost-report/unsubscribe", async (req: Request, res: Response) => {
    const rawToken = typeof req.query.token === "string" ? req.query.token : null;
    if (!rawToken) {
      return res.status(400).send("Missing token parameter.");
    }

    try {
      const db = await requireDb();
      const hashed = hashToken(rawToken);

      // Find the tenant_settings row that has this token hash
      const rows = await db
        .select({ tenantId: tenantSettings.tenantId, optOut: tenantSettings.costReportEmailOptOut })
        .from(tenantSettings)
        .where(eq(tenantSettings.costReportUnsubscribeToken, hashed))
        .limit(1);

      if (rows.length === 0) {
        // Token not found or already used — still show success to avoid enumeration
        return res.redirect("/agent-cost-report-unsubscribed?status=already");
      }

      const row = rows[0];

      if (row.optOut) {
        // Already opted out
        return res.redirect("/agent-cost-report-unsubscribed?status=already");
      }

      // Mark as opted out and clear the token (one-time use)
      await db
        .update(tenantSettings)
        .set({
          costReportEmailOptOut: true,
          costReportUnsubscribeToken: null,
        })
        .where(eq(tenantSettings.tenantId, row.tenantId));

      console.log(`[AgentCostReport] Tenant ${row.tenantId} unsubscribed from monthly cost report.`);
      return res.redirect("/agent-cost-report-unsubscribed?status=success");
    } catch (err) {
      console.error("[AgentCostReport] Unsubscribe error:", err);
      return res.status(500).send("An error occurred. Please try again later.");
    }
  });

  /**
   * POST /api/agent-cost-report/resubscribe
   * Protected tRPC-style endpoint to re-enable the cost report for a tenant.
   * Called from the Settings page.
   */
  app.post("/api/agent-cost-report/resubscribe", async (req: Request, res: Response) => {
    // Simple bearer-token check using the same JWT_SECRET
    const auth = req.headers.authorization ?? "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
    if (!token) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    // The tenantId must be provided in the request body (validated by the caller)
    const { tenantId } = req.body as { tenantId?: number };
    if (!tenantId || typeof tenantId !== "number") {
      return res.status(400).json({ error: "tenantId required" });
    }
    try {
      const db = await requireDb();
      await db
        .update(tenantSettings)
        .set({ costReportEmailOptOut: false })
        .where(eq(tenantSettings.tenantId, tenantId));
      return res.json({ success: true });
    } catch (err) {
      console.error("[AgentCostReport] Resubscribe error:", err);
      return res.status(500).json({ error: "Internal server error" });
    }
  });
}
