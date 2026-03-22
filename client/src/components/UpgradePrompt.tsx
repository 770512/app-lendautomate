/**
 * UpgradePrompt
 * ─────────────────────────────────────────────────────────────────────────────
 * Shown in place of a locked feature page when the tenant's current plan does
 * not include the requested module.  Renders a clear, friendly upgrade CTA
 * instead of a blank screen or a cryptic 403 error.
 *
 * Usage:
 *   import { UpgradePrompt } from "@/components/UpgradePrompt";
 *
 *   // Inside a page component, before rendering the real content:
 *   const { hasModule, isLoading } = useModuleAccess("copilotAccess");
 *   if (isLoading) return <Skeleton />;
 *   if (!hasModule) return <UpgradePrompt module="copilotAccess" />;
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { Lock, Zap, ArrowRight, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

// ── Module metadata (mirrors server/_core/moduleGuard.ts) ─────────────────────

type ModuleKey =
  | "deals" | "loans" | "leads" | "collections" | "documents"
  | "reports" | "userManagement" | "auditLog"
  | "funds" | "investors" | "investorPortal" | "automation"
  | "workflowBuilder" | "integrations" | "taxForms" | "creditDecisioning"
  | "rolesPermissions" | "drawsAccess" | "escrowAccess"
  | "copilotAccess" | "docAnnotation"
  | "syndication"
  | "aiCredit" | "smsAutomation" | "compliancePack" | "whiteLabelAddon";

type TierKey = "originate" | "lend" | "fund" | "addon";

interface ModuleMeta {
  label: string;
  description: string;
  requiredTier: TierKey;
  tierLabel: string;
  tierPrice: string;
  highlights: string[];
}

const MODULE_META: Record<ModuleKey, ModuleMeta> = {
  deals:          { label: "Deals", description: "Deal pipeline management", requiredTier: "originate", tierLabel: "Originate", tierPrice: "$149/mo", highlights: [] },
  loans:          { label: "Loans", description: "Loan servicing", requiredTier: "originate", tierLabel: "Originate", tierPrice: "$149/mo", highlights: [] },
  leads:          { label: "Leads", description: "Lead management", requiredTier: "originate", tierLabel: "Originate", tierPrice: "$149/mo", highlights: [] },
  collections:    { label: "Collections", description: "Collections management", requiredTier: "originate", tierLabel: "Originate", tierPrice: "$149/mo", highlights: [] },
  documents:      { label: "Documents", description: "Document management", requiredTier: "originate", tierLabel: "Originate", tierPrice: "$149/mo", highlights: [] },
  reports:        { label: "Reports", description: "Reporting & analytics", requiredTier: "originate", tierLabel: "Originate", tierPrice: "$149/mo", highlights: [] },
  userManagement: { label: "User Management", description: "Team & user management", requiredTier: "originate", tierLabel: "Originate", tierPrice: "$149/mo", highlights: [] },
  auditLog:       { label: "Audit Log", description: "Full audit trail", requiredTier: "originate", tierLabel: "Originate", tierPrice: "$149/mo", highlights: [] },
  funds: {
    label: "Fund Management",
    description: "Manage private lending funds, NAV calculations, and capital calls.",
    requiredTier: "lend",
    tierLabel: "Lend",
    tierPrice: "$699/mo",
    highlights: ["Fund NAV & performance tracking", "Capital call notices & PDF generation", "Distribution ledger & allocations", "Multi-fund portfolio view"],
  },
  investors: {
    label: "Investor Management",
    description: "Track investor subscriptions, commitments, and distributions.",
    requiredTier: "lend",
    tierLabel: "Lend",
    tierPrice: "$699/mo",
    highlights: ["Investor profiles & KYC status", "Subscription & commitment tracking", "Distribution history", "Investor statements"],
  },
  investorPortal: {
    label: "Investor Portal",
    description: "White-label investor self-service portal with OTP login.",
    requiredTier: "lend",
    tierLabel: "Lend",
    tierPrice: "$699/mo",
    highlights: ["Branded investor login page", "Portfolio dashboard for investors", "Document access & download", "Capital call response tracking"],
  },
  automation: {
    label: "Automation Engine",
    description: "Automate deal stage transitions, notifications, and tasks.",
    requiredTier: "lend",
    tierLabel: "Lend",
    tierPrice: "$699/mo",
    highlights: ["Unlimited automation rules", "Trigger on any deal field change", "Multi-step action chains", "Webhook integrations"],
  },
  workflowBuilder: {
    label: "Workflow Builder",
    description: "Visual drag-and-drop workflow builder with AI branch preview.",
    requiredTier: "lend",
    tierLabel: "Lend",
    tierPrice: "$699/mo",
    highlights: ["Visual step editor", "Conditional branch dry-run preview", "Webhook retry with back-off", "Deal execution history"],
  },
  integrations: {
    label: "Integrations",
    description: "Connect to QuickBooks, Plaid, credit bureaus, and more.",
    requiredTier: "lend",
    tierLabel: "Lend",
    tierPrice: "$699/mo",
    highlights: ["QuickBooks sync", "Plaid bank verification", "Credit bureau pulls", "Webhook outbound"],
  },
  taxForms: {
    label: "Tax Forms",
    description: "Generate and manage 1098 and 1099 tax forms.",
    requiredTier: "lend",
    tierLabel: "Lend",
    tierPrice: "$699/mo",
    highlights: ["1098 mortgage interest statements", "1099-INT & 1099-OID generation", "Bulk form generation", "E-file ready exports"],
  },
  creditDecisioning: {
    label: "Credit Decisioning",
    description: "AI-powered underwriting scorecards and decision engine.",
    requiredTier: "lend",
    tierLabel: "Lend",
    tierPrice: "$699/mo",
    highlights: ["Custom LTV/DSCR/credit score rules", "AI scorecard recommendations", "Automated approve/decline/review", "Decision audit trail"],
  },
  rolesPermissions: {
    label: "Roles & Permissions",
    description: "Granular role-based access control for your team.",
    requiredTier: "lend",
    tierLabel: "Lend",
    tierPrice: "$699/mo",
    highlights: ["Custom role definitions", "Field-level permissions", "Team hierarchy management", "Permission audit log"],
  },
  drawsAccess: {
    label: "Draw Management",
    description: "Construction draw schedules, inspections, and disbursements.",
    requiredTier: "lend",
    tierLabel: "Lend",
    tierPrice: "$699/mo",
    highlights: ["Draw request workflow", "Inspection scheduling", "Budget vs. actual tracking", "Disbursement approvals"],
  },
  escrowAccess: {
    label: "Escrow Management",
    description: "Escrow account tracking, disbursements, and reconciliation.",
    requiredTier: "lend",
    tierLabel: "Lend",
    tierPrice: "$699/mo",
    highlights: ["Escrow balance tracking", "Tax & insurance disbursements", "Shortage/surplus analysis", "Annual escrow statements"],
  },
  copilotAccess: {
    label: "Copilot AI Search",
    description: "AI-powered deal and loan analysis with natural language search.",
    requiredTier: "lend",
    tierLabel: "Lend",
    tierPrice: "$699/mo",
    highlights: ["Natural language deal queries", "AI-generated deal summaries", "Collections strategy suggestions", "Conversation history"],
  },
  docAnnotation: {
    label: "PDF Annotation Layer",
    description: "Highlight and comment on ingested documents directly in the browser.",
    requiredTier: "lend",
    tierLabel: "Lend",
    tierPrice: "$699/mo",
    highlights: ["Highlight & comment on PDFs", "Annotations stored per document", "Page-level annotation index", "Team annotation sharing"],
  },
  syndication: {
    label: "Syndication Rooms",
    description: "Co-lend deals with external investors via private syndication rooms.",
    requiredTier: "fund",
    tierLabel: "Fund",
    tierPrice: "$1,999/mo",
    highlights: ["Private co-lending rooms per deal", "Participant commitment tracking", "Pro-rata allocation engine", "Automated co-lender notifications"],
  },
  aiCredit: {
    label: "AI Credit Intelligence",
    description: "Predictive risk scoring, anomaly detection, and portfolio stress testing.",
    requiredTier: "addon",
    tierLabel: "Add-on",
    tierPrice: "+$299/mo",
    highlights: ["ML-based default probability scoring", "Portfolio concentration alerts", "Stress test scenarios", "Peer benchmark comparisons"],
  },
  smsAutomation: {
    label: "SMS & Campaign Automation",
    description: "Twilio-powered SMS outreach, drip campaigns, and borrower nurture sequences.",
    requiredTier: "addon",
    tierLabel: "Add-on",
    tierPrice: "+$149/mo",
    highlights: ["SMS borrower notifications", "Drip campaign builder", "Opt-in / opt-out management", "Delivery & open analytics"],
  },
  compliancePack: {
    label: "Compliance Pack",
    description: "HMDA reporting, loan tape export, and regulatory audit reports.",
    requiredTier: "addon",
    tierLabel: "Add-on",
    tierPrice: "+$399/mo",
    highlights: ["HMDA LAR file generation", "Loan tape CSV/Excel export", "CFPB exam-ready audit reports", "Fair lending analysis"],
  },
  whiteLabelAddon: {
    label: "White Label",
    description: "Custom domain, logo, and colour scheme for your borrower & broker portals.",
    requiredTier: "addon",
    tierLabel: "Add-on",
    tierPrice: "+$199/mo",
    highlights: ["Custom subdomain / CNAME", "Logo & colour theming", "Branded email templates", "Remove 'Powered by' badge"],
  },
};

// ── Tier badge colours ────────────────────────────────────────────────────────

const TIER_BADGE_CLASS: Record<TierKey, string> = {
  originate: "bg-slate-100 text-slate-700 border-slate-200",
  lend:      "bg-blue-50 text-blue-700 border-blue-200",
  fund:      "bg-violet-50 text-violet-700 border-violet-200",
  addon:     "bg-amber-50 text-amber-700 border-amber-200",
};

// ── Component ─────────────────────────────────────────────────────────────────

interface UpgradePromptProps {
  module: ModuleKey;
  /** Optional custom contact/upgrade URL. Defaults to mailto. */
  upgradeUrl?: string;
}

export function UpgradePrompt({ module, upgradeUrl }: UpgradePromptProps) {
  const meta = MODULE_META[module];
  if (!meta) return null;

  const isAddon = meta.requiredTier === "addon";
  const defaultUpgradeUrl = upgradeUrl ?? "mailto:sales@mortgageautomator.com?subject=Upgrade%20Request";

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 py-12">
      <div className="w-full max-w-lg text-center space-y-6">

        {/* Lock icon */}
        <div className="flex justify-center">
          <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center">
            <Lock className="w-8 h-8 text-muted-foreground" />
          </div>
        </div>

        {/* Tier badge */}
        <div className="flex justify-center">
          <Badge
            variant="outline"
            className={`text-xs font-semibold px-3 py-1 ${TIER_BADGE_CLASS[meta.requiredTier]}`}
          >
            {isAddon ? (
              <><Star className="w-3 h-3 mr-1 inline" />{meta.tierLabel} · {meta.tierPrice}</>
            ) : (
              <><Zap className="w-3 h-3 mr-1 inline" />{meta.tierLabel} Plan · {meta.tierPrice}</>
            )}
          </Badge>
        </div>

        {/* Heading */}
        <div className="space-y-2">
          <h2 className="text-2xl font-bold tracking-tight">
            {meta.label} is not included in your current plan
          </h2>
          <p className="text-muted-foreground text-sm leading-relaxed">
            {meta.description}{" "}
            {isAddon
              ? `Add the ${meta.label} add-on to unlock this feature.`
              : `Upgrade to the ${meta.tierLabel} plan to unlock this feature.`}
          </p>
        </div>

        {/* Feature highlights */}
        {meta.highlights.length > 0 && (
          <Card className="text-left">
            <CardContent className="pt-4 pb-4 space-y-2">
              {meta.highlights.map((h) => (
                <div key={h} className="flex items-start gap-2 text-sm">
                  <ArrowRight className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                  <span>{h}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* CTA */}
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button asChild size="lg">
            <a href={defaultUpgradeUrl} target="_blank" rel="noopener noreferrer">
              <Zap className="w-4 h-4 mr-2" />
              {isAddon ? `Add ${meta.label}` : `Upgrade to ${meta.tierLabel}`}
            </a>
          </Button>
          <Button variant="outline" size="lg" asChild>
            <a href="mailto:sales@mortgageautomator.com">
              Talk to Sales
            </a>
          </Button>
        </div>

        <p className="text-xs text-muted-foreground">
          Contact your account manager or email{" "}
          <a href="mailto:sales@mortgageautomator.com" className="underline">
            sales@mortgageautomator.com
          </a>{" "}
          to upgrade.
        </p>
      </div>
    </div>
  );
}
