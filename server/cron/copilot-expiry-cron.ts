/**
 * Copilot Expiry Cron
 * Runs hourly to auto-unshare conversations whose sharedUntil timestamp has passed.
 */
import cron from 'node-cron';
import { getDb } from '../db';
import { copilotConversations } from '../../drizzle/schema';
import { and, eq, lte, isNotNull } from 'drizzle-orm';

export function startCopilotExpiryCron(): void {
  // Run every hour at minute 0
  cron.schedule('0 * * * *', async () => {
    await runCopilotExpiryCron();
  });
  console.log('[CopilotExpiry] Cron scheduled — runs every hour');
}

export async function runCopilotExpiryCron(): Promise<{ processed: number; errors: number }> {
  const db = await getDb();
  if (!db) {
    console.warn('[CopilotExpiry] DB not available');
    return { processed: 0, errors: 0 };
  }
  const now = new Date();

  try {
    // Find all conversations that are shared but have expired
    const expired = await db
      .select({ id: copilotConversations.id, tenantId: copilotConversations.tenantId })
      .from(copilotConversations)
      .where(
        and(
          eq(copilotConversations.sharedWithTenant, true),
          isNotNull(copilotConversations.sharedUntil),
          lte(copilotConversations.sharedUntil, now),
        )
      )
      .limit(200);

    if (expired.length === 0) {
      console.log(`[CopilotExpiry] No expired shared conversations found.`);
      return { processed: 0, errors: 0 };
    }

    // Unshare each expired conversation
    let processed = 0;
    let errors = 0;
    for (const conv of expired) {
      try {
        await db
          .update(copilotConversations)
          .set({
            sharedWithTenant: false,
            sharedUntil: null,
            updatedAt: new Date(),
          })
          .where(eq(copilotConversations.id, conv.id));
        processed++;
      } catch (err) {
        errors++;
        console.error(`[CopilotExpiry] Failed to unshare conversation #${conv.id}:`, err);
      }
    }

    console.log(`[CopilotExpiry] Expired — processed: ${processed}, errors: ${errors}`);
    return { processed, errors };
  } catch (err) {
    console.error('[CopilotExpiry] Cron failed:', err);
    return { processed: 0, errors: 1 };
  }
}
