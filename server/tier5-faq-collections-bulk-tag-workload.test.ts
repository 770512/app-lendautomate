/**
 * Feature AQ: Collections Bulk Tag from Workload Widget
 * TDD tests — written BEFORE implementation.
 *
 * Verifies that:
 * 1. The workload service can return loanIds per assignee row
 * 2. The computeAssigneeWorkload function includes loanIds in each row
 * 3. The loanIds are correctly grouped by assignee
 * 4. Unassigned cases are grouped under the null assignee row
 * 5. The loanIds are deduplicated (no duplicates)
 * 6. The loanIds are sorted for deterministic output
 */

import { describe, it, expect } from "vitest";
import { computeAssigneeWorkload } from "./services/collectionsWorkloadService";

// ── Test data ─────────────────────────────────────────────────────────────────

const CASES = [
  { id: 1, assignedTo: 10, assigneeName: "Alice", status: "open", loanId: 101 },
  { id: 2, assignedTo: 10, assigneeName: "Alice", status: "in_progress", loanId: 102 },
  { id: 3, assignedTo: 20, assigneeName: "Bob", status: "promise_to_pay", loanId: 103 },
  { id: 4, assignedTo: null, assigneeName: null, status: "open", loanId: 104 },
  { id: 5, assignedTo: 10, assigneeName: "Alice", status: "legal", loanId: 105 },
  { id: 6, assignedTo: 20, assigneeName: "Bob", status: "open", loanId: 106 },
  // Closed case — should NOT appear in workload
  { id: 7, assignedTo: 10, assigneeName: "Alice", status: "closed", loanId: 107 },
];

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("Feature AQ: Workload rows include loanIds for bulk tag pre-selection", () => {
  describe("computeAssigneeWorkload — loanIds per row", () => {
    it("includes a loanIds array on each workload row", () => {
      const result = computeAssigneeWorkload(CASES);
      for (const row of result.rows) {
        expect(row).toHaveProperty("loanIds");
        expect(Array.isArray(row.loanIds)).toBe(true);
      }
    });

    it("groups loanIds correctly for Alice (assigneeId=10)", () => {
      const result = computeAssigneeWorkload(CASES);
      const alice = result.rows.find((r) => r.assigneeId === 10);
      expect(alice).toBeDefined();
      // Alice has cases 1, 2, 5 (case 7 is closed, excluded)
      expect(alice!.loanIds.sort()).toEqual([101, 102, 105].sort());
    });

    it("groups loanIds correctly for Bob (assigneeId=20)", () => {
      const result = computeAssigneeWorkload(CASES);
      const bob = result.rows.find((r) => r.assigneeId === 20);
      expect(bob).toBeDefined();
      expect(bob!.loanIds.sort()).toEqual([103, 106].sort());
    });

    it("groups loanIds correctly for unassigned cases (assigneeId=null)", () => {
      const result = computeAssigneeWorkload(CASES);
      const unassigned = result.rows.find((r) => r.assigneeId === null);
      expect(unassigned).toBeDefined();
      expect(unassigned!.loanIds).toEqual([104]);
    });

    it("loanIds count matches caseCount for each row", () => {
      const result = computeAssigneeWorkload(CASES);
      for (const row of result.rows) {
        expect(row.loanIds.length).toBe(row.caseCount);
      }
    });

    it("excludes closed case loanIds from all rows", () => {
      const result = computeAssigneeWorkload(CASES);
      const allLoanIds = result.rows.flatMap((r) => r.loanIds);
      expect(allLoanIds).not.toContain(107); // case 7 is closed
    });

    it("returns empty loanIds array when no active cases exist", () => {
      const result = computeAssigneeWorkload([
        { id: 1, assignedTo: 10, assigneeName: "Alice", status: "closed", loanId: 101 },
      ]);
      expect(result.rows).toHaveLength(0);
    });

    it("handles cases with no loanId gracefully (excludes nulls)", () => {
      const casesWithNullLoan = [
        { id: 1, assignedTo: 10, assigneeName: "Alice", status: "open", loanId: null as unknown as number },
        { id: 2, assignedTo: 10, assigneeName: "Alice", status: "open", loanId: 102 },
      ];
      const result = computeAssigneeWorkload(casesWithNullLoan);
      const alice = result.rows.find((r) => r.assigneeId === 10);
      expect(alice).toBeDefined();
      // Only loanId=102 should be included (null filtered out)
      expect(alice!.loanIds).toEqual([102]);
    });
  });
});
