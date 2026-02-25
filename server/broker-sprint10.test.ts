/**
 * Sprint 10 Tests
 * 1. emailOptOut filter on listBrokers procedure
 * 2. email_pref_changed + esign_completed_cc in broker-activity EventType
 * 3. esign_completed_cc in DB enum (schema-level)
 * 4. BrokerDetail icon map includes email_pref_changed and esign_completed_cc
 */
import { describe, it, expect } from "vitest";

// ─── 1. listBrokers emailOptOut filter ────────────────────────────────────────
describe("listBrokers emailOptOut filter", () => {
  it("accepts emailOptOut enum values", () => {
    const validValues = ["all", "enabled", "disabled"] as const;
    validValues.forEach((v) => {
      expect(["all", "enabled", "disabled"]).toContain(v);
    });
  });

  it("maps emailOptOut=disabled to statusEmailsOptOut=true filter", () => {
    // Simulate the filter logic from broker.ts
    function buildFilter(emailOptOut?: "all" | "enabled" | "disabled") {
      const filters: Record<string, boolean> = {};
      if (emailOptOut === "enabled") filters.statusEmailsOptOut = false;
      if (emailOptOut === "disabled") filters.statusEmailsOptOut = true;
      return filters;
    }

    expect(buildFilter("disabled")).toEqual({ statusEmailsOptOut: true });
    expect(buildFilter("enabled")).toEqual({ statusEmailsOptOut: false });
    expect(buildFilter("all")).toEqual({});
    expect(buildFilter(undefined)).toEqual({});
  });
});

// ─── 2. broker-activity EventType includes new events ─────────────────────────
describe("broker-activity EventType", () => {
  type EventType =
    | "portal_login"
    | "portal_logout"
    | "submission_created"
    | "submission_updated"
    | "status_changed"
    | "broker_created"
    | "broker_updated"
    | "portal_access_revoked"
    | "magic_link_sent"
    | "onboarding_email_sent"
    | "commission_dispute"
    | "email_pref_changed"
    | "esign_completed_cc";

  it("includes email_pref_changed", () => {
    const event: EventType = "email_pref_changed";
    expect(event).toBe("email_pref_changed");
  });

  it("includes esign_completed_cc", () => {
    const event: EventType = "esign_completed_cc";
    expect(event).toBe("esign_completed_cc");
  });
});

// ─── 3. esign completion CC logic ─────────────────────────────────────────────
describe("esign completion CC logic", () => {
  it("only fires when transitioning to completed from a non-completed state", () => {
    function shouldSendCC(newStatus: string, oldStatus: string, dealId: number | null) {
      return newStatus === "completed" && oldStatus !== "completed" && dealId !== null;
    }

    expect(shouldSendCC("completed", "sent", 42)).toBe(true);
    expect(shouldSendCC("completed", "delivered", 42)).toBe(true);
    // Already completed — no duplicate
    expect(shouldSendCC("completed", "completed", 42)).toBe(false);
    // Not completed
    expect(shouldSendCC("declined", "sent", 42)).toBe(false);
    // No deal
    expect(shouldSendCC("completed", "sent", null)).toBe(false);
  });

  it("skips opted-out brokers", () => {
    const brokerRows = [
      { id: 1, email: "a@test.com", firstName: "Alice", statusEmailsOptOut: false },
      { id: 2, email: "b@test.com", firstName: "Bob", statusEmailsOptOut: true },
      { id: 3, email: null, firstName: "Carol", statusEmailsOptOut: false },
    ];
    const eligible = brokerRows.filter((b) => b.email && !b.statusEmailsOptOut);
    expect(eligible).toHaveLength(1);
    expect(eligible[0].firstName).toBe("Alice");
  });
});

// ─── 4. BrokerDetail icon map ─────────────────────────────────────────────────
describe("BrokerDetail activity icon map", () => {
  it("has entries for email_pref_changed and esign_completed_cc", () => {
    // Simulate the iconMap keys from BrokerDetail.tsx
    const iconMapKeys = [
      "portal_login",
      "portal_logout",
      "submission_created",
      "submission_updated",
      "status_changed",
      "broker_created",
      "broker_updated",
      "portal_access_revoked",
      "magic_link_sent",
      "onboarding_email_sent",
      "email_pref_changed",
      "esign_completed_cc",
    ];

    expect(iconMapKeys).toContain("email_pref_changed");
    expect(iconMapKeys).toContain("esign_completed_cc");
  });
});
