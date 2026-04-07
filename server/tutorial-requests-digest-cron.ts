/**
 * tutorial-requests-digest-cron.ts
 *
 * Weekly cron job that emails the Super Admin a summary of the top 5 most-requested
 * tutorials from the past 7 days. Runs every Monday at 09:00 server time.
 *
 * Purpose: Nudge the platform owner to record the most in-demand tutorial videos
 * based on actual user demand data from the tutorial_requests table.
 */
import cron from "node-cron";
import { getDb } from "./db";
import { tutorialRequests, users, digestSendLog } from "../../drizzle/schema";
import { desc, gte, sql, count, eq } from "drizzle-orm";
import { notifyOwner } from "./_core/notification";
import { sendEmail } from "./_core/email";
import { SignJWT } from 'jose';
import { ENV } from './_core/env';

/** Generate a signed 90-day unsubscribe token for a user */
async function makeUnsubToken(userId: number): Promise<string> {
  const secret = new TextEncoder().encode(ENV.cookieSecret);
  return new SignJWT({ userId, purpose: 'digest-unsubscribe' })
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime('90d')
    .sign(secret);
}

// ── HTML email builder ─────────────────────────────────────────────────────────
function buildDigestHtml(
  topRequests: Array<{ videoTitle: string; pageRoute: string; requestCount: number; lastRequestedAt: string | null }>,
  weekStart: Date,
  weekEnd: Date,
  totalThisWeek: number,
  unsubscribeUrl?: string
): string {
  const fmt = (d: Date) =>
    d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });

  const rows = topRequests
    .map(
      (r, i) => `
      <tr style="background:${i % 2 === 0 ? "#f9fafb" : "#fff"}">
        <td style="padding:8px 12px;font-weight:600;color:#1d4ed8">#${i + 1}</td>
        <td style="padding:8px 12px">${escapeHtml(r.videoTitle || "Untitled Tutorial")}</td>
        <td style="padding:8px 12px;color:#6b7280;font-size:12px">${escapeHtml(r.pageRoute || "—")}</td>
        <td style="padding:8px 12px;text-align:right;font-weight:600">${r.requestCount}</td>
      </tr>`
    )
    .join("");

  return `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#1a1a1a">
      <h2 style="color:#1d4ed8">📹 Tutorial Requests Weekly Digest</h2>
      <p>
        Here is the weekly summary of tutorial requests from your platform
        for the period <strong>${fmt(weekStart)}</strong> – <strong>${fmt(weekEnd)}</strong>.
      </p>
      <table style="border-collapse:collapse;width:100%;margin:16px 0">
        <tr style="background:#f3f4f6">
          <td style="padding:8px 12px;font-weight:600">Total requests this week</td>
          <td style="padding:8px 12px">${totalThisWeek}</td>
        </tr>
      </table>
      ${
        topRequests.length === 0
          ? `<p style="color:#6b7280">No tutorial requests were logged this week.</p>`
          : `
      <h3 style="color:#374151;margin-top:24px">Top ${topRequests.length} Most-Requested Tutorials</h3>
      <table style="border-collapse:collapse;width:100%;margin:16px 0;font-size:14px">
        <thead>
          <tr style="background:#1d4ed8;color:#fff">
            <th style="padding:8px 12px;text-align:left">#</th>
            <th style="padding:8px 12px;text-align:left">Tutorial</th>
            <th style="padding:8px 12px;text-align:left">Page</th>
            <th style="padding:8px 12px;text-align:right">Requests</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <p style="margin-top:16px">
        💡 <strong>Tip:</strong> Record a short Loom walkthrough for the #1 most-requested tutorial
        and paste the embed URL into the Help Panel to instantly improve the experience for your users.
      </p>`
      }
      <p style="color:#6b7280;font-size:12px;margin-top:32px">
        This digest is sent automatically every Monday by LendAutomate.<br/>
        To view the full tutorial requests report, visit
        <em>Super Admin → Copilot Audit Log → Search Analytics → Tutorial Requests</em>.
        ${unsubscribeUrl ? `<br/><br/><a href="${unsubscribeUrl}" style="color:#9ca3af;font-size:11px">Unsubscribe from weekly digest emails</a>` : ''}
      </p>
    </div>
  `;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ── Core job function ──────────────────────────────────────────────────────────
export async function sendTutorialRequestsDigest(): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.error("[TutorialRequestsDigest] Database not available");
    return;
  }

  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  try {
    // 1. Count total requests this week
    const [{ total }] = await db
      .select({ total: count() })
      .from(tutorialRequests)
      .where(gte(tutorialRequests.requestedAt, weekAgo));

    // 2. Get top 5 most-requested tutorials this week
    const topRequests = await db
      .select({
        videoTitle: tutorialRequests.videoTitle,
        pageRoute: tutorialRequests.pageRoute,
        requestCount: sql<number>`COUNT(${tutorialRequests.id})`,
        lastRequestedAt: sql<string>`MAX(${tutorialRequests.requestedAt})`,
      })
      .from(tutorialRequests)
      .where(gte(tutorialRequests.requestedAt, weekAgo))
      .groupBy(tutorialRequests.videoTitle, tutorialRequests.pageRoute)
      .orderBy(desc(sql`COUNT(${tutorialRequests.id})`))
      .limit(5);

    // 3. Build notification content
    const subject = `[LendAutomate] Weekly Tutorial Requests Digest — ${now.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
    const htmlBody = buildDigestHtml(
      topRequests.map((r) => ({
        videoTitle: r.videoTitle ?? "Untitled Tutorial",
        pageRoute: r.pageRoute ?? "—",
        requestCount: Number(r.requestCount),
        lastRequestedAt: r.lastRequestedAt,
      })),
      weekAgo,
      now,
      Number(total)
    );

    // 4a. Send via owner notification (built-in Manus notification channel — always works)
    const topList = topRequests
      .map((r, i) => `${i + 1}. "${r.videoTitle ?? "Untitled"}" (${r.pageRoute ?? "—"}) — ${r.requestCount} requests`)
      .join("\n");

    const notificationContent =
      total === 0
        ? "No tutorial requests were logged this week."
        : `${total} tutorial requests logged this week.\n\nTop ${topRequests.length}:\n${topList}`;

    await notifyOwner({
      title: subject,
      content: notificationContent,
    });

    // 4b. Also send styled HTML email via Resend to all super_admin users who have not unsubscribed
    try {
      const superAdmins = await db
        .select({ id: users.id, email: users.email, name: users.name, digestEmailEnabled: users.digestEmailEnabled })
        .from(users)
        .where(eq(users.role, "super_admin"));

      for (const admin of superAdmins) {
        if (!admin.email) continue;
        // Respect unsubscribe preference
        if (admin.digestEmailEnabled === false) {
          console.log(`[TutorialRequestsDigest] Skipping ${admin.email} — unsubscribed from digest emails`);
          // Record skipped status so super admin can see it in the user list
          await db.update(users)
            .set({ lastDigestSentAt: now, digestSendStatus: 'skipped' })
            .where(eq(users.id, admin.id));
          // Append to full send history log
          await db.insert(digestSendLog).values({ userId: admin.id, sentAt: now, status: 'skipped' });
          continue;
        }
        try {
          // Generate a personalised signed unsubscribe token for this recipient
          const token = await makeUnsubToken(admin.id);
          // Build the unsubscribe URL pointing to the public tRPC endpoint via a frontend page
          const appUrl = ENV.forgeApiUrl.replace('/api', '').replace('api.', '') || 'https://app.lendautomate.com';
          const unsubUrl = `${appUrl}/unsubscribe?token=${encodeURIComponent(token)}`;
          const personalHtml = buildDigestHtml(
            topRequests.map((r) => ({
              videoTitle: r.videoTitle ?? 'Untitled Tutorial',
              pageRoute: r.pageRoute ?? '—',
              requestCount: Number(r.requestCount),
              lastRequestedAt: r.lastRequestedAt,
            })),
            weekAgo,
            now,
            Number(total),
            unsubUrl
          );
          await sendEmail({
            to: admin.email,
            subject,
            html: personalHtml,
          });
          // Record successful delivery
          await db.update(users)
            .set({ lastDigestSentAt: now, digestSendStatus: 'sent' })
            .where(eq(users.id, admin.id));
          // Append to full send history log
          await db.insert(digestSendLog).values({ userId: admin.id, sentAt: now, status: 'sent' });
          console.log(`[TutorialRequestsDigest] HTML email sent to ${admin.email}`);
        } catch (emailErr) {
          // Record failed delivery so super admin can spot bounces
          try {
            await db.update(users)
              .set({ lastDigestSentAt: now, digestSendStatus: 'failed' })
              .where(eq(users.id, admin.id));
          } catch { /* ignore tracking error to avoid masking original error */ }
          const errMsg = emailErr instanceof Error ? emailErr.message : String(emailErr);
          // Append to full send history log with error message
          try {
            await db.insert(digestSendLog).values({ userId: admin.id, sentAt: now, status: 'failed', errorMessage: errMsg });
          } catch { /* ignore log insert error */ }
          console.warn(`[TutorialRequestsDigest] Failed to send HTML email to ${admin.email}:`, emailErr);
          // Immediately alert the platform owner so they know the email channel is broken
          try {
            await notifyOwner({
              title: `[LendAutomate] Digest email delivery failed for ${admin.email}`,
              content: `The weekly tutorial requests digest could not be delivered to ${admin.name ?? admin.email} (user #${admin.id}).\n\nError: ${errMsg}\n\nCheck Super Admin → User Management → Digest Email column for delivery status, and verify the email provider configuration in Platform Config → Email Settings.`,
            });
          } catch (notifyErr) {
            console.warn('[TutorialRequestsDigest] notifyOwner also failed:', notifyErr);
          }
        }
      }
    } catch (emailLookupErr) {
      console.warn("[TutorialRequestsDigest] Could not look up super_admin emails:", emailLookupErr);
    }

    console.log(
      `[TutorialRequestsDigest] Digest sent — ${total} total requests, ${topRequests.length} unique tutorials in top list`
    );
  } catch (err) {
    console.error("[TutorialRequestsDigest] Unhandled error:", err);
  }
}

// ── Cron registration ──────────────────────────────────────────────────────────
/**
 * Start the Tutorial Requests digest cron.
 * Runs every Monday at 09:00 server time (one hour after the Copilot audit digest).
 * Cron expression: 0 0 9 * * 1  (sec min hour dom month dow)
 */
export function startTutorialRequestsDigestCron(): void {
  cron.schedule("0 0 9 * * 1", async () => {
    console.log(
      `[TutorialRequestsDigestCron] Starting scheduled run at ${new Date().toISOString()}`
    );
    try {
      await sendTutorialRequestsDigest();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[TutorialRequestsDigestCron] Unhandled error:", message);
    }
  });
  console.log(
    "[TutorialRequestsDigestCron] Scheduled — runs every Monday at 09:00 to send weekly tutorial requests digest."
  );
}

/**
 * sendTutorialRequestsDigestToUsers
 *
 * Targeted variant of sendTutorialRequestsDigest that sends the digest only to a
 * specific list of user IDs (used by the retryFailedDigests Super Admin action).
 * Builds the same content as the weekly cron but filters recipients to the given IDs.
 */
export async function sendTutorialRequestsDigestToUsers(userIds: number[]): Promise<void> {
  if (userIds.length === 0) return;
  const db = await getDb();
  if (!db) {
    console.error("[TutorialRequestsDigest:retry] Database not available");
    return;
  }
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  try {
    const [{ total }] = await db
      .select({ total: count() })
      .from(tutorialRequests)
      .where(gte(tutorialRequests.requestedAt, weekAgo));

    const topRequests = await db
      .select({
        videoTitle: tutorialRequests.videoTitle,
        pageRoute: tutorialRequests.pageRoute,
        requestCount: sql<number>`COUNT(${tutorialRequests.id})`,
        lastRequestedAt: sql<string>`MAX(${tutorialRequests.requestedAt})`,
      })
      .from(tutorialRequests)
      .where(gte(tutorialRequests.requestedAt, weekAgo))
      .groupBy(tutorialRequests.videoTitle, tutorialRequests.pageRoute)
      .orderBy(desc(sql`COUNT(${tutorialRequests.id})`))
      .limit(5);

    const subject = `[LendAutomate] Weekly Tutorial Requests Digest — ${now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;

    // Fetch only the targeted users
    const { inArray: drizzleInArray } = await import("drizzle-orm");
    const targetUsers = await db
      .select({ id: users.id, email: users.email, name: users.name, digestEmailEnabled: users.digestEmailEnabled })
      .from(users)
      .where(drizzleInArray(users.id, userIds));

    for (const admin of targetUsers) {
      if (!admin.email) continue;
      if (admin.digestEmailEnabled === false) {
        await db.update(users).set({ lastDigestSentAt: now, digestSendStatus: 'skipped' }).where(eq(users.id, admin.id));
        await db.insert(digestSendLog).values({ userId: admin.id, sentAt: now, status: 'skipped' });
        continue;
      }
      try {
        const token = await makeUnsubToken(admin.id);
        const appUrl = ENV.forgeApiUrl.replace('/api', '').replace('api.', '') || 'https://app.lendautomate.com';
        const unsubUrl = `${appUrl}/unsubscribe?token=${encodeURIComponent(token)}`;
        const html = buildDigestHtml(
          topRequests.map((r) => ({
            videoTitle: r.videoTitle ?? 'Untitled Tutorial',
            pageRoute: r.pageRoute ?? '—',
            requestCount: Number(r.requestCount),
            lastRequestedAt: r.lastRequestedAt,
          })),
          weekAgo,
          now,
          Number(total),
          unsubUrl
        );
        await sendEmail({ to: admin.email, subject, html });
        await db.update(users).set({ lastDigestSentAt: now, digestSendStatus: 'sent' }).where(eq(users.id, admin.id));
        await db.insert(digestSendLog).values({ userId: admin.id, sentAt: now, status: 'sent' });
        console.log(`[TutorialRequestsDigest:retry] Sent to ${admin.email}`);
      } catch (emailErr) {
        const errMsg = emailErr instanceof Error ? emailErr.message : String(emailErr);
        try { await db.update(users).set({ lastDigestSentAt: now, digestSendStatus: 'failed' }).where(eq(users.id, admin.id)); } catch { /* ignore */ }
        try { await db.insert(digestSendLog).values({ userId: admin.id, sentAt: now, status: 'failed', errorMessage: errMsg }); } catch { /* ignore */ }
        console.warn(`[TutorialRequestsDigest:retry] Failed to send to ${admin.email}:`, emailErr);
      }
    }
    console.log(`[TutorialRequestsDigest:retry] Done — targeted ${userIds.length} user(s).`);
  } catch (err) {
    console.error("[TutorialRequestsDigest:retry] Unhandled error:", err);
  }
}
