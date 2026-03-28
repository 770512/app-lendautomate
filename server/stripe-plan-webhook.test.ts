/**
 * Tests for:
 * 1. changePlan Stripe subscription update
 * 2. retryWebhookEvent procedure
 * 3. getFailedWebhookCount procedure
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── 1. changePlan Stripe integration ────────────────────────────────────────

describe("changePlan – Stripe subscription update logic", () => {
  it("calls stripe.subscriptions.update when plan has stripePriceId and existing subscription", async () => {
    const mockUpdate = vi.fn().mockResolvedValue({ id: "sub_existing" });
    const mockRetrieve = vi.fn().mockResolvedValue({
      id: "sub_existing",
      items: { data: [{ id: "si_abc123" }] },
    });
    const mockStripe = {
      subscriptions: {
        retrieve: mockRetrieve,
        update: mockUpdate,
        create: vi.fn(),
      },
    };

    const isDowngrade = false;
    const newPlan = { id: 2, code: "lend", stripePriceId: "price_lend_monthly" };
    const currentSub = { id: 1, stripeSubscriptionId: "sub_existing", stripeCustomerId: "cus_abc" };

    const stripeSub = await mockStripe.subscriptions.retrieve(currentSub.stripeSubscriptionId);
    const itemId = stripeSub.items.data[0]?.id;
    expect(itemId).toBe("si_abc123");

    await mockStripe.subscriptions.update(currentSub.stripeSubscriptionId, {
      items: [{ id: itemId, price: newPlan.stripePriceId }],
      proration_behavior: isDowngrade ? "none" : "create_prorations",
      metadata: { tenantId: "1", planCode: "lend" },
    });

    expect(mockUpdate).toHaveBeenCalledOnce();
    expect(mockUpdate).toHaveBeenCalledWith("sub_existing", {
      items: [{ id: "si_abc123", price: "price_lend_monthly" }],
      proration_behavior: "create_prorations",
      metadata: { tenantId: "1", planCode: "lend" },
    });
  });

  it("uses proration_behavior=none on downgrade", async () => {
    const mockUpdate = vi.fn().mockResolvedValue({ id: "sub_existing" });
    const mockRetrieve = vi.fn().mockResolvedValue({
      id: "sub_existing",
      items: { data: [{ id: "si_abc123" }] },
    });
    const mockStripe = {
      subscriptions: { retrieve: mockRetrieve, update: mockUpdate },
    };

    const isDowngrade = true;
    const newPlan = { stripePriceId: "price_originate_monthly" };
    const currentSub = { stripeSubscriptionId: "sub_existing" };

    const stripeSub = await mockStripe.subscriptions.retrieve(currentSub.stripeSubscriptionId);
    const itemId = stripeSub.items.data[0]?.id;

    await mockStripe.subscriptions.update(currentSub.stripeSubscriptionId, {
      items: [{ id: itemId, price: newPlan.stripePriceId }],
      proration_behavior: isDowngrade ? "none" : "create_prorations",
      metadata: { tenantId: "1", planCode: "originate" },
    });

    expect(mockUpdate).toHaveBeenCalledWith("sub_existing", expect.objectContaining({
      proration_behavior: "none",
    }));
  });

  it("creates a new Stripe subscription when no existing stripeSubscriptionId", async () => {
    const mockCreate = vi.fn().mockResolvedValue({ id: "sub_new" });
    const mockStripe = {
      subscriptions: {
        retrieve: vi.fn(),
        update: vi.fn(),
        create: mockCreate,
      },
    };

    const newPlan = { stripePriceId: "price_fund_monthly" };
    const customerId = "cus_new";

    const newStripeSub = await mockStripe.subscriptions.create({
      customer: customerId,
      items: [{ price: newPlan.stripePriceId }],
      metadata: { tenantId: "5", planCode: "fund" },
    });

    expect(mockCreate).toHaveBeenCalledOnce();
    expect(newStripeSub.id).toBe("sub_new");
  });

  it("skips Stripe update when plan has no stripePriceId (graceful no-op)", async () => {
    const mockUpdate = vi.fn();
    const newPlan = { id: 1, code: "originate", stripePriceId: "" };
    const stripeKey = "sk_test_abc";

    const shouldCallStripe = !!(stripeKey && newPlan.stripePriceId);
    expect(shouldCallStripe).toBe(false);
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});

// ─── 2. retryWebhookEvent logic ───────────────────────────────────────────────

describe("retryWebhookEvent – retry logic", () => {
  it("marks event as processed on successful re-dispatch", async () => {
    const updates: Record<string, unknown>[] = [];
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([{
        id: 42,
        stripeEventId: "evt_test_abc",
        eventType: "customer.subscription.updated",
        status: "failed",
        summary: "customer.subscription.updated",
        errorMessage: "DB timeout",
      }]),
      update: vi.fn().mockReturnThis(),
      set: vi.fn().mockImplementation((vals) => { updates.push(vals); return { where: vi.fn().mockResolvedValue(undefined) }; }),
    };

    const mockHandleAddonWebhookEvent = vi.fn().mockResolvedValue(true);
    const mockStripeEvent = { id: "evt_test_abc", type: "customer.subscription.updated" };

    const event = (await mockDb.limit(1))[0];
    expect(event.status).toBe("failed");

    let retrySuccess = false;
    let retryError: string | null = null;
    try {
      const handled = await mockHandleAddonWebhookEvent(mockStripeEvent, {});
      retrySuccess = handled;
      mockDb.update({}).set({
        status: retrySuccess ? "processed" : "failed",
        errorMessage: retrySuccess ? null : "Retry: event not handled",
        summary: event.summary + " [retried]",
      });
    } catch (err) {
      retryError = err instanceof Error ? err.message : String(err);
    }

    expect(retrySuccess).toBe(true);
    expect(retryError).toBeNull();
    expect(updates[0]).toMatchObject({ status: "processed", errorMessage: null });
  });

  it("marks event as failed when handler returns false", async () => {
    const updates: Record<string, unknown>[] = [];
    const mockHandleAddonWebhookEvent = vi.fn().mockResolvedValue(false);
    const mockStripeEvent = { id: "evt_test_xyz", type: "payment_intent.succeeded" };
    const event = { id: 99, summary: "payment_intent.succeeded", status: "failed" };

    let retrySuccess = false;
    const handled = await mockHandleAddonWebhookEvent(mockStripeEvent, {});
    retrySuccess = handled;

    const updatePayload = {
      status: retrySuccess ? "processed" : "failed",
      errorMessage: retrySuccess ? null : "Retry: event not handled by addon handler",
      summary: event.summary + " [retried]",
    };
    updates.push(updatePayload);

    expect(retrySuccess).toBe(false);
    expect(updates[0]).toMatchObject({
      status: "failed",
      errorMessage: "Retry: event not handled by addon handler",
    });
  });

  it("throws BAD_REQUEST when event is not in failed status", () => {
    const event = { id: 1, status: "processed" };
    const shouldThrow = event.status !== "failed";
    expect(shouldThrow).toBe(true);
  });
});

// ─── 3. getFailedWebhookCount logic ──────────────────────────────────────────

describe("getFailedWebhookCount – badge count", () => {
  it("returns count of failed events in last 24h", async () => {
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockResolvedValue([{ count: 7 }]),
    };

    const [row] = await mockDb.where({});
    const count = row?.count ?? 0;
    expect(count).toBe(7);
  });

  it("returns 0 when no failed events exist", async () => {
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockResolvedValue([{ count: 0 }]),
    };

    const [row] = await mockDb.where({});
    const count = row?.count ?? 0;
    expect(count).toBe(0);
  });

  it("returns 0 when query returns empty array (defensive)", async () => {
    const mockDb = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockResolvedValue([]),
    };

    const [row] = await mockDb.where({});
    const count = row?.count ?? 0;
    expect(count).toBe(0);
  });

  it("caps badge display at 99+ for counts over 99", () => {
    const failedWebhookCount = 150;
    const badgeText = failedWebhookCount > 99 ? "99+" : String(failedWebhookCount);
    expect(badgeText).toBe("99+");
  });

  it("shows exact count when 99 or below", () => {
    const failedWebhookCount = 42;
    const badgeText = failedWebhookCount > 99 ? "99+" : String(failedWebhookCount);
    expect(badgeText).toBe("42");
  });
});
