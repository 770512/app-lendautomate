/**
 * collectionsActivityService — Feature L: Collections Activity Feed
 *
 * Pure business logic for aggregating and formatting collections events
 * into a unified activity feed. No DB calls — all DB interaction is
 * handled in the tRPC router.
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export type CollectionsEventType =
  | "stage_change"
  | "ptp_created"
  | "ptp_broken"
  | "ptp_kept"
  | "pos_escalation"
  | "unknown";

export interface RawCollectionsEvent {
  id: number;
  caseId: number;
  eventType: string;
  loanNumber: string;
  borrowerName: string;
  fromStage: string | null;
  toStage: string | null;
  ptpAmount: number | null;
  occurredAt: Date;
  metadata: Record<string, unknown> | null;
}

export interface ActivityFeedItem {
  id: string;
  eventType: CollectionsEventType;
  caseId: number;
  loanNumber: string;
  borrowerName?: string;
  label: string;
  occurredAt: Date;
  metadata?: Record<string, unknown> | null;
}

export interface FormatActivityLabelInput {
  eventType: string;
  loanNumber: string;
  borrowerName?: string;
  fromStage?: string | null;
  toStage?: string | null;
  ptpAmount?: number | null;
}

// ─── classifyEventType ────────────────────────────────────────────────────────

const KNOWN_EVENT_TYPES: Set<string> = new Set([
  "stage_change",
  "ptp_created",
  "ptp_broken",
  "ptp_kept",
  "pos_escalation",
]);

export function classifyEventType(eventType: string): CollectionsEventType {
  if (KNOWN_EVENT_TYPES.has(eventType)) {
    return eventType as CollectionsEventType;
  }
  return "unknown";
}

// ─── formatActivityLabel ──────────────────────────────────────────────────────

export function formatActivityLabel(input: FormatActivityLabelInput): string {
  const { eventType, loanNumber, borrowerName, fromStage, toStage, ptpAmount } = input;
  const name = borrowerName ? borrowerName : loanNumber;

  switch (classifyEventType(eventType)) {
    case "stage_change":
      return `${name} — stage changed from "${fromStage ?? "?"}" to "${toStage ?? "?"}" on ${loanNumber}`;

    case "ptp_created": {
      const amt = ptpAmount != null ? `$${ptpAmount.toLocaleString()}` : "an amount";
      return `${name} — PTP created for ${amt} on ${loanNumber}`;
    }

    case "ptp_broken":
      return `${name} — PTP broken / missed on ${loanNumber}`;

    case "ptp_kept":
      return `${name} — PTP kept / fulfilled on ${loanNumber}`;

    case "pos_escalation":
      return `${name} — escalated to Power of Sale (POS) on ${loanNumber}`;

    default:
      return `${name} — activity on ${loanNumber}`;
  }
}

// ─── sortActivities ───────────────────────────────────────────────────────────

export function sortActivities(items: ActivityFeedItem[]): ActivityFeedItem[] {
  return [...items].sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());
}

// ─── deduplicateActivities ────────────────────────────────────────────────────

export function deduplicateActivities(items: ActivityFeedItem[]): ActivityFeedItem[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

// ─── buildActivityFeed ────────────────────────────────────────────────────────

export function buildActivityFeed(
  rawEvents: RawCollectionsEvent[],
  limit: number
): ActivityFeedItem[] {
  if (limit <= 0) return [];

  const items: ActivityFeedItem[] = rawEvents.map((evt) => ({
    id: `${evt.eventType}-${evt.id}`,
    eventType: classifyEventType(evt.eventType),
    caseId: evt.caseId,
    loanNumber: evt.loanNumber,
    borrowerName: evt.borrowerName || undefined,
    label: formatActivityLabel({
      eventType: evt.eventType,
      loanNumber: evt.loanNumber,
      borrowerName: evt.borrowerName,
      fromStage: evt.fromStage,
      toStage: evt.toStage,
      ptpAmount: evt.ptpAmount,
    }),
    occurredAt: evt.occurredAt,
    metadata: evt.metadata,
  }));

  const sorted = sortActivities(deduplicateActivities(items));
  return sorted.slice(0, limit);
}
