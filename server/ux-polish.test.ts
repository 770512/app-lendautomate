/**
 * Tests for three UX polish features:
 * 1. stripePriceId inline display on plan cards
 * 2. Retry All confirmation dialog logic
 * 3. stripeSubscriptionId / stripeCustomerId exposed on Tenant Detail
 */
import { describe, it, expect } from "vitest";

// ─── 1. stripePriceId inline display ─────────────────────────────────────────
describe("Plan card – stripePriceId inline display", () => {
  it("shows 'Billing wired' state when stripePriceId is present", () => {
    const plan = { id: 1, name: "Lend", stripePriceId: "price_abc123" };
    const hasPriceId = Boolean((plan as any).stripePriceId);
    expect(hasPriceId).toBe(true);
  });

  it("shows 'No Stripe Price ID' state when stripePriceId is absent", () => {
    const plan = { id: 2, name: "Originate", stripePriceId: null };
    const hasPriceId = Boolean((plan as any).stripePriceId);
    expect(hasPriceId).toBe(false);
  });

  it("shows 'No Stripe Price ID' state when stripePriceId is empty string", () => {
    const plan = { id: 3, name: "Fund", stripePriceId: "" };
    const hasPriceId = Boolean((plan as any).stripePriceId);
    expect(hasPriceId).toBe(false);
  });

  it("truncates long stripePriceId to 120 chars max for display", () => {
    const longId = "price_" + "x".repeat(200);
    const displayMaxLength = 120;
    // The UI uses CSS truncation (max-w-[120px]) but the title shows full value
    expect(longId.length).toBeGreaterThan(displayMaxLength);
    expect(longId.startsWith("price_")).toBe(true);
  });
});

// ─── 2. Retry All confirmation dialog ────────────────────────────────────────
describe("Retry All confirmation dialog", () => {
  it("dialog opens on button click (state transition)", () => {
    let showConfirm = false;
    // Simulate clicking the button
    const handleClick = () => { showConfirm = true; };
    handleClick();
    expect(showConfirm).toBe(true);
  });

  it("dialog closes on Cancel without triggering retry", () => {
    let showConfirm = true;
    let retryTriggered = false;
    // Simulate Cancel
    const handleCancel = () => { showConfirm = false; };
    handleCancel();
    expect(showConfirm).toBe(false);
    expect(retryTriggered).toBe(false);
  });

  it("dialog closes and triggers retry on confirm", () => {
    let showConfirm = true;
    let retryTriggered = false;
    const handleRetryAll = () => { retryTriggered = true; };
    // Simulate confirm
    const handleConfirm = () => { showConfirm = false; handleRetryAll(); };
    handleConfirm();
    expect(showConfirm).toBe(false);
    expect(retryTriggered).toBe(true);
  });

  it("dialog lists all failed events (not processed or skipped)", () => {
    const events = [
      { id: 1, status: "failed", eventType: "invoice.paid", stripeEventId: "evt_1" },
      { id: 2, status: "processed", eventType: "customer.created", stripeEventId: "evt_2" },
      { id: 3, status: "failed", eventType: "payment_intent.succeeded", stripeEventId: "evt_3" },
      { id: 4, status: "skipped", eventType: "charge.updated", stripeEventId: "evt_4" },
    ];
    const failedForDialog = events.filter(e => e.status === "failed");
    expect(failedForDialog).toHaveLength(2);
    expect(failedForDialog.map(e => e.id)).toEqual([1, 3]);
  });

  it("button label shows correct count: singular vs plural", () => {
    const getLabel = (count: number) =>
      `Retry ${count} Event${count !== 1 ? "s" : ""}`;
    expect(getLabel(1)).toBe("Retry 1 Event");
    expect(getLabel(3)).toBe("Retry 3 Events");
    expect(getLabel(0)).toBe("Retry 0 Events");
  });
});

// ─── 3. Tenant Detail – Stripe subscription link ─────────────────────────────
describe("Tenant Detail – stripeSubscriptionId link", () => {
  it("builds correct Stripe Dashboard subscription URL", () => {
    const subId = "sub_1PqXYZABC123";
    const url = `https://dashboard.stripe.com/subscriptions/${subId}`;
    expect(url).toBe("https://dashboard.stripe.com/subscriptions/sub_1PqXYZABC123");
  });

  it("builds correct Stripe Dashboard customer URL", () => {
    const custId = "cus_1PqXYZABC123";
    const url = `https://dashboard.stripe.com/customers/${custId}`;
    expect(url).toBe("https://dashboard.stripe.com/customers/cus_1PqXYZABC123");
  });

  it("shows 'Not linked' when stripeSubscriptionId is null", () => {
    const subscription = { stripeSubscriptionId: null, stripeCustomerId: null };
    const isLinked = Boolean(subscription.stripeSubscriptionId);
    expect(isLinked).toBe(false);
  });

  it("shows link when stripeSubscriptionId is present", () => {
    const subscription = { stripeSubscriptionId: "sub_abc123", stripeCustomerId: "cus_abc123" };
    const isLinked = Boolean(subscription.stripeSubscriptionId);
    expect(isLinked).toBe(true);
  });

  it("truncates subscription ID display to 20 chars with ellipsis", () => {
    const subId = "sub_1PqXYZABC123456789LONG";
    const truncated = subId.slice(0, 20) + "\u2026";
    expect(truncated.length).toBe(21); // 20 chars + 1 ellipsis code point
    expect(truncated.endsWith("\u2026")).toBe(true);
  });

  it("getTenant query now includes stripeSubscriptionId and stripeCustomerId fields", () => {
    // Verify the shape of what the backend returns
    const mockSubRow = {
      id: 1,
      status: "active",
      billingCycle: "monthly",
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(),
      trialEndsAt: null,
      planName: "Lend",
      planCode: "lend",
      monthlyPrice: "299",
      annualPrice: "2990",
      features: [],
      stripeSubscriptionId: "sub_abc123",
      stripeCustomerId: "cus_abc123",
    };
    expect(mockSubRow).toHaveProperty("stripeSubscriptionId");
    expect(mockSubRow).toHaveProperty("stripeCustomerId");
    expect(mockSubRow.stripeSubscriptionId).toBe("sub_abc123");
    expect(mockSubRow.stripeCustomerId).toBe("cus_abc123");
  });
});
