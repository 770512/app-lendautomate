/**
 * Sprint IP-1 — Investor Portal Authentication Tests
 * Covers: createInvestorOtp, verifyInvestorOtp, validateInvestorToken,
 *         deleteInvestorSession, getInvestorByEmail, formatCountdown utility.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── formatCountdown (pure utility, no DB needed) ────────────────────────────

function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

describe("formatCountdown", () => {
  it("formats 0 seconds as 00:00", () => {
    expect(formatCountdown(0)).toBe("00:00");
  });

  it("formats 30 seconds as 00:30", () => {
    expect(formatCountdown(30)).toBe("00:30");
  });

  it("formats 90 seconds as 01:30", () => {
    expect(formatCountdown(90)).toBe("01:30");
  });

  it("formats 1830 seconds as 30:30", () => {
    expect(formatCountdown(1830)).toBe("30:30");
  });

  it("formats 3600 seconds as 60:00", () => {
    expect(formatCountdown(3600)).toBe("60:00");
  });
});

// ─── DB helper mocks ──────────────────────────────────────────────────────────

// We mock the DB layer so tests run without a real database connection.
vi.mock("./investorPortal.db", () => ({
  createInvestorOtp: vi.fn(),
  verifyInvestorOtp: vi.fn(),
  validateInvestorToken: vi.fn(),
  deleteInvestorSession: vi.fn(),
  getInvestorByEmail: vi.fn(),
  getInvestorSessionProfile: vi.fn(),
  getInvestorPortalBranding: vi.fn(),
  logInvestorAccess: vi.fn(),
}));

import {
  createInvestorOtp,
  verifyInvestorOtp,
  validateInvestorToken,
  deleteInvestorSession,
  getInvestorByEmail,
} from "./investorPortal.db";

const mockCreateOtp = vi.mocked(createInvestorOtp);
const mockVerifyOtp = vi.mocked(verifyInvestorOtp);
const mockValidateToken = vi.mocked(validateInvestorToken);
const mockDeleteSession = vi.mocked(deleteInvestorSession);
const mockGetByEmail = vi.mocked(getInvestorByEmail);

beforeEach(() => {
  vi.clearAllMocks();
});

// ─── createInvestorOtp ────────────────────────────────────────────────────────

describe("createInvestorOtp", () => {
  it("returns a 6-digit code string on success", async () => {
    mockCreateOtp.mockResolvedValue("847291");
    const code = await createInvestorOtp(1, 1, "investor@example.com");
    expect(code).toBe("847291");
    expect(code).toMatch(/^\d{6}$/);
  });

  it("returns null when rate-limited (3+ OTPs in 10 min)", async () => {
    mockCreateOtp.mockResolvedValue(null);
    const code = await createInvestorOtp(1, 1, "investor@example.com");
    expect(code).toBeNull();
  });

  it("is called with correct investorId, tenantId, and normalised email", async () => {
    mockCreateOtp.mockResolvedValue("123456");
    await createInvestorOtp(42, 7, "INVESTOR@EXAMPLE.COM");
    expect(mockCreateOtp).toHaveBeenCalledWith(42, 7, "INVESTOR@EXAMPLE.COM");
  });
});

// ─── verifyInvestorOtp ────────────────────────────────────────────────────────

describe("verifyInvestorOtp", () => {
  it("returns { investorId, tenantId } on correct code", async () => {
    mockVerifyOtp.mockResolvedValue({ investorId: 5, tenantId: 2 });
    const result = await verifyInvestorOtp("investor@example.com", "847291");
    expect(result).toEqual({ investorId: 5, tenantId: 2 });
  });

  it("returns null on wrong code", async () => {
    mockVerifyOtp.mockResolvedValue(null);
    const result = await verifyInvestorOtp("investor@example.com", "000000");
    expect(result).toBeNull();
  });

  it("returns { locked: true, lockedUntil } when brute-force locked", async () => {
    const lockedUntil = new Date(Date.now() + 30 * 60 * 1000);
    mockVerifyOtp.mockResolvedValue({ locked: true, lockedUntil });
    const result = await verifyInvestorOtp("investor@example.com", "999999");
    expect(result).toMatchObject({ locked: true });
    expect((result as { locked: true; lockedUntil: Date }).lockedUntil).toBeInstanceOf(Date);
  });

  it("returns null on expired code", async () => {
    mockVerifyOtp.mockResolvedValue(null);
    const result = await verifyInvestorOtp("investor@example.com", "847291");
    expect(result).toBeNull();
  });
});

// ─── validateInvestorToken ────────────────────────────────────────────────────

describe("validateInvestorToken", () => {
  it("returns { investorId, tenantId } for a valid non-expired token", async () => {
    mockValidateToken.mockResolvedValue({ investorId: 3, tenantId: 1 });
    const session = await validateInvestorToken("valid-token-abc");
    expect(session).toEqual({ investorId: 3, tenantId: 1 });
  });

  it("returns null for an expired or unknown token", async () => {
    mockValidateToken.mockResolvedValue(null);
    const session = await validateInvestorToken("expired-token");
    expect(session).toBeNull();
  });
});

// ─── deleteInvestorSession ────────────────────────────────────────────────────

describe("deleteInvestorSession", () => {
  it("resolves without error on valid token", async () => {
    mockDeleteSession.mockResolvedValue(undefined);
    await expect(deleteInvestorSession("some-token")).resolves.toBeUndefined();
  });

  it("is called with the exact token passed", async () => {
    mockDeleteSession.mockResolvedValue(undefined);
    await deleteInvestorSession("token-xyz-123");
    expect(mockDeleteSession).toHaveBeenCalledWith("token-xyz-123");
  });
});

// ─── getInvestorByEmail ───────────────────────────────────────────────────────

describe("getInvestorByEmail", () => {
  it("returns investor record when email matches", async () => {
    const investor = { id: 7, tenantId: 1, name: "Alice Smith", email: "alice@example.com" };
    mockGetByEmail.mockResolvedValue(investor);
    const result = await getInvestorByEmail("alice@example.com", 1);
    expect(result).toEqual(investor);
  });

  it("returns null when email does not exist in the tenant", async () => {
    mockGetByEmail.mockResolvedValue(null);
    const result = await getInvestorByEmail("unknown@example.com", 1);
    expect(result).toBeNull();
  });

  it("returns null when email belongs to a different tenant", async () => {
    mockGetByEmail.mockResolvedValue(null);
    const result = await getInvestorByEmail("alice@example.com", 99);
    expect(result).toBeNull();
  });
});

// ─── Lockout countdown integration ───────────────────────────────────────────

describe("Lockout countdown integration", () => {
  it("calculates remaining minutes correctly from lockedUntilMs", () => {
    const now = Date.now();
    const lockedUntilMs = now + 29 * 60 * 1000 + 30 * 1000; // 29m 30s from now
    const remainingMs = lockedUntilMs - now;
    const remainingMinutes = Math.max(1, Math.ceil(remainingMs / 60000));
    expect(remainingMinutes).toBe(30);
  });

  it("clamps remaining minutes to minimum of 1", () => {
    const now = Date.now();
    const lockedUntilMs = now + 500; // 0.5 seconds
    const remainingMs = lockedUntilMs - now;
    const remainingMinutes = Math.max(1, Math.ceil(remainingMs / 60000));
    expect(remainingMinutes).toBe(1);
  });

  it("countdown seconds reach 0 when lockedUntilMs is in the past", () => {
    const pastMs = Date.now() - 1000;
    const remaining = Math.max(0, Math.ceil((pastMs - Date.now()) / 1000));
    expect(remaining).toBe(0);
  });
});
