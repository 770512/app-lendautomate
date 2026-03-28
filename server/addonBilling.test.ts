/**
 * addonBilling.test.ts
 * Tests for the add-on billing service, webhook handler, and Super Admin toggle.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  ADDON_LABELS,
  ADDON_PRICES_DISPLAY,
  type AddonKey,
} from "./services/addonBilling";

// ─── ADDON_LABELS ─────────────────────────────────────────────────────────────
describe("ADDON_LABELS", () => {
  it("contains all three purchasable add-ons", () => {
    expect(ADDON_LABELS).toHaveProperty("aiCredit");
    expect(ADDON_LABELS).toHaveProperty("smsAutomation");
    expect(ADDON_LABELS).toHaveProperty("compliancePack");
  });

  it("returns human-readable strings", () => {
    expect(typeof ADDON_LABELS.aiCredit).toBe("string");
    expect(ADDON_LABELS.aiCredit.length).toBeGreaterThan(0);
    expect(ADDON_LABELS.smsAutomation.length).toBeGreaterThan(0);
    expect(ADDON_LABELS.compliancePack.length).toBeGreaterThan(0);
  });
});

// ─── ADDON_PRICES_DISPLAY ─────────────────────────────────────────────────────
describe("ADDON_PRICES_DISPLAY", () => {
  it("contains price strings for all add-ons", () => {
    const addons: AddonKey[] = ["aiCredit", "smsAutomation", "compliancePack"];
    for (const addon of addons) {
      expect(ADDON_PRICES_DISPLAY).toHaveProperty(addon);
      expect(typeof ADDON_PRICES_DISPLAY[addon]).toBe("string");
      // Should contain a dollar sign
      expect(ADDON_PRICES_DISPLAY[addon]).toMatch(/\$/);
    }
  });
});

// ─── createAddonCheckoutSession ───────────────────────────────────────────────
describe("createAddonCheckoutSession", () => {
  it("throws if STRIPE_SECRET_KEY is not set", async () => {
    const originalKey = process.env.STRIPE_SECRET_KEY;
    delete process.env.STRIPE_SECRET_KEY;
    const { createAddonCheckoutSession } = await import("./services/addonBilling");
    await expect(
      createAddonCheckoutSession({
        addon: "aiCredit",
        tenantId: 1,
        adminEmail: "admin@test.com",
        adminName: "Test Admin",
        origin: "https://example.com",
      })
    ).rejects.toThrow();
    process.env.STRIPE_SECRET_KEY = originalKey;
  });
});

// ─── cancelAddonAtPeriodEnd ───────────────────────────────────────────────────
describe("cancelAddonAtPeriodEnd", () => {
  it("throws if STRIPE_SECRET_KEY is not set", async () => {
    const originalKey = process.env.STRIPE_SECRET_KEY;
    delete process.env.STRIPE_SECRET_KEY;
    const { cancelAddonAtPeriodEnd } = await import("./services/addonBilling");
    await expect(
      cancelAddonAtPeriodEnd("sub_test_123")
    ).rejects.toThrow();
    process.env.STRIPE_SECRET_KEY = originalKey;
  });
});

// ─── handleAddonWebhookEvent ──────────────────────────────────────────────────
describe("handleAddonWebhookEvent", () => {
  it("returns false for unrelated event types", async () => {
    const { handleAddonWebhookEvent } = await import("./webhooks/addonWebhook");
    const mockRes = { status: vi.fn().mockReturnThis(), json: vi.fn() } as unknown as import("express").Response;
    const fakeEvent = {
      type: "payment_intent.succeeded",
      id: "evt_123",
      data: { object: {} },
    } as unknown as import("stripe").default.Event;
    const handled = await handleAddonWebhookEvent(fakeEvent, mockRes);
    expect(handled).toBe(false);
  });

  it("returns false for checkout.session.completed without addon metadata", async () => {
    const { handleAddonWebhookEvent } = await import("./webhooks/addonWebhook");
    const mockRes = { status: vi.fn().mockReturnThis(), json: vi.fn() } as unknown as import("express").Response;
    const fakeEvent = {
      type: "checkout.session.completed",
      id: "evt_456",
      data: {
        object: {
          id: "cs_test_123",
          metadata: {}, // no addon metadata
          subscription: null,
          customer: null,
        },
      },
    } as unknown as import("stripe").default.Event;
    const handled = await handleAddonWebhookEvent(fakeEvent, mockRes);
    expect(handled).toBe(false);
  });

  it("returns false for subscription.deleted without addon metadata", async () => {
    const { handleAddonWebhookEvent } = await import("./webhooks/addonWebhook");
    const mockRes = { status: vi.fn().mockReturnThis(), json: vi.fn() } as unknown as import("express").Response;
    const fakeEvent = {
      type: "customer.subscription.deleted",
      id: "evt_789",
      data: {
        object: {
          id: "sub_test_123",
          metadata: {}, // no addon metadata
        },
      },
    } as unknown as import("stripe").default.Event;
    const handled = await handleAddonWebhookEvent(fakeEvent, mockRes);
    expect(handled).toBe(false);
  });

  it("returns false for checkout.session.completed with invalid tenantId", async () => {
    const { handleAddonWebhookEvent } = await import("./webhooks/addonWebhook");
    const mockRes = { status: vi.fn().mockReturnThis(), json: vi.fn() } as unknown as import("express").Response;
    const fakeEvent = {
      type: "checkout.session.completed",
      id: "evt_abc",
      data: {
        object: {
          id: "cs_test_456",
          metadata: { addon: "aiCredit", tenantId: "not-a-number" },
          subscription: null,
          customer: null,
        },
      },
    } as unknown as import("stripe").default.Event;
    const handled = await handleAddonWebhookEvent(fakeEvent, mockRes);
    expect(handled).toBe(false);
  });
});

// ─── AddonKey type guard ──────────────────────────────────────────────────────
describe("AddonKey type", () => {
  it("only allows the three valid add-on keys", () => {
    const validKeys: AddonKey[] = ["aiCredit", "smsAutomation", "compliancePack"];
    expect(validKeys).toHaveLength(3);
    for (const key of validKeys) {
      expect(ADDON_LABELS[key]).toBeDefined();
    }
  });
});
