/**
 * posAuditService — pure business logic for POS timeline audit trail.
 * No DB calls — all DB interaction is handled in the tRPC router.
 */

// ── Types ────────────────────────────────────────────────────────────────────

export type PosAuditAction =
  | "case_created"
  | "stage_advance"
  | "document_generated"
  | "note_added"
  | "case_closed"
  | "case_reopened";

export type PosActorRole = "admin" | "user" | "system";

export interface PosAuditEntry {
  caseId: number;
  tenantId: number;
  action: PosAuditAction;
  fromStage: string | null;
  toStage: string | null;
  actorId: number;
  actorName: string | null;
  actorRole: PosActorRole;
  documentGenerated: string | null;
  notes: string | null;
  occurredAt: Date;
}

export interface TimelineActor {
  id: number;
  name: string | null;
  role: PosActorRole;
}

export interface TimelineItem {
  label: string;
  actorName: string | null;
  actorBadge: string;
  occurredAt: Date;
  documentType: string | null;
  fromStage: string | null;
  toStage: string | null;
  notes: string | null;
  action: PosAuditAction;
}

export interface TimelineSummary {
  totalEntries: number;
  stageAdvances: number;
  documentsGenerated: number;
  notes: number;
}

// ── buildAuditEntry ──────────────────────────────────────────────────────────

/**
 * Constructs a validated PosAuditEntry object from raw input.
 */
export function buildAuditEntry(input: PosAuditEntry): PosAuditEntry {
  return {
    caseId: input.caseId,
    tenantId: input.tenantId,
    action: input.action,
    fromStage: input.fromStage ?? null,
    toStage: input.toStage ?? null,
    actorId: input.actorId,
    actorName: input.actorName ?? null,
    actorRole: input.actorRole,
    documentGenerated: input.documentGenerated ?? null,
    notes: input.notes ?? null,
    occurredAt: input.occurredAt,
  };
}

// ── resolveActor ─────────────────────────────────────────────────────────────

/**
 * Resolves a TimelineActor to a display name and badge string.
 */
export function resolveActor(actor: TimelineActor): { displayName: string; badge: string } {
  const displayName = actor.name?.trim() || "Unknown";
  const badge =
    actor.role === "system" ? "System" :
    actor.role === "admin"  ? "Admin" :
                              "User";
  return { displayName, badge };
}

// ── formatTimeline ────────────────────────────────────────────────────────────

const ACTION_LABELS: Record<PosAuditAction, string> = {
  case_created:       "Case Created",
  stage_advance:      "Stage Advanced",
  document_generated: "Document Generated",
  note_added:         "Note Added",
  case_closed:        "Case Closed",
  case_reopened:      "Case Reopened",
};

/**
 * Converts raw PosAuditEntry objects into display-ready TimelineItem objects.
 */
export function formatTimeline(entries: PosAuditEntry[]): TimelineItem[] {
  return entries.map((e) => {
    const { displayName, badge } = resolveActor({
      id: e.actorId,
      name: e.actorName,
      role: e.actorRole,
    });
    return {
      label: ACTION_LABELS[e.action] ?? e.action,
      actorName: displayName,
      actorBadge: badge,
      occurredAt: e.occurredAt,
      documentType: e.documentGenerated ?? null,
      fromStage: e.fromStage,
      toStage: e.toStage,
      notes: e.notes,
      action: e.action,
    };
  });
}

// ── sortTimelineDesc ──────────────────────────────────────────────────────────

/**
 * Returns a new array sorted newest-first (descending occurredAt).
 */
export function sortTimelineDesc(entries: PosAuditEntry[]): PosAuditEntry[] {
  return [...entries].sort(
    (a, b) => b.occurredAt.getTime() - a.occurredAt.getTime()
  );
}

// ── filterTimelineByDateRange ─────────────────────────────────────────────────

/**
 * Filters entries to those within [from, to] (either bound may be null = open).
 */
export function filterTimelineByDateRange(
  entries: PosAuditEntry[],
  from: Date | null,
  to: Date | null
): PosAuditEntry[] {
  return entries.filter((e) => {
    const t = e.occurredAt.getTime();
    if (from && t < from.getTime()) return false;
    if (to   && t > to.getTime())   return false;
    return true;
  });
}

// ── getLatestEntryForStage ────────────────────────────────────────────────────

/**
 * Returns the most recent entry whose toStage matches the given stage, or null.
 */
export function getLatestEntryForStage(
  entries: PosAuditEntry[],
  stage: string
): PosAuditEntry | null {
  const matches = entries.filter((e) => e.toStage === stage);
  if (matches.length === 0) return null;
  return matches.reduce((best, e) =>
    e.occurredAt.getTime() > best.occurredAt.getTime() ? e : best
  );
}

// ── summarizeTimeline ─────────────────────────────────────────────────────────

/**
 * Returns aggregate counts for a set of audit entries.
 */
export function summarizeTimeline(entries: PosAuditEntry[]): TimelineSummary {
  let stageAdvances = 0;
  let documentsGenerated = 0;
  let notes = 0;
  for (const e of entries) {
    if (e.action === "stage_advance") stageAdvances++;
    else if (e.action === "document_generated") documentsGenerated++;
    else if (e.action === "note_added") notes++;
  }
  return {
    totalEntries: entries.length,
    stageAdvances,
    documentsGenerated,
    notes,
  };
}
