/**
 * Copilot Share Renew Reminder Cron
 * Runs every 6 hours to send a 2-day (48h) advance email reminder to the
 * conversation owner before a shared conversation auto-expires.
 *
 * The email includes a one-click renew link (extendShare URL) so the owner
 * can extend access without navigating to the conversation manually.
 *
 * De-duplication: a module-level Set (remindedIds) tracks conversation IDs
 * that have already received a 2-day reminder in this process lifetime.
 */
import cron from 'node-cron';
import { SignJWT } from 'jose';
import { ENV } from './_core/env';
import { getDb } from './db';
import { copilotConversations, users } from '../drizzle/schema';
import { and, eq, isNotNull, lte, gte, ne } from 'drizzle-orm';
import { sendEmail } from './_core/email';

/** In-memory set to avoid duplicate 48-h reminders within the same server session */
const remindedIds = new Set<number>();

export function startCopilotShareRenewReminderCron(): void {
  // Run every 6 hours at minute 15 to avoid collision with other copilot crons
  cron.schedule('15 */6 * * *', async () => {
    await runCopilotShareRenewReminderCron();
  });
  console.log('[CopilotShareRenewReminder] Cron scheduled — runs every 6 hours');
}

export async function runCopilotShareRenewReminderCron(): Promise<{ reminded: number; errors: number }> {
  const db = await getDb();
  if (!db) {
    console.warn('[CopilotShareRenewReminder] DB not available');
    return { reminded: 0, errors: 0 };
  }

  const now = new Date();
  // Window: conversations whose sharedUntil is between now and 48 hours from now
  const in48h = new Date(now.getTime() + 48 * 60 * 60 * 1000);

  try {
    const expiringSoon = await db
      .select({
        id: copilotConversations.id,
        title: copilotConversations.title,
        contextType: copilotConversations.contextType,
        contextId: copilotConversations.contextId,
        sharedUntil: copilotConversations.sharedUntil,
        sharedByUserId: copilotConversations.sharedByUserId,
        tenantId: copilotConversations.tenantId,
      })
      .from(copilotConversations)
      .where(
        and(
          eq(copilotConversations.sharedWithTenant, true),
          isNotNull(copilotConversations.sharedUntil),
          // sharedUntil is within the next 48 hours (2 days)
          gte(copilotConversations.sharedUntil, now),
          lte(copilotConversations.sharedUntil, in48h),
        )
      )
      .limit(100);

    if (expiringSoon.length === 0) {
      console.log('[CopilotShareRenewReminder] No conversations expiring in the next 48 hours.');
      return { reminded: 0, errors: 0 };
    }

    let reminded = 0;
    let errors = 0;

    for (const conv of expiringSoon) {
      // Skip already-reminded conversations (de-duplication via in-memory Set)
      if (remindedIds.has(conv.id)) continue;

      try {
        // Look up the owner's email
        let ownerEmail: string | null = null;
        if (conv.sharedByUserId) {
          const ownerRows = await db
            .select({ email: users.email, name: users.name })
            .from(users)
            .where(eq(users.id, conv.sharedByUserId))
            .limit(1);
          if (ownerRows.length > 0) {
            ownerEmail = ownerRows[0].email ?? null;
          }
        }

        if (!ownerEmail) {
          console.warn(`[CopilotShareRenewReminder] No owner email for conversation #${conv.id}, skipping.`);
          continue;
        }

        const contextLabel = conv.contextType === 'loan' ? 'Loan' : 'Deal';
        const contextRef = `${contextLabel} #${conv.contextId}`;
        const convTitle = conv.title ?? 'Untitled Conversation';
        const expiresAt = conv.sharedUntil instanceof Date
          ? conv.sharedUntil.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
          : String(conv.sharedUntil);

        // Build a signed JWT renew token for the renewShareFromToken procedure
        const secret = new TextEncoder().encode(ENV.cookieSecret || process.env.JWT_SECRET || 'fallback');
        const renewToken = await new SignJWT({ conversationId: conv.id, days: 7 })
          .setProtectedHeader({ alg: 'HS256' })
          .setExpirationTime('3d')
          .sign(secret);
        const renewLink = `https://app.lendautomate.com/${conv.contextType === 'loan' ? 'loans' : 'deals'}/${conv.contextId}?openCopilot=1&token=${renewToken}`;

        const subject = `Action needed: Shared Copilot conversation expires in 2 days — ${contextRef}`;
        const html = `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b;">
            <h2 style="color: #7c3aed;">⏰ Shared Conversation Expiring Soon</h2>
            <p>Your Copilot conversation <strong>"${convTitle}"</strong> on <strong>${contextRef}</strong> is shared with your team and will <strong>auto-expire on ${expiresAt}</strong>.</p>
            <p>Once expired, team members will no longer be able to view this conversation.</p>
            <p style="margin: 24px 0;">
              <a href="${renewLink}"
                 style="background: #7c3aed; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 600;">
                🔗 Renew Sharing (One-Click)
              </a>
            </p>
            <p style="color: #64748b; font-size: 13px;">
              Clicking the button above will open the conversation and allow you to extend the sharing period.<br>
              Conversation ID: ${conv.id} | ${contextRef}
            </p>
          </div>
        `;

        await sendEmail({ to: ownerEmail, subject, html });

        remindedIds.add(conv.id);
        reminded++;
        console.log(`[CopilotShareRenewReminder] Reminder sent for conversation #${conv.id} to ${ownerEmail}`);
      } catch (err) {
        errors++;
        console.error(`[CopilotShareRenewReminder] Failed to send reminder for conversation #${conv.id}:`, err);
      }
    }

    console.log(`[CopilotShareRenewReminder] Reminders sent: ${reminded}, errors: ${errors}`);
    return { reminded, errors };
  } catch (err) {
    console.error('[CopilotShareRenewReminder] Cron failed:', err);
    return { reminded: 0, errors: 1 };
  }
}
