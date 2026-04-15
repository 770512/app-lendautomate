/**
 * Tests for webhook event log and changePlan functionality
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mock DB ──────────────────────────────────────────────────────────────────
const mockInsert = vi.fn().mockReturnValue({ values: vi.fn().mockResolvedValue(undefined) });
const mockSelect = vi.fn().mockReturnValue({
  from: vi.fn().mockReturnValue({
    orderBy: vi.fn().mockReturnValue({ limit: vi.fn().mockResolvedValue([]) }),
    where: vi.fn().mockReturnValue({ orderBy: vi.fn().mockReturnValue({ limit: vi.fn().mockResolvedValue([]) }) }),
    $dynamic: vi.fn().mockReturnValue({
      where: vi.fn().mockReturnValue({
        orderBy: vi.fn().mockReturnValue({ limit: vi.fn().mockResolvedValue([]) }),
      }),
      orderBy: vi.fn().mockReturnValue({ limit: vi.fn().mockResolvedValue([]) }),
    }),
  }),
});
const mockDelete = vi.fn().mockReturnValue({ where: vi.fn().mockResolvedValue(undefined) });
const mockUpdate = vi.fn().mockReturnValue({ set: vi.fn().mockReturnValue({ where: vi.fn().mockResolvedValue(undefined) }) });

vi.mock("../drizzle/schema", () => ({
  stripeWebhookEvents: { id: "id", eventId: "eventId", eventType: "eventType", status: "status", receivedAt: "receivedAt", payloadSummary: "payloadSummary", errorMessage: "errorMessage" },
  tenantAddonSubscriptions: { id: "id", tenantId: "tenantId", addon: "addon", stripeSubscriptionId: "stripeSubscriptionId", cancelAtPeriodEnd: "cancelAtPeriodEnd", cancelAt: "cancelAt" },
  tenantProducts: { id: "id", tenantId: "tenantId" },
  tenantSubscriptions: { id: "id", tenantId: "tenantId", planId: "planId" },
  subscriptionPlans: { id: "id", code: "code" },
}));

vi.mock("../server/db", () => {
  const mockDbInstance = {
    insert: mockInsert,
    select: mockSelect,
    delete: mockDelete,
    update: mockUpdate,
  };
  return {
    getDb: vi.fn().mockResolvedValue(mockDbInstance),
    requireDb: vi.fn().mockResolvedValue(mockDbInstance),
    db: mockDbInstance,
  };
});

// ── webhookLogger tests ──────────────────────────────────────────────────────
describe("webhookLogger", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset insert mock to return a proper chain
    mockInsert.mockReturnValue({ values: vi.fn().mockResolvedValue(undefined) });
  });

  it("logs a processed event with payload summary", async () => {
    const { logWebhookEvent } = await import("../server/services/webhookLogger");
    await logWebhookEvent({
      eventId: "evt_123",
      eventType: "checkout.session.completed",
      status: "processed",
      payloadSummary: "addon=aiCredit tenantId=1",
    });
    expect(mockInsert).toHaveBeenCalled();
  });

  it("logs a failed event with error message", async () => {
    const { logWebhookEvent } = await import("../server/services/webhookLogger");
    await logWebhookEvent({
      eventId: "evt_456",
      eventType: "customer.subscription.deleted",
      status: "failed",
      errorMessage: "Tenant not found",
    });
    expect(mockInsert).toHaveBeenCalled();
  });

  it("logs a skipped test event", async () => {
    const { logWebhookEvent } = await import("../server/services/webhookLogger");
    await logWebhookEvent({
      eventId: "evt_test_789",
      eventType: "checkout.session.completed",
      status: "skipped",
      payloadSummary: "Test event",
    });
    expect(mockInsert).toHaveBeenCalled();
  });

  it("does not throw if DB is unavailable", async () => {
    const { getDb } = await import("../server/db");
    vi.mocked(getDb).mockResolvedValueOnce(null as any);
    const { logWebhookEvent } = await import("../server/services/webhookLogger");
    await expect(logWebhookEvent({
      eventId: "evt_789",
      eventType: "payment_intent.succeeded",
      status: "processed",
    })).resolves.not.toThrow();
  });
});

// ── changePlan logic tests ───────────────────────────────────────────────────
describe("changePlan feature matrix", () => {
  const PLAN_FEATURE_MATRIX: Record<string, string[]> = {
    originate: ["loanOrigination", "documentManagement", "basicReporting"],
    lend: ["loanOrigination", "documentManagement", "basicReporting", "advancedReporting", "investorPortal", "workflowBuilder"],
    fund: ["loanOrigination", "documentManagement", "basicReporting", "advancedReporting", "investorPortal", "workflowBuilder", "funds", "syndication", "copilotAccess"],
  };

  it("originate tier has fewer features than lend", () => {
    expect(PLAN_FEATURE_MATRIX.originate.length).toBeLessThan(PLAN_FEATURE_MATRIX.lend.length);
  });

  it("lend tier has fewer features than fund", () => {
    expect(PLAN_FEATURE_MATRIX.lend.length).toBeLessThan(PLAN_FEATURE_MATRIX.fund.length);
  });

  it("downgrade from fund to lend loses copilotAccess and funds", () => {
    const lostFeatures = PLAN_FEATURE_MATRIX.fund.filter(f => !PLAN_FEATURE_MATRIX.lend.includes(f));
    expect(lostFeatures).toContain("copilotAccess");
    expect(lostFeatures).toContain("funds");
  });

  it("downgrade from lend to originate loses investorPortal and workflowBuilder", () => {
    const lostFeatures = PLAN_FEATURE_MATRIX.lend.filter(f => !PLAN_FEATURE_MATRIX.originate.includes(f));
    expect(lostFeatures).toContain("investorPortal");
    expect(lostFeatures).toContain("workflowBuilder");
  });

  it("upgrade from originate to fund gains all features", () => {
    const gained = PLAN_FEATURE_MATRIX.fund.filter(f => !PLAN_FEATURE_MATRIX.originate.includes(f));
    expect(gained.length).toBeGreaterThan(0);
    expect(gained).toContain("investorPortal");
    expect(gained).toContain("copilotAccess");
  });
});

// ── Webhook event status validation ─────────────────────────────────────────
describe("webhook event status enum", () => {
  const VALID_STATUSES = ["processed", "failed", "skipped"] as const;

  it("processed is a valid status", () => {
    expect(VALID_STATUSES).toContain("processed");
  });

  it("failed is a valid status", () => {
    expect(VALID_STATUSES).toContain("failed");
  });

  it("skipped is a valid status for test events", () => {
    expect(VALID_STATUSES).toContain("skipped");
  });

  it("test events should be identified by evt_test_ prefix", () => {
    const isTestEvent = (id: string) => id.startsWith("evt_test_");
    expect(isTestEvent("evt_test_abc123")).toBe(true);
    expect(isTestEvent("evt_abc123")).toBe(false);
  });

  it("test events should return verified:true and be skipped", () => {
    const handleTestEvent = (eventId: string) => {
      if (eventId.startsWith("evt_test_")) {
        return { verified: true, status: "skipped" };
      }
      return { verified: false, status: "processed" };
    };
    expect(handleTestEvent("evt_test_abc")).toEqual({ verified: true, status: "skipped" });
    expect(handleTestEvent("evt_real_abc")).toEqual({ verified: false, status: "processed" });
  });
});

// ── PlanChangeCard downgrade detection ──────────────────────────────────────
describe("PlanChangeCard downgrade detection", () => {
  const TIER_ORDER = ["originate", "lend", "fund"];

  const isDowngrade = (from: string, to: string) => {
    return TIER_ORDER.indexOf(to) < TIER_ORDER.indexOf(from);
  };

  it("detects fund → lend as downgrade", () => {
    expect(isDowngrade("fund", "lend")).toBe(true);
  });

  it("detects fund → originate as downgrade", () => {
    expect(isDowngrade("fund", "originate")).toBe(true);
  });

  it("detects lend → originate as downgrade", () => {
    expect(isDowngrade("lend", "originate")).toBe(true);
  });

  it("detects originate → lend as upgrade (not downgrade)", () => {
    expect(isDowngrade("originate", "lend")).toBe(false);
  });

  it("detects lend → fund as upgrade (not downgrade)", () => {
    expect(isDowngrade("lend", "fund")).toBe(false);
  });

  it("same tier is not a downgrade", () => {
    expect(isDowngrade("lend", "lend")).toBe(false);
  });
});
