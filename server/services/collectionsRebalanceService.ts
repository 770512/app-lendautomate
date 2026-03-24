/**
 * Feature AT: Collections Workload Rebalance Suggestion
 * Pure service logic — no DB calls, fully unit-testable.
 *
 * Uses the LLM to recommend which cases to move from the heaviest-loaded
 * officer to the lightest-loaded officer.
 */

export interface RebalanceOfficer {
  assigneeId: number;
  assigneeName: string;
  caseCount: number;
  /** Loan IDs of active cases belonging to this officer */
  loanIds: number[];
}

export interface RebalanceSuggestion {
  fromAssigneeId: number;
  fromAssigneeName: string;
  toAssigneeId: number;
  toAssigneeName: string;
  /** Loan IDs recommended for reassignment */
  suggestedLoanIds: number[];
  /** Human-readable rationale from the LLM */
  rationale: string;
}

export interface RebalanceResult {
  suggestion: RebalanceSuggestion | null;
  /** true when the workload is already balanced (max - min <= 1) */
  alreadyBalanced: boolean;
}

// ── Pure helper: pick heaviest and lightest officers ─────────────────────────

export function pickHeaviestAndLightest(officers: RebalanceOfficer[]): {
  heaviest: RebalanceOfficer;
  lightest: RebalanceOfficer;
} | null {
  const named = officers.filter(o => o.assigneeId !== null && o.caseCount > 0);
  if (named.length < 2) return null;
  const sorted = [...named].sort((a, b) => b.caseCount - a.caseCount);
  return { heaviest: sorted[0], lightest: sorted[sorted.length - 1] };
}

// ── Build LLM prompt ─────────────────────────────────────────────────────────

export function buildRebalancePrompt(
  heaviest: RebalanceOfficer,
  lightest: RebalanceOfficer
): string {
  const delta = heaviest.caseCount - lightest.caseCount;
  const moveCount = Math.floor(delta / 2);
  return `You are a collections manager assistant. Recommend a workload rebalance.

Current workload:
- ${heaviest.assigneeName}: ${heaviest.caseCount} active cases (loan IDs: ${heaviest.loanIds.slice(0, 10).join(", ")}${heaviest.loanIds.length > 10 ? "..." : ""})
- ${lightest.assigneeName}: ${lightest.caseCount} active cases

The workload gap is ${delta} cases. Recommend moving approximately ${moveCount} case(s) from ${heaviest.assigneeName} to ${lightest.assigneeName}.

Respond with a JSON object:
{
  "suggestedLoanIds": [<array of up to ${moveCount} loan IDs from the heaviest officer's list>],
  "rationale": "<1-2 sentence explanation>"
}

Only include loan IDs from this list: ${JSON.stringify(heaviest.loanIds.slice(0, 20))}.
Do not include any other text — only the JSON object.`;
}

// ── Parse LLM response ───────────────────────────────────────────────────────

export function parseRebalanceLlmResponse(
  raw: string,
  validLoanIds: number[]
): { suggestedLoanIds: number[]; rationale: string } {
  try {
    const cleaned = raw.trim().replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();
    const parsed = JSON.parse(cleaned);
    const ids = Array.isArray(parsed.suggestedLoanIds)
      ? (parsed.suggestedLoanIds as unknown[])
          .map(id => Number(id))
          .filter(id => !isNaN(id) && validLoanIds.includes(id))
      : [];
    const rationale =
      typeof parsed.rationale === "string" && parsed.rationale.trim()
        ? parsed.rationale.trim()
        : "Rebalance recommended to equalise officer workload.";
    return { suggestedLoanIds: ids, rationale };
  } catch {
    // Fallback: suggest first N loan IDs
    const moveCount = Math.max(1, Math.floor(validLoanIds.length / 2));
    return {
      suggestedLoanIds: validLoanIds.slice(0, moveCount),
      rationale: "Rebalance recommended to equalise officer workload.",
    };
  }
}

// ── Main entry point ─────────────────────────────────────────────────────────

/**
 * Generate a rebalance suggestion using the LLM.
 * `invokeLlm` is injected so this function remains unit-testable without
 * hitting the real LLM.
 */
export async function generateRebalanceSuggestion(
  officers: RebalanceOfficer[],
  invokeLlm: (prompt: string) => Promise<string>
): Promise<RebalanceResult> {
  const pair = pickHeaviestAndLightest(officers);
  if (!pair) {
    return { suggestion: null, alreadyBalanced: true };
  }
  const { heaviest, lightest } = pair;
  const delta = heaviest.caseCount - lightest.caseCount;
  if (delta <= 1) {
    return { suggestion: null, alreadyBalanced: true };
  }
  const prompt = buildRebalancePrompt(heaviest, lightest);
  const raw = await invokeLlm(prompt);
  const { suggestedLoanIds, rationale } = parseRebalanceLlmResponse(raw, heaviest.loanIds);
  return {
    suggestion: {
      fromAssigneeId: heaviest.assigneeId,
      fromAssigneeName: heaviest.assigneeName,
      toAssigneeId: lightest.assigneeId,
      toAssigneeName: lightest.assigneeName,
      suggestedLoanIds,
      rationale,
    },
    alreadyBalanced: false,
  };
}
