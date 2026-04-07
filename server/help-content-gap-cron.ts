/**
 * help-content-gap-cron.ts
 *
 * Weekly job that emails the tenant admin a digest of the top 5 zero-result
 * search queries from the help_search_analytics table. Runs every Monday at 09:00.
 *
 * Recipients: all users with role = 'admin' or 'super_admin' in each tenant.
 */
import cron from "node-cron";
import { getDb } from "./db";
import { helpSearchAnalytics, users } from "../../drizzle/schema";
import { and, gte, eq, or, sql } from "drizzle-orm";
import { sendEmail } from "./_core/email";

// ── HTML email builder ─────────────────────────────────────────────────────────
function buildHtmlEmail(
  adminName: string,
  weekStart: Date,
  weekEnd: Date,
  topQueries: Array<{ query: string; searchCount: number }>
): string {
  const fmt = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const queriesHtml = topQueries.length === 0
    ? "<p><em>No zero-result queries this week — all searches returned results!</em></p>"
    : `
      <table style="border-collapse:collapse;width:100%;margin:16px 0;border:1px solid #e5e7eb">
        <thead>
          <tr style="background:#f3f4f6">
            <th style="padding:10px 12px;text-align:left;border-bottom:1px solid #e5e7eb">Search Query</th>
            <th style="padding:10px 12px;text-align:right;border-bottom:1px solid #e5e7eb">Times Searched</th>
          </tr>
        </thead>
        <tbody>
          ${topQueries.map((q, i) => `
            <tr style="${i % 2 === 0 ? "background:#f9fafb" : ""}">
              <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb">${q.query}</td>
              <td style="padding:8px 12px;text-align:right;border-bottom:1px solid #e5e7eb;font-weight:600">${q.searchCount}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;
  return `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#1a1a1a">
      <h2 style="color:#1d4ed8">Help Content Gap Report — Weekly Digest</h2>
      <p>Hi ${adminName},</p>
      <p>
        Here are the top 5 zero-result search queries from your Help Panel for the period
        <strong>${fmt(weekStart)}</strong> – <strong>${fmt(weekEnd)}</strong>.
      </p>
      <p style="color:#6b7280;font-size:14px;margin:8px 0">
        These queries returned no results, indicating potential content gaps. Consider adding new help sections or updating existing content to address these searches.
      </p>
      ${queriesHtml}
      <p style="color:#6b7280;font-size:12px;margin-top:32px">
        This digest is sent automatically every Monday by LendAutomate.
        To view the full search analytics, visit <em>Admin → Help Search Insights</em>.
      </p>
    </div>
  `;
}

// ── Core job function ──────────────────────────────────────────────────────────
export async function sendHelpContentGapDigest(): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.error("[HelpContentGapDigest] Database not available");
    return;
  }
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  try {
    // 1. Fetch all zero-result queries from the past 7 days, grouped by query with count
    const zeroResultQueries = await db
      .select({
        query: helpSearchAnalytics.query,
        searchCount: sql<number>`COUNT(*)`.as("searchCount"),
      })
      .from(helpSearchAnalytics)
      .where(
        and(
          eq(helpSearchAnalytics.resultCount, 0),
          gte(helpSearchAnalytics.searchedAt, weekAgo)
        )
      )
      .groupBy(helpSearchAnalytics.query)
      .orderBy(sql`COUNT(*) DESC`)
      .limit(5);

    if (zeroResultQueries.length === 0) {
      console.log("[HelpContentGapDigest] No zero-result queries in the past 7 days — skipping digest");
      return;
    }

    // 2. Find all admin users (no tenant filtering for now — single-tenant app)
    const admins = await db
      .select({ id: users.id, name: users.name, email: users.email })
      .from(users)
      .where(
        or(eq(users.role, "admin"), eq(users.role, "super_admin"))
      );

    if (admins.length === 0) {
      console.warn("[HelpContentGapDigest] No admin users found");
      return;
    }

    // 3. Send digest to each admin
    for (const admin of admins) {
      if (!admin.email) continue;
      try {
        await sendEmail({
          to: admin.email,
          subject: `[LendAutomate] Help Content Gap Report — ${now.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`,
          html: buildHtmlEmail(admin.name ?? "Admin", weekAgo, now, zeroResultQueries),
        });
        console.log(
          `[HelpContentGapDigest] Sent digest to ${admin.email} (${zeroResultQueries.length} zero-result queries)`
        );
      } catch (err) {
        console.error(`[HelpContentGapDigest] Failed to send to ${admin.email}:`, err);
      }
    }
  } catch (err) {
    console.error("[HelpContentGapDigest] Unhandled error:", err);
  }
}

// ── Cron registration ──────────────────────────────────────────────────────────
/**
 * Start the Help Content Gap digest cron.
 * Runs every Monday at 09:00 server time.
 * Cron expression: 0 0 9 * * 1  (sec min hour dom month dow)
 */
export function startHelpContentGapCron(): void {
  cron.schedule("0 0 9 * * 1", async () => {
    console.log(
      `[HelpContentGapCron] Starting scheduled run at ${new Date().toISOString()}`
    );
    try {
      await sendHelpContentGapDigest();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[HelpContentGapCron] Unhandled error:", message);
    }
  });
  console.log(
    "[HelpContentGapCron] Scheduled — runs every Monday at 09:00 to send weekly help content gap digests."
  );
}
