/**
 * Feature AG: POS Stage Duration Heatmap
 * Pure service logic — no DB calls, fully unit-testable.
 */

export const POS_STAGES = [
  "notice_of_default",
  "demand_letter",
  "legal_filing",
  "court_proceedings",
  "sale_scheduled",
  "sold",
  "redeemed",
] as const;

export type PosStage = typeof POS_STAGES[number];

export interface StageDurationInput {
  id: number;
  stage: string;
  stageEnteredAt: number | null;
}

export interface HeatmapRow {
  stage: string;
  caseCount: number;
  avgDays: number;
  minDays: number;
  maxDays: number;
  heatLevel: 0 | 1 | 2 | 3; // 0=none, 1=low, 2=medium, 3=high
}

const DAY_MS = 24 * 60 * 60 * 1000;

// ── Heat level assignment ─────────────────────────────────────────────────────

export function assignHeatLevel(avgDays: number, caseCount: number): 0 | 1 | 2 | 3 {
  if (caseCount === 0) return 0;
  if (avgDays <= 7) return 1;
  if (avgDays <= 21) return 2;
  return 3;
}

// ── Compute heatmap ───────────────────────────────────────────────────────────

export function computeStageDurationHeatmap(cases: StageDurationInput[]): HeatmapRow[] {
  const now = Date.now();

  // Group cases by stage
  const stageMap = new Map<string, { count: number; validDays: number[] }>();
  for (const stage of POS_STAGES) {
    stageMap.set(stage, { count: 0, validDays: [] });
  }

  for (const c of cases) {
    const entry = stageMap.get(c.stage);
    if (!entry) continue; // unknown stage — skip
    entry.count++;
    if (c.stageEnteredAt != null) {
      const days = (now - c.stageEnteredAt) / DAY_MS;
      entry.validDays.push(Math.max(0, days));
    }
  }

  return POS_STAGES.map(stage => {
    const entry = stageMap.get(stage)!;
    const { count, validDays } = entry;
    const avgDays = validDays.length > 0
      ? validDays.reduce((a, b) => a + b, 0) / validDays.length
      : 0;
    const minDays = validDays.length > 0 ? Math.min(...validDays) : 0;
    const maxDays = validDays.length > 0 ? Math.max(...validDays) : 0;
    return {
      stage,
      caseCount: count,
      avgDays: Math.round(avgDays * 10) / 10,
      minDays: Math.round(minDays * 10) / 10,
      maxDays: Math.round(maxDays * 10) / 10,
      heatLevel: assignHeatLevel(avgDays, count),
    };
  });
}

// ── Identify bottleneck ───────────────────────────────────────────────────────

export function identifyBottleneckStage(rows: HeatmapRow[]): string | null {
  const withCases = rows.filter(r => r.caseCount > 0);
  if (withCases.length === 0) return null;
  return withCases.reduce((best, r) => r.avgDays > best.avgDays ? r : best).stage;
}
