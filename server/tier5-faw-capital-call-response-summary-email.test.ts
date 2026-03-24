/**
 * Tier 5 — Feature AW: Capital Call Response Summary Email to Admin
 * TDD tests (RED phase) — service must not exist yet
 *
 * Business rule: when all tranche investors have responded to a capital call,
 * build and send a summary email to the tenant admin showing:
 *  - total committed (sum of amountCommitted where decision = "commit")
 *  - total declined (count of decision = "decline")
 *  - outstanding non-responses (investors with no response record)
 *  - whether the call is fully funded
 */
import { describe, it, expect } from "vitest";
import {
  buildCapitalCallSummaryEmail,
  checkAllInvestorsResponded,
  type CapitalCallSummaryInput,
} from "./services/capitalCallResponseSummaryEmailService";

function makeInvestor(id: number, name: string, email: string) {
  return { id, investorName: name, investorEmail: email };
}

function makeResponse(investorId: number, decision: "commit" | "decline", amount = 0) {
  return { investorId, decision, amountCommitted: String(amount), respondedAt: Date.now() };
}

describe("capitalCallResponseSummaryEmailService — checkAllInvestorsResponded", () => {
  it("returns true when every investor has a response", () => {
    const investors = [makeInvestor(1, "Alice", "a@test.com"), makeInvestor(2, "Bob", "b@test.com")];
    const responses = [makeResponse(1, "commit", 50000), makeResponse(2, "decline")];
    expect(checkAllInvestorsResponded(investors, responses)).toBe(true);
  });

  it("returns false when at least one investor has not responded", () => {
    const investors = [makeInvestor(1, "Alice", "a@test.com"), makeInvestor(2, "Bob", "b@test.com")];
    const responses = [makeResponse(1, "commit", 50000)];
    expect(checkAllInvestorsResponded(investors, responses)).toBe(false);
  });

  it("returns true for empty investor list", () => {
    expect(checkAllInvestorsResponded([], [])).toBe(true);
  });
});

describe("capitalCallResponseSummaryEmailService — buildCapitalCallSummaryEmail", () => {
  const baseInput: CapitalCallSummaryInput = {
    callId: 42,
    referenceCode: "CC-2025-001",
    amountCalled: 200000,
    dueDate: "2025-07-01",
    investors: [
      makeInvestor(1, "Alice Smith", "alice@test.com"),
      makeInvestor(2, "Bob Jones", "bob@test.com"),
      makeInvestor(3, "Carol White", "carol@test.com"),
    ],
    responses: [
      makeResponse(1, "commit", 100000),
      makeResponse(2, "commit", 75000),
      makeResponse(3, "decline"),
    ],
    adminEmail: "admin@lender.com",
    tenantName: "Test Lender",
  };

  it("includes the reference code in the subject", () => {
    const email = buildCapitalCallSummaryEmail(baseInput);
    expect(email.subject).toContain("CC-2025-001");
  });

  it("includes the admin email as the recipient", () => {
    const email = buildCapitalCallSummaryEmail(baseInput);
    expect(email.to).toBe("admin@lender.com");
  });

  it("includes total committed amount in the body", () => {
    const email = buildCapitalCallSummaryEmail(baseInput);
    expect(email.html).toContain("175,000"); // 100k + 75k
  });

  it("includes the count of declined investors", () => {
    const email = buildCapitalCallSummaryEmail(baseInput);
    expect(email.html).toMatch(/1.*decline/i);
  });

  it("shows fully funded when committed >= amountCalled", () => {
    const input = {
      ...baseInput,
      amountCalled: 100000,
      responses: [makeResponse(1, "commit", 100000), makeResponse(2, "commit", 50000), makeResponse(3, "decline")],
    };
    const email = buildCapitalCallSummaryEmail(input);
    expect(email.html).toMatch(/fully funded/i);
  });

  it("shows shortfall when committed < amountCalled", () => {
    const email = buildCapitalCallSummaryEmail(baseInput);
    expect(email.html).toMatch(/shortfall/i);
  });

  it("lists each investor name and their decision", () => {
    const email = buildCapitalCallSummaryEmail(baseInput);
    expect(email.html).toContain("Alice Smith");
    expect(email.html).toContain("Bob Jones");
    expect(email.html).toContain("Carol White");
  });

  it("includes the due date in the body", () => {
    const email = buildCapitalCallSummaryEmail(baseInput);
    expect(email.html).toContain("2025-07-01");
  });

  it("includes the tenant name in the body", () => {
    const email = buildCapitalCallSummaryEmail(baseInput);
    expect(email.html).toContain("Test Lender");
  });

  it("returns a non-empty html body", () => {
    const email = buildCapitalCallSummaryEmail(baseInput);
    expect(email.html.length).toBeGreaterThan(200);
  });
});
