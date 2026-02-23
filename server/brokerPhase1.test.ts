import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Commission engine unit tests ────────────────────────────────────────────

describe("Broker Commission Engine", () => {
  describe("Commission calculation", () => {
    function calcCommission(loanAmount: number, rate: number): number {
      return Math.round(loanAmount * (rate / 100) * 100) / 100;
    }

    it("calculates 1% commission on $500,000 loan", () => {
      expect(calcCommission(500_000, 1)).toBe(5_000);
    });

    it("calculates 1.5% commission on $1,000,000 loan", () => {
      expect(calcCommission(1_000_000, 1.5)).toBe(15_000);
    });

    it("calculates 0.5% commission on $250,000 loan", () => {
      expect(calcCommission(250_000, 0.5)).toBe(1_250);
    });

    it("returns 0 for zero loan amount", () => {
      expect(calcCommission(0, 1)).toBe(0);
    });

    it("returns 0 for zero rate", () => {
      expect(calcCommission(500_000, 0)).toBe(0);
    });
  });

  describe("Commission status transitions", () => {
    const validTransitions: Record<string, string[]> = {
      PENDING: ["PAID", "REVERSED"],
      PAID: ["REVERSED"],
      REVERSED: [],
    };

    function canTransition(from: string, to: string): boolean {
      return validTransitions[from]?.includes(to) ?? false;
    }

    it("allows PENDING → PAID", () => {
      expect(canTransition("PENDING", "PAID")).toBe(true);
    });

    it("allows PENDING → REVERSED", () => {
      expect(canTransition("PENDING", "REVERSED")).toBe(true);
    });

    it("allows PAID → REVERSED", () => {
      expect(canTransition("PAID", "REVERSED")).toBe(true);
    });

    it("blocks REVERSED → PAID", () => {
      expect(canTransition("REVERSED", "PAID")).toBe(false);
    });

    it("blocks REVERSED → PENDING", () => {
      expect(canTransition("REVERSED", "PENDING")).toBe(false);
    });
  });
});

// ─── Broker validation tests ─────────────────────────────────────────────────

describe("Broker data validation", () => {
  function validateBroker(data: {
    firstName: string;
    lastName: string;
    email: string;
    commissionRate?: number;
  }): { valid: boolean; errors: string[] } {
    const errors: string[] = [];
    if (!data.firstName?.trim()) errors.push("First name is required");
    if (!data.lastName?.trim()) errors.push("Last name is required");
    if (!data.email?.includes("@")) errors.push("Valid email is required");
    if (data.commissionRate !== undefined) {
      if (data.commissionRate < 0) errors.push("Commission rate cannot be negative");
      if (data.commissionRate > 10) errors.push("Commission rate cannot exceed 10%");
    }
    return { valid: errors.length === 0, errors };
  }

  it("validates a complete broker record", () => {
    const result = validateBroker({
      firstName: "Jane",
      lastName: "Smith",
      email: "jane@example.com",
      commissionRate: 1.5,
    });
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("rejects missing first name", () => {
    const result = validateBroker({ firstName: "", lastName: "Smith", email: "jane@example.com" });
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("First name is required");
  });

  it("rejects invalid email", () => {
    const result = validateBroker({ firstName: "Jane", lastName: "Smith", email: "notanemail" });
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Valid email is required");
  });

  it("rejects negative commission rate", () => {
    const result = validateBroker({ firstName: "Jane", lastName: "Smith", email: "jane@example.com", commissionRate: -1 });
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Commission rate cannot be negative");
  });

  it("rejects commission rate above 10%", () => {
    const result = validateBroker({ firstName: "Jane", lastName: "Smith", email: "jane@example.com", commissionRate: 11 });
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Commission rate cannot exceed 10%");
  });

  it("allows commission rate of exactly 10%", () => {
    const result = validateBroker({ firstName: "Jane", lastName: "Smith", email: "jane@example.com", commissionRate: 10 });
    expect(result.valid).toBe(true);
  });
});

// ─── Brokerage validation tests ───────────────────────────────────────────────

describe("Brokerage data validation", () => {
  function validateBrokerage(data: { name: string; email?: string; website?: string }): {
    valid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];
    if (!data.name?.trim()) errors.push("Brokerage name is required");
    if (data.email && !data.email.includes("@")) errors.push("Valid email is required");
    if (data.website && !data.website.startsWith("http")) errors.push("Website must start with http");
    return { valid: errors.length === 0, errors };
  }

  it("validates a complete brokerage record", () => {
    const result = validateBrokerage({ name: "Acme Brokerage", email: "info@acme.com", website: "https://acme.com" });
    expect(result.valid).toBe(true);
  });

  it("rejects missing brokerage name", () => {
    const result = validateBrokerage({ name: "" });
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Brokerage name is required");
  });

  it("rejects invalid website URL", () => {
    const result = validateBrokerage({ name: "Acme", website: "acme.com" });
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Website must start with http");
  });

  it("accepts brokerage with name only", () => {
    const result = validateBrokerage({ name: "Acme Brokerage" });
    expect(result.valid).toBe(true);
  });
});

// ─── RBAC permission codes ────────────────────────────────────────────────────

describe("Broker RBAC permission codes", () => {
  const BROKER_PERMISSIONS = [
    "broker:brokerages:view",
    "broker:brokerages:create",
    "broker:brokerages:edit",
    "broker:brokerages:delete",
    "broker:brokers:view",
    "broker:brokers:create",
    "broker:brokers:edit",
    "broker:brokers:delete",
    "broker:deals:assign",
    "broker:commissions:view",
    "broker:commissions:manage",
  ];

  it("has exactly 11 broker permission codes", () => {
    expect(BROKER_PERMISSIONS).toHaveLength(11);
  });

  it("all codes follow the module:resource:action pattern", () => {
    for (const code of BROKER_PERMISSIONS) {
      const parts = code.split(":");
      expect(parts).toHaveLength(3);
      expect(parts[0]).toBe("broker");
    }
  });

  it("includes view and manage permissions for commissions", () => {
    expect(BROKER_PERMISSIONS).toContain("broker:commissions:view");
    expect(BROKER_PERMISSIONS).toContain("broker:commissions:manage");
  });

  it("includes deal assignment permission", () => {
    expect(BROKER_PERMISSIONS).toContain("broker:deals:assign");
  });
});
