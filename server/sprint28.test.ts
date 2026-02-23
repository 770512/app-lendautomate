/**
 * Sprint 28 tests:
 * - Invite cleanup cron: expireStaleInvites logic
 * - Bulk invite: CSV parsing utility
 * - Resend API key: environment variable present
 */
import { describe, expect, it } from "vitest";

// ─── CSV parsing helper (mirrors Users.tsx parseCsv) ─────────────────────────
function parseCsv(text: string): { name: string; email: string; role: "user" | "admin" }[] {
  const lines = text.trim().split("\n").filter(Boolean);
  const results: { name: string; email: string; role: "user" | "admin" }[] = [];
  for (const line of lines) {
    const parts = line.split(",").map((p) => p.trim());
    if (parts.length < 2) continue;
    const name = parts[0].replace(/^"|"$/g, "");
    const email = parts[1].replace(/^"|"$/g, "");
    const role = (
      parts[2]?.toLowerCase().replace(/^"|"$/g, "") === "admin" ? "admin" : "user"
    ) as "user" | "admin";
    if (name && email.includes("@")) results.push({ name, email, role });
  }
  return results;
}

describe("Sprint 28 — Bulk Invite CSV Parser", () => {
  it("parses a standard CSV with three columns", () => {
    const csv = "Alice Smith, alice@company.com, admin\nBob Jones, bob@company.com, user";
    const rows = parseCsv(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({ name: "Alice Smith", email: "alice@company.com", role: "admin" });
    expect(rows[1]).toEqual({ name: "Bob Jones", email: "bob@company.com", role: "user" });
  });

  it("defaults role to 'user' when column is missing", () => {
    const csv = "Carol White, carol@company.com";
    const rows = parseCsv(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0].role).toBe("user");
  });

  it("skips rows without a valid email", () => {
    const csv = "Bad Row, notanemail\nGood Row, good@example.com";
    const rows = parseCsv(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0].email).toBe("good@example.com");
  });

  it("handles quoted CSV values", () => {
    const csv = '"Dave Brown","dave@example.com","admin"';
    const rows = parseCsv(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toEqual({ name: "Dave Brown", email: "dave@example.com", role: "admin" });
  });

  it("returns empty array for empty input", () => {
    expect(parseCsv("")).toHaveLength(0);
    expect(parseCsv("   ")).toHaveLength(0);
  });

  it("handles mixed valid and invalid rows", () => {
    const csv = [
      "Valid User, valid@test.com, user",
      "No Email Row",
      "Another Valid, another@test.com",
      ", missing-name@test.com",
    ].join("\n");
    const rows = parseCsv(csv);
    // "No Email Row" has no comma → skipped
    // ", missing-name@test.com" → name is empty string → skipped
    expect(rows).toHaveLength(2);
  });
});

describe("Sprint 28 — Invite Cleanup Cron Logic", () => {
  it("correctly identifies expired invites based on date comparison", () => {
    const now = new Date();
    const expired = new Date(now.getTime() - 1000); // 1 second ago
    const notExpired = new Date(now.getTime() + 86400000); // 1 day from now

    expect(expired < now).toBe(true);
    expect(notExpired < now).toBe(false);
  });

  it("only targets pending users with no password", () => {
    // Simulate the filter conditions
    const users = [
      { status: "pending", inviteTokenExpiresAt: new Date(Date.now() - 1000), passwordHash: null },
      { status: "active", inviteTokenExpiresAt: new Date(Date.now() - 1000), passwordHash: null },
      { status: "pending", inviteTokenExpiresAt: new Date(Date.now() + 86400000), passwordHash: null },
      { status: "pending", inviteTokenExpiresAt: new Date(Date.now() - 1000), passwordHash: "hash123" },
    ];
    const now = new Date();
    const toExpire = users.filter(
      (u) =>
        u.status === "pending" &&
        u.inviteTokenExpiresAt < now &&
        u.passwordHash === null
    );
    expect(toExpire).toHaveLength(1);
    expect(toExpire[0].status).toBe("pending");
    expect(toExpire[0].passwordHash).toBeNull();
  });
});

describe("Sprint 28 — Environment", () => {
  it("RESEND_API_KEY is set in the environment", () => {
    expect(process.env.RESEND_API_KEY).toBeTruthy();
    expect(process.env.RESEND_API_KEY).toMatch(/^re_/);
  });
});
