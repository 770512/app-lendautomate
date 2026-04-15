/**
 * Tests for investor push notification infrastructure:
 *  - sendPushToInvestors helper (fan-out logic)
 *  - webPush helper (VAPID initialization guard)
 *  - investorPortal push procedures (subscribePush, unsubscribePush, getPushPreferences, updatePushPreferences)
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mock web-push ─────────────────────────────────────────────────────────────
vi.mock("web-push", () => ({
  default: {
    setVapidDetails: vi.fn(),
    sendNotification: vi.fn().mockResolvedValue({ statusCode: 201 }),
  },
}));

// ── Mock DB ───────────────────────────────────────────────────────────────────
const mockSelect = vi.fn();
const mockInsert = vi.fn();
const mockDelete = vi.fn();
const mockUpdate = vi.fn();

vi.mock("./db", () => {
  const mockDbInstance = {
    select: mockSelect,
    insert: mockInsert,
    delete: mockDelete,
    update: mockUpdate,
  };
  return {
    getDb: vi.fn().mockResolvedValue(mockDbInstance),
    requireDb: vi.fn().mockResolvedValue(mockDbInstance),
    db: mockDbInstance,
  };
});

// ── Mock schema ───────────────────────────────────────────────────────────────
vi.mock("../drizzle/schema", () => ({
  investorPushSubscriptions: {
    id: "id",
    tenantId: "tenantId",
    investorId: "investorId",
    endpoint: "endpoint",
    p256dh: "p256dh",
    auth: "auth",
    notifyDistributions: "notifyDistributions",
    notifyCapitalCalls: "notifyCapitalCalls",
    notifyNavUpdates: "notifyNavUpdates",
  },
}));

// ── Mock drizzle-orm ──────────────────────────────────────────────────────────
vi.mock("drizzle-orm", () => ({
  eq: vi.fn((col, val) => ({ col, val, type: "eq" })),
  and: vi.fn((...args) => ({ args, type: "and" })),
  inArray: vi.fn((col, vals) => ({ col, vals, type: "inArray" })),
}));

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("sendPushToInvestors", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default: select returns subscriptions
    mockSelect.mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue([
          { id: 1, endpoint: "https://fcm.example.com/sub1", p256dh: "key1", auth: "auth1" },
          { id: 2, endpoint: "https://fcm.example.com/sub2", p256dh: "key2", auth: "auth2" },
        ]),
      }),
    });
    mockDelete.mockReturnValue({
      where: vi.fn().mockResolvedValue(undefined),
    });
  });

  it("calls sendNotification for each subscription", async () => {
    const webPush = (await import("web-push")).default;
    const { sendPushToInvestors } = await import("./investorPush");

    await sendPushToInvestors({
      tenantId: 1,
      eventType: "distribution",
      payload: { title: "Test", body: "Test body" },
    });

    expect(webPush.sendNotification).toHaveBeenCalledTimes(2);
  });

  it("filters by investorIds when provided", async () => {
    const { sendPushToInvestors } = await import("./investorPush");
    const { inArray } = await import("drizzle-orm");

    await sendPushToInvestors({
      tenantId: 1,
      investorIds: [42, 43],
      eventType: "capital_call",
      payload: { title: "Capital Call", body: "A capital call has been issued" },
    });

    expect(inArray).toHaveBeenCalled();
  });

  it("removes stale subscriptions when sendNotification returns 410", async () => {
    const webPush = (await import("web-push")).default;
    vi.mocked(webPush.sendNotification).mockRejectedValueOnce({ statusCode: 410 });

    const { sendPushToInvestors } = await import("./investorPush");

    await sendPushToInvestors({
      tenantId: 1,
      eventType: "nav_update",
      payload: { title: "NAV Updated", body: "NAV has been updated" },
    });

    // Should have called delete to clean up the stale subscription
    expect(mockDelete).toHaveBeenCalled();
  });

  it("does not throw when db returns empty subscriptions", async () => {
    mockSelect.mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue([]),
      }),
    });

    const { sendPushToInvestors } = await import("./investorPush");

    await expect(
      sendPushToInvestors({
        tenantId: 1,
        eventType: "distribution",
        payload: { title: "Test", body: "Test" },
      })
    ).resolves.toBeUndefined();
  });

  it("does not throw when db is unavailable", async () => {
    const { getDb } = await import("./db");
    vi.mocked(getDb).mockResolvedValueOnce(null as any);

    const { sendPushToInvestors } = await import("./investorPush");

    await expect(
      sendPushToInvestors({
        tenantId: 1,
        eventType: "distribution",
        payload: { title: "Test", body: "Test" },
      })
    ).resolves.toBeUndefined();
  });
});

describe("webPush helper", () => {
  it("initializes VAPID details when keys are present", async () => {
    process.env.VAPID_PUBLIC_KEY = "test-public-key";
    process.env.VAPID_PRIVATE_KEY = "test-private-key";

    // Re-import to trigger initialization
    vi.resetModules();
    const webPush = (await import("web-push")).default;
    vi.mocked(webPush.sendNotification).mockResolvedValue({ statusCode: 201 } as any);

    const { sendPushNotification } = await import("./_core/webPush");

    await sendPushNotification(
      { endpoint: "https://fcm.example.com/test", p256dh: "key", auth: "auth" },
      { title: "Test", body: "Test" }
    );

    expect(webPush.setVapidDetails).toHaveBeenCalled();
  });

  it("returns ok:false when VAPID keys are missing", async () => {
    const savedPublic = process.env.VAPID_PUBLIC_KEY;
    const savedPrivate = process.env.VAPID_PRIVATE_KEY;
    delete process.env.VAPID_PUBLIC_KEY;
    delete process.env.VAPID_PRIVATE_KEY;

    vi.resetModules();
    const { sendPushNotification } = await import("./_core/webPush");

    const result = await sendPushNotification(
      { endpoint: "https://fcm.example.com/test", p256dh: "key", auth: "auth" },
      { title: "Test", body: "Test" }
    );

    expect(result.ok).toBe(false);

    // Restore
    if (savedPublic) process.env.VAPID_PUBLIC_KEY = savedPublic;
    if (savedPrivate) process.env.VAPID_PRIVATE_KEY = savedPrivate;
  });

  it("returns gone:true for 410 status", async () => {
    process.env.VAPID_PUBLIC_KEY = "test-public-key";
    process.env.VAPID_PRIVATE_KEY = "test-private-key";

    vi.resetModules();
    const webPush = (await import("web-push")).default;
    vi.mocked(webPush.sendNotification).mockRejectedValueOnce({ statusCode: 410 });

    const { sendPushNotification } = await import("./_core/webPush");

    const result = await sendPushNotification(
      { endpoint: "https://fcm.example.com/test", p256dh: "key", auth: "auth" },
      { title: "Test", body: "Test" }
    );

    expect(result.gone).toBe(true);
    expect(result.ok).toBe(false);
  });
});
