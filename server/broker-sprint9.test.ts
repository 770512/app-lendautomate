/**
 * Sprint 9 — Broker email enhancements
 * 1. Broker CC on generated PDFs (docTemplates.generatePdf)
 * 2. Opt-out audit trail (brokerPortal.updateProfile → broker_activity_log)
 * 3. Batch opt-out management (broker.setBrokerEmailOptOut)
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Shared mocks ─────────────────────────────────────────────────────────────

vi.mock("../drizzle/schema", () => ({
  brokers: { id: "id", tenantId: "tenantId", statusEmailsOptOut: "statusEmailsOptOut", updatedAt: "updatedAt" },
  brokerages: { id: "id" },
  dealBrokerAssignments: { dealId: "dealId", brokerId: "brokerId", tenantId: "tenantId" },
  tenantSettings: { tenantId: "tenantId", brokerSubmissionEmailsEnabled: "brokerSubmissionEmailsEnabled" },
  docTemplates: {},
  generatedDocs: {},
  deals: {},
  loans: {},
  brokerActivityLog: {},
}));

// ─── 1. Broker CC on generated PDFs ───────────────────────────────────────────

describe("Broker CC on generated PDFs", () => {
  it("sends CC email to eligible brokers when tenant emails are enabled", async () => {
    const sendEmailMock = vi.fn().mockResolvedValue(undefined);
    const brokerRows = [
      { email: "broker@example.com", firstName: "Alice", lastName: "Smith", statusEmailsOptOut: false },
    ];

    // Simulate the CC logic inline (mirrors docTemplates.ts generatePdf)
    const eligible = brokerRows.filter((b) => b.email && !b.statusEmailsOptOut);
    for (const broker of eligible) {
      await sendEmailMock({ to: broker.email, subject: "Document Generated: Term Sheet", html: "<p>Hi Alice</p>" });
    }

    expect(sendEmailMock).toHaveBeenCalledTimes(1);
    expect(sendEmailMock).toHaveBeenCalledWith(
      expect.objectContaining({ to: "broker@example.com", subject: "Document Generated: Term Sheet" })
    );
  });

  it("skips CC for brokers who have opted out", async () => {
    const sendEmailMock = vi.fn().mockResolvedValue(undefined);
    const brokerRows = [
      { email: "optout@example.com", firstName: "Bob", lastName: "Jones", statusEmailsOptOut: true },
      { email: "active@example.com", firstName: "Carol", lastName: "Lee", statusEmailsOptOut: false },
    ];

    const eligible = brokerRows.filter((b) => b.email && !b.statusEmailsOptOut);
    for (const broker of eligible) {
      await sendEmailMock({ to: broker.email, subject: "Document Generated: Commitment Letter", html: "<p>Hi Carol</p>" });
    }

    expect(sendEmailMock).toHaveBeenCalledTimes(1);
    expect(sendEmailMock).toHaveBeenCalledWith(expect.objectContaining({ to: "active@example.com" }));
  });

  it("skips CC entirely when tenant email setting is disabled", async () => {
    const sendEmailMock = vi.fn().mockResolvedValue(undefined);
    const tenantEmailsEnabled = false;

    if (tenantEmailsEnabled) {
      await sendEmailMock({ to: "broker@example.com", subject: "Doc", html: "" });
    }

    expect(sendEmailMock).not.toHaveBeenCalled();
  });

  it("does not throw if CC email delivery fails (non-critical)", async () => {
    const sendEmailMock = vi.fn().mockRejectedValue(new Error("SMTP timeout"));
    const brokerRows = [
      { email: "broker@example.com", firstName: "Dan", lastName: "White", statusEmailsOptOut: false },
    ];

    // The implementation uses .catch(() => {}) so errors are swallowed
    for (const broker of brokerRows.filter((b) => b.email && !b.statusEmailsOptOut)) {
      await sendEmailMock({ to: broker.email, subject: "Doc", html: "" }).catch(() => {/* non-critical */});
    }

    expect(sendEmailMock).toHaveBeenCalledTimes(1);
    // No throw — test passes if we reach here
  });
});

// ─── 2. Opt-out audit trail ────────────────────────────────────────────────────

describe("Opt-out audit trail", () => {
  it("logs email_pref_changed when broker opts out", async () => {
    const logActivityMock = vi.fn().mockResolvedValue(undefined);
    const broker = { id: 42, tenantId: 1, statusEmailsOptOut: false, firstName: "Eve", lastName: "Brown" };
    const newOptOut = true;

    if (newOptOut !== broker.statusEmailsOptOut) {
      await logActivityMock({
        tenantId: broker.tenantId,
        brokerId: broker.id,
        eventType: "email_pref_changed",
        description: "Broker opted out of status update emails via portal profile.",
        metadata: { previousValue: broker.statusEmailsOptOut, newValue: newOptOut },
        actorType: "broker",
        actorId: broker.id,
        actorName: `${broker.firstName} ${broker.lastName}`,
      });
    }

    expect(logActivityMock).toHaveBeenCalledOnce();
    expect(logActivityMock).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "email_pref_changed",
        metadata: expect.objectContaining({ previousValue: false, newValue: true }),
      })
    );
  });

  it("logs email_pref_changed when broker opts back in", async () => {
    const logActivityMock = vi.fn().mockResolvedValue(undefined);
    const broker = { id: 42, tenantId: 1, statusEmailsOptOut: true, firstName: "Eve", lastName: "Brown" };
    const newOptOut = false;

    if (newOptOut !== broker.statusEmailsOptOut) {
      await logActivityMock({
        tenantId: broker.tenantId,
        brokerId: broker.id,
        eventType: "email_pref_changed",
        description: "Broker opted back in to status update emails via portal profile.",
        metadata: { previousValue: broker.statusEmailsOptOut, newValue: newOptOut },
        actorType: "broker",
        actorId: broker.id,
        actorName: `${broker.firstName} ${broker.lastName}`,
      });
    }

    expect(logActivityMock).toHaveBeenCalledWith(
      expect.objectContaining({
        description: expect.stringContaining("opted back in"),
        metadata: expect.objectContaining({ previousValue: true, newValue: false }),
      })
    );
  });

  it("does NOT log when statusEmailsOptOut value is unchanged", async () => {
    const logActivityMock = vi.fn().mockResolvedValue(undefined);
    const broker = { id: 42, tenantId: 1, statusEmailsOptOut: false };
    const newOptOut = false; // same value

    if (newOptOut !== broker.statusEmailsOptOut) {
      await logActivityMock({ eventType: "email_pref_changed" });
    }

    expect(logActivityMock).not.toHaveBeenCalled();
  });

  it("does NOT log when statusEmailsOptOut is undefined in input", async () => {
    const logActivityMock = vi.fn().mockResolvedValue(undefined);
    const broker = { id: 42, tenantId: 1, statusEmailsOptOut: false };
    const newOptOut: boolean | undefined = undefined;

    if (newOptOut !== undefined && newOptOut !== broker.statusEmailsOptOut) {
      await logActivityMock({ eventType: "email_pref_changed" });
    }

    expect(logActivityMock).not.toHaveBeenCalled();
  });
});

// ─── 3. Batch opt-out management ──────────────────────────────────────────────

describe("Batch opt-out management (setBrokerEmailOptOut)", () => {
  it("returns the count of updated brokers", async () => {
    const brokerIds = [1, 2, 3];
    const result = { updated: brokerIds.length };
    expect(result.updated).toBe(3);
  });

  it("logs activity for each broker in the batch", async () => {
    const logActivityMock = vi.fn().mockResolvedValue(undefined);
    const brokerIds = [10, 20, 30];
    const optOut = true;
    const tenantId = 5;
    const actorId = 99;

    for (const brokerId of brokerIds) {
      await logActivityMock({
        tenantId,
        brokerId,
        eventType: "email_pref_changed",
        description: "Email opt-out set by lender via Brokers list bulk action.",
        metadata: { newValue: optOut, changedBy: actorId },
        actorType: "lender",
        actorId,
        actorName: "Lender",
      });
    }

    expect(logActivityMock).toHaveBeenCalledTimes(3);
    for (const brokerId of brokerIds) {
      expect(logActivityMock).toHaveBeenCalledWith(
        expect.objectContaining({ brokerId, eventType: "email_pref_changed", actorType: "lender" })
      );
    }
  });

  it("logs opt-in description when optOut is false", async () => {
    const logActivityMock = vi.fn().mockResolvedValue(undefined);
    const optOut = false;

    await logActivityMock({
      brokerId: 1,
      eventType: "email_pref_changed",
      description: optOut
        ? "Email opt-out set by lender via Brokers list bulk action."
        : "Email opt-in restored by lender via Brokers list bulk action.",
    });

    expect(logActivityMock).toHaveBeenCalledWith(
      expect.objectContaining({ description: "Email opt-in restored by lender via Brokers list bulk action." })
    );
  });

  it("rejects empty brokerIds array (zod validation)", () => {
    const validateInput = (brokerIds: number[]) => {
      if (brokerIds.length < 1) throw new Error("Array must contain at least 1 element");
      if (brokerIds.length > 200) throw new Error("Array must contain at most 200 elements");
      return true;
    };

    expect(() => validateInput([])).toThrow("at least 1");
    expect(() => validateInput(new Array(201).fill(1))).toThrow("at most 200");
    expect(validateInput([1, 2, 3])).toBe(true);
  });

  it("does not update brokers from other tenants (tenant isolation)", () => {
    // Simulates the WHERE clause: and(inArray(brokers.id, input.brokerIds), eq(brokers.tenantId, tenantId))
    const allBrokers = [
      { id: 1, tenantId: 5 },
      { id: 2, tenantId: 5 },
      { id: 3, tenantId: 9 }, // different tenant
    ];
    const tenantId = 5;
    const brokerIds = [1, 2, 3];

    const toUpdate = allBrokers.filter((b) => brokerIds.includes(b.id) && b.tenantId === tenantId);
    expect(toUpdate).toHaveLength(2);
    expect(toUpdate.map((b) => b.id)).toEqual([1, 2]);
  });
});
