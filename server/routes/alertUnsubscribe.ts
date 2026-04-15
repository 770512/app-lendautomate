import { Router } from "express";
import { verifyUnsubscribeToken } from "../services/alertDigestService";
import { db, requireDb } from "../db";
import { alertPreferences } from "../../drizzle/schema";
import { eq, and } from "drizzle-orm";

const router = Router();

/**
 * Handle unsubscribe requests
 * GET /api/alerts/unsubscribe?token=<token>
 */
router.get("/unsubscribe", async (req, res) => {
  try {
    const token = req.query.token as string;

    if (!token) {
      return res.status(400).json({ error: "Missing unsubscribe token" });
    }

    // Verify token
    const payload = verifyUnsubscribeToken(token);

    if (!payload) {
      return res.status(400).json({ error: "Invalid or expired unsubscribe token" });
    }

    const { userId, tenantId } = payload;

    // Update user preferences to disable digest
    await db
      .update(alertPreferences)
      .set({
        digestFrequency: "off",
      })
      .where(
        and(
          eq(alertPreferences.userId, userId),
          eq(alertPreferences.tenantId, tenantId)
        )
      );

    console.log(
      `[AlertUnsubscribe] User ${userId} unsubscribed from digest emails`
    );

    // Return HTML response
    res.status(200).send(`
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Unsubscribed</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      margin: 0;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    }
    .container {
      background: white;
      padding: 40px;
      border-radius: 8px;
      text-align: center;
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.1);
      max-width: 400px;
    }
    h1 {
      color: #10b981;
      margin-top: 0;
    }
    p {
      color: #6b7280;
      line-height: 1.6;
    }
    .icon {
      font-size: 48px;
      margin-bottom: 20px;
    }
    a {
      display: inline-block;
      margin-top: 20px;
      padding: 10px 20px;
      background: #667eea;
      color: white;
      text-decoration: none;
      border-radius: 4px;
      transition: background 0.3s;
    }
    a:hover {
      background: #764ba2;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="icon">✓</div>
    <h1>Unsubscribed Successfully</h1>
    <p>You have been unsubscribed from LendAutomate alert digest emails.</p>
    <p>You can re-enable digests anytime in your alert preferences.</p>
    <a href="${process.env.VITE_FRONTEND_URL}">Return to Dashboard</a>
  </div>
</body>
</html>
    `);
  } catch (error) {
    console.error(`[AlertUnsubscribe] Error processing unsubscribe: ${error}`);
    res.status(500).json({ error: "Failed to process unsubscribe request" });
  }
});

export default router;
