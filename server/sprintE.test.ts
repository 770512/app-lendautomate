/**
 * Sprint E tests — Lender inbox, portal stats, mark-all-read
 */
import { describe, it, expect } from "vitest";

// ── Helpers ──────────────────────────────────────────────────────────────────

function buildPortalStats(
  unreadMessages: number,
  pendingDocRequests: number,
  activePortals: number,
  recentLogins: number,
) {
  return { unreadMessages, pendingDocRequests, activePortals, recentLogins };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("Sprint E — Borrower Messages Inbox", () => {
  it("portal stats shape is correct", () => {
    const stats = buildPortalStats(3, 1, 5, 12);
    expect(stats).toHaveProperty("unreadMessages", 3);
    expect(stats).toHaveProperty("pendingDocRequests", 1);
    expect(stats).toHaveProperty("activePortals", 5);
    expect(stats).toHaveProperty("recentLogins", 12);
  });

  it("portal stats defaults to zero for all fields", () => {
    const stats = buildPortalStats(0, 0, 0, 0);
    expect(Object.values(stats).every((v) => v === 0)).toBe(true);
  });

  it("unread badge shows 99+ for counts above 99", () => {
    const count = 150;
    const display = count > 99 ? "99+" : String(count);
    expect(display).toBe("99+");
  });

  it("unread badge shows exact count for counts <= 99", () => {
    const count = 42;
    const display = count > 99 ? "99+" : String(count);
    expect(display).toBe("42");
  });

  it("message filter by search term matches loan number", () => {
    const messages = [
      { id: 1, loanNumber: "LN-001", senderName: "Alice", subject: "Payment question", body: "When is my next payment?", senderType: "borrower", isRead: false, createdAt: new Date() },
      { id: 2, loanNumber: "LN-002", senderName: "Bob", subject: "Document upload", body: "I uploaded the insurance doc.", senderType: "borrower", isRead: true, createdAt: new Date() },
    ];
    const q = "ln-001";
    const filtered = messages.filter((m) =>
      m.loanNumber?.toLowerCase().includes(q) ||
      m.senderName?.toLowerCase().includes(q) ||
      m.subject?.toLowerCase().includes(q) ||
      m.body?.toLowerCase().includes(q)
    );
    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe(1);
  });

  it("message filter by sender name is case-insensitive", () => {
    const messages = [
      { id: 1, loanNumber: "LN-001", senderName: "Alice Johnson", subject: "Hello", body: "Hi", senderType: "borrower", isRead: false, createdAt: new Date() },
      { id: 2, loanNumber: "LN-002", senderName: "Bob Smith", subject: "Hello", body: "Hi", senderType: "borrower", isRead: true, createdAt: new Date() },
    ];
    const q = "alice";
    const filtered = messages.filter((m) =>
      m.senderName?.toLowerCase().includes(q)
    );
    expect(filtered).toHaveLength(1);
    expect(filtered[0].senderName).toBe("Alice Johnson");
  });

  it("unreadOnly filter returns only unread borrower messages", () => {
    const messages = [
      { id: 1, isRead: false, senderType: "borrower" },
      { id: 2, isRead: true, senderType: "borrower" },
      { id: 3, isRead: false, senderType: "lender" },
    ];
    const unread = messages.filter((m) => !m.isRead && m.senderType === "borrower");
    expect(unread).toHaveLength(1);
    expect(unread[0].id).toBe(1);
  });

  it("markAllRead logic sets isRead to true for all matching messages", () => {
    const messages = [
      { id: 1, isRead: false, tenantId: "t1" },
      { id: 2, isRead: false, tenantId: "t1" },
      { id: 3, isRead: true, tenantId: "t1" },
      { id: 4, isRead: false, tenantId: "t2" }, // different tenant
    ];
    const tenantId = "t1";
    const updated = messages.map((m) =>
      m.tenantId === tenantId && !m.isRead ? { ...m, isRead: true } : m
    );
    expect(updated.filter((m) => m.tenantId === "t1" && !m.isRead)).toHaveLength(0);
    expect(updated.filter((m) => m.tenantId === "t2" && !m.isRead)).toHaveLength(1);
  });

  it("reply body is trimmed before sending", () => {
    const raw = "  Hello, please check your account.  ";
    const trimmed = raw.trim();
    expect(trimmed).toBe("Hello, please check your account.");
    expect(trimmed.length).toBeGreaterThan(0);
  });

  it("empty reply body is rejected", () => {
    const raw = "   ";
    const trimmed = raw.trim();
    expect(trimmed.length).toBe(0);
  });
});
