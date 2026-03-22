import { describe, it, expect } from "vitest";

// ── Pricing Manager: superAdmin router procedure existence ──────────────────
describe("superAdmin pricing manager procedures", () => {
  it("deletePlan procedure exists in superAdmin router", async () => {
    const { superAdminRouter } = await import("./routers/superAdmin");
    expect(superAdminRouter._def.procedures).toHaveProperty("deletePlan");
  });

  it("getPlanModuleDefaults procedure exists in superAdmin router", async () => {
    const { superAdminRouter } = await import("./routers/superAdmin");
    expect(superAdminRouter._def.procedures).toHaveProperty("getPlanModuleDefaults");
  });

  it("updatePlanModuleDefaults procedure exists in superAdmin router", async () => {
    const { superAdminRouter } = await import("./routers/superAdmin");
    expect(superAdminRouter._def.procedures).toHaveProperty("updatePlanModuleDefaults");
  });
});

// ── Help Panel: new routes coverage ────────────────────────────────────────
describe("HelpPanel new route coverage", () => {
  const NEW_ROUTES = [
    "/copilot-search",
    "/super-admin/subscriptions",
    "/doc-templates",
    "/policy-builder",
    "/prompt-library",
    "/email-analytics",
    "/reminder-analytics",
    "/fee-analytics",
    "/esign-queue",
    "/native-esign",
    "/admin/metrics",
    "/admin/audit-logs",
    "/notification-settings",
    "/notification-history",
    "/super-admin",
    "/super-admin/tenants",
    "/super-admin/users",
    "/super-admin/monitoring",
    "/super-admin/config",
    "/super-admin/support",
    "/super-admin/copilot-audit",
    "/super-admin/copilot-tags",
    "/super-admin/kyc-overrides",
  ];

  it.each(NEW_ROUTES)("route %s has help content defined", async (route) => {
    const fs = await import("fs");
    const helpContent = fs.readFileSync(
      "./client/src/components/HelpPanel.tsx",
      "utf-8"
    );
    expect(helpContent).toContain(`"${route}"`);
  });
});
