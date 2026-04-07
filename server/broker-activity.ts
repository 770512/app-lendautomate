import { getDb } from "./db";
import { brokerActivityLog } from "../../drizzle/schema";

type EventType =
  | "portal_login"
  | "portal_logout"
  | "submission_created"
  | "submission_updated"
  | "status_changed"
  | "broker_created"
  | "broker_updated"
  | "portal_access_revoked"
  | "magic_link_sent"
  | "onboarding_email_sent"
  | "commission_dispute"
  | "email_pref_changed"
  | "esign_completed_cc";

type ActorType = "broker" | "lender" | "system";

interface LogActivityOptions {
  tenantId: number;
  brokerId: number;
  eventType: EventType;
  description: string;
  metadata?: Record<string, unknown>;
  actorType?: ActorType;
  actorId?: number;
  actorName?: string;
}

export async function logBrokerActivity(opts: LogActivityOptions): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    await db.insert(brokerActivityLog).values({
      tenantId: opts.tenantId,
      brokerId: opts.brokerId,
      eventType: opts.eventType,
      description: opts.description,
      metadata: opts.metadata ?? null,
      actorType: opts.actorType ?? "system",
      actorId: opts.actorId ?? null,
      actorName: opts.actorName ?? null,
    });
  } catch (err) {
    // Activity logging is non-critical — swallow errors so they don't break main flows
    console.error("[BrokerActivity] Failed to log activity:", err);
  }
}
