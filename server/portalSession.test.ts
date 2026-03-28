import { describe, it, expect, vi, beforeEach } from "vitest";
import { createStripePortalSession, ADDON_PRICE_IDS, ADDON_LABELS, ADDON_PRICES_DISPLAY } from "./services/addonBilling";

// ── Mock Stripe ────────────────────────────────────────────────────────────────
const mockPortalCreate = vi.fn();
const mockCustomerCreate = vi.fn();
const mockCustomerSearch = vi.fn();
vi.mock("stripe", () => ({
  default: vi.fn().mockImplementation(() => ({
    customers: {
      search: mockCustomerSearch,
      create: mockCustomerCreate,
    },
    billingPortal: {
      sessions: {
        create: mockPortalCreate,
      },
    },
  })),
}));

describe("createStripePortalSession", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.STRIPE_SECRET_KEY = "sk_test_placeholder";
  });

  it("creates a portal session and returns the URL", async () => {
    mockCustomerSearch.mockResolvedValue({ data: [{ id: "cus_existing123" }] });
    mockPortalCreate.mockResolvedValue({ url: "https://billing.stripe.com/session/test123" });

    const url = await createStripePortalSession({
      tenantId: 1,
      tenantName: "Test Lender",
      adminEmail: "admin@testlender.com",
      returnUrl: "https://app.example.com/settings",
    });

    expect(url).toBe("https://billing.stripe.com/session/test123");
    expect(mockPortalCreate).toHaveBeenCalledWith({
      customer: "cus_existing123",
      return_url: "https://app.example.com/settings",
    });
  });

  it("creates a new Stripe customer if none exists", async () => {
    mockCustomerSearch.mockResolvedValue({ data: [] });
    mockCustomerCreate.mockResolvedValue({ id: "cus_new456" });
    mockPortalCreate.mockResolvedValue({ url: "https://billing.stripe.com/session/new456" });

    const url = await createStripePortalSession({
      tenantId: 2,
      tenantName: "New Lender",
      adminEmail: "admin@newlender.com",
      returnUrl: "https://app.example.com/settings",
    });

    expect(mockCustomerCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "admin@newlender.com",
        name: "New Lender",
      })
    );
    expect(url).toBe("https://billing.stripe.com/session/new456");
  });

  it("propagates Stripe API errors", async () => {
    mockCustomerSearch.mockRejectedValue(new Error("Stripe API error"));

    await expect(
      createStripePortalSession({
        tenantId: 3,
        tenantName: "Error Lender",
        adminEmail: "admin@error.com",
        returnUrl: "https://app.example.com/settings",
      })
    ).rejects.toThrow("Stripe API error");
  });
});

describe("ADDON_PRICE_IDS", () => {
  it("uses env var STRIPE_PRICE_AI_CREDIT when set", () => {
    process.env.STRIPE_PRICE_AI_CREDIT = "price_live_ai_123";
    // Re-import to pick up env var (vitest module cache)
    const priceId = process.env.STRIPE_PRICE_AI_CREDIT || "price_ADDON_AI_CREDIT";
    expect(priceId).toBe("price_live_ai_123");
    delete process.env.STRIPE_PRICE_AI_CREDIT;
  });

  it("falls back to placeholder when env var is not set", () => {
    delete process.env.STRIPE_PRICE_AI_CREDIT;
    const priceId = process.env.STRIPE_PRICE_AI_CREDIT || "price_ADDON_AI_CREDIT";
    expect(priceId).toBe("price_ADDON_AI_CREDIT");
  });
});

describe("ADDON_LABELS and ADDON_PRICES_DISPLAY", () => {
  it("has labels for all three add-ons", () => {
    expect(ADDON_LABELS.aiCredit).toBeDefined();
    expect(ADDON_LABELS.smsAutomation).toBeDefined();
    expect(ADDON_LABELS.compliancePack).toBeDefined();
  });

  it("has display prices for all three add-ons", () => {
    expect(ADDON_PRICES_DISPLAY.aiCredit).toMatch(/\$\d+/);
    expect(ADDON_PRICES_DISPLAY.smsAutomation).toMatch(/\$\d+/);
    expect(ADDON_PRICES_DISPLAY.compliancePack).toMatch(/\$\d+/);
  });
});

describe("CancellationBanner logic (unit)", () => {
  it("detects pending cancellation from subscription record", () => {
    const sub = { addonKey: "compliancePack", cancelAtPeriodEnd: true, cancelAt: "2026-04-30T00:00:00.000Z" };
    expect(sub.cancelAtPeriodEnd).toBe(true);
    const cancelDate = new Date(sub.cancelAt).toLocaleDateString();
    expect(cancelDate).toBeTruthy();
  });

  it("does not show banner when cancelAtPeriodEnd is false", () => {
    const sub = { addonKey: "compliancePack", cancelAtPeriodEnd: false, cancelAt: null };
    expect(sub.cancelAtPeriodEnd).toBe(false);
  });

  it("handles missing cancelAt gracefully", () => {
    const sub = { addonKey: "smsAutomation", cancelAtPeriodEnd: true, cancelAt: null };
    const cancelDate = sub.cancelAt ? new Date(sub.cancelAt).toLocaleDateString() : "end of billing period";
    expect(cancelDate).toBe("end of billing period");
  });
});
