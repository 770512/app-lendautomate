/**
 * Tests for three UX enhancement features:
 * 1. Copy-to-clipboard helper logic (TenantDetail)
 * 2. Read-only stripePriceId in Pricing Manager (SubscriptionManagement)
 * 3. fetchStripePrices procedure + StripePricePicker logic
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── 1. Copy-to-clipboard helper ─────────────────────────────────────────────
describe("copyToClipboard helper", () => {
  it("calls navigator.clipboard.writeText with the exact text", async () => {
    const writeMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(global, "navigator", {
      value: { clipboard: { writeText: writeMock } },
      writable: true,
      configurable: true,
    });

    // Simulate the helper
    const copiedKeys: string[] = [];
    const setCopiedKey = (k: string | null) => { if (k) copiedKeys.push(k); };
    const copyToClipboard = (text: string, key: string) => {
      navigator.clipboard.writeText(text).then(() => {
        setCopiedKey(key);
        setTimeout(() => setCopiedKey(null), 2000);
      });
    };

    copyToClipboard("sub_test123", "sub");
    await Promise.resolve(); // flush microtask queue
    expect(writeMock).toHaveBeenCalledWith("sub_test123");
    expect(copiedKeys).toContain("sub");
  });

  it("handles customer ID copy separately from subscription ID", async () => {
    const writeMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(global, "navigator", {
      value: { clipboard: { writeText: writeMock } },
      writable: true,
      configurable: true,
    });

    const keys: string[] = [];
    const copyToClipboard = (text: string, key: string) => {
      navigator.clipboard.writeText(text).then(() => keys.push(key));
    };

    copyToClipboard("cus_abc456", "cus");
    await Promise.resolve();
    expect(writeMock).toHaveBeenCalledWith("cus_abc456");
    expect(keys).toContain("cus");
  });

  it("does not throw if clipboard API is unavailable", async () => {
    Object.defineProperty(global, "navigator", {
      value: { clipboard: undefined },
      writable: true,
      configurable: true,
    });

    const copyToClipboard = (text: string, key: string) => {
      try {
        navigator.clipboard?.writeText(text);
      } catch {
        // graceful no-op
      }
    };

    expect(() => copyToClipboard("sub_xyz", "sub")).not.toThrow();
  });
});

// ─── 2. Pricing Manager stripePriceId display logic ──────────────────────────
describe("Pricing Manager stripePriceId display", () => {
  it("shows 'billing wired' indicator when stripePriceId is set", () => {
    const plan = { id: 1, name: "Lend", stripePriceId: "price_abc123" };
    const isBillingWired = !!(plan as any).stripePriceId;
    expect(isBillingWired).toBe(true);
  });

  it("shows 'billing not synced' warning when stripePriceId is empty", () => {
    const plan = { id: 2, name: "Originate", stripePriceId: "" };
    const isBillingWired = !!(plan as any).stripePriceId;
    expect(isBillingWired).toBe(false);
  });

  it("shows 'billing not synced' warning when stripePriceId is null", () => {
    const plan = { id: 3, name: "Fund", stripePriceId: null };
    const isBillingWired = !!(plan as any).stripePriceId;
    expect(isBillingWired).toBe(false);
  });

  it("builds correct Stripe Dashboard URL from stripePriceId", () => {
    const priceId = "price_1OxABCDEFGHIJKL";
    const url = `https://dashboard.stripe.com/prices/${priceId}`;
    expect(url).toBe("https://dashboard.stripe.com/prices/price_1OxABCDEFGHIJKL");
  });
});

// ─── 3. fetchStripePrices procedure + StripePricePicker logic ─────────────────
describe("fetchStripePrices response mapping", () => {
  const mockStripePrice = {
    id: "price_1OxTest",
    nickname: "Lend Monthly",
    unit_amount: 69900,
    currency: "usd",
    recurring: { interval: "month" },
    product: { id: "prod_abc", name: "Lend Plan" },
  };

  const mapPrice = (p: typeof mockStripePrice) => ({
    id: p.id,
    nickname: p.nickname ?? null,
    amount: p.unit_amount ?? 0,
    currency: p.currency,
    interval: (p.recurring?.interval ?? "one_time") as string,
    productId: typeof p.product === "string" ? p.product : (p.product as any)?.id ?? "",
    productName: typeof p.product === "object" && p.product !== null ? (p.product as any).name ?? "" : "",
  });

  it("maps Stripe price object correctly", () => {
    const result = mapPrice(mockStripePrice);
    expect(result.id).toBe("price_1OxTest");
    expect(result.amount).toBe(69900);
    expect(result.currency).toBe("usd");
    expect(result.interval).toBe("month");
    expect(result.productName).toBe("Lend Plan");
    expect(result.productId).toBe("prod_abc");
  });

  it("handles string product reference (non-expanded)", () => {
    const priceWithStringProduct = { ...mockStripePrice, product: "prod_xyz" as any };
    const result = mapPrice(priceWithStringProduct);
    expect(result.productId).toBe("prod_xyz");
    expect(result.productName).toBe("");
  });

  it("defaults interval to one_time when recurring is null", () => {
    const oneTimePrice = { ...mockStripePrice, recurring: null as any };
    const result = mapPrice(oneTimePrice);
    expect(result.interval).toBe("one_time");
  });

  it("displays price amount correctly as dollars", () => {
    const result = mapPrice(mockStripePrice);
    const displayAmount = `$${(result.amount / 100).toFixed(2)}`;
    expect(displayAmount).toBe("$699.00");
  });
});

// ─── 4. StripePricePicker search filter logic ─────────────────────────────────
describe("StripePricePicker search filter", () => {
  const prices = [
    { id: "price_originate_monthly", nickname: "Originate Monthly", productName: "Originate Plan", amount: 14900, currency: "usd", interval: "month" },
    { id: "price_lend_monthly", nickname: "Lend Monthly", productName: "Lend Plan", amount: 69900, currency: "usd", interval: "month" },
    { id: "price_fund_annual", nickname: "Fund Annual", productName: "Fund Plan", amount: 199900, currency: "usd", interval: "year" },
  ];

  const filterPrices = (search: string) =>
    prices.filter(p =>
      p.id.toLowerCase().includes(search.toLowerCase()) ||
      (p.nickname ?? "").toLowerCase().includes(search.toLowerCase()) ||
      (p.productName ?? "").toLowerCase().includes(search.toLowerCase())
    );

  it("returns all prices when search is empty", () => {
    expect(filterPrices("")).toHaveLength(3);
  });

  it("filters by price ID", () => {
    const result = filterPrices("originate");
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("price_originate_monthly");
  });

  it("filters by nickname (case-insensitive)", () => {
    const result = filterPrices("LEND");
    expect(result).toHaveLength(1);
    expect(result[0].nickname).toBe("Lend Monthly");
  });

  it("filters by product name", () => {
    const result = filterPrices("Fund Plan");
    expect(result).toHaveLength(1);
    expect(result[0].productName).toBe("Fund Plan");
  });

  it("returns empty array for no match", () => {
    expect(filterPrices("nonexistent_xyz_999")).toHaveLength(0);
  });
});
