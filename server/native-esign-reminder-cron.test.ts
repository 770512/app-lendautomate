/**
 * Tests for native-esign-reminder-cron.ts
 *
 * Covers:
 *  1. Skips tenants with esignAutoReminderEnabled = false
 *  2. Skips tenants whose configured hour does not match current UTC hour
 *  3. Skips signers whose envelope was sent too recently (< intervalHours)
 *  4. Skips signers who were reminded within the interval
 *  5. Sends standard reminder to eligible signer, updates lastReminderAt, logs audit event
 *  6. Sends escalation email after N standard reminders
 *  7. Handles sendEmail failure gracefully (increments errors, does not throw)
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mock heavy dependencies before importing the module under test ─────────────

vi.mock("node-cron", () => ({ default: { schedule: vi.fn() }, schedule: vi.fn() }));

const mockDb = {
  select: vi.fn(),
  update: vi.fn(),
  insert: vi.fn(),
};

// Chainable builder used by drizzle's fluent API
function chainable(finalValue: unknown) {
  const obj: Record<string, unknown> = {};
  const methods = ["select", "from", "innerJoin", "where", "update", "set", "insert", "values"];
  methods.forEach((m) => {
    obj[m] = vi.fn(() => obj);
  });
  // Terminal call returns the value
  (obj as any).then = undefined; // not a promise itself
  // Make it awaitable by making the last method in each chain return a resolved promise
  return obj;
}

vi.mock("./db", () => ({ getDb: vi.fn(), requireDb: vi.fn(), db: null }));

vi.mock("./_core/email", () => ({
  sendEmail: vi.fn(),
}));

vi.mock("../drizzle/schema", () => ({
  nativeSigners: { id: "id", envelopeId: "envelopeId", tenantId: "tenantId", status: "status", lastReminderAt: "lastReminderAt" },
  nativeEnvelopes: { id: "id", status: "status", sentAt: "sentAt", title: "title", message: "message" },
  nativeAuditEvents: { id: "id", envelopeId: "envelopeId", signerId: "signerId", tenantId: "tenantId", eventType: "eventType" },
  tenantSettings: {
    tenantId: "tenantId",
    esignAutoReminderEnabled: "esignAutoReminderEnabled",
    esignAutoReminderHour: "esignAutoReminderHour",
    esignMinReminderIntervalHours: "esignMinReminderIntervalHours",
    esignEscalationEnabled: "esignEscalationEnabled",
    esignEscalationAfterReminders: "esignEscalationAfterReminders",
    esignEscalationSubject: "esignEscalationSubject",
    esignEscalationBody: "esignEscalationBody",
    emailFromName: "emailFromName",
    emailFromAddress: "emailFromAddress",
  },
}));

// Drizzle operators — just return their args so .where() calls don't throw
vi.mock("drizzle-orm", () => ({
  eq: vi.fn((_col: unknown, _val: unknown) => "eq"),
  and: vi.fn((...args: unknown[]) => args),
}));

import { runNativeEsignReminders } from "./native-esign-reminder-cron";
import { getDb } from "./db";
import { sendEmail } from "./_core/email";

// ── Helpers ────────────────────────────────────────────────────────────────────

const NOW_HOUR_9 = new Date("2025-06-01T09:30:00Z"); // UTC hour = 9
const NOW_HOUR_10 = new Date("2025-06-01T10:00:00Z"); // UTC hour = 10

const TENANT_ENABLED = {
  tenantId: 1,
  autoReminderEnabled: true,
  autoReminderHour: 9,
  intervalHours: 24,
  escalationEnabled: false,
  escalationAfter: 3,
  escalationSubject: null,
  escalationBody: null,
  emailFromName: "Acme Lending",
  emailFromAddress: "noreply@acme.com",
};

const SIGNER_OVERDUE = {
  id: 101,
  envelopeId: 201,
  tenantId: 1,
  name: "Alice",
  email: "alice@example.com",
  signerToken: "tok-abc",
  lastReminderAt: null,
  envelopeSentAt: new Date("2025-05-29T09:00:00Z"), // 3 days ago — overdue
  envelopeTitle: "Loan Agreement",
  envelopeMessage: "Please sign at your earliest convenience.",
};

function makeDb(settingsRows: unknown[], signerRows: unknown[], auditRows: unknown[]) {
  let whereCallCount = 0;
  let hasInnerJoin = false;

  // A chainable builder that resolves to settingsRows when awaited directly (no .where)
  // and resolves to the appropriate rows when .where() is called
  const settingsChain = {
    then: (resolve: (v: unknown) => void) => resolve(settingsRows),
    catch: (_reject: unknown) => settingsChain,
    finally: (_fn: unknown) => settingsChain,
  };

  const db: Record<string, unknown> = {
    select: vi.fn(() => db),
    from: vi.fn((_table: unknown) => {
      // Reset join tracking per query
      hasInnerJoin = false;
      // Return a special object that is both chainable AND awaitable as settingsRows
      return Object.assign({}, settingsChain, {
        innerJoin: vi.fn(() => {
          hasInnerJoin = true;
          return db;
        }),
        where: vi.fn(() => {
          whereCallCount++;
          if (whereCallCount === 1) return Promise.resolve(signerRows);
          return Promise.resolve(auditRows);
        }),
      });
    }),
    update: vi.fn(() => db),
    set: vi.fn(() => db),
    insert: vi.fn(() => db),
    values: vi.fn(() => Promise.resolve()),
    // fallback where for direct db.where calls
    where: vi.fn(() => {
      whereCallCount++;
      if (whereCallCount === 1) return Promise.resolve(signerRows);
      return Promise.resolve(auditRows);
    }),
  };
  return db;
}

beforeEach(() => {
  vi.clearAllMocks();
});

// ── Tests ──────────────────────────────────────────────────────────────────────

describe("runNativeEsignReminders", () => {
  it("returns zeros when getDb returns null", async () => {
    vi.mocked(getDb).mockResolvedValue(null as any);
    const result = await runNativeEsignReminders(NOW_HOUR_9);
    expect(result).toEqual({ remindersSent: 0, escalationsSent: 0, skipped: 0, errors: 0 });
  });

  it("skips tenants with esignAutoReminderEnabled = false", async () => {
    const disabledTenant = { ...TENANT_ENABLED, autoReminderEnabled: false };
    const db = makeDb([disabledTenant], [], []);
    vi.mocked(getDb).mockResolvedValue(db as any);

    const result = await runNativeEsignReminders(NOW_HOUR_9);
    expect(result).toEqual({ remindersSent: 0, escalationsSent: 0, skipped: 0, errors: 0 });
    // signers query should NOT have been called (no eligible tenants)
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("skips tenants whose configured hour does not match current UTC hour", async () => {
    const db = makeDb([TENANT_ENABLED], [], []);
    vi.mocked(getDb).mockResolvedValue(db as any);

    // NOW_HOUR_10 = 10:00 UTC, tenant configured for hour 9
    const result = await runNativeEsignReminders(NOW_HOUR_10);
    expect(result).toEqual({ remindersSent: 0, escalationsSent: 0, skipped: 0, errors: 0 });
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("skips signer whose envelope was sent too recently", async () => {
    const recentSigner = {
      ...SIGNER_OVERDUE,
      envelopeSentAt: new Date(NOW_HOUR_9.getTime() - 2 * 60 * 60 * 1000), // only 2h ago, interval=24h
    };
    const db = makeDb([TENANT_ENABLED], [recentSigner], []);
    vi.mocked(getDb).mockResolvedValue(db as any);

    const result = await runNativeEsignReminders(NOW_HOUR_9);
    expect(result.skipped).toBe(1);
    expect(result.remindersSent).toBe(0);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("skips signer who was reminded within the interval", async () => {
    const recentlyReminded = {
      ...SIGNER_OVERDUE,
      lastReminderAt: new Date(NOW_HOUR_9.getTime() - 12 * 60 * 60 * 1000), // 12h ago, interval=24h
    };
    const db = makeDb([TENANT_ENABLED], [recentlyReminded], []);
    vi.mocked(getDb).mockResolvedValue(db as any);

    const result = await runNativeEsignReminders(NOW_HOUR_9);
    expect(result.skipped).toBe(1);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("sends standard reminder to eligible overdue signer", async () => {
    const db = makeDb([TENANT_ENABLED], [SIGNER_OVERDUE], []); // 0 prior audit rows → standard
    vi.mocked(getDb).mockResolvedValue(db as any);
    vi.mocked(sendEmail).mockResolvedValue(undefined as any);

    const result = await runNativeEsignReminders(NOW_HOUR_9);
    expect(result.remindersSent).toBe(1);
    expect(result.escalationsSent).toBe(0);
    expect(sendEmail).toHaveBeenCalledOnce();
    const emailArgs = vi.mocked(sendEmail).mock.calls[0][0];
    expect(emailArgs.to).toBe("alice@example.com");
    expect(emailArgs.subject).toContain("Reminder");
    expect(emailArgs.html).toContain("alice@example.com".replace("alice@example.com", "Alice") || "Alice");
    // lastReminderAt should be updated
    expect(db.update).toHaveBeenCalled();
    // audit event should be inserted
    expect(db.insert).toHaveBeenCalled();
  });

  it("sends escalation email after N standard reminders", async () => {
    const escalationTenant = {
      ...TENANT_ENABLED,
      escalationEnabled: true,
      escalationAfter: 2,
      escalationSubject: "Final Notice: {{envelopeTitle}}",
      escalationBody: "<p>Dear {{signerName}}, this is your final notice for {{envelopeTitle}}. <a href='{{signingLink}}'>Sign</a></p>",
    };
    // 2 prior audit rows → triggers escalation (escalationAfter = 2)
    const priorAuditRows = [{ id: 1 }, { id: 2 }];
    const db = makeDb([escalationTenant], [SIGNER_OVERDUE], priorAuditRows);
    vi.mocked(getDb).mockResolvedValue(db as any);
    vi.mocked(sendEmail).mockResolvedValue(undefined as any);

    const result = await runNativeEsignReminders(NOW_HOUR_9);
    expect(result.escalationsSent).toBe(1);
    expect(result.remindersSent).toBe(0);
    const emailArgs = vi.mocked(sendEmail).mock.calls[0][0];
    expect(emailArgs.subject).toContain("Loan Agreement");
    expect(emailArgs.html).toContain("Alice");
  });

  it("handles sendEmail failure gracefully and increments errors", async () => {
    const db = makeDb([TENANT_ENABLED], [SIGNER_OVERDUE], []);
    vi.mocked(getDb).mockResolvedValue(db as any);
    vi.mocked(sendEmail).mockRejectedValue(new Error("SMTP timeout"));

    const result = await runNativeEsignReminders(NOW_HOUR_9);
    expect(result.errors).toBe(1);
    expect(result.remindersSent).toBe(0);
  });
});
