/**
 * Copilot Expiry Warning Cron
 * Runs every 4 hours to send a 24-hour advance warning notification
 * before a shared conversation is about to auto-expire.
 *
 * De-duplication: a module-level Set (warnedIds) tracks conversation IDs
 * that have already received a warning in this process lifetime. This prevents
 * duplicate notifications across cron runs within the same server session.
 */
import cron from 'node-cron';
import { getDb } from '../db';
import { copilotConversations, users } from '../../drizzle/schema';
import { and, eq, isNotNull, lte, gte } from 'drizzle-orm';
import { notifyOwner } from '../_core/notification';

/** In-memory set to avoid duplicate 24-h warnings within the same server session */
const warnedIds = new Set<number>();

export function startCopilotExpiryWarningCron(): void {
  // Run every 4 hours at minute 30 to avoid collision with the hourly expiry cron
  cron.schedule('30 */4 * * *', async () => {
    await runCopilotExpiryWarningCron();
  });
  console.log('[CopilotExpiryWarning] Cron scheduled — runs every 4 hours');
}

export async function runCopilotExpiryWarningCron(): Promise<{ warned: number; errors: number }> {
  const db = await getDb();
  if (!db) {
    console.warn('[CopilotExpiryWarning] DB not available');
    return { warned: 0, errors: 0 };
  }

  const now = new Date();
  // Window: conversations expiring between now and 24 hours from now
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 86400 seconds ahead

  try {
    const expiringSoon = await db
      .select({
        id: copilotConversations.id,
        title: copilotConversations.title,
        contextType: copilotConversations.contextType,
        contextId: copilotConversations.contextId,
        sharedUntil: copilotConversations.sharedUntil,
        sharedByUserId: copilotConversations.sharedByUserId,
      })
      .from(copilotConversations)
      .where(
        and(
          eq(copilotConversations.sharedWithTenant, true),
          isNotNull(copilotConversations.sharedUntil),
          // sharedUntil is within the next 24 hours
          gte(copilotConversations.sharedUntil, now),
          lte(copilotConversations.sharedUntil, in24h),
        )
      )
      .limit(100);

    if (expiringSoon.length === 0) {
      console.log('[CopilotExpiryWarning] No conversations expiring in the next 24 hours.');
      return { warned: 0, errors: 0 };
    }

    let warned = 0;
    let errors = 0;

    for (const conv of expiringSoon) {
      // Skip already-warned conversations (de-duplication via in-memory Set)
      if (warnedIds.has(conv.id)) continue;

      try {
        const contextLabel = conv.contextType === 'loan' ? 'Loan' : 'Deal';
        const contextRef = `${contextLabel} #${conv.contextId}`;
        const convTitle = conv.title ?? 'Untitled Conversation';
        const expiresAt = conv.sharedUntil instanceof Date
          ? conv.sharedUntil.toLocaleString()
          : String(conv.sharedUntil);

        await notifyOwner({
          title: `⚠️ Shared Copilot Conversation Expiring Soon — ${contextRef}`,
          content:
            `The Copilot conversation "${convTitle}" on ${contextRef} is shared with your team ` +
            `and will auto-expire at ${expiresAt}. ` +
            `Re-share the conversation if you want to extend access. ` +
            `Conversation ID: ${conv.id}.`,
        });

        warnedIds.add(conv.id);
        warned++;
      } catch (err) {
        errors++;
        console.error(`[CopilotExpiryWarning] Failed to notify for conversation #${conv.id}:`, err);
      }
    }

    console.log(`[CopilotExpiryWarning] Warnings sent: ${warned}, errors: ${errors}`);
    return { warned, errors };
  } catch (err) {
    console.error('[CopilotExpiryWarning] Cron failed:', err);
    return { warned: 0, errors: 1 };
  }
}
