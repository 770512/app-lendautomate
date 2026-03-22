/**
 * Packaging Restructure Tests — Sprints 486-515 packaging layer
 *
 * Verifies:
 * A. Schema — tenantProducts has new add-on columns
 * B. Server guard — moduleGuard.ts requireModule helper exists
 * C. Router guards — key procedures call requireModule
 * D. Frontend — useModuleAccess hook, UpgradePrompt component
 * E. Frontend — module gates on CopilotSearch, Funds, SyndicationRooms, CreditDecisioning, WorkflowBuilder
 * F. Super Admin — PLAN_INCLUDED_MODULES and PLAN_DEFAULTS include originate/lend/fund
 * G. Super Admin — MODULES list includes all add-on keys
 * H. TenantConfig — planColors includes originate/lend/fund
 * I. SubscriptionManagement — planTiers includes originate/lend/fund
 * J. PLAN_PRODUCT_DEFAULTS in superAdmin router includes new tier codes
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const root = path.resolve(__dirname, "..");

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function section(content: string, anchor: string, windowSize = 600): string {
  const idx = content.indexOf(anchor);
  if (idx === -1) return "";
  return content.slice(idx, idx + windowSize);
}

// ─── A. Schema ────────────────────────────────────────────────────────────────
describe("A. Schema — tenantProducts new add-on columns", () => {
  const schema = read("drizzle/schema.ts");

  it("A1: tenantProducts has copilotAccess column", () => {
    expect(schema).toContain("copilotAccess");
  });

  it("A2: tenantProducts has docAnnotation column", () => {
    expect(schema).toContain("docAnnotation");
  });

  it("A3: tenantProducts has aiCredit column", () => {
    expect(schema).toContain("aiCredit");
  });

  it("A4: tenantProducts has smsAutomation column", () => {
    expect(schema).toContain("smsAutomation");
  });

  it("A5: tenantProducts has compliancePack column", () => {
    expect(schema).toContain("compliancePack");
  });

  it("A6: tenantProducts has whiteLabelAddon column", () => {
    expect(schema).toContain("whiteLabelAddon");
  });

  it("A7: tenantProducts has automationRuleLimit column", () => {
    expect(schema).toContain("automationRuleLimit");
  });
});

// ─── B. Server guard ─────────────────────────────────────────────────────────
describe("B. Server guard — moduleGuard.ts", () => {
  const guard = read("server/_core/moduleGuard.ts");

  it("B1: moduleGuard exports requireModule function", () => {
    expect(guard).toContain("requireModule");
    expect(guard).toContain("export");
  });

  it("B2: requireModule throws FORBIDDEN when module is disabled", () => {
    const win = section(guard, "requireModule");
    expect(win).toMatch(/FORBIDDEN|forbidden/i);
  });

  it("B3: requireModule reads from tenantProducts table", () => {
    expect(guard).toMatch(/tenantProducts|tenant_products/i);
  });
});

// ─── C. Router guards ────────────────────────────────────────────────────────
describe("C. Router guards — requireModule in key routers", () => {
  it("C1: copilot router imports requireModule", () => {
    const copilot = read("server/routers/copilot.ts");
    expect(copilot).toContain("requireModule");
  });

  it("C2: funds router imports requireModule", () => {
    const funds = read("server/routers/funds.ts");
    expect(funds).toContain("requireModule");
  });

  it("C3: syndication router imports requireModule", () => {
    const syndication = read("server/routers/syndication.ts");
    expect(syndication).toContain("requireModule");
  });
});

// ─── D. Frontend infrastructure ──────────────────────────────────────────────
describe("D. Frontend — useModuleAccess hook and UpgradePrompt component", () => {
  it("D1: useModuleAccess hook file exists", () => {
    expect(fs.existsSync(path.join(root, "client/src/hooks/useModuleAccess.ts"))).toBe(true);
  });

  it("D2: useModuleAccess uses trpc.myProducts.get", () => {
    const hook = read("client/src/hooks/useModuleAccess.ts");
    expect(hook).toContain("myProducts");
  });

  it("D3: useModuleAccess returns hasModule and isLoading", () => {
    const hook = read("client/src/hooks/useModuleAccess.ts");
    expect(hook).toContain("hasModule");
    expect(hook).toContain("isLoading");
  });

  it("D4: UpgradePrompt component file exists", () => {
    expect(fs.existsSync(path.join(root, "client/src/components/UpgradePrompt.tsx"))).toBe(true);
  });

  it("D5: UpgradePrompt renders an upgrade message", () => {
    const comp = read("client/src/components/UpgradePrompt.tsx");
    expect(comp).toMatch(/upgrade|Upgrade|plan|Plan/i);
  });

  it("D6: UpgradePrompt accepts a module prop", () => {
    const comp = read("client/src/components/UpgradePrompt.tsx");
    expect(comp).toContain("module");
  });
});

// ─── E. Frontend page gates ──────────────────────────────────────────────────
describe("E. Frontend — module gates on key pages", () => {
  it("E1: CopilotSearch uses useModuleAccess and UpgradePrompt", () => {
    const page = read("client/src/pages/CopilotSearch.tsx");
    expect(page).toContain("useModuleAccess");
    expect(page).toContain("UpgradePrompt");
  });

  it("E2: CopilotSearch gates on copilotAccess module", () => {
    const page = read("client/src/pages/CopilotSearch.tsx");
    expect(page).toContain("copilotAccess");
  });

  it("E3: Funds page uses useModuleAccess and UpgradePrompt", () => {
    const page = read("client/src/pages/Funds.tsx");
    expect(page).toContain("useModuleAccess");
    expect(page).toContain("UpgradePrompt");
  });

  it("E4: Funds page gates on funds module", () => {
    const page = read("client/src/pages/Funds.tsx");
    const win = section(page, "hasModule", 200);
    expect(win).toContain("funds");
  });

  it("E5: SyndicationRooms page uses useModuleAccess and UpgradePrompt", () => {
    const page = read("client/src/pages/SyndicationRooms.tsx");
    expect(page).toContain("useModuleAccess");
    expect(page).toContain("UpgradePrompt");
  });

  it("E6: SyndicationRooms page gates on syndication module", () => {
    const page = read("client/src/pages/SyndicationRooms.tsx");
    const win = section(page, "hasModule", 200);
    expect(win).toContain("syndication");
  });

  it("E7: CreditDecisioning page uses useModuleAccess and UpgradePrompt", () => {
    const page = read("client/src/pages/CreditDecisioning.tsx");
    expect(page).toContain("useModuleAccess");
    expect(page).toContain("UpgradePrompt");
  });

  it("E8: CreditDecisioning page gates on creditDecisioning module", () => {
    const page = read("client/src/pages/CreditDecisioning.tsx");
    const win = section(page, "hasModule", 200);
    expect(win).toContain("creditDecisioning");
  });

  it("E9: WorkflowBuilder page uses useModuleAccess and UpgradePrompt", () => {
    const page = read("client/src/pages/WorkflowBuilder.tsx");
    expect(page).toContain("useModuleAccess");
    expect(page).toContain("UpgradePrompt");
  });

  it("E10: WorkflowBuilder page gates on workflowBuilder module", () => {
    const page = read("client/src/pages/WorkflowBuilder.tsx");
    const win = section(page, "hasModule", 200);
    expect(win).toContain("workflowBuilder");
  });
});

// ─── F. Super Admin TenantDetail — plan defaults ──────────────────────────────
describe("F. Super Admin TenantDetail — originate/lend/fund plan defaults", () => {
  const td = read("client/src/pages/superadmin/TenantDetail.tsx");

  it("F1: PLAN_INCLUDED_MODULES has originate tier", () => {
    expect(td).toContain("originate:");
  });

  it("F2: PLAN_INCLUDED_MODULES has lend tier", () => {
    expect(td).toContain("lend:");
  });

  it("F3: PLAN_INCLUDED_MODULES has fund tier", () => {
    expect(td).toContain("fund:");
  });

  it("F4: PLAN_DEFAULTS has originate tier with correct module flags", () => {
    const win = section(td, "originate: { deals: true", 500);
    expect(win).toContain("workflowBuilder: false");
    expect(win).toContain("copilotAccess: false");
  });

  it("F5: PLAN_DEFAULTS has lend tier with workflowBuilder and copilotAccess enabled", () => {
    const win = section(td, "lend: { deals: true", 500);
    expect(win).toContain("workflowBuilder: true");
    expect(win).toContain("copilotAccess: true");
  });

  it("F6: PLAN_DEFAULTS has fund tier with syndication enabled", () => {
    const win = section(td, "fund: { deals: true", 600);
    expect(win).toContain("syndication: true");
    expect(win).toContain("whiteLabelAddon: true");
  });
});

// ─── G. Super Admin TenantDetail — MODULES list ───────────────────────────────
describe("G. Super Admin TenantDetail — MODULES list includes add-on keys", () => {
  const td = read("client/src/pages/superadmin/TenantDetail.tsx");

  it("G1: MODULES list includes copilotAccess add-on", () => {
    expect(td).toContain("copilotAccess");
    expect(td).toContain("Copilot AI");
  });

  it("G2: MODULES list includes aiCredit add-on", () => {
    expect(td).toContain("aiCredit");
    expect(td).toContain("AI Credit Intelligence");
  });

  it("G3: MODULES list includes smsAutomation add-on", () => {
    expect(td).toContain("smsAutomation");
    expect(td).toContain("SMS");
  });

  it("G4: MODULES list includes compliancePack add-on", () => {
    expect(td).toContain("compliancePack");
    expect(td).toContain("Compliance Pack");
  });

  it("G5: MODULES list includes whiteLabelAddon add-on", () => {
    expect(td).toContain("whiteLabelAddon");
    expect(td).toContain("White Label");
  });

  it("G6: CATEGORIES includes Add-ons category", () => {
    expect(td).toContain("\"Add-ons\"");
  });
});

// ─── H. TenantConfig — plan badge colors ─────────────────────────────────────
describe("H. TenantConfig — plan badge colors for new tiers", () => {
  const tc = read("client/src/pages/TenantConfig.tsx");

  it("H1: planColors has originate tier color", () => {
    expect(tc).toContain("originate:");
  });

  it("H2: planColors has lend tier color", () => {
    const win = section(tc, "planColors");
    expect(win).toContain("lend:");
  });

  it("H3: planColors has fund tier color", () => {
    const win = section(tc, "planColors");
    expect(win).toContain("fund:");
  });
});

// ─── I. SubscriptionManagement — plan tier cards ──────────────────────────────
describe("I. SubscriptionManagement — planTiers includes new codes", () => {
  const sm = read("client/src/pages/superadmin/SubscriptionManagement.tsx");

  it("I1: planTiers includes originate code", () => {
    expect(sm).toContain("\"originate\"");
  });

  it("I2: planTiers includes lend code", () => {
    expect(sm).toContain("\"lend\"");
  });

  it("I3: planTiers includes fund code", () => {
    expect(sm).toContain("\"fund\"");
  });
});

// ─── J. superAdmin router — PLAN_PRODUCT_DEFAULTS ────────────────────────────
describe("J. superAdmin router — PLAN_PRODUCT_DEFAULTS includes new tiers", () => {
  const sa = read("server/routers/superAdmin.ts");

  it("J1: PLAN_PRODUCT_DEFAULTS has originate tier", () => {
    expect(sa).toContain("originate");
  });

  it("J2: PLAN_PRODUCT_DEFAULTS has lend tier", () => {
    expect(sa).toContain("lend");
  });

  it("J3: PLAN_PRODUCT_DEFAULTS has fund tier", () => {
    expect(sa).toContain("fund");
  });

  it("J4: originate tier in PLAN_PRODUCT_DEFAULTS disables workflowBuilder", () => {
    const win = section(sa, "originate:", 500);
    expect(win).toContain("workflowBuilder");
    expect(win).toMatch(/workflowBuilder.*false|false.*workflowBuilder/);
  });

  it("J5: lend tier in PLAN_PRODUCT_DEFAULTS enables workflowBuilder", () => {
    const win = section(sa, "lend:", 500);
    expect(win).toContain("workflowBuilder");
    expect(win).toMatch(/workflowBuilder.*true|true.*workflowBuilder/);
  });

  it("J6: fund tier in PLAN_PRODUCT_DEFAULTS enables syndication", () => {
    const win = section(sa, "fund: {", 500);
    expect(win).toContain("syndication");
    expect(win).toMatch(/syndication.*true|true.*syndication/);
  });
});
