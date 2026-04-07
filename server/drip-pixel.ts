/**
 * drip-pixel.ts — Drip Engagement Pixel Tracking
 *
 * Registers public Express routes:
 *   GET /api/drip/track/:token/open             — sets openedAt, returns 1×1 transparent GIF
 *   GET /api/drip/track/:token/click            — sets clickedAt, redirects to target URL
 *   GET /api/drip/track/:token/unsubscribe      — sets unsubscribedAt, redirects to branded React page
 *   GET /api/drip/track/:token/unsubscribe-json — JSON variant consumed by the React DripUnsubscribe page
 *
 * Tokens are 32-char hex strings stored in drip_send_log.trackingToken.
 * No auth required — these are hit by email clients and link redirectors.
 */
import type { Express } from "express";
import { getDb } from "./db";
import { dripSendLog, dripCampaigns } from "../../drizzle/schema";
import { eq } from "drizzle-orm";

// 1×1 transparent GIF (43 bytes)
const TRANSPARENT_GIF = Buffer.from(
  "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
  "base64"
);

const TOKEN_RE = /^[a-f0-9]{32,64}$/;

export function registerDripPixelRoutes(app: Express) {
  // ── Open tracking pixel ────────────────────────────────────────────────────
  app.get("/api/drip/track/:token/open", async (req, res) => {
    const { token } = req.params;
    // Always return the pixel immediately — don't block on DB
    res.set({
      "Content-Type": "image/gif",
      "Content-Length": String(TRANSPARENT_GIF.length),
      "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
      Pragma: "no-cache",
      Expires: "0",
    });
    res.end(TRANSPARENT_GIF);

    // Fire-and-forget DB update
    if (token && TOKEN_RE.test(token)) {
      getDb().then(db => {
        if (!db) return;
        db.update(dripSendLog)
          .set({ openedAt: new Date() })
          .where(eq(dripSendLog.trackingToken, token))
          .catch(() => {/* silent — pixel must never 500 */});
      }).catch(() => {});
    }
  });

  // ── Click tracking redirect ────────────────────────────────────────────────
  app.get("/api/drip/track/:token/click", async (req, res) => {
    const { token } = req.params;
    const { url: targetUrl } = req.query as { url?: string };

    // Validate redirect target — must be http/https
    const safeTarget = targetUrl && /^https?:\/\//i.test(targetUrl)
      ? targetUrl
      : "/";

    res.redirect(302, safeTarget);

    // Fire-and-forget DB update
    if (token && TOKEN_RE.test(token)) {
      getDb().then(db => {
        if (!db) return;
        db.update(dripSendLog)
          .set({ clickedAt: new Date() })
          .where(eq(dripSendLog.trackingToken, token))
          .catch(() => {/* silent */});
      }).catch(() => {});
    }
  });

  // ── Unsubscribe link — redirects to branded React page ────────────────────
  app.get("/api/drip/track/:token/unsubscribe", async (req, res) => {
    const { token } = req.params;
    if (token && TOKEN_RE.test(token)) {
      // Redirect to the branded React page; the page calls /unsubscribe-json
      res.redirect(302, `/drip-unsubscribe/${token}`);
    } else {
      res.status(400).send("Invalid token.");
    }
  });

  /**
   * JSON variant consumed by the React DripUnsubscribe page.
   * Returns { ok, alreadyUnsubscribed, campaignName } so the UI can
   * render the correct state without parsing HTML.
   */
  app.get("/api/drip/track/:token/unsubscribe-json", async (req, res) => {
    const { token } = req.params;
    if (!token || !TOKEN_RE.test(token)) {
      return res.json({ ok: false, error: "invalid_token" });
    }
    try {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");

      // Find the send log row by tracking token
      const rows = await db
        .select({
          id: dripSendLog.id,
          unsubscribedAt: dripSendLog.unsubscribedAt,
          campaignId: dripSendLog.campaignId,
        })
        .from(dripSendLog)
        .where(eq(dripSendLog.trackingToken, token))
        .limit(1);

      if (!rows.length) {
        return res.json({ ok: false, error: "invalid_token" });
      }

      const row = rows[0];
      const alreadyUnsubscribed = !!row.unsubscribedAt;

      if (!alreadyUnsubscribed) {
        await db.update(dripSendLog)
          .set({ unsubscribedAt: new Date() })
          .where(eq(dripSendLog.trackingToken, token));
      }

      // Fetch campaign name for display
      let campaignName = "";
      if (row.campaignId) {
        const camps = await db
          .select({ name: dripCampaigns.name })
          .from(dripCampaigns)
          .where(eq(dripCampaigns.id, row.campaignId))
          .limit(1);
        campaignName = camps[0]?.name ?? "";
      }

      return res.json({ ok: true, alreadyUnsubscribed, campaignName });
    } catch (err) {
      console.error("[DripPixel] unsubscribe-json error:", err);
      return res.json({ ok: false, error: "server_error" });
    }
  });
}
