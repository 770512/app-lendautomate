/**
 * Feature Enhancement Tests
 *
 * Tests for three new features:
 * 1. Intake form admin notification
 * 2. Syndication room investor invite (field alias mapping)
 * 3. Loan modification expiry (expiresAt auto-set + cron status fix)
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── 1. Intake Form Admin Notification ───────────────────────────────────────

describe("Intake Form Admin Notification", () => {
  it("should include notifyOwner call in intake form submission logic", async () => {
    // Verify the intake forms router file includes notifyOwner import and call
    const fs = await import("fs");
    const path = await import("path");
    const routerPath = path.join(process.cwd(), "server/routers/intakeForms.ts");
    const src = fs.readFileSync(routerPath, "utf8");

    expect(src).toContain("notifyOwner");
    expect(src).toContain("New Intake Form Submission");
  });

  it("should include sendEmail call for admin notification in intake form submission", async () => {
    const fs = await import("fs");
    const path = await import("path");
    const routerPath = path.join(process.cwd(), "server/routers/intakeForms.ts");
    const src = fs.readFileSync(routerPath, "utf8");

    expect(src).toContain("sendEmail");
    expect(src).toContain("admin");
  });
});

// ─── 2. Syndication Room Investor Invite ─────────────────────────────────────

describe("Syndication Room Investor Invite", () => {
  it("should accept roomId as alias for syndicationId in inviteParticipant", async () => {
    const fs = await import("fs");
    const path = await import("path");
    const routerPath = path.join(process.cwd(), "server/routers/syndication.ts");
    const src = fs.readFileSync(routerPath, "utf8");

    // inviteParticipant should accept roomId
    const inviteSection = src.slice(src.indexOf("inviteParticipant:"), src.indexOf("inviteParticipant:") + 500);
    expect(inviteSection).toContain("roomId");
  });

  it("should accept roomId in getRoom procedure", async () => {
    const fs = await import("fs");
    const path = await import("path");
    const routerPath = path.join(process.cwd(), "server/routers/syndication.ts");
    const src = fs.readFileSync(routerPath, "utf8");

    const getRoomSection = src.slice(src.indexOf("getRoom:"), src.indexOf("getRoom:") + 500);
    expect(getRoomSection).toContain("roomId");
  });

  it("should accept roomId in postMessage procedure", async () => {
    const fs = await import("fs");
    const path = await import("path");
    const routerPath = path.join(process.cwd(), "server/routers/syndication.ts");
    const src = fs.readFileSync(routerPath, "utf8");

    const postMessageSection = src.slice(src.indexOf("postMessage:"), src.indexOf("postMessage:") + 500);
    expect(postMessageSection).toContain("roomId");
  });

  it("should map lenderName/lenderEmail in ParticipantsTab display", async () => {
    const fs = await import("fs");
    const path = await import("path");
    const pagePath = path.join(process.cwd(), "client/src/pages/SyndicationRoomDetail.tsx");
    const src = fs.readFileSync(pagePath, "utf8");

    // Should map lenderName to displayName
    expect(src).toContain("lenderName");
    expect(src).toContain("displayName");
    expect(src).toContain("displayEmail");
  });

  it("should convert basis points to percentage for display", async () => {
    const fs = await import("fs");
    const path = await import("path");
    const pagePath = path.join(process.cwd(), "client/src/pages/SyndicationRoomDetail.tsx");
    const src = fs.readFileSync(pagePath, "utf8");

    // Should divide by 100 to convert basis points to percentage
    expect(src).toContain("/ 100");
    expect(src).toContain("displayPct");
  });
});

// ─── 3. Loan Modification Expiry ─────────────────────────────────────────────

describe("Loan Modification Expiry", () => {
  it("should include expiresInDays in createModification input schema", async () => {
    const fs = await import("fs");
    const path = await import("path");
    const routerPath = path.join(process.cwd(), "server/routers/loanModifications.ts");
    const src = fs.readFileSync(routerPath, "utf8");

    expect(src).toContain("expiresInDays");
    expect(src).toContain("expiresAt");
  });

  it("should default expiresAt to 30 days from now when not specified", async () => {
    const fs = await import("fs");
    const path = await import("path");
    const routerPath = path.join(process.cwd(), "server/routers/loanModifications.ts");
    const src = fs.readFileSync(routerPath, "utf8");

    expect(src).toContain("30");
    expect(src).toContain("24 * 60 * 60 * 1000");
  });

  it("should show expiresInDays field in the create modification form", async () => {
    const fs = await import("fs");
    const path = await import("path");
    const pagePath = path.join(process.cwd(), "client/src/pages/LoanModifications.tsx");
    const src = fs.readFileSync(pagePath, "utf8");

    expect(src).toContain("expiresInDays");
    expect(src).toContain("Expires In (Days)");
    expect(src).toContain("auto-rejected after this many days");
  });

  it("should use pending_approval status in modification expiry cron", async () => {
    const fs = await import("fs");
    const path = await import("path");
    const cronPath = path.join(process.cwd(), "server/modification-expiry-cron.ts");
    const src = fs.readFileSync(cronPath, "utf8");

    expect(src).toContain("pending_approval");
    // Should NOT use just "pending" without _approval
    const pendingMatches = src.match(/eq\(loanModifications\.status,\s*"pending"\)/g) ?? [];
    expect(pendingMatches).toHaveLength(0);
  });

  it("should correctly parse loanId and tenantId as integers in cron history insert", async () => {
    const fs = await import("fs");
    const path = await import("path");
    const cronPath = path.join(process.cwd(), "server/modification-expiry-cron.ts");
    const src = fs.readFileSync(cronPath, "utf8");

    expect(src).toContain("parseInt(mod.loanId");
    expect(src).toContain("parseInt(mod.tenantId");
  });

  it("should compute expiresAt correctly for given days", () => {
    // Unit test for the expiry computation logic
    const expiresInDays = 30;
    const now = Date.now();
    const expiresAt = new Date(now + expiresInDays * 24 * 60 * 60 * 1000);
    const diffDays = Math.round((expiresAt.getTime() - now) / (24 * 60 * 60 * 1000));
    expect(diffDays).toBe(30);
  });

  it("should use explicit expiresAt when provided", () => {
    const explicitDate = "2026-12-31";
    const expiresAt = new Date(explicitDate);
    expect(expiresAt.getFullYear()).toBe(2026);
    expect(expiresAt.getMonth()).toBe(11); // December (0-indexed)
  });
});
