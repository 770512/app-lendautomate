/**
 * moduleGuard.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Server-side module access guard for the Originate / Lend / Fund packaging
 * strategy.  Call `requireModule(ctx, 'moduleKey')` inside any tRPC procedure
 * to throw a typed FORBIDDEN error when the tenant's plan does not include the
 * requested module.
 *
 * The error payload includes `upgradeRequired: true` and `module` so the
 * frontend UpgradePrompt component can render the correct upsell message.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { TRPCError } from "@trpc/server";
import { getDb } from "../db";
import { tenantProducts } from "../../drizzle/schema";
import { eq } from "drizzle-orm";

// ── Module metadata ───────────────────────────────────────────────────────────

export type ModuleKey =
  // Core (always on for every tier)
  | "deals" | "loans" | "leads" | "collections" | "documents"
  | "reports" | "userManagement" | "auditLog"
  // Lend tier
  | "funds" | "investors" | "investorPortal" | "automation"
  | "workflowBuilder" | "integrations" | "taxForms" | "creditDecisioning"
  | "rolesPermissions" | "drawsAccess" | "escrowAccess"
  | "copilotAccess" | "docAnnotation"
  // Fund tier
  | "syndication"
  // Add-ons
  | "aiCredit" | "smsAutomation" | "compliancePack" | "whiteLabelAddon";

/** Human-readable label for each module key — used in upgrade prompts. */
export const MODULE_LABELS: Record<ModuleKey, string> = {
  deals: "Deals",
  loans: "Loans",
  leads: "Leads",
  collections: "Collections",
  documents: "Documents",
  reports: "Reports",
  userManagement: "User Management",
  auditLog: "Audit Log",
  funds: "Fund Management",
  investors: "Investor Management",
  investorPortal: "Investor Portal",
  automation: "Automation Engine",
  workflowBuilder: "Workflow Builder",
  integrations: "Integrations",
  taxForms: "Tax Forms",
  creditDecisioning: "Credit Decisioning",
  rolesPermissions: "Roles & Permissions",
  drawsAccess: "Draw Management",
  escrowAccess: "Escrow Management",
  copilotAccess: "Copilot AI Search",
  docAnnotation: "PDF Annotation Layer",
  syndication: "Syndication Rooms",
  aiCredit: "AI Credit Intelligence",
  smsAutomation: "SMS & Campaign Automation",
  compliancePack: "Compliance Pack",
  whiteLabelAddon: "White Label",
};

/** Which tier first unlocks each module. */
export const MODULE_REQUIRED_TIER: Record<ModuleKey, "originate" | "lend" | "fund" | "addon"> = {
  deals: "originate",
  loans: "originate",
  leads: "originate",
  collections: "originate",
  documents: "originate",
  reports: "originate",
  userManagement: "originate",
  auditLog: "originate",
  funds: "lend",
  investors: "lend",
  investorPortal: "lend",
  automation: "lend",
  workflowBuilder: "lend",
  integrations: "lend",
  taxForms: "lend",
  creditDecisioning: "lend",
  rolesPermissions: "lend",
  drawsAccess: "lend",
  escrowAccess: "lend",
  copilotAccess: "lend",
  docAnnotation: "lend",
  syndication: "fund",
  aiCredit: "addon",
  smsAutomation: "addon",
  compliancePack: "addon",
  whiteLabelAddon: "addon",
};

// ── Guard function ────────────────────────────────────────────────────────────

/**
 * Throws `FORBIDDEN` if the tenant does not have `moduleKey` enabled.
 * Safe to call even when `ctx.user.tenantId` is null — it throws in that case.
 *
 * @example
 * ```ts
 * myCopilotProcedure: protectedProcedure.query(async ({ ctx }) => {
 *   await requireModule(ctx, "copilotAccess");
 *   // ... rest of handler
 * });
 * ```
 */
export async function requireModule(
  ctx: { user: { tenantId: number | null } },
  moduleKey: ModuleKey,
): Promise<void> {
  if (!ctx.user.tenantId) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: `Module '${moduleKey}' requires an active tenant.`,
    });
  }

  const db = await getDb();
  if (!db) return; // dev / test environments without DB — allow through

  const rows = await db
    .select()
    .from(tenantProducts)
    .where(eq(tenantProducts.tenantId, ctx.user.tenantId))
    .limit(1);

  // If no row exists yet, default to allowing access (legacy / newly created tenants)
  if (rows.length === 0) return;

  const products = rows[0] as Record<string, unknown>;
  const enabled = products[moduleKey];

  if (enabled === false) {
    const label = MODULE_LABELS[moduleKey] ?? moduleKey;
    const tier = MODULE_REQUIRED_TIER[moduleKey];
    throw new TRPCError({
      code: "FORBIDDEN",
      message: `Your current plan does not include ${label}. ${
        tier === "addon"
          ? `Add the ${label} add-on to unlock this feature.`
          : `Upgrade to the ${tier.charAt(0).toUpperCase() + tier.slice(1)} tier to unlock this feature.`
      }`,
      // Attach structured metadata for the frontend UpgradePrompt
      cause: {
        upgradeRequired: true,
        module: moduleKey,
        label,
        requiredTier: tier,
      },
    });
  }
}

// ── Automation rule limit helper ──────────────────────────────────────────────

/**
 * Returns the automation rule limit for the tenant.
 * 0 means unlimited (Lend / Fund tiers).
 * 5 means the Originate tier cap.
 */
export async function getAutomationRuleLimit(tenantId: number): Promise<number> {
  const db = await getDb();
  if (!db) return 0;

  const rows = await db
    .select({ automationRuleLimit: tenantProducts.automationRuleLimit })
    .from(tenantProducts)
    .where(eq(tenantProducts.tenantId, tenantId))
    .limit(1);

  if (rows.length === 0) return 0;
  return rows[0].automationRuleLimit ?? 0;
}
