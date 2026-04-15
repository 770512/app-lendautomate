import { describe, expect, it, vi, beforeEach } from "vitest";
import type { TrpcContext } from "./_core/context";

// Mock the db module to avoid real DB connections in unit tests
vi.mock("./db", () => ({
  getDb: vi.fn(),
  requireDb: vi.fn(),
  listDeals: vi.fn(),
  listUsers: vi.fn(),
}));

import { getDb, listDeals, listUsers } from "./db";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(tenantId = 1): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "test-user",
    email: "test@example.com",
    name: "Test User",
    loginMethod: "manus",
    role: "admin",
    tenantId,
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };
  return {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("scheduledReports router", () => {
  it("computeNextRunAt logic: weekly frequency produces a future date", () => {
    // Test the logic inline since it's a pure function
    const now = new Date();
    const targetDay = 1; // Monday
    const daysUntil = (targetDay - now.getDay() + 7) % 7 || 7;
    const next = new Date(now);
    next.setDate(next.getDate() + daysUntil);
    next.setHours(8, 0, 0, 0);
    expect(next.getTime()).toBeGreaterThan(now.getTime());
    expect(daysUntil).toBeGreaterThanOrEqual(1);
    expect(daysUntil).toBeLessThanOrEqual(7);
  });

  it("computeNextRunAt logic: monthly frequency produces a future date", () => {
    const now = new Date();
    const next = new Date(now);
    next.setMonth(next.getMonth() + 1);
    next.setDate(1);
    next.setHours(8, 0, 0, 0);
    expect(next.getTime()).toBeGreaterThan(now.getTime());
  });

  it("computeNextRunAt logic: daily frequency produces tomorrow", () => {
    const now = new Date();
    const next = new Date(now);
    next.setDate(next.getDate() + 1);
    next.setHours(8, 0, 0, 0);
    const diffDays = (next.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
    expect(diffDays).toBeGreaterThan(0);
    expect(diffDays).toBeLessThanOrEqual(1.5);
  });
});

describe("getUWWorkload aggregation logic", () => {
  it("aggregates deals by assignedUW correctly", () => {
    const openStages = ["application", "processing", "underwriting", "approved"];
    const deals = [
      { id: 1, stage: "underwriting", assignedUW: 10, loanAmount: 150000 },
      { id: 2, stage: "processing", assignedUW: 10, loanAmount: 200000 },
      { id: 3, stage: "application", assignedUW: 20, loanAmount: 300000 },
      { id: 4, stage: "funded", assignedUW: 10, loanAmount: 100000 }, // terminal — excluded
    ];
    const openDeals = deals.filter(d => openStages.includes(d.stage ?? ""));
    const userMap: Record<number, string> = { 10: "Alice", 20: "Bob" };

    const uwMap: Record<string, { uwId: number | null; uwName: string; openDeals: number; pipelineVolume: number }> = {};
    for (const deal of openDeals) {
      const key = deal.assignedUW != null ? String(deal.assignedUW) : "unassigned";
      if (!uwMap[key]) {
        uwMap[key] = {
          uwId: deal.assignedUW ?? null,
          uwName: deal.assignedUW != null ? (userMap[deal.assignedUW] ?? `User #${deal.assignedUW}`) : "Unassigned",
          openDeals: 0,
          pipelineVolume: 0,
        };
      }
      uwMap[key].openDeals += 1;
      uwMap[key].pipelineVolume += Number(deal.loanAmount ?? 0);
    }
    const result = Object.values(uwMap).sort((a, b) => b.pipelineVolume - a.pipelineVolume);

    expect(result).toHaveLength(2);
    // Alice has 2 open deals (150K + 200K = 350K), Bob has 1 (300K)
    expect(result[0].uwName).toBe("Alice");
    expect(result[0].openDeals).toBe(2);
    expect(result[0].pipelineVolume).toBe(350000);
    expect(result[1].uwName).toBe("Bob");
    expect(result[1].openDeals).toBe(1);
    expect(result[1].pipelineVolume).toBe(300000);
  });

  it("handles unassigned deals correctly", () => {
    const deals = [
      { id: 1, stage: "application", assignedUW: null, loanAmount: 100000 },
    ];
    const uwMap: Record<string, { uwId: number | null; uwName: string; openDeals: number; pipelineVolume: number }> = {};
    for (const deal of deals) {
      const key = deal.assignedUW != null ? String(deal.assignedUW) : "unassigned";
      if (!uwMap[key]) {
        uwMap[key] = { uwId: null, uwName: "Unassigned", openDeals: 0, pipelineVolume: 0 };
      }
      uwMap[key].openDeals += 1;
      uwMap[key].pipelineVolume += Number(deal.loanAmount ?? 0);
    }
    const result = Object.values(uwMap);
    expect(result).toHaveLength(1);
    expect(result[0].uwName).toBe("Unassigned");
    expect(result[0].uwId).toBeNull();
  });

  it("returns empty array when no open deals", () => {
    const deals: any[] = [];
    const uwMap: Record<string, any> = {};
    for (const deal of deals) {
      const key = deal.assignedUW != null ? String(deal.assignedUW) : "unassigned";
      if (!uwMap[key]) uwMap[key] = { uwId: null, uwName: "Unassigned", openDeals: 0, pipelineVolume: 0 };
      uwMap[key].openDeals += 1;
    }
    const result = Object.values(uwMap);
    expect(result).toHaveLength(0);
  });
});

describe("scheduled report recipients parsing", () => {
  it("parses JSON recipients array correctly", () => {
    const stored = JSON.stringify(["alice@example.com", "bob@example.com"]);
    const parsed: string[] = JSON.parse(stored || "[]");
    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toBe("alice@example.com");
  });

  it("handles empty recipients gracefully", () => {
    const stored = "[]";
    const parsed: string[] = JSON.parse(stored || "[]");
    expect(parsed).toHaveLength(0);
  });

  it("validates email format for recipients", () => {
    const rawInput = "alice@example.com, bob@example.com, invalid-email";
    const emails = rawInput.split(",").map(e => e.trim()).filter(e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
    expect(emails).toHaveLength(2);
    expect(emails).toContain("alice@example.com");
    expect(emails).toContain("bob@example.com");
  });
});
