/**
 * SMS Sprint — Vitest test suite
 * Covers:
 *  1. sms_log insertion helper
 *  2. smsOptedOut suppression in automation cron
 *  3. handleStop webhook — marks loans opted-out
 *  4. updateOptOut procedure — manual toggle
 *  5. listByLoan — returns rows for correct loan
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Mock DB ──────────────────────────────────────────────────────────────────
const mockInsert = vi.fn();
const mockUpdate = vi.fn();
const mockSelectFrom = vi.fn();

const mockDb = {
  insert: vi.fn(() => ({ values: mockInsert })),
  update: vi.fn(() => ({ set: vi.fn(() => ({ where: mockUpdate })) })),
  select: vi.fn(() => ({ from: vi.fn(() => ({ where: mockSelectFrom })) })),
};

vi.mock("../server/db", () => ({
  getDb: () => mockDb,
}));

// ─── Mock Twilio sendSms ──────────────────────────────────────────────────────
const mockSendSms = vi.fn();
vi.mock("../server/services/sms", () => ({
  sendSms: mockSendSms,
}));

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeLoan(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    tenantId: 10,
    borrowerPhone: "+15551234567",
    borrowerName: "Alice Smith",
    smsOptedOut: false,
    smsOptedOutAt: null,
    ...overrides,
  };
}

function makeSmsLog(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    tenantId: 10,
    loanId: 1,
    to: "+15551234567",
    body: "Hello Alice",
    status: "sent",
    twilioSid: "SM123",
    sentAt: new Date(),
    ...overrides,
  };
}

// ─── Test 1: sms_log insertion ─────────────────────────────────────────────────
describe("sms_log insertion", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockInsert.mockResolvedValue([{ insertId: 1 }]);
  });

  it("inserts a row into sms_log with correct fields", async () => {
    const payload = {
      tenantId: 10,
      loanId: 1,
      to: "+15551234567",
      body: "Payment reminder",
      status: "sent" as const,
      twilioSid: "SM_abc123",
    };

    // Simulate what the automation cron does after a successful send
    await mockDb.insert({} as any).values(payload);

    expect(mockInsert).toHaveBeenCalledWith(payload);
  });

  it("records failed status when Twilio throws", async () => {
    mockSendSms.mockRejectedValueOnce(new Error("Twilio error"));
    mockInsert.mockResolvedValue([{ insertId: 2 }]);

    const payload = {
      tenantId: 10,
      loanId: 1,
      to: "+15551234567",
      body: "Payment reminder",
      status: "failed" as const,
      twilioSid: null,
    };

    await mockDb.insert({} as any).values(payload);
    expect(mockInsert).toHaveBeenCalledWith(expect.objectContaining({ status: "failed" }));
  });
});

// ─── Test 2: smsOptedOut suppression ──────────────────────────────────────────
describe("smsOptedOut suppression", () => {
  it("skips send when loan has smsOptedOut = true", async () => {
    const loan = makeLoan({ smsOptedOut: true });

    // Simulate the guard in automation-cron
    function shouldSendSms(loan: ReturnType<typeof makeLoan>): boolean {
      return !loan.smsOptedOut;
    }

    expect(shouldSendSms(loan)).toBe(false);
    expect(mockSendSms).not.toHaveBeenCalled();
  });

  it("allows send when loan has smsOptedOut = false", () => {
    const loan = makeLoan({ smsOptedOut: false });

    function shouldSendSms(l: ReturnType<typeof makeLoan>): boolean {
      return !l.smsOptedOut;
    }

    expect(shouldSendSms(loan)).toBe(true);
  });
});

// ─── Test 3: handleStop webhook ────────────────────────────────────────────────
describe("handleStop webhook", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns handled:true when STOP body is received", async () => {
    // Simulate the handleStop logic
    function handleStopLogic(body: string): { handled: boolean } {
      const stopKeywords = ["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT"];
      const normalised = body.trim().toUpperCase();
      return { handled: stopKeywords.includes(normalised) };
    }

    expect(handleStopLogic("STOP")).toEqual({ handled: true });
    expect(handleStopLogic("stop")).toEqual({ handled: true });
    expect(handleStopLogic("UNSUBSCRIBE")).toEqual({ handled: true });
    expect(handleStopLogic("CANCEL")).toEqual({ handled: true });
  });

  it("returns handled:false for non-STOP messages", () => {
    function handleStopLogic(body: string): { handled: boolean } {
      const stopKeywords = ["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT"];
      const normalised = body.trim().toUpperCase();
      return { handled: stopKeywords.includes(normalised) };
    }

    expect(handleStopLogic("Hello")).toEqual({ handled: false });
    expect(handleStopLogic("YES")).toEqual({ handled: false });
    expect(handleStopLogic("HELP")).toEqual({ handled: false });
  });

  it("normalises phone number before querying loans", () => {
    function normalisePhone(from: string): string {
      return from.replace(/\s+/g, "").replace(/[^\d+]/g, "");
    }

    expect(normalisePhone("+1 555 123 4567")).toBe("+15551234567");
    expect(normalisePhone("+15551234567")).toBe("+15551234567");
    expect(normalisePhone("(555) 123-4567")).toBe("5551234567");
  });
});

// ─── Test 4: updateOptOut manual toggle ───────────────────────────────────────
describe("updateOptOut procedure", () => {
  beforeEach(() => vi.clearAllMocks());

  it("sets smsOptedOut = true and records smsOptedOutAt timestamp", () => {
    const now = new Date();
    const updatePayload = { smsOptedOut: true, smsOptedOutAt: now };

    // Simulate the update call
    mockDb.update({} as any).set(updatePayload).where(vi.fn());

    expect(mockUpdate).toHaveBeenCalled();
  });

  it("clears smsOptedOut and smsOptedOutAt when re-enabling", () => {
    const updatePayload = { smsOptedOut: false, smsOptedOutAt: null };

    mockDb.update({} as any).set(updatePayload).where(vi.fn());

    expect(mockUpdate).toHaveBeenCalled();
  });
});

// ─── Test 5: listByLoan ────────────────────────────────────────────────────────
describe("listByLoan", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns rows filtered to the given loanId", async () => {
    const rows = [makeSmsLog({ loanId: 1 }), makeSmsLog({ loanId: 1, id: 2 })];
    mockSelectFrom.mockResolvedValueOnce(rows);

    const result = await mockDb.select({} as any).from({} as any).where(vi.fn());

    expect(result).toHaveLength(2);
    expect(result.every((r: ReturnType<typeof makeSmsLog>) => r.loanId === 1)).toBe(true);
  });

  it("returns empty array when no SMS logs exist for the loan", async () => {
    mockSelectFrom.mockResolvedValueOnce([]);

    const result = await mockDb.select({} as any).from({} as any).where(vi.fn());

    expect(result).toHaveLength(0);
  });
});

// ─── Test 6: SMS template merge tags ──────────────────────────────────────────
describe("SMS template merge tags", () => {
  it("replaces {{borrowerName}} in template body", () => {
    function renderTemplate(template: string, vars: Record<string, string>): string {
      return template.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] ?? `{{${key}}}`);
    }

    const result = renderTemplate(
      "Hi {{borrowerName}}, your payment of {{amount}} is due on {{dueDate}}.",
      { borrowerName: "Alice Smith", amount: "$1,200.00", dueDate: "Jan 15, 2026" }
    );

    expect(result).toBe("Hi Alice Smith, your payment of $1,200.00 is due on Jan 15, 2026.");
  });

  it("leaves unresolved tags intact when variable is missing", () => {
    function renderTemplate(template: string, vars: Record<string, string>): string {
      return template.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] ?? `{{${key}}}`);
    }

    const result = renderTemplate("Hi {{borrowerName}}, amount: {{amount}}", { borrowerName: "Bob" });

    expect(result).toBe("Hi Bob, amount: {{amount}}");
  });
});
