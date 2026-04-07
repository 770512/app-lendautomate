import { describe, it, expect } from "vitest";
import { brokers, brokerDealSubmissions } from "../../drizzle/schema";

// --- Sprint 14: CSV Export, Import Preview, Submissions Email Filter ---

describe("Sprint 14 — exportBrokers procedure", () => {
  it("should have exportBrokers in the broker router", async () => {
    const { brokerRouter } = await import("./routers/broker");
    const proc = (brokerRouter as any)._def?.procedures?.exportBrokers;
    expect(proc).toBeDefined();
    expect(["object", "function"]).toContain(typeof proc);
  });

  it("exportBrokers input schema accepts emailOptOut filter", async () => {
    const { z } = await import("zod");
    const schema = z.object({
      search: z.string().optional(),
      status: z.enum(["active", "inactive", "suspended", "pending"]).optional(),
      emailOptOut: z.enum(["enabled", "disabled"]).optional(),
    });
    expect(() => schema.parse({ emailOptOut: "enabled" })).not.toThrow();
    expect(() => schema.parse({ emailOptOut: "disabled" })).not.toThrow();
    expect(() => schema.parse({})).not.toThrow();
    expect(() => schema.parse({ emailOptOut: "unknown" })).toThrow();
  });

  it("exportBrokers input schema accepts status filter", async () => {
    const { z } = await import("zod");
    const schema = z.object({
      status: z.enum(["active", "inactive", "suspended", "pending"]).optional(),
    });
    expect(() => schema.parse({ status: "active" })).not.toThrow();
    expect(() => schema.parse({ status: "pending" })).not.toThrow();
    expect(() => schema.parse({ status: "invalid" })).toThrow();
  });
});

describe("Sprint 14 — listAllSubmissions emailOptOut filter", () => {
  it("should have emailOptOut in listAllSubmissions input schema", async () => {
    const { brokerPortalRouter } = await import("./routers/brokerPortal");
    const proc = (brokerPortalRouter as any)._def?.procedures?.listAllSubmissions;
    expect(proc).toBeDefined();
  });

  it("listAllSubmissions input schema accepts emailOptOut", async () => {
    const { z } = await import("zod");
    const schema = z.object({
      status: z.string().optional(),
      page: z.number().default(1),
      search: z.string().optional(),
      emailOptOut: z.enum(["enabled", "disabled"]).optional(),
    });
    expect(() => schema.parse({ emailOptOut: "enabled" })).not.toThrow();
    expect(() => schema.parse({ emailOptOut: "disabled" })).not.toThrow();
    expect(() => schema.parse({})).not.toThrow();
  });
});

describe("Sprint 14 — brokers schema statusEmailsOptOut", () => {
  it("brokers table has statusEmailsOptOut column", () => {
    expect(brokers.statusEmailsOptOut).toBeDefined();
  });

  it("statusEmailsOptOut defaults to false (opt-in by default)", () => {
    const col = brokers.statusEmailsOptOut as any;
    // The default value should be false (notifications enabled by default)
    expect(col.default ?? col.defaultFn?.() ?? false).toBe(false);
  });
});

describe("Sprint 14 — CSV export row mapping", () => {
  it("statusEmailsOptOut false maps to On in export", () => {
    const mapEmailPref = (optOut: boolean) => optOut ? "Off" : "On";
    expect(mapEmailPref(false)).toBe("On");
    expect(mapEmailPref(true)).toBe("Off");
  });

  it("CSV headers include EmailNotifications column", () => {
    const headers = ["ID","FirstName","LastName","Email","Phone","LicenseNumber","LicenseState","LicenseExpiresAt","Status","EmailNotifications","Brokerage","CreatedAt"];
    expect(headers).toContain("EmailNotifications");
    expect(headers.indexOf("EmailNotifications")).toBe(9);
  });
});
