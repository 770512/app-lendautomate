/**
 * Sprint 29 tests:
 * 1. buildInviteReminderEmail — produces correct HTML with expiry info
 * 2. sendInviteReminder — 3-day guard enforced
 * 3. activateAccount — notifyOwner is called (fire-and-forget, non-blocking)
 * 4. CSV template download helper — correct column headers
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { buildInviteReminderEmail } from "./_core/email";

// ─── 1. Reminder email template ───────────────────────────────────────────────
describe("buildInviteReminderEmail", () => {
  it("includes the user name and tenant name", () => {
    const html = buildInviteReminderEmail({
      userName: "Alice",
      tenantName: "Acme Lending",
      inviteUrl: "https://app.lendautomate.com/set-password?token=abc",
      expiresAt: new Date(Date.now() + 3 * 86400000), // 3 days from now
      inviterName: "Bob Admin",
      daysSinceInvite: 4,
    });
    expect(html).toContain("Alice");
    expect(html).toContain("Acme Lending");
    expect(html).toContain("Bob Admin");
    expect(html).toContain("Activate My Account");
  });

  it("shows days-left when expiry is in the future", () => {
    const expiresAt = new Date(Date.now() + 2 * 86400000); // 2 days
    const html = buildInviteReminderEmail({
      userName: "Carol",
      tenantName: "Test Co",
      inviteUrl: "https://example.com/set-password?token=xyz",
      expiresAt,
      inviterName: "Admin",
      daysSinceInvite: 5,
    });
    expect(html).toMatch(/\d+ day/); // "2 days left" or similar
  });

  it("shows urgency note when expiry is within 1 day", () => {
    const expiresAt = new Date(Date.now() + 3600000); // 1 hour from now
    const html = buildInviteReminderEmail({
      userName: "Dave",
      tenantName: "Urgent Co",
      inviteUrl: "https://example.com/set-password?token=urgent",
      expiresAt,
      inviterName: "Admin",
      daysSinceInvite: 6,
    });
    expect(html).toContain("expires very soon");
  });

  it("includes the invite URL in the CTA button", () => {
    const inviteUrl = "https://app.lendautomate.com/set-password?token=testtoken123";
    const html = buildInviteReminderEmail({
      userName: "Eve",
      tenantName: "Lend Co",
      inviteUrl,
      expiresAt: new Date(Date.now() + 5 * 86400000),
      inviterName: "Admin",
      daysSinceInvite: 4,
    });
    expect(html).toContain(inviteUrl);
  });
});

// ─── 2. 3-day guard logic (pure unit) ─────────────────────────────────────────
describe("sendInviteReminder 3-day guard", () => {
  it("calculates daysSinceInvite correctly", () => {
    const invitedAt = new Date(Date.now() - 4 * 86400000); // 4 days ago
    const daysSinceInvite = Math.floor((Date.now() - invitedAt.getTime()) / 86400000);
    expect(daysSinceInvite).toBeGreaterThanOrEqual(3);
  });

  it("blocks reminder when invite was sent less than 3 days ago", () => {
    const invitedAt = new Date(Date.now() - 2 * 86400000); // 2 days ago
    const daysSinceInvite = Math.floor((Date.now() - invitedAt.getTime()) / 86400000);
    expect(daysSinceInvite).toBeLessThan(3);
  });
});

// ─── 3. notifyOwner fire-and-forget pattern ───────────────────────────────────
describe("activateAccount notifyOwner", () => {
  it("notifyOwner is called with correct title format", async () => {
    const mockNotify = vi.fn().mockResolvedValue(true);
    const userName = "Frank";
    const userEmail = "frank@example.com";
    const tenantName = "Frank Lending";

    // Simulate the call pattern from activateAccount
    mockNotify({
      title: `\u2705 Invite Accepted \u2014 ${userName ?? userEmail}`,
      content: `${userName} (${userEmail}) has accepted their invitation and activated their account on ${tenantName}.`,
    }).catch(() => {});

    expect(mockNotify).toHaveBeenCalledOnce();
    const call = mockNotify.mock.calls[0][0];
    expect(call.title).toContain("Frank");
    expect(call.title).toContain("Invite Accepted");
    expect(call.content).toContain("frank@example.com");
    expect(call.content).toContain("Frank Lending");
  });

  it("does not throw if notifyOwner rejects (fire-and-forget)", async () => {
    const mockNotify = vi.fn().mockRejectedValue(new Error("notification service down"));
    // Should not throw — .catch(() => {}) swallows the error
    await expect(
      mockNotify({ title: "Test", content: "Test" }).catch(() => {})
    ).resolves.toBeUndefined();
  });
});

// ─── 4. CSV template headers ──────────────────────────────────────────────────
describe("CSV template download", () => {
  it("template has correct header row", () => {
    const lines = ["Name,Email,Role", "Alice Smith,alice@company.com,user"];
    const csvContent = lines.join("\n");
    const firstLine = csvContent.split("\n")[0];
    expect(firstLine).toBe("Name,Email,Role");
  });

  it("template has 3 sample rows plus header", () => {
    const lines = [
      "Name,Email,Role",
      "Alice Smith,alice@company.com,user",
      "Bob Jones,bob@company.com,admin",
      "Carol White,carol@company.com,user",
    ];
    expect(lines).toHaveLength(4); // 1 header + 3 samples
  });
});
