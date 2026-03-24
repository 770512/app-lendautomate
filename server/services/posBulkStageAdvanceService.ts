/**
 * Feature AU: POS Case Bulk Stage Advance
 * Computes which cases can be advanced to the target stage, which must be
 * skipped (invalid transition or already at target), and which are not found.
 */
import { validateStageTransition, type PosStage } from "./posService";

export interface BulkStageAdvanceInput {
  caseIds: number[];
  targetStage: string;
}

export interface AdvancedCaseResult {
  id: number;
  previousStage: string;
  targetStage: string;
}

export interface SkippedCaseResult {
  id: number;
  reason: string;
}

export interface ErrorCaseResult {
  id: number;
  reason: string;
}

export interface BulkStageAdvanceResult {
  advanced: AdvancedCaseResult[];
  skipped: SkippedCaseResult[];
  errors: ErrorCaseResult[];
  advancedCount: number;
  skippedCount: number;
  errorCount: number;
}

interface PosCase {
  id: number;
  stage: string;
  tenantId?: number;
  status?: string;
}

/**
 * Pure computation — no DB calls. Takes the already-fetched cases and the
 * input, returns a result summary that the router can use to perform DB writes.
 */
export function computeBulkStageAdvance(
  cases: PosCase[],
  input: BulkStageAdvanceInput
): BulkStageAdvanceResult {
  const caseMap = new Map(cases.map((c) => [c.id, c]));

  const advanced: AdvancedCaseResult[] = [];
  const skipped: SkippedCaseResult[] = [];
  const errors: ErrorCaseResult[] = [];

  for (const id of input.caseIds) {
    const posCase = caseMap.get(id);
    if (!posCase) {
      errors.push({ id, reason: "Case not found" });
      continue;
    }

    // Already at target stage
    if (posCase.stage === input.targetStage) {
      skipped.push({ id, reason: `Already at stage "${input.targetStage}"` });
      continue;
    }

    const transition = validateStageTransition(
      posCase.stage as PosStage,
      input.targetStage as PosStage
    );

    if (!transition.valid) {
      skipped.push({
        id,
        reason: transition.reason ?? `Invalid transition from "${posCase.stage}" to "${input.targetStage}"`,
      });
      continue;
    }

    advanced.push({
      id,
      previousStage: posCase.stage,
      targetStage: input.targetStage,
    });
  }

  return {
    advanced,
    skipped,
    errors,
    advancedCount: advanced.length,
    skippedCount: skipped.length,
    errorCount: errors.length,
  };
}
