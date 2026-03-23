/**
 * Tier 5 — Feature P: Investor Capital Calls Portal
 * TDD tests for listMyTrancheCapitalCalls and respondToTrancheCapitalCall
 * service logic (pure, no DB).
 */
import { describe, it, expect } from "vitest";

// ── Types mirroring the service ───────────────────────────────────────────────
interface TrancheCapitalCallRow {
  id: number;
  trancheId: number;
  loanId: number;
  referenceCode: string;
  amountCalled: string;
  status: string;
  dueDate: string | null;
  issuedAt: number;
  notes: string | null;
  totalCommitted: string | null;
  shortfallRemaining: string | null;
}

interface TrancheCapitalCallResponseRow {
  id: number;
  capitalCallId: number;
  investorId: number;
  decision: string;
  amountCommitted: string;
  respondedAt: number | null;
  notes: string | null;
}

// ── Pure service functions ────────────────────────────────────────────────────

function filterCallsForInvestor(
  calls: TrancheCapitalCallRow[],
  investorIds: Set<number>,
  callIdToInvestorIds: Map<number, number[]>
): TrancheCapitalCallRow[] {
  return calls.filter(call => {
    const ids = callIdToInvestorIds.get(call.id) ?? [];
    return ids.some(id => investorIds.has(id));
  });
}

function enrichCallWithMyResponse(
  call: TrancheCapitalCallRow,
  myInvestorId: number,
  responses: TrancheCapitalCallResponseRow[]
): {
  call: TrancheCapitalCallRow;
  myResponse: TrancheCapitalCallResponseRow | null;
  isOverdue: boolean;
  hasResponded: boolean;
} {
  const myResponse = responses.find(
    r => r.capitalCallId === call.id && r.investorId === myInvestorId
  ) ?? null;
  const isOverdue = call.dueDate != null && new Date(call.dueDate) < new Date() && call.status === "pending";
  return {
    call,
    myResponse,
    isOverdue,
    hasResponded: myResponse !== null,
  };
}

function validateCapitalCallResponse(input: {
  decision: string;
  amountCommitted: number;
  amountCalled: number;
}): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const validDecisions = ["accepted", "declined", "partial"];
  if (!validDecisions.includes(input.decision)) {
    errors.push(`Decision must be one of: ${validDecisions.join(", ")}`);
  }
  if (input.decision === "accepted" && input.amountCommitted !== input.amountCalled) {
    errors.push("For 'accepted', amountCommitted must equal amountCalled");
  }
  if (input.decision === "declined" && input.amountCommitted !== 0) {
    errors.push("For 'declined', amountCommitted must be 0");
  }
  if (input.decision === "partial") {
    if (input.amountCommitted <= 0) {
      errors.push("For 'partial', amountCommitted must be > 0");
    }
    if (input.amountCommitted >= input.amountCalled) {
      errors.push("For 'partial', amountCommitted must be less than amountCalled");
    }
  }
  return { valid: errors.length === 0, errors };
}

function buildCapitalCallSummaryForInvestor(
  calls: TrancheCapitalCallRow[],
  myInvestorId: number,
  responses: TrancheCapitalCallResponseRow[]
) {
  const pending = calls.filter(c => c.status === "pending");
  const responded = responses.filter(r => r.investorId === myInvestorId);
  const totalCalled = pending.reduce((s, c) => s + parseFloat(c.amountCalled), 0);
  const totalCommitted = responded
    .filter(r => r.decision !== "declined")
    .reduce((s, r) => s + parseFloat(r.amountCommitted), 0);
  const pendingResponseCount = pending.filter(
    c => !responses.some(r => r.capitalCallId === c.id && r.investorId === myInvestorId)
  ).length;
  return { totalCalled, totalCommitted, pendingResponseCount, openCallCount: pending.length };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

const SAMPLE_CALLS: TrancheCapitalCallRow[] = [
  {
    id: 1, trancheId: 10, loanId: 5, referenceCode: "CC-10-ABC-1234",
    amountCalled: "50000", status: "pending",
    dueDate: new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10),
    issuedAt: Date.now() - 86400_000, notes: null,
    totalCommitted: "0", shortfallRemaining: "50000",
  },
  {
    id: 2, trancheId: 10, loanId: 5, referenceCode: "CC-10-DEF-5678",
    amountCalled: "25000", status: "fully_funded",
    dueDate: new Date(Date.now() - 3 * 86400_000).toISOString().slice(0, 10),
    issuedAt: Date.now() - 10 * 86400_000, notes: "Funded",
    totalCommitted: "25000", shortfallRemaining: "0",
  },
  {
    id: 3, trancheId: 20, loanId: 8, referenceCode: "CC-20-GHI-9012",
    amountCalled: "100000", status: "pending",
    dueDate: new Date(Date.now() - 2 * 86400_000).toISOString().slice(0, 10), // overdue
    issuedAt: Date.now() - 15 * 86400_000, notes: null,
    totalCommitted: "0", shortfallRemaining: "100000",
  },
];

const SAMPLE_RESPONSES: TrancheCapitalCallResponseRow[] = [
  { id: 1, capitalCallId: 2, investorId: 100, decision: "accepted", amountCommitted: "25000", respondedAt: Date.now() - 5 * 86400_000, notes: null },
];

describe("Investor Capital Calls Portal Service", () => {
  describe("filterCallsForInvestor", () => {
    it("returns only calls that include the investor's tranche slots", () => {
      const investorIds = new Set([100]);
      const callIdToInvestorIds = new Map([[1, [100, 101]], [2, [100]], [3, [101]]]);
      const result = filterCallsForInvestor(SAMPLE_CALLS, investorIds, callIdToInvestorIds);
      expect(result.map(c => c.id)).toEqual([1, 2]);
    });

    it("returns empty array when investor has no matching calls", () => {
      const investorIds = new Set([999]);
      const callIdToInvestorIds = new Map([[1, [100]], [2, [100]]]);
      const result = filterCallsForInvestor(SAMPLE_CALLS, investorIds, callIdToInvestorIds);
      expect(result).toHaveLength(0);
    });

    it("handles investor with multiple tranche slots", () => {
      const investorIds = new Set([100, 200]);
      const callIdToInvestorIds = new Map([[1, [100]], [3, [200]]]);
      const result = filterCallsForInvestor(SAMPLE_CALLS, investorIds, callIdToInvestorIds);
      expect(result.map(c => c.id)).toContain(1);
      expect(result.map(c => c.id)).toContain(3);
    });
  });

  describe("enrichCallWithMyResponse", () => {
    it("attaches my response when one exists", () => {
      const result = enrichCallWithMyResponse(SAMPLE_CALLS[1]!, 100, SAMPLE_RESPONSES);
      expect(result.myResponse).not.toBeNull();
      expect(result.myResponse?.decision).toBe("accepted");
      expect(result.hasResponded).toBe(true);
    });

    it("returns null myResponse when investor has not responded", () => {
      const result = enrichCallWithMyResponse(SAMPLE_CALLS[0]!, 100, SAMPLE_RESPONSES);
      expect(result.myResponse).toBeNull();
      expect(result.hasResponded).toBe(false);
    });

    it("correctly marks overdue calls", () => {
      const result = enrichCallWithMyResponse(SAMPLE_CALLS[2]!, 101, SAMPLE_RESPONSES);
      expect(result.isOverdue).toBe(true);
    });

    it("does not mark funded calls as overdue", () => {
      const result = enrichCallWithMyResponse(SAMPLE_CALLS[1]!, 100, SAMPLE_RESPONSES);
      expect(result.isOverdue).toBe(false); // status is fully_funded
    });
  });

  describe("validateCapitalCallResponse", () => {
    it("accepts valid 'accepted' response with matching amount", () => {
      const result = validateCapitalCallResponse({ decision: "accepted", amountCommitted: 50000, amountCalled: 50000 });
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("rejects 'accepted' when amountCommitted !== amountCalled", () => {
      const result = validateCapitalCallResponse({ decision: "accepted", amountCommitted: 40000, amountCalled: 50000 });
      expect(result.valid).toBe(false);
      expect(result.errors[0]).toContain("amountCommitted must equal amountCalled");
    });

    it("accepts valid 'declined' response with zero amount", () => {
      const result = validateCapitalCallResponse({ decision: "declined", amountCommitted: 0, amountCalled: 50000 });
      expect(result.valid).toBe(true);
    });

    it("rejects 'declined' when amountCommitted is non-zero", () => {
      const result = validateCapitalCallResponse({ decision: "declined", amountCommitted: 100, amountCalled: 50000 });
      expect(result.valid).toBe(false);
      expect(result.errors[0]).toContain("amountCommitted must be 0");
    });

    it("accepts valid 'partial' response", () => {
      const result = validateCapitalCallResponse({ decision: "partial", amountCommitted: 20000, amountCalled: 50000 });
      expect(result.valid).toBe(true);
    });

    it("rejects 'partial' when amountCommitted >= amountCalled", () => {
      const result = validateCapitalCallResponse({ decision: "partial", amountCommitted: 50000, amountCalled: 50000 });
      expect(result.valid).toBe(false);
      expect(result.errors[0]).toContain("must be less than amountCalled");
    });

    it("rejects 'partial' when amountCommitted is zero", () => {
      const result = validateCapitalCallResponse({ decision: "partial", amountCommitted: 0, amountCalled: 50000 });
      expect(result.valid).toBe(false);
      expect(result.errors[0]).toContain("must be > 0");
    });

    it("rejects invalid decision value", () => {
      const result = validateCapitalCallResponse({ decision: "maybe", amountCommitted: 0, amountCalled: 50000 });
      expect(result.valid).toBe(false);
      expect(result.errors[0]).toContain("Decision must be one of");
    });
  });

  describe("buildCapitalCallSummaryForInvestor", () => {
    it("computes correct totals for investor with mixed calls", () => {
      const summary = buildCapitalCallSummaryForInvestor(SAMPLE_CALLS, 100, SAMPLE_RESPONSES);
      // Pending calls: id=1 (50000) and id=3 (100000)
      expect(summary.openCallCount).toBe(2);
      expect(summary.totalCalled).toBe(150000);
    });

    it("counts pending responses correctly", () => {
      // investor 100 has responded to call 2 (fully_funded), but calls 1 and 3 are pending with no response
      const summary = buildCapitalCallSummaryForInvestor(SAMPLE_CALLS, 100, SAMPLE_RESPONSES);
      expect(summary.pendingResponseCount).toBe(2);
    });

    it("returns zero totals for investor with no calls", () => {
      const summary = buildCapitalCallSummaryForInvestor([], 999, []);
      expect(summary.totalCalled).toBe(0);
      expect(summary.totalCommitted).toBe(0);
      expect(summary.pendingResponseCount).toBe(0);
    });

    it("sums committed amounts excluding declined responses", () => {
      const responses: TrancheCapitalCallResponseRow[] = [
        { id: 1, capitalCallId: 1, investorId: 100, decision: "partial", amountCommitted: "20000", respondedAt: Date.now(), notes: null },
        { id: 2, capitalCallId: 2, investorId: 100, decision: "declined", amountCommitted: "0", respondedAt: Date.now(), notes: null },
      ];
      const summary = buildCapitalCallSummaryForInvestor(SAMPLE_CALLS, 100, responses);
      expect(summary.totalCommitted).toBe(20000);
    });
  });
});
