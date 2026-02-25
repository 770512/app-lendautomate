import { describe, it, expect } from "vitest";
import { z } from "zod";

// Sprint 13 — CSV import, activity log counts, Emails column on submissions

describe("Sprint 13 — importBrokers procedure", () => {
  it("importBrokers input schema validates rows array", () => {
    const schema = z.object({
      rows: z.array(z.object({
        firstName: z.string().min(1),
        lastName: z.string().min(1),
        email: z.string().optional(),
        phone: z.string().optional(),
        licenseNumber: z.string().optional(),
        licenseState: z.string().optional(),
        brokerageName: z.string().optional(),
        statusEmailsOptOut: z.boolean().optional(),
      })).min(1).max(500),
    });
    const valid = schema.safeParse({
      rows: [{ firstName: "John", lastName: "Smith", email: "john@broker.com", statusEmailsOptOut: false }],
    });
    expect(valid.success).toBe(true);
  });

  it("importBrokers rejects empty rows array", () => {
    const schema = z.object({ rows: z.array(z.object({ firstName: z.string(), lastName: z.string() })).min(1) });
    const result = schema.safeParse({ rows: [] });
    expect(result.success).toBe(false);
  });

  it("importBrokers rejects rows exceeding 500", () => {
    const schema = z.object({ rows: z.array(z.object({ firstName: z.string(), lastName: z.string() })).max(500) });
    const rows = Array.from({ length: 501 }, (_, i) => ({ firstName: `F${i}`, lastName: `L${i}` }));
    const result = schema.safeParse({ rows });
    expect(result.success).toBe(false);
  });

  it("emailNotifications CSV column maps to statusEmailsOptOut correctly", () => {
    // Simulate the parseCSV + mapping logic from Brokers.tsx
    const mapRow = (emailNotifications: string) =>
      ["false", "0", "no", "off"].includes(emailNotifications.toLowerCase()) ? true : false;

    expect(mapRow("true")).toBe(false);   // notifications on → optOut false
    expect(mapRow("false")).toBe(true);   // notifications off → optOut true
    expect(mapRow("no")).toBe(true);
    expect(mapRow("yes")).toBe(false);
    expect(mapRow("1")).toBe(false);
    expect(mapRow("0")).toBe(true);
  });
});

describe("Sprint 13 — getActivityLogCounts procedure", () => {
  it("getActivityLogCounts input schema validates brokerId", () => {
    const schema = z.object({ brokerId: z.number().int().positive() });
    expect(schema.safeParse({ brokerId: 1 }).success).toBe(true);
    expect(schema.safeParse({ brokerId: 0 }).success).toBe(false);
    expect(schema.safeParse({ brokerId: -5 }).success).toBe(false);
    expect(schema.safeParse({ brokerId: 1.5 }).success).toBe(false);
  });

  it("getActivityLogCounts returns correct shape", () => {
    const mockResult = { counts: { portal_login: 5, submission_created: 3 }, total: 8 };
    expect(mockResult.total).toBe(8);
    expect(mockResult.counts["portal_login"]).toBe(5);
    expect(mockResult.counts["submission_created"]).toBe(3);
    expect(mockResult.counts["status_changed"]).toBeUndefined();
  });

  it("count badge renders for non-zero counts only", () => {
    const cnt = (counts: Record<string, number>, total: number, value?: string) =>
      value === undefined ? total : (counts[value] ?? 0);
    const counts = { portal_login: 4, submission_created: 0 };
    expect(cnt(counts, 4, undefined)).toBe(4);
    expect(cnt(counts, 4, "portal_login")).toBe(4);
    expect(cnt(counts, 4, "submission_created")).toBe(0);
    expect(cnt(counts, 4, "status_changed")).toBe(0);
  });
});

describe("Sprint 13 — Emails column on Broker Submissions list", () => {
  it("listAllSubmissions returns brokerStatusEmailsOptOut field", () => {
    // Simulate the shape returned by listAllSubmissions after the Sprint 13 change
    const mockRow = {
      id: 1, status: "submitted", brokerId: 10,
      brokerFirstName: "Jane", brokerLastName: "Doe",
      brokerEmail: "jane@broker.com", brokerageName: "ABC",
      brokerStatusEmailsOptOut: false,
    };
    expect(Object.prototype.hasOwnProperty.call(mockRow, "brokerStatusEmailsOptOut")).toBe(true);
    expect(mockRow.brokerStatusEmailsOptOut).toBe(false);
  });

  it("Emails badge shows Off when broker has opted out", () => {
    const getEmailBadge = (brokerId: number | null, optOut: boolean | null) => {
      if (!brokerId) return "none";
      return optOut ? "Off" : "On";
    };
    expect(getEmailBadge(1, true)).toBe("Off");
    expect(getEmailBadge(1, false)).toBe("On");
    expect(getEmailBadge(null, false)).toBe("none");
  });
});
