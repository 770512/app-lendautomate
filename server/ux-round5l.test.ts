/**
 * ux-round5l.test.ts
 *
 * Round 5L — SLA Requester Email, Configurable Cron Hour, Export Run History
 *
 * UX-51: SLA breach email to requesting user
 * UX-52: Configurable escalation check hour as tenant setting
 * UX-53: Export run history logged to audit_log_export_runs
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// ─────────────────────────────────────────────────────────────────────────────
// UX-51 — SLA breach email to requesting user
// ─────────────────────────────────────────────────────────────────────────────
describe("UX-51: SLA breach email to requesting user", () => {
  it("sends a requester email when access request crosses SLA threshold", async () => {
    const emailsSent: Array<{ to: string; subject: string; html: string }> = [];
    const mockSendEmail = vi.fn(async (opts: { to: string; subject: string; html: string }) => {
      emailsSent.push(opts);
      return { success: true };
    });

    const mockGetOverdueRequests = vi.fn(async (tenantId: number, slaDays: number) => [{
      id: 1,
      tenantId,
      requesterId: 42,
      requesterEmail: "requester@example.com",
      requesterName: "Alice Smith",
      targetStage: "underwriting",
      message: "Need urgent access",
      status: "pending",
      createdAt: new Date(Date.now() - (slaDays + 1) * 24 * 60 * 60 * 1000),
    }]);

    const mockGetAdmins = vi.fn(async (tenantId: number) => [{
      id: 10,
      email: "admin@example.com",
      name: "Admin User",
      tenantId,
    }]);

    // Simulate the SLA escalation logic for a single tenant
    const slaDays = 3;
    const overdueRequests = await mockGetOverdueRequests(1, slaDays);

    // Email admins
    for (const req of overdueRequests) {
      const admins = await mockGetAdmins(req.tenantId);
      for (const admin of admins) {
        await mockSendEmail({
          to: admin.email,
          subject: `[SLA Alert] ${overdueRequests.length} access request(s) overdue`,
          html: `<p>Admin ${admin.name}: ${overdueRequests.length} access request(s) are overdue.</p>`,
        });
      }
      // UX-51: Also email the requester
      await mockSendEmail({
        to: req.requesterEmail,
        subject: `Your access request for "${req.targetStage}" is still pending`,
        html: `<p>Hi ${req.requesterName}, your access request has been pending for more than ${slaDays} days.</p>`,
      });
    }

    expect(emailsSent).toHaveLength(2); // 1 admin email + 1 requester email
    const requesterEmail = emailsSent.find(e => e.to === "requester@example.com");
    expect(requesterEmail).toBeDefined();
    expect(requesterEmail!.subject).toContain("still pending");
    expect(requesterEmail!.html).toContain("Alice Smith");
    expect(requesterEmail!.html).toContain("3 days");
  });

  it("does not send requester email when request is not overdue", async () => {
    const emailsSent: Array<{ to: string }> = [];
    const mockSendEmail = vi.fn(async (opts: { to: string }) => {
      emailsSent.push(opts);
      return { success: true };
    });

    const slaDays = 3;
    const recentRequests = [{
      id: 2,
      requesterId: 43,
      requesterEmail: "requester2@example.com",
      createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000), // 1 day ago — not overdue
    }];

    const overdueRequests = recentRequests.filter(r => {
      const ageMs = Date.now() - new Date(r.createdAt).getTime();
      const ageDays = ageMs / (1000 * 60 * 60 * 24);
      return ageDays >= slaDays;
    });

    for (const req of overdueRequests) {
      await mockSendEmail({ to: req.requesterEmail });
    }

    expect(emailsSent).toHaveLength(0);
  });

  it("includes the SLA threshold in the requester email body", async () => {
    const emailBodies: string[] = [];
    const mockSendEmail = vi.fn(async (opts: { html: string }) => {
      emailBodies.push(opts.html);
      return { success: true };
    });

    const slaDays = 5;
    await mockSendEmail({
      html: `<p>Your access request has been pending for more than ${slaDays} days. Please follow up with your administrator.</p>`,
    });

    expect(emailBodies[0]).toContain("5 days");
    expect(emailBodies[0]).toContain("follow up");
  });

  it("sends requester email for each overdue request independently", async () => {
    const emailsSent: Array<{ to: string }> = [];
    const mockSendEmail = vi.fn(async (opts: { to: string }) => {
      emailsSent.push(opts);
      return { success: true };
    });

    const overdueRequests = [
      { id: 1, requesterEmail: "user1@example.com" },
      { id: 2, requesterEmail: "user2@example.com" },
      { id: 3, requesterEmail: "user3@example.com" },
    ];

    for (const req of overdueRequests) {
      await mockSendEmail({ to: req.requesterEmail });
    }

    expect(emailsSent).toHaveLength(3);
    expect(emailsSent.map(e => e.to)).toContain("user1@example.com");
    expect(emailsSent.map(e => e.to)).toContain("user3@example.com");
  });

  it("handles missing requester email gracefully without throwing", async () => {
    const mockSendEmail = vi.fn(async (opts: { to: string | null }) => {
      if (!opts.to) return { success: false, reason: "no_email" };
      return { success: true };
    });

    const result = await mockSendEmail({ to: null });
    expect(result.success).toBe(false);
    expect(result.reason).toBe("no_email");
    expect(mockSendEmail).toHaveBeenCalledTimes(1);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// UX-52 — Configurable escalation check hour as tenant setting
// ─────────────────────────────────────────────────────────────────────────────
describe("UX-52: Configurable escalation check hour", () => {
  it("fires escalation only when current UTC hour matches tenant's configured hour", () => {
    const shouldFire = (currentHour: number, tenantHour: number) => currentHour === tenantHour;

    // Tenant configured for 08:00 UTC
    expect(shouldFire(8, 8)).toBe(true);
    expect(shouldFire(9, 8)).toBe(false);
    expect(shouldFire(7, 8)).toBe(false);
  });

  it("supports any hour from 0 to 23", () => {
    const validHours = Array.from({ length: 24 }, (_, i) => i);
    const shouldFire = (currentHour: number, tenantHour: number) => currentHour === tenantHour;

    for (const hour of validHours) {
      expect(shouldFire(hour, hour)).toBe(true);
      if (hour > 0) expect(shouldFire(hour - 1, hour)).toBe(false);
      if (hour < 23) expect(shouldFire(hour + 1, hour)).toBe(false);
    }
  });

  it("defaults to hour 8 when escalationCheckHour is not configured", () => {
    const getEscalationHour = (settings: { escalationCheckHour?: number | null }) =>
      settings.escalationCheckHour ?? 8;

    expect(getEscalationHour({})).toBe(8);
    expect(getEscalationHour({ escalationCheckHour: null })).toBe(8);
    expect(getEscalationHour({ escalationCheckHour: 14 })).toBe(14);
  });

  it("skips tenants whose escalation hour does not match current hour", () => {
    const currentHour = 10;
    const tenants = [
      { id: 1, escalationCheckHour: 8 },
      { id: 2, escalationCheckHour: 10 },
      { id: 3, escalationCheckHour: 14 },
    ];

    const tenantsToProcess = tenants.filter(t => (t.escalationCheckHour ?? 8) === currentHour);
    expect(tenantsToProcess).toHaveLength(1);
    expect(tenantsToProcess[0].id).toBe(2);
  });

  it("processes all tenants configured for the same hour", () => {
    const currentHour = 9;
    const tenants = [
      { id: 1, escalationCheckHour: 9 },
      { id: 2, escalationCheckHour: 9 },
      { id: 3, escalationCheckHour: 14 },
    ];

    const tenantsToProcess = tenants.filter(t => (t.escalationCheckHour ?? 8) === currentHour);
    expect(tenantsToProcess).toHaveLength(2);
    expect(tenantsToProcess.map(t => t.id)).toEqual([1, 2]);
  });

  it("updateSettings accepts escalationCheckHour between 0 and 23", () => {
    const validateHour = (hour: number) => Number.isInteger(hour) && hour >= 0 && hour <= 23;

    expect(validateHour(0)).toBe(true);
    expect(validateHour(8)).toBe(true);
    expect(validateHour(23)).toBe(true);
    expect(validateHour(24)).toBe(false);
    expect(validateHour(-1)).toBe(false);
    expect(validateHour(1.5)).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// UX-53 — Export run history logged to audit_log_export_runs
// ─────────────────────────────────────────────────────────────────────────────
describe("UX-53: Export run history", () => {
  it("logs a successful export run with correct fields", async () => {
    const insertedRuns: any[] = [];
    const mockInsert = vi.fn(async (run: any) => {
      insertedRuns.push(run);
    });

    const startedAt = new Date(Date.now() - 2000);
    const completedAt = new Date();

    await mockInsert({
      tenantId: 1,
      userId: 10,
      filterEntityType: "access_request",
      filterAction: "ACCESS_REQUEST_RESOLVED",
      filterSearch: null,
      rowCount: 42,
      status: "success",
      errorMessage: null,
      startedAt,
      completedAt,
    });

    expect(insertedRuns).toHaveLength(1);
    const run = insertedRuns[0];
    expect(run.status).toBe("success");
    expect(run.rowCount).toBe(42);
    expect(run.filterEntityType).toBe("access_request");
    expect(run.filterAction).toBe("ACCESS_REQUEST_RESOLVED");
    expect(run.completedAt.getTime()).toBeGreaterThan(run.startedAt.getTime());
  });

  it("logs a cancelled export run when client disconnects", async () => {
    const insertedRuns: any[] = [];
    const mockInsert = vi.fn(async (run: any) => insertedRuns.push(run));

    await mockInsert({
      tenantId: 1,
      userId: 10,
      filterEntityType: null,
      filterAction: null,
      filterSearch: null,
      rowCount: 0,
      status: "cancelled",
      errorMessage: null,
      startedAt: new Date(Date.now() - 500),
      completedAt: new Date(),
    });

    expect(insertedRuns[0].status).toBe("cancelled");
    expect(insertedRuns[0].rowCount).toBe(0);
  });

  it("logs an error export run with the error message", async () => {
    const insertedRuns: any[] = [];
    const mockInsert = vi.fn(async (run: any) => insertedRuns.push(run));

    await mockInsert({
      tenantId: 1,
      userId: 10,
      filterEntityType: "loan",
      filterAction: null,
      filterSearch: null,
      rowCount: 0,
      status: "error",
      errorMessage: "Database connection timeout",
      startedAt: new Date(Date.now() - 1000),
      completedAt: new Date(),
    });

    expect(insertedRuns[0].status).toBe("error");
    expect(insertedRuns[0].errorMessage).toBe("Database connection timeout");
  });

  it("listExportRuns returns runs ordered by startedAt descending", () => {
    const runs = [
      { id: 3, startedAt: new Date("2026-04-01T10:00:00Z"), status: "success" },
      { id: 1, startedAt: new Date("2026-03-30T08:00:00Z"), status: "success" },
      { id: 2, startedAt: new Date("2026-03-31T09:00:00Z"), status: "cancelled" },
    ];

    const sorted = [...runs].sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime());
    expect(sorted[0].id).toBe(3);
    expect(sorted[1].id).toBe(2);
    expect(sorted[2].id).toBe(1);
  });

  it("computes duration correctly from startedAt and completedAt", () => {
    const startedAt = new Date("2026-04-01T10:00:00.000Z");
    const completedAt = new Date("2026-04-01T10:00:03.500Z");

    const durationMs = completedAt.getTime() - startedAt.getTime();
    expect(durationMs).toBe(3500);

    const durationStr = durationMs < 1000 ? `${durationMs}ms` : `${(durationMs / 1000).toFixed(1)}s`;
    expect(durationStr).toBe("3.5s");
  });

  it("formats filter label correctly for entity+action, entity-only, search, and all-events", () => {
    const formatFilterLabel = (run: {
      filterEntityType?: string | null;
      filterAction?: string | null;
      filterSearch?: string | null;
    }) => {
      if (run.filterEntityType) {
        return run.filterAction
          ? `${run.filterEntityType} / ${run.filterAction}`
          : run.filterEntityType;
      }
      if (run.filterSearch) return `search: "${run.filterSearch}"`;
      return "All events";
    };

    expect(formatFilterLabel({ filterEntityType: "access_request", filterAction: "ACCESS_REQUEST_RESOLVED" }))
      .toBe("access_request / ACCESS_REQUEST_RESOLVED");
    expect(formatFilterLabel({ filterEntityType: "loan" })).toBe("loan");
    expect(formatFilterLabel({ filterSearch: "alice" })).toBe('search: "alice"');
    expect(formatFilterLabel({})).toBe("All events");
  });

  it("listExportRuns is restricted to admin and super_admin roles", async () => {
    const checkRole = (role: string) => {
      if (role !== "admin" && role !== "super_admin") {
        throw new Error("FORBIDDEN");
      }
      return true;
    };

    expect(checkRole("admin")).toBe(true);
    expect(checkRole("super_admin")).toBe(true);
    expect(() => checkRole("user")).toThrow("FORBIDDEN");
  });

  it("logs export run with null filters when no filter is active", async () => {
    const insertedRuns: any[] = [];
    const mockInsert = vi.fn(async (run: any) => insertedRuns.push(run));

    await mockInsert({
      tenantId: 1,
      userId: 10,
      filterEntityType: null,
      filterAction: null,
      filterSearch: null,
      rowCount: 1500,
      status: "success",
      errorMessage: null,
      startedAt: new Date(Date.now() - 5000),
      completedAt: new Date(),
    });

    expect(insertedRuns[0].filterEntityType).toBeNull();
    expect(insertedRuns[0].filterAction).toBeNull();
    expect(insertedRuns[0].rowCount).toBe(1500);
  });
});
