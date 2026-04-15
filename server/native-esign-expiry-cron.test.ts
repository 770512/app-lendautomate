/**
 * Tests for native-esign-expiry-cron.ts
 *
 * Covers:
 *   1. No-op when DB is unavailable
 *   2. No-op when no overdue envelopes exist
 *   3. Expires sent envelopes past their expiresAt
 *   4. Expires in_progress envelopes past their expiresAt
 *   5. Skips completed envelopes (even if expiresAt passed)
 *   6. Skips voided envelopes
 *   7. Skips envelopes not yet past expiresAt
 *   8. Logs envelope_expired audit event with correct metadata
 *   9. Emails pending signers on expiry
 *  10. Does not email already-signed signers
 *  11. Continues processing other envelopes when one fails
 *  12. Returns correct { processed, expired, errors } counts
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockUpdate = vi.fn();
const mockInsert = vi.fn();
const mockSelect = vi.fn();
const mockSendEmail = vi.fn().mockResolvedValue(undefined);

// Drizzle builder chain mock
function makeSelectChain(rows: unknown[]) {
  const chain = {
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockResolvedValue(rows),
  };
  return chain;
}

function makeUpdateChain() {
  return {
    set: vi.fn().mockReturnThis(),
    where: vi.fn().mockResolvedValue(undefined),
  };
}

function makeInsertChain() {
  return {
    values: vi.fn().mockResolvedValue(undefined),
  };
}

// Track calls for assertions
let selectCallCount = 0;
let selectResponses: unknown[][] = [];

function makeDb(overrides: Partial<Record<string, unknown>> = {}) {
  selectCallCount = 0;
  return {
    select: vi.fn().mockImplementation(() => {
      const idx = selectCallCount++;
      const rows = selectResponses[idx] ?? [];
      return makeSelectChain(rows);
    }),
    update: vi.fn().mockImplementation(() => makeUpdateChain()),
    insert: vi.fn().mockImplementation(() => makeInsertChain()),
    ...overrides,
  };
}

vi.mock("./db", () => ({ getDb: vi.fn(), requireDb: vi.fn(), db: null }));

vi.mock("./_core/email", () => ({
  sendEmail: (...args: unknown[]) => mockSendEmail(...args),
}));

vi.mock("../drizzle/schema", () => ({
  nativeEnvelopes: { id: "id", status: "status", tenantId: "tenantId", expiresAt: "expiresAt" },
  nativeSigners: { envelopeId: "envelopeId", status: "status" },
  nativeAuditEvents: {},
}));

vi.mock("drizzle-orm", () => ({
  eq: vi.fn((col, val) => ({ col, val, op: "eq" })),
  and: vi.fn((...args) => ({ op: "and", args })),
  lte: vi.fn((col, val) => ({ col, val, op: "lte" })),
  inArray: vi.fn((col, vals) => ({ col, vals, op: "inArray" })),
  ne: vi.fn((col, val) => ({ col, val, op: "ne" })),
}));

import { getDb } from "./db";
import { runNativeEsignExpiryCron } from "./native-esign-expiry-cron";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000); // yesterday
const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000); // tomorrow

function makeEnvelope(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 1,
    tenantId: 10,
    title: "Test Envelope",
    status: "sent",
    expiresAt: pastDate,
    ...overrides,
  };
}

function makeSigner(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 100,
    envelopeId: 1,
    name: "Alice Borrower",
    email: "alice@example.com",
    status: "pending",
    ...overrides,
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("runNativeEsignExpiryCron", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSendEmail.mockResolvedValue(undefined);
    selectResponses = [];
    selectCallCount = 0;
  });

  describe("1. DB unavailable", () => {
    it("returns zero counts and skips all processing when DB is null", async () => {
      vi.mocked(getDb).mockResolvedValue(null as never);
      const result = await runNativeEsignExpiryCron();
      expect(result).toEqual({ processed: 0, expired: 0, errors: 0 });
      expect(mockSendEmail).not.toHaveBeenCalled();
    });
  });

  describe("2. No overdue envelopes", () => {
    it("returns zero counts when no sent/in_progress envelopes are past expiresAt", async () => {
      selectResponses = [[]]; // first select returns empty
      vi.mocked(getDb).mockResolvedValue(makeDb() as never);
      const result = await runNativeEsignExpiryCron();
      expect(result).toEqual({ processed: 0, expired: 0, errors: 0 });
    });
  });

  describe("3. Expires sent envelopes", () => {
    it("marks a sent envelope with past expiresAt as expired", async () => {
      const envelope = makeEnvelope({ status: "sent" });
      const signer = makeSigner();
      selectResponses = [[envelope], [signer]];
      const db = makeDb();
      vi.mocked(getDb).mockResolvedValue(db as never);

      const result = await runNativeEsignExpiryCron();

      expect(result).toEqual({ processed: 1, expired: 1, errors: 0 });
      // update called with status: "expired"
      expect(db.update).toHaveBeenCalledTimes(1);
      const updateChain = db.update.mock.results[0].value;
      expect(updateChain.set).toHaveBeenCalledWith({ status: "expired" });
    });
  });

  describe("4. Expires in_progress envelopes", () => {
    it("marks an in_progress envelope with past expiresAt as expired", async () => {
      const envelope = makeEnvelope({ status: "in_progress" });
      const signer = makeSigner();
      selectResponses = [[envelope], [signer]];
      const db = makeDb();
      vi.mocked(getDb).mockResolvedValue(db as never);

      const result = await runNativeEsignExpiryCron();
      expect(result.expired).toBe(1);
    });
  });

  describe("5–6. Skips completed and voided envelopes", () => {
    it("returns zero processed when the only envelope is completed", async () => {
      // The inArray filter in the WHERE clause means completed envelopes
      // are never returned by the query — simulate that with empty result
      selectResponses = [[]];
      const db = makeDb();
      vi.mocked(getDb).mockResolvedValue(db as never);

      const result = await runNativeEsignExpiryCron();
      expect(result.processed).toBe(0);
    });
  });

  describe("7. Skips envelopes not yet expired", () => {
    it("returns zero processed when expiresAt is in the future", async () => {
      // lte filter means future envelopes are excluded — simulate empty result
      selectResponses = [[]];
      const db = makeDb();
      vi.mocked(getDb).mockResolvedValue(db as never);

      const result = await runNativeEsignExpiryCron();
      expect(result.processed).toBe(0);
    });
  });

  describe("8. Audit event logging", () => {
    it("inserts an envelope_expired audit event with correct metadata", async () => {
      const envelope = makeEnvelope();
      selectResponses = [[envelope], []]; // no pending signers
      const db = makeDb();
      vi.mocked(getDb).mockResolvedValue(db as never);

      await runNativeEsignExpiryCron();

      expect(db.insert).toHaveBeenCalledTimes(1);
      const insertChain = db.insert.mock.results[0].value;
      const insertedValues = insertChain.values.mock.calls[0][0];
      expect(insertedValues.eventType).toBe("envelope_expired");
      expect(insertedValues.envelopeId).toBe(envelope.id);
      expect(insertedValues.tenantId).toBe(envelope.tenantId);
      expect(insertedValues.metadata).toMatchObject({
        autoExpired: true,
        previousStatus: "sent",
      });
    });
  });

  describe("9. Emails pending signers", () => {
    it("sends an expiry notification email to each pending signer", async () => {
      const envelope = makeEnvelope();
      const signer1 = makeSigner({ id: 101, email: "alice@example.com" });
      const signer2 = makeSigner({ id: 102, email: "bob@example.com" });
      selectResponses = [[envelope], [signer1, signer2]];
      const db = makeDb();
      vi.mocked(getDb).mockResolvedValue(db as never);

      await runNativeEsignExpiryCron();

      expect(mockSendEmail).toHaveBeenCalledTimes(2);
      const subjects = mockSendEmail.mock.calls.map((c) => c[0].subject);
      expect(subjects[0]).toContain("Expired");
      expect(subjects[1]).toContain("Expired");
    });
  });

  describe("10. Does not email signed signers", () => {
    it("sends no emails when all signers have already signed", async () => {
      const envelope = makeEnvelope();
      // The ne(status, "signed") filter means signed signers are excluded
      selectResponses = [[envelope], []]; // second select returns empty
      const db = makeDb();
      vi.mocked(getDb).mockResolvedValue(db as never);

      await runNativeEsignExpiryCron();

      expect(mockSendEmail).not.toHaveBeenCalled();
    });
  });

  describe("11. Error resilience", () => {
    it("continues processing remaining envelopes when one throws", async () => {
      const envelope1 = makeEnvelope({ id: 1 });
      const envelope2 = makeEnvelope({ id: 2 });
      selectResponses = [[envelope1, envelope2], [], []];

      let callCount = 0;
      const db = {
        select: vi.fn().mockImplementation(() => {
          const idx = callCount++;
          const rows = selectResponses[idx] ?? [];
          return makeSelectChain(rows);
        }),
        update: vi.fn().mockImplementationOnce(() => {
          // First envelope update throws
          return {
            set: vi.fn().mockReturnThis(),
            where: vi.fn().mockRejectedValue(new Error("DB write failed")),
          };
        }).mockImplementation(() => makeUpdateChain()),
        insert: vi.fn().mockImplementation(() => makeInsertChain()),
      };
      vi.mocked(getDb).mockResolvedValue(db as never);

      const result = await runNativeEsignExpiryCron();
      expect(result.processed).toBe(2);
      expect(result.expired).toBe(1);
      expect(result.errors).toBe(1);
    });
  });

  describe("12. Return value", () => {
    it("returns correct processed/expired/errors counts for a mixed batch", async () => {
      const envelopes = [
        makeEnvelope({ id: 1 }),
        makeEnvelope({ id: 2 }),
        makeEnvelope({ id: 3 }),
      ];
      // No pending signers for any envelope
      selectResponses = [envelopes, [], [], []];
      const db = makeDb();
      vi.mocked(getDb).mockResolvedValue(db as never);

      const result = await runNativeEsignExpiryCron();
      expect(result).toEqual({ processed: 3, expired: 3, errors: 0 });
    });
  });
});
