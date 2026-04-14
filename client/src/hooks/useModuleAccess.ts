/**
 * useModuleAccess
 * ─────────────────────────────────────────────────────────────────────────────
 * Reads the current tenant's module flags from the server and returns whether
 * a given module is enabled.  Used by page components to gate content behind
 * an <UpgradePrompt> when the module is not included in the tenant's plan.
 *
 * Usage:
 *   const { hasModule, isLoading } = useModuleAccess("copilotAccess");
 *   if (isLoading) return <Skeleton />;
 *   if (!hasModule) return <UpgradePrompt module="copilotAccess" />;
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { trpc } from "@/lib/trpc";
import { useAuth } from "@/contexts/AuthContext";

export type ModuleKey =
  | "deals" | "loans" | "leads" | "collections" | "documents"
  | "reports" | "userManagement" | "auditLog"
  | "funds" | "investors" | "investorPortal" | "automation"
  | "workflowBuilder" | "integrations" | "taxForms" | "creditDecisioning"
  | "rolesPermissions" | "drawsAccess" | "escrowAccess"
  | "copilotAccess" | "docAnnotation"
  | "syndication"
  | "aiCredit" | "smsAutomation" | "compliancePack" | "whiteLabelAddon";

/**
 * Returns `{ hasModule, automationRuleLimit, isLoading }` for the current tenant.
 *
 * - `hasModule` is `true` when the module is enabled OR when the user is not
 *   logged in / no tenant products row exists (fail-open for new tenants).
 * - `automationRuleLimit` is `0` (unlimited) for Lend/Fund, `5` for Originate.
 * - `isLoading` is `true` while the query is in-flight.
 */
export function useModuleAccess(moduleKey: ModuleKey) {
  const { user } = useAuth();

  const { data, isLoading } = trpc.myProducts.get.useQuery(undefined, {
    enabled: !!user,
    staleTime: 5 * 60 * 1000, // 5 min — module flags rarely change
  });

  if (!user || isLoading) {
    return { hasModule: true, automationRuleLimit: 0, isLoading };
  }

  if (!data) {
    // No products row — fail open (legacy / newly provisioned tenants)
    return { hasModule: true, automationRuleLimit: 0, isLoading: false };
  }

  // `data` is the tenantProducts row returned by trpc.getProducts
  const products = data as Record<string, unknown>;
  const enabled = products[moduleKey];

  // `false` explicitly means locked; anything else (true, undefined, null) = allowed
  const hasModule = enabled !== false;
  const automationRuleLimit = typeof products.automationRuleLimit === "number"
    ? products.automationRuleLimit
    : 0;

  return { hasModule, automationRuleLimit, isLoading: false };
}
