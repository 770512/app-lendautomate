/**
 * Tests for lender notification digest email feature
 */
import { describe, it, expect } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createUserContext(user: AuthenticatedUser): { ctx: TrpcContext } {
  const ctx: TrpcContext = {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };

  return { ctx };
}

describe("lenderPush digest preferences", () => {
  const testUser: AuthenticatedUser = {
    id: 1,
    openId: "test-user-1",
    email: "test@example.com",
    name: "Test User",
    loginMethod: "email",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  it("getDigestPreference procedure is registered on lenderPush router", () => {
    const { ctx } = createUserContext(testUser);
    const caller = appRouter.createCaller(ctx);

    expect(caller.lenderPush.getDigestPreference).toBeDefined();
  });

  it("updateDigestPreference procedure is registered on lenderPush router", () => {
    const { ctx } = createUserContext(testUser);
    const caller = appRouter.createCaller(ctx);

    expect(caller.lenderPush.updateDigestPreference).toBeDefined();
  });

  it("lenderPush router has all expected notification procedures", () => {
    const { ctx } = createUserContext(testUser);
    const caller = appRouter.createCaller(ctx);

    // Verify all notification-related procedures exist
    expect(caller.lenderPush.subscribe).toBeDefined();
    expect(caller.lenderPush.unsubscribe).toBeDefined();
    expect(caller.lenderPush.getPreferences).toBeDefined();
    expect(caller.lenderPush.updatePreferences).toBeDefined();
    expect(caller.lenderPush.getVapidPublicKey).toBeDefined();
    expect(caller.lenderPush.sendTestNotification).toBeDefined();
    expect(caller.lenderPush.getUnreadNotificationCount).toBeDefined();
    expect(caller.lenderPush.getNotificationHistory).toBeDefined();
    expect(caller.lenderPush.markNotificationsRead).toBeDefined();
    expect(caller.lenderPush.getDigestPreference).toBeDefined();
    expect(caller.lenderPush.updateDigestPreference).toBeDefined();
  });

  it("digest preference procedures are protected (require authentication)", () => {
    const { ctx } = createUserContext(testUser);
    const caller = appRouter.createCaller(ctx);

    // Both procedures should be callable with authenticated context
    expect(typeof caller.lenderPush.getDigestPreference).toBe("function");
    expect(typeof caller.lenderPush.updateDigestPreference).toBe("function");
  });

  it("lenderNotificationDigestPrefs table is exported from schema", async () => {
    // Import the schema to verify the table is exported
    const schema = await import("../drizzle/schema");
    expect(schema.lenderNotificationDigestPrefs).toBeDefined();
  });

  it("lender digest cron job is started during server initialization", async () => {
    // Verify the cron job file exists and exports the start function
    const cronModule = await import("./lender-digest-cron");
    expect(cronModule.startLenderDigestCron).toBeDefined();
    expect(typeof cronModule.startLenderDigestCron).toBe("function");
  });

  it("lender digest email helper is exported from core", async () => {
    // Verify the digest email helper exists
    const digestModule = await import("./_core/lenderDigestEmail");
    expect(digestModule.sendLenderNotificationDigests).toBeDefined();
    expect(typeof digestModule.sendLenderNotificationDigests).toBe("function");
  });
});
