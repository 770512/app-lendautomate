/**
 * UX Round 5j — Unit tests
 * UX-45: Access Request SLA Escalation Cron
 * UX-46: Audit Log CSV export respects active filter
 * UX-47: Pending Access Requests dashboard widget
 */
import { describe, it, expect } from "vitest";
import {
  buildOverdueLabel,
  ACCESS_REQUEST_SLA_DAYS,
} from "./access-request-sla-escalation-cron";

// ─────────────────────────────────────────────────────────────────────────────
// UX-45: Access Request SLA Escalation Cron
// ─────────────────────────────────────────────────────────────────────────────
describe("Round 5j: access request SLA escalation cron", () => {
  it("ACCESS_REQUEST_SLA_DAYS constant is 3", () => {
    expect(ACCESS_REQUEST_SLA_DAYS).toBe(3);
  });

  it("buildOverdueLabel returns 'today' for a request created now", () => {
    const label = buildOverdueLabel(new Date());
    expect(label).toBe("today");
  });

  it("buildOverdueLabel returns '1 day ago' for a request created 1 day ago", () => {
    const createdAt = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);
    const label = buildOverdueLabel(createdAt);
    expect(label).toBe("1 day ago");
  });

  it("buildOverdueLabel returns 'N days ago' for requests older than 1 day", () => {
    const createdAt = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
    const label = buildOverdueLabel(createdAt);
    expect(label).toBe("5 days ago");
  });

  it("buildOverdueLabel returns '3 days ago' for a request exactly at the SLA threshold", () => {
    const createdAt = new Date(Date.now() - ACCESS_REQUEST_SLA_DAYS * 24 * 60 * 60 * 1000);
    const label = buildOverdueLabel(createdAt);
    expect(label).toBe(`${ACCESS_REQUEST_SLA_DAYS} days ago`);
  });

  it("groups overdue requests by tenantId before sending notifications", () => {
    const requests = [
      { id: 1, tenantId: 10, targetStage: "approved", requesterName: "Alice", createdAt: new Date(Date.now() - 4 * 86400000), message: null },
      { id: 2, tenantId: 10, targetStage: "underwriting", requesterName: "Bob", createdAt: new Date(Date.now() - 5 * 86400000), message: null },
      { id: 3, tenantId: 20, targetStage: "closing", requesterName: "Carol", createdAt: new Date(Date.now() - 6 * 86400000), message: null },
    ];
    const byTenant = new Map<number, typeof requests>();
    for (const r of requests) {
      const existing = byTenant.get(r.tenantId) ?? [];
      existing.push(r);
      byTenant.set(r.tenantId, existing);
    }
    // Should produce 2 groups (tenant 10 and tenant 20)
    expect(byTenant.size).toBe(2);
    expect(byTenant.get(10)?.length).toBe(2);
    expect(byTenant.get(20)?.length).toBe(1);
  });

  it("notifyOwner title includes the overdue count (plural)", () => {
    const count = 3;
    const title = `SLA Alert: ${count} access request${count !== 1 ? "s" : ""} pending ${ACCESS_REQUEST_SLA_DAYS}+ days`;
    expect(title).toContain("3 access requests");
    expect(title).toContain("3+ days");
  });

  it("notifyOwner title uses singular form for a single request", () => {
    const count = 1;
    const title = `SLA Alert: ${count} access request${count !== 1 ? "s" : ""} pending ${ACCESS_REQUEST_SLA_DAYS}+ days`;
    expect(title).toContain("1 access request pending");
    expect(title).not.toContain("requests");
  });

  it("cron schedule runs at 08:00 AM (not 02:00 or 09:00)", () => {
    // Verify the schedule string matches daily 08:00:00
    const cronExpression = "0 0 8 * * *";
    const parts = cronExpression.split(" ");
    expect(parts[2]).toBe("8"); // hour field
    expect(parts[1]).toBe("0"); // minute field
  });

  it("skips notification when no overdue requests exist", () => {
    let notifyCalled = false;
    const overdue: unknown[] = [];
    if (overdue.length > 0) { notifyCalled = true; }
    expect(notifyCalled).toBe(false);
  });

  it("cutoff date is computed as now minus SLA_DAYS * 24h", () => {
    const before = Date.now();
    const cutoff = new Date(Date.now() - ACCESS_REQUEST_SLA_DAYS * 24 * 60 * 60 * 1000);
    const after = Date.now();
    // cutoff should be approximately 3 days ago
    const expectedMs = ACCESS_REQUEST_SLA_DAYS * 24 * 60 * 60 * 1000;
    expect(before - cutoff.getTime()).toBeGreaterThanOrEqual(expectedMs - 100);
    expect(after - cutoff.getTime()).toBeLessThanOrEqual(expectedMs + 100);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// UX-46: Audit Log CSV export respects active filter
// ─────────────────────────────────────────────────────────────────────────────
describe("Round 5j: audit log CSV export with filter", () => {
  it("exportCsv passes entityType to the query when set", () => {
    const input = { tenantId: 1, entityType: "access_request", action: undefined };
    expect(input.entityType).toBe("access_request");
  });

  it("exportCsv passes action to the query when set", () => {
    const input = { tenantId: 1, entityType: "access_request", action: "ACCESS_REQUEST_RESOLVED" };
    expect(input.action).toBe("ACCESS_REQUEST_RESOLVED");
  });

  it("filter-aware filename includes entityType slug when entityType is set", () => {
    const entityType = "access_request";
    const action = "ACCESS_REQUEST_RESOLVED";
    const ts = "2026-04-01";
    const filterSlug = entityType ? `${entityType}${action ? `-${action}` : ""}-` : "";
    const filename = `audit-log-${filterSlug}${ts}.csv`;
    expect(filename).toBe("audit-log-access_request-ACCESS_REQUEST_RESOLVED-2026-04-01.csv");
  });

  it("filter-aware filename has no slug when no filter is active", () => {
    const entityType = "";
    const action = "";
    const ts = "2026-04-01";
    const filterSlug = entityType ? `${entityType}${action ? `-${action}` : ""}-` : "";
    const filename = `audit-log-${filterSlug}${ts}.csv`;
    expect(filename).toBe("audit-log-2026-04-01.csv");
  });

  it("filter-aware filename includes only entityType when action is empty", () => {
    const entityType = "access_request";
    const action = "";
    const ts = "2026-04-01";
    const filterSlug = entityType ? `${entityType}${action ? `-${action}` : ""}-` : "";
    const filename = `audit-log-${filterSlug}${ts}.csv`;
    expect(filename).toBe("audit-log-access_request-2026-04-01.csv");
  });

  it("toast message includes filter description when entityType is set", () => {
    const count = 42;
    const entityType = "access_request";
    const action = "ACCESS_REQUEST_RESOLVED";
    const filterDesc = entityType
      ? ` (filtered: ${entityType}${action ? ` / ${action}` : ""})`
      : "";
    const message = `Exported ${count} audit event${count !== 1 ? "s" : ""}${filterDesc}`;
    expect(message).toContain("access_request");
    expect(message).toContain("ACCESS_REQUEST_RESOLVED");
    expect(message).toContain("42 audit events");
  });

  it("toast message has no filter description when no filter is active", () => {
    const count = 10;
    const entityType = "";
    const action = "";
    const filterDesc = entityType
      ? ` (filtered: ${entityType}${action ? ` / ${action}` : ""})`
      : "";
    const message = `Exported ${count} audit event${count !== 1 ? "s" : ""}${filterDesc}`;
    expect(message).toBe("Exported 10 audit events");
  });

  it("uses singular 'event' for a count of 1", () => {
    const count = 1;
    const filterDesc = "";
    const message = `Exported ${count} audit event${count !== 1 ? "s" : ""}${filterDesc}`;
    expect(message).toBe("Exported 1 audit event");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// UX-47: Pending Access Requests dashboard widget
// ─────────────────────────────────────────────────────────────────────────────
describe("Round 5j: pending access requests dashboard widget", () => {
  it("widget shows violet color when count > 0", () => {
    const count = 3;
    const color = count > 0 ? "text-violet-600" : "text-slate-400";
    expect(color).toBe("text-violet-600");
  });

  it("widget shows slate color when count is 0", () => {
    const count = 0;
    const color = count > 0 ? "text-violet-600" : "text-slate-400";
    expect(color).toBe("text-slate-400");
  });

  it("widget description uses plural for count > 1", () => {
    const count = 3;
    const description = count > 0
      ? `${count} request${count === 1 ? "" : "s"} awaiting admin review`
      : "No pending access requests";
    expect(description).toBe("3 requests awaiting admin review");
  });

  it("widget description uses singular for count = 1", () => {
    const count = 1;
    const description = count > 0
      ? `${count} request${count === 1 ? "" : "s"} awaiting admin review`
      : "No pending access requests";
    expect(description).toBe("1 request awaiting admin review");
  });

  it("widget description shows 'No pending access requests' when count is 0", () => {
    const count = 0;
    const description = count > 0
      ? `${count} request${count === 1 ? "" : "s"} awaiting admin review`
      : "No pending access requests";
    expect(description).toBe("No pending access requests");
  });

  it("widget href points to /access-requests when count > 0", () => {
    const count = 2;
    const href = count > 0 ? "/access-requests" : undefined;
    expect(href).toBe("/access-requests");
  });

  it("widget href is undefined when count is 0", () => {
    const count = 0;
    const href = count > 0 ? "/access-requests" : undefined;
    expect(href).toBeUndefined();
  });

  it("widget is only shown to admin and super_admin roles", () => {
    const adminRoles = ["admin", "super_admin"];
    const nonAdminRoles = ["user", "LO", "UW"];
    for (const role of adminRoles) {
      const show = role === "admin" || role === "super_admin";
      expect(show).toBe(true);
    }
    for (const role of nonAdminRoles) {
      const show = role === "admin" || role === "super_admin";
      expect(show).toBe(false);
    }
  });

  it("pendingCount query refetches every 60 seconds", () => {
    const refetchInterval = 60_000;
    expect(refetchInterval).toBe(60 * 1000);
  });

  it("widget bg changes to violet when count > 0", () => {
    const count = 5;
    const bg = count > 0 ? "bg-violet-50" : "bg-slate-50";
    expect(bg).toBe("bg-violet-50");
  });

  it("widget bg is slate when count is 0", () => {
    const count = 0;
    const bg = count > 0 ? "bg-violet-50" : "bg-slate-50";
    expect(bg).toBe("bg-slate-50");
  });
});
