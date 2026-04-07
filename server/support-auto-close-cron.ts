/**
 * support-auto-close-cron.ts  (F10)
 *
 * Daily job at 02:00 that automatically closes resolved support tickets
 * that have been in "resolved" status for longer than the tenant's
 * configured supportAutoCloseDays threshold.
 */
import cron from "node-cron";
import { getDb } from "./db";
import { borrowerSupportRequests, tenantSettings } from "../../drizzle/schema";
import { eq, and, sql } from "drizzle-orm";

export async function runSupportAutoClose(): Promise<{ closed: number; errors: string[] }> {
  let closed = 0;
  const errors: string[] = [];
  try {
    const db = await getDb();
    if (!db) return { closed, errors };

    const settingsRows = await db.select({
      tenantId: tenantSettings.tenantId,
      supportAutoCloseDays: tenantSettings.supportAutoCloseDays,
    }).from(tenantSettings);

    for (const setting of settingsRows) {
      try {
        const cutoff = Date.now() - setting.supportAutoCloseDays * 24 * 60 * 60 * 1000;
        const result = await db.update(borrowerSupportRequests)
          .set({ status: "closed", updatedAt: Date.now() })
          .where(and(
            eq(borrowerSupportRequests.tenantId, setting.tenantId),
            eq(borrowerSupportRequests.status, "resolved"),
            sql`${borrowerSupportRequests.resolvedAt} IS NOT NULL`,
            sql`${borrowerSupportRequests.resolvedAt} < ${cutoff}`,
          ));
        const affected = (result as any)[0]?.affectedRows ?? 0;
        closed += affected;
        if (affected > 0) {
          console.log(`[SupportAutoClose] Closed ${affected} ticket(s) for tenant ${setting.tenantId}`);
        }
      } catch (e) {
        errors.push(`tenant ${setting.tenantId}: ${(e as Error).message}`);
      }
    }
  } catch (e) {
    errors.push((e as Error).message);
  }
  return { closed, errors };
}

export function startSupportAutoCloseCron(): void {
  cron.schedule("0 0 2 * * *", async () => {
    console.log("[SupportAutoClose] Running daily auto-close job...");
    const result = await runSupportAutoClose();
    console.log(`[SupportAutoClose] closed=${result.closed}, errors=${result.errors.length}`);
  });
  console.log("[SupportAutoClose] Scheduled (daily at 02:00).");
}
