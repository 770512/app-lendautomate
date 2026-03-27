/**
 * drip-pixel.ts — Drip Engagement Pixel Tracking
 *
 * Registers two public Express routes:
 *   GET /api/drip/track/:token/open  — sets openedAt, returns 1×1 transparent GIF
 *   GET /api/drip/track/:token/click — sets clickedAt, redirects to target URL
 *
 * Tokens are 32-char hex strings stored in drip_send_log.trackingToken.
 * No auth required — these are hit by email clients and link redirectors.
 */
import type { Express } from "express";
import { getDb } from "./db";
import { dripSendLog } from "../drizzle/schema";
import { eq } from "drizzle-orm";

// 1×1 transparent GIF (43 bytes)
const TRANSPARENT_GIF = Buffer.from(
  "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
  "base64"
);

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
    if (token && /^[a-f0-9]{32,64}$/.test(token)) {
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
    if (token && /^[a-f0-9]{32,64}$/.test(token)) {
      getDb().then(db => {
        if (!db) return;
        db.update(dripSendLog)
          .set({ clickedAt: new Date() })
          .where(eq(dripSendLog.trackingToken, token))
          .catch(() => {/* silent */});
      }).catch(() => {});
    }
  });

  // ── Unsubscribe link ───────────────────────────────────────────────────────
  app.get("/api/drip/track/:token/unsubscribe", async (req, res) => {
    const { token } = req.params;

    if (token && /^[a-f0-9]{32,64}$/.test(token)) {
      try {
        const db = await getDb();
        if (!db) throw new Error("DB unavailable");
        await db.update(dripSendLog)
          .set({ unsubscribedAt: new Date() })
          .where(eq(dripSendLog.trackingToken, token));
        res.send(`
          <!DOCTYPE html><html><body style="font-family:sans-serif;text-align:center;padding:60px">
            <h2>You have been unsubscribed</h2>
            <p>You will no longer receive messages from this campaign.</p>
          </body></html>
        `);
      } catch {
        res.status(500).send("An error occurred. Please try again.");
      }
    } else {
      res.status(400).send("Invalid token.");
    }
  });
}
