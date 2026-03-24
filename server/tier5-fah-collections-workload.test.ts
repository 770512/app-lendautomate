/**
 * Tier 5 — Feature AH: Collections Assignee Workload Widget
 * TDD tests (written before implementation)
 *
 * Tests cover:
 * - computeAssigneeWorkload: pure logic for counting open cases per assignee
 * - Returns one entry per unique assignee
 * - Includes unassigned bucket for cases with no assignedTo
 * - Correctly counts cases per assignee
 * - Excludes resolved/closed cases from the count
 * - Handles empty case list
 * - Sorts results by caseCount descending
 * - Returns assigneeName alongside assigneeId
 * - Returns totalCases as sum of all counts
 * - Handles multiple assignees with same count (stable sort)
 */

import { describe, it, expect } from "vitest";
import {
  computeAssigneeWorkload,
  type WorkloadInput,
  type WorkloadRow,
} from "./services/collectionsWorkloadService";

// ── Fixtures ─────────────────────────────────────────────────────────────────

const openCases: WorkloadInput[] = [
  { id: 1, assignedTo: 10, assigneeName: "Alice", status: "open" },
  { id: 2, assignedTo: 10, assigneeName: "Alice", status: "in_progress" },
  { id: 3, assignedTo: 20, assigneeName: "Bob", status: "open" },
  { id: 4, assignedTo: 20, assigneeName: "Bob", status: "promise_to_pay" },
  { id: 5, assignedTo: 20, assigneeName: "Bob", status: "legal" },
  { id: 6, assignedTo: null, assigneeName: null, status: "open" },
  { id: 7, assignedTo: null, assigneeName: null, status: "in_progress" },
  { id: 8, assignedTo: 30, assigneeName: "Carol", status: "resolved" }, // should be excluded
  { id: 9, assignedTo: 30, assigneeName: "Carol", status: "closed" },   // should be excluded
];

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("collectionsWorkloadService", () => {
  describe("computeAssigneeWorkload", () => {
    it("returns empty array for empty input", () => {
      const result = computeAssigneeWorkload([]);
      expect(result.rows).toHaveLength(0);
      expect(result.totalCases).toBe(0);
    });

    it("excludes resolved and closed cases from counts", () => {
      const result = computeAssigneeWorkload(openCases);
      // Carol only has resolved/closed → should not appear
      const carol = result.rows.find(r => r.assigneeName === "Carol");
      expect(carol).toBeUndefined();
    });

    it("counts open cases correctly per assignee", () => {
      const result = computeAssigneeWorkload(openCases);
      const alice = result.rows.find(r => r.assigneeName === "Alice");
      expect(alice?.caseCount).toBe(2);
    });

    it("counts cases for Bob correctly (3 active cases)", () => {
      const result = computeAssigneeWorkload(openCases);
      const bob = result.rows.find(r => r.assigneeName === "Bob");
      expect(bob?.caseCount).toBe(3);
    });

    it("groups unassigned cases into an Unassigned bucket", () => {
      const result = computeAssigneeWorkload(openCases);
      const unassigned = result.rows.find(r => r.assigneeId === null);
      expect(unassigned).toBeDefined();
      expect(unassigned?.caseCount).toBe(2);
    });

    it("labels the unassigned bucket as Unassigned", () => {
      const result = computeAssigneeWorkload(openCases);
      const unassigned = result.rows.find(r => r.assigneeId === null);
      expect(unassigned?.assigneeName).toBe("Unassigned");
    });

    it("sorts rows by caseCount descending", () => {
      const result = computeAssigneeWorkload(openCases);
      const counts = result.rows.map(r => r.caseCount);
      for (let i = 0; i < counts.length - 1; i++) {
        expect(counts[i]).toBeGreaterThanOrEqual(counts[i + 1]);
      }
    });

    it("returns totalCases as sum of all active case counts", () => {
      const result = computeAssigneeWorkload(openCases);
      // Alice: 2, Bob: 3, Unassigned: 2 = 7 (Carol's 2 resolved/closed excluded)
      expect(result.totalCases).toBe(7);
    });

    it("returns assigneeId on each row", () => {
      const result = computeAssigneeWorkload(openCases);
      const alice = result.rows.find(r => r.assigneeName === "Alice");
      expect(alice?.assigneeId).toBe(10);
    });

    it("handles all cases assigned to one person", () => {
      const cases: WorkloadInput[] = [
        { id: 1, assignedTo: 10, assigneeName: "Alice", status: "open" },
        { id: 2, assignedTo: 10, assigneeName: "Alice", status: "open" },
        { id: 3, assignedTo: 10, assigneeName: "Alice", status: "open" },
      ];
      const result = computeAssigneeWorkload(cases);
      expect(result.rows).toHaveLength(1);
      expect(result.rows[0].caseCount).toBe(3);
      expect(result.totalCases).toBe(3);
    });

    it("handles all cases unassigned", () => {
      const cases: WorkloadInput[] = [
        { id: 1, assignedTo: null, assigneeName: null, status: "open" },
        { id: 2, assignedTo: null, assigneeName: null, status: "open" },
      ];
      const result = computeAssigneeWorkload(cases);
      expect(result.rows).toHaveLength(1);
      expect(result.rows[0].assigneeId).toBeNull();
      expect(result.rows[0].caseCount).toBe(2);
    });

    it("includes all active statuses: open, in_progress, promise_to_pay, legal", () => {
      const cases: WorkloadInput[] = [
        { id: 1, assignedTo: 10, assigneeName: "Alice", status: "open" },
        { id: 2, assignedTo: 10, assigneeName: "Alice", status: "in_progress" },
        { id: 3, assignedTo: 10, assigneeName: "Alice", status: "promise_to_pay" },
        { id: 4, assignedTo: 10, assigneeName: "Alice", status: "legal" },
        { id: 5, assignedTo: 10, assigneeName: "Alice", status: "charge_off" },
        { id: 6, assignedTo: 10, assigneeName: "Alice", status: "resolved" },
        { id: 7, assignedTo: 10, assigneeName: "Alice", status: "closed" },
      ];
      const result = computeAssigneeWorkload(cases);
      // open, in_progress, promise_to_pay, legal, charge_off = 5 active
      expect(result.rows[0].caseCount).toBe(5);
    });
  });
});
