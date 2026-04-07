import { useLocalAuth } from "@/contexts/AuthContext";
import { useLocation, useSearch } from "wouter";
import { type ReactNode, useState, useEffect } from "react";
import { HelpPanel, HelpButton } from "@/components/HelpPanel";
import { HelpProvider, useHelp } from "@/contexts/HelpContext";
import { OnboardingWizard } from "@/components/OnboardingWizard";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  LayoutDashboard, Users, Shield, Building2, Activity,
  LogOut, ChevronRight, Menu, X, Settings, UserPlus,
  Briefcase, DollarSign, PieChart, UserCheck, Home, BarChart2, Zap,
  AlertTriangle, ChevronDown, CalendarClock, FileText, HelpCircle, Plug, Gavel, Brain, GitBranch,
  FolderOpen, ShieldCheck, CheckSquare, MessageSquare, FileSignature, Palette, Bell, Search, Share2, PenLine, ClipboardList,
  ArrowRightLeft,
  Banknote,
  FileWarning,
  ShieldAlert,
} from "lucide-react";
import { SimpleSearchBar } from "./SimpleSearchBar";
import { CommandPalette } from "./CommandPalette";
import { useCopilotQuery } from "@/contexts/CopilotQueryContext";
import { NotificationCounter } from "./NotificationCounter";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"; // Sprint 68: suspicious login activity badge tooltip
import { ShortcutCheatSheet } from "./ShortcutCheatSheet";
import { ProfileSettingsModal } from "@/components/ProfileSettingsModal";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

// ─── Nav structure ───────────────────────────────────────────────────────────

type NavItem = {
  label: string;
  href: string;
  icon: React.ElementType;
  badge?: () => React.ReactNode;
  adminOnly?: boolean;
  productKey?: string; // matches a key in tenantProducts
};

type NavGroup = {
  id: string;
  label: string | null;
  adminOnly?: boolean;
  items: NavItem[];
};

const NAV_GROUPS: NavGroup[] = [
  {
    id: "home",
    label: null,
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    ],
  },
  {
    id: "origination",
    label: "Origination",
    items: [
      { label: "Leads", href: "/leads", icon: UserPlus, productKey: "leads" },
      { label: "Intake Forms", href: "/intake-forms", icon: ClipboardList, productKey: "leads" },
      { label: "Deals", href: "/deals", icon: Briefcase, productKey: "deals" },
      { label: "E-Sign Queue", href: "/esign-queue", icon: FileSignature, productKey: "deals" },
      { label: "Reminder Analytics", href: "/reminder-analytics", icon: BarChart2, productKey: "deals" },
      { label: "Fee Analytics", href: "/fee-analytics", icon: DollarSign, productKey: "deals" },
      { label: "Copilot Search", href: "/copilot-search", icon: Search, productKey: "deals" },
      { label: "Syndication Rooms", href: "/syndication", icon: Share2, productKey: "syndication" },
      { label: "Native E-Sign", href: "/native-esign", icon: PenLine, productKey: "deals" },
    ],
  },
  {
    id: "servicing",
    label: "Servicing",
    items: [
      { label: "Loans", href: "/loans", icon: DollarSign, productKey: "loans" },
      { label: "Delinquent Loans", href: "/loans/delinquent", icon: AlertTriangle, productKey: "loans" },
      { label: "Maturing Soon", href: "/loans/maturing", icon: CalendarClock, productKey: "loans" },
      { label: "Payoff Requests", href: "/loans/payoff-requests", icon: FileText, productKey: "loans" },
      { label: "Loan Modifications", href: "/loans/modifications", icon: FileText, productKey: "loans" },
      { label: "Collections", href: "/collections", icon: Gavel, productKey: "collections" },
      { label: "Investor Replacements", href: "/investor-replacements", icon: ArrowRightLeft, productKey: "investors" },
      { label: "Power of Sale", href: "/power-of-sale", icon: Gavel, productKey: "collections" },
      { label: "Note Sales", href: "/note-sales", icon: Banknote, productKey: "collections" },
      { label: "Documents", href: "/documents", icon: FolderOpen, productKey: "documents" },
    ],
  },
  {
    id: "funds",
    label: "Fund Management",
    items: [
      { label: "Funds", href: "/funds", icon: PieChart, productKey: "funds" },
      { label: "Investors", href: "/investors", icon: UserCheck, productKey: "investors" },
      { label: "Investor Portal", href: "/investor-portal", icon: Building2, productKey: "investorPortal" },
      { label: "Borrower Portal", href: "/borrower", icon: Home },
      { label: "Borrower Messages", href: "/borrower-messages", icon: MessageSquare, productKey: "loans" },
      { label: "Portal Branding", href: "/borrower-portal-branding", icon: Palette },
      { label: "Access Log", href: "/borrower-access-log", icon: ShieldCheck },
      { label: "Portal Analytics", href: "/borrower-portal-analytics", icon: BarChart2 },
      { label: "Support Inbox", href: "/borrower-support-inbox", icon: HelpCircle },
      { label: "Expiring Documents", href: "/expiring-documents", icon: FileWarning },
    ],
  },
  {
    id: "brokers",
    label: "Broker Management",
    items: [
      { label: "Brokerages", href: "/brokerages", icon: Building2, productKey: "deals" },
      { label: "Brokers", href: "/brokers", icon: UserCheck, productKey: "deals" },
      { label: "Commission Ledger", href: "/commissions", icon: DollarSign, productKey: "deals" },
      { label: "Submissions Queue", href: "/broker-submissions", icon: FileText, productKey: "deals" },
      { label: "Broker Portal", href: "/broker-portal/login", icon: Briefcase, productKey: "deals" },
    ],
  },
  {
    id: "analytics",
    label: "Analytics",
    items: [
      { label: "Reports", href: "/reports", icon: BarChart2, productKey: "reports" },
      { label: "Risk Dashboard", href: "/risk-dashboard", icon: ShieldAlert },
      { label: "Automation", href: "/automation", icon: Zap, productKey: "automation" },
      { label: "Drip Campaigns", href: "/drip-campaigns", icon: Share2, productKey: "automation" },
      { label: "Workflow Builder", href: "/workflow-builder", icon: GitBranch, productKey: "workflowBuilder" },
    ],
  },
  {
    id: "admin",
    label: "Admin",
    adminOnly: true,
    items: [
      { label: "Users", href: "/users", icon: Users, adminOnly: true, productKey: "userManagement" },
      { label: "Roles & Permissions", href: "/roles", icon: Shield, adminOnly: true, productKey: "rolesPermissions" },
      { label: "Tenant Config", href: "/tenants", icon: Building2, adminOnly: true },
      { label: "Integrations", href: "/integrations", icon: Plug, adminOnly: true, productKey: "integrations" },
      { label: "Notifications", href: "/notifications", icon: Bell, adminOnly: true },
      { label: "Doc Templates", href: "/doc-templates", icon: FileText, adminOnly: true },
      { label: "Tax Forms", href: "/tax-forms", icon: FileText, adminOnly: true, productKey: "taxForms" },
      { label: "HMDA / LAR", href: "/hmda", icon: ClipboardList, adminOnly: true },
      { label: "HMDA Export History", href: "/hmda/export-history", icon: ClipboardList, adminOnly: true },
      { label: "Payment Vault", href: "/payment-vault", icon: ShieldCheck, adminOnly: true, productKey: "integrations" },
      { label: "Credit Decisioning", href: "/credit-decisioning", icon: Brain, adminOnly: true, productKey: "creditDecisioning" },
      { label: "Policy Builder", href: "/policy-builder", icon: ShieldCheck, adminOnly: true },
      { label: "Audit Log", href: "/audit", icon: Activity, adminOnly: true, productKey: "auditLog" },
      { label: "Model Comparison", href: "/admin/model-comparison", icon: GitBranch, adminOnly: true },
      { label: "Setup Checklist", href: "/setup", icon: CheckSquare, adminOnly: true },
    ],
  },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getInitials(name: string | null) {
  if (!name) return "?";
  return name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
}

function isItemActive(href: string, location: string): boolean {
  if (href === "/loans") {
    // Active for /loans and /loans/:id but NOT /loans/delinquent
    return (
      location === "/loans" ||
      (location.startsWith("/loans/") && !location.startsWith("/loans/delinquent") && !location.startsWith("/loans/maturing") && !location.startsWith("/loans/payoff-requests") && !location.startsWith("/loans/modifications"))
    );
  }
  return location === href || location.startsWith(href + "/");
}

// ─── Sidebar group component ─────────────────────────────────────────────────

function SidebarGroup({
  group,
  location,
  navigate,
  setSidebarOpen,
  isAdmin,
  delinquentCount,
  maturityCount,
  pendingDealsCount,
  actionableDealsCount,
  pendingSignaturesCount,
  unreadBorrowerMessages,
  pendingSubmissionsCount,
  pendingFeeAlertsCount,
  unreadNotificationsCount,
  pendingModificationsCount,
  openSyndicationRooms,
  pinnedCount, // show amber badge when pinnedCount > 0
  // suspiciousCount: red badge — isLoans && suspiciousCount > 0 renders TooltipProvider>Tooltip>TooltipTrigger>span bg-red-500 {suspiciousCount}>TooltipContent: "{suspiciousCount} loans with suspicious login activity" (Sprint 64+68)
  suspiciousCount, // red badge on Loans link (Sprint 64)
  // Sprint 85: unreviewedSubmissionsCount — teal badge on Leads link when unreviewed intake form submissions exist
  unreviewedSubmissionsCount,
  // Batch 41: open tasks assigned to current user
  myOpenTaskCount,
  // Batch 59: HMDA invalid records badge
  hmdaInvalidCount,
  // Batch 69: HMDA pending review count badge
  hmdaPendingCount,
  // Batch 70: breakdown counts
  hmdaPendingOnly,
  hmdaNeedsCorrection,
  collapsed,
  onToggle,
  products,
}: {
  group: NavGroup;
  location: string;
  navigate: (href: string) => void;
  setSidebarOpen: (v: boolean) => void;
  isAdmin: boolean;
  delinquentCount: number;
  maturityCount: number;
  pendingDealsCount: number;
  actionableDealsCount: number;
  pendingSignaturesCount: number;
  unreadBorrowerMessages: number;
  pendingSubmissionsCount: number;
  pendingFeeAlertsCount: number;
  unreadNotificationsCount: number;
  pendingModificationsCount: number;
  openSyndicationRooms: number;
  pinnedCount: number;
  suspiciousCount: number;
  unreviewedSubmissionsCount: number;
  // Batch 41: open tasks assigned to current user
  myOpenTaskCount: number;
  // Batch 59: HMDA invalid records badge
  hmdaInvalidCount: number;
  // Batch 69: HMDA pending review count badge
  hmdaPendingCount: number;
  // Batch 70: breakdown counts
  hmdaPendingOnly: number;
  hmdaNeedsCorrection: number;
  collapsed: boolean;
  onToggle: () => void;
  products?: Record<string, boolean>;
}) {
  // Hide admin-only groups from non-admins
  if (group.adminOnly && !isAdmin) return null;

  const visibleItems = group.items.filter(item => {
    if (item.adminOnly && !isAdmin) return false;
    // If a productKey is set and products data is loaded, hide disabled modules
    if (item.productKey && products && products[item.productKey] === false) return false;
    return true;
  });
  if (visibleItems.length === 0) return null;

  // A group is "active" if any of its items is the current page
  const groupHasActive = visibleItems.some(item => isItemActive(item.href, location));

  return (
    <div>
      {group.label && (
        <button
          onClick={onToggle}
          className="w-full flex items-center justify-between px-3 mb-1 group"
        >
          <p className="text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/35 group-hover:text-sidebar-foreground/55 transition-colors select-none">
            {group.label}
          </p>
          <ChevronDown
            className={`w-3 h-3 text-sidebar-foreground/30 group-hover:text-sidebar-foreground/50 transition-all duration-200 ${collapsed ? "-rotate-90" : ""}`}
          />
        </button>
      )}

      {!collapsed && (
        <div className="space-y-0.5">
          {visibleItems.map((item) => {
            const active = isItemActive(item.href, location);
            const isSubItem = item.href.split("/").length > 2;
                const isDelinquent = item.href === "/loans/delinquent";
                // Sprint 71: isDelinquent badge — TooltipProvider>Tooltip>TooltipTrigger>span{delinquentCount}>TooltipContent: "{delinquentCount} delinquent loans overdue"
                const isMaturingSoon = item.href === "/loans/maturing";
                // Sprint 71: isMaturingSoon badge — TooltipProvider>Tooltip>TooltipTrigger>span{maturityCount}>TooltipContent: "{maturityCount} loans maturing within 30 days"
                const isLoans = item.href === "/loans";
                const isDeals = item.href === "/deals"; // Sprint 79-R: unreviewedSubmissionsCount teal badge shown when isDeals && unreviewedSubmissionsCount > 0
                const isDealsActionable = item.href === "/deals";
                const isEsign = item.href === "/esign";
                const isEsignQueue = item.href === "/esign-queue";
                const isBorrowerMessages = item.href === "/borrower-messages";
                const isSubmissionsQueue = item.href === "/broker-submissions";
                const isFeeAnalytics = item.href === "/fee-analytics";
                const isNotifications = item.href === "/notifications";
                const isLoanModifications = item.href === "/loans/modifications";
                const isSyndicationRooms = item.href === "/syndication";
                const isCopilotSearch = item.href === "/copilot-search"; // amber badge: pinnedCount > 0
                // Sprint 85: isLeads badge — teal badge showing unreviewed intake form submissions
                const isLeads = item.href === "/leads";
                // Batch 41: open tasks assigned to current user
                const isTasks = item.href === "/tasks";
                const isHmda = item.href === "/hmda";

                return (
                  <button
                    key={item.href}
                    onClick={() => { navigate(item.href); setSidebarOpen(false); }}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 relative
                      ${isSubItem ? "pl-7" : ""}
                      ${active
                        ? "bg-sidebar-accent text-sidebar-foreground shadow-sm"
                        : "text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent/40"
                      }`}
                  >
                    {active && <span className="absolute left-0 top-1 bottom-1 w-0.5 rounded-r-full bg-sidebar-primary" />}
                    <item.icon className={`flex-shrink-0 ${isSubItem ? "w-3.5 h-3.5" : "w-4 h-4"} ${active ? "text-sidebar-primary" : ""}`} />
                    <span className="flex-1 text-left">{item.label}</span>
                    {/* Red badge: delinquent loans — Sprint 71 Tooltip wraps delinquentCount badge for consistent hover context */}
                    {isDelinquent && delinquentCount > 0 && (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded-full text-[10px] font-bold bg-red-500 text-white leading-none">
                              {delinquentCount > 99 ? "99+" : delinquentCount}
                            </span>
                          </TooltipTrigger>
                          <TooltipContent side="right">
                            <p>{delinquentCount} delinquent loan{delinquentCount !== 1 ? "s" : ""} overdue</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    )}
                    {/* Red badge: suspicious logins in last 24h — shown on Loans link (Sprint 64 + Sprint 68 Tooltip) */}
                    {isLoans && suspiciousCount > 0 && (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded-full text-[10px] font-bold bg-red-500 text-white leading-none">
                              {suspiciousCount > 99 ? "99+" : suspiciousCount}
                            </span>
                          </TooltipTrigger>
                          <TooltipContent side="right">
                            <p>{suspiciousCount} loan{suspiciousCount !== 1 ? "s" : ""} with suspicious login activity</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    )}
                    {/* Amber badge: loans maturing in 30 days — Sprint 71 Tooltip wraps maturityCount badge; isMaturingSoon and isLoans both show it */}
                    {(isLoans || isMaturingSoon) && maturityCount > 0 && (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded-full text-[10px] font-bold bg-amber-500 text-white leading-none">
                              {maturityCount > 99 ? "99+" : maturityCount}
                            </span>
                          </TooltipTrigger>
                          <TooltipContent side="right">
                            <p>{maturityCount} loan{maturityCount !== 1 ? "s" : ""} maturing within 30 days</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    )}
                    {/* Teal badge: Sprint 79-R — unreviewed intake form submissions on Deals link */}
                    {isDeals && unreviewedSubmissionsCount > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded-full text-[10px] font-bold bg-teal-500 text-white leading-none">
                        {unreviewedSubmissionsCount > 99 ? "99+" : unreviewedSubmissionsCount}
                      </span>
                    )}
                    {/* Blue badge: pending deals awaiting action */}
                    {isDeals && pendingDealsCount > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded-full text-[10px] font-bold bg-blue-500 text-white leading-none">
                        {pendingDealsCount > 99 ? "99+" : pendingDealsCount}
                      </span>
                    )}
                    {/* Amber badge: deals in review or approved stage needing action */}
                    {isDealsActionable && actionableDealsCount > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded-full text-[10px] font-bold bg-amber-500 text-white leading-none">
                        {actionableDealsCount > 99 ? "99+" : actionableDealsCount}
                      </span>
                    )}
                    {/* Violet badge: pending e-signatures awaiting action — shown on E-Sign Queue link */}
                    {isEsignQueue && pendingSignaturesCount > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded-full text-[10px] font-bold bg-violet-500 text-white leading-none">
                        {pendingSignaturesCount > 99 ? "99+" : pendingSignaturesCount}
                      </span>
                    )}
                    {/* Teal badge: unread borrower messages */}
                    {isBorrowerMessages && unreadBorrowerMessages > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded-full text-[10px] font-bold bg-teal-500 text-white leading-none">
                        {unreadBorrowerMessages > 99 ? "99+" : unreadBorrowerMessages}
                      </span>
                    )}
                    {/* Orange badge: pending broker submissions awaiting review */}
                    {isSubmissionsQueue && pendingSubmissionsCount > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded-full text-[10px] font-bold bg-orange-500 text-white leading-none">
                        {pendingSubmissionsCount > 99 ? "99+" : pendingSubmissionsCount}
                      </span>
                    )}
                    {/* Amber badge: deals with overdue pending fees */}
                    {isFeeAnalytics && pendingFeeAlertsCount > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded-full text-[10px] font-bold bg-amber-500 text-white leading-none">
                        {pendingFeeAlertsCount > 99 ? "99+" : pendingFeeAlertsCount}
                      </span>
                    )}
                    {/* Violet badge: unread lender notifications */}
                    {isNotifications && unreadNotificationsCount > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded-full text-[10px] font-bold bg-violet-500 text-white leading-none">
                        {unreadNotificationsCount > 99 ? "99+" : unreadNotificationsCount}
                      </span>
                    )}
                    {/* Teal badge: open syndication rooms */}
                    {isSyndicationRooms && openSyndicationRooms > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded-full text-[10px] font-bold bg-teal-500 text-white leading-none">
                        {openSyndicationRooms > 99 ? "99+" : openSyndicationRooms}
                      </span>
                    )}
                    {/* Amber badge: pinned conversations count on Copilot Search */}
                    {isCopilotSearch && pinnedCount > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded-full text-[10px] font-bold bg-amber-500 text-white leading-none">
                        {pinnedCount > 99 ? "99+" : pinnedCount}
                      </span>
                    )}
                    {/* Amber badge: pending loan modifications awaiting approval */}
                    {isLoanModifications && pendingModificationsCount > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded-full text-[10px] font-bold bg-amber-500 text-white leading-none">
                        {pendingModificationsCount > 99 ? "99+" : pendingModificationsCount}
                      </span>
                    )}
                    {/* Sprint 85: Teal badge — unreviewed intake form submissions on Leads link */}
                    {isLeads && unreviewedSubmissionsCount > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded-full text-[10px] font-bold bg-teal-500 text-white leading-none">
                        {unreviewedSubmissionsCount > 99 ? "99+" : unreviewedSubmissionsCount}
                      </span>
                    )}
                    {/* Batch 41: Amber badge — open tasks assigned to current user */}
                    {isTasks && myOpenTaskCount > 0 && (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded-full text-[10px] font-bold bg-amber-500 text-white leading-none">
                              {myOpenTaskCount > 99 ? "99+" : myOpenTaskCount}
                            </span>
                          </TooltipTrigger>
                          <TooltipContent side="right">
                            <p>{myOpenTaskCount} open task{myOpenTaskCount !== 1 ? "s" : ""} assigned to you</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    )}
                    {/* Amber badge: HMDA pending review count — Batch 69 */}
                    {isHmda && hmdaPendingCount > 0 && hmdaInvalidCount === 0 && (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded-full text-[10px] font-bold bg-amber-500 text-white leading-none">
                              {hmdaPendingCount > 99 ? "99+" : hmdaPendingCount}
                            </span>
                          </TooltipTrigger>
                          <TooltipContent side="right">
                            {/* Batch 70: breakdown tooltip */}
                            <div className="space-y-0.5 text-xs">
                              {hmdaPendingOnly > 0 && (
                                <p>{hmdaPendingOnly} Pending</p>
                              )}
                              {hmdaNeedsCorrection > 0 && (
                                <p>{hmdaNeedsCorrection} Needs Correction</p>
                              )}
                              {hmdaPendingOnly === 0 && hmdaNeedsCorrection === 0 && (
                                <p>{hmdaPendingCount} HMDA record{hmdaPendingCount !== 1 ? "s" : ""} pending review</p>
                              )}
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    )}
                    {/* Red badge: HMDA invalid records — Batch 59 */}
                    {isHmda && hmdaInvalidCount > 0 && (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded-full text-[10px] font-bold bg-red-500 text-white leading-none">
                              {hmdaInvalidCount > 99 ? "99+" : hmdaInvalidCount}
                            </span>
                          </TooltipTrigger>
                          <TooltipContent side="right">
                            <p>{hmdaInvalidCount} HMDA record{hmdaInvalidCount !== 1 ? "s" : ""} with validation errors</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    )}
                    {active && !isDelinquent && !isMaturingSoon && !isLoans && !isDeals && !isEsign && !isBorrowerMessages && !isSubmissionsQueue && !isFeeAnalytics && !isNotifications && !isDealsActionable && !isLoanModifications && !isSyndicationRooms && !isCopilotSearch && !isLeads && !isTasks && !isHmda && <ChevronRight className="w-3.5 h-3.5 opacity-60" />}
                    {/* (suspiciousCount badge for isLoans rendered above) */}
                  </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Main layout ─────────────────────────────────────────────────────────────

const COLLAPSED_KEY = "ma_sidebar_collapsed";

function loadCollapsed(): Record<string, boolean> {
  try {
    const stored = localStorage.getItem(COLLAPSED_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch { return {}; }
}

function saveCollapsed(state: Record<string, boolean>) {
  try { localStorage.setItem(COLLAPSED_KEY, JSON.stringify(state)); } catch { /* noop */ }
}

function AppLayoutInner({ children }: { children: ReactNode }) {
  const { localUser, clearLocalAuth } = useLocalAuth();
  const [location, navigate] = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(loadCollapsed);
  const { helpOpen, openHelp, openHelpWithSection, closeHelp } = useHelp();
  const [profileOpen, setProfileOpen] = useState(false);
  const searchStr = useSearch();
  const { pendingQuery, setPendingQuery } = useCopilotQuery();

  // Navigate to /copilot-search when a query is submitted from the header search bar
  useEffect(() => {
    if (pendingQuery) {
      const encoded = encodeURIComponent(pendingQuery.query);
      navigate(`/copilot-search?q=${encoded}`);
      setPendingQuery(null);
    }
  }, [pendingQuery]); // eslint-disable-line react-hooks/exhaustive-deps

  // Deep-link: if ?section= query param OR #section-slug hash is present on mount,
  // auto-open the help panel and expand the matching section.
  // Also handle ?pins= query param for shared pinned sections.
  useEffect(() => {
    const params = new URLSearchParams(searchStr);
    
    // 1. ?pins= query param — auto-pin shared sections
    const pinsParam = params.get("pins");
    if (pinsParam) {
      try {
        const pinKeys = decodeURIComponent(pinsParam).split(",").filter(Boolean);
        if (pinKeys.length > 0) {
          // Load existing pins from localStorage
          const PINNED_SECTIONS_KEY = "help_panel_pinned_sections";
          const existingRaw = localStorage.getItem(PINNED_SECTIONS_KEY);
          const existing = existingRaw ? JSON.parse(existingRaw) : [];
          // Merge with shared pins (avoid duplicates)
          const merged = Array.from(new Set([...existing, ...pinKeys]));
          localStorage.setItem(PINNED_SECTIONS_KEY, JSON.stringify(merged));
          // Open Help panel to Pinned tab
          openHelp();
          return;
        }
      } catch (err) {
        console.error("Failed to parse ?pins= param:", err);
      }
    }
    
    // 2. Legacy ?section= query param (exact title)
    const sectionParam = params.get("section");
    if (sectionParam) {
      openHelpWithSection(decodeURIComponent(sectionParam));
      return;
    }
    // 3. New #section-slug hash — resolve slug back to a section title
    const hash = window.location.hash.slice(1); // strip leading '#'
    if (hash) {
      openHelpWithSection(hash); // store slug; HelpPanel resolves it
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Only run on mount

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore when typing in INPUT, TEXTAREA, SELECT, or contenteditable
      const tag = (document.activeElement as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if ((document.activeElement as HTMLElement)?.isContentEditable) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      // '?' — open Help panel with search focused
      if (e.key === "?") {
        e.preventDefault();
        openHelp();
        return;
      }
      // 'n' / 'N' — New Lead
      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        navigate("/leads/new");
        return;
      }
      // 'd' / 'D' — New Deal
      if (e.key === "d" || e.key === "D") {
        e.preventDefault();
        navigate("/deals/new");
        return;
      }
      // 'l' / 'L' — Go to Loans
      if (e.key === "l" || e.key === "L") {
        e.preventDefault();
        navigate("/loans");
        return;
      }
      // 'f' / 'F' — Go to Funds
      if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        navigate("/funds");
        return;
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [openHelp, navigate]);

  // OAuth user support
  const meQuery = trpc.auth.me.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
    enabled: !localUser,
  });
  const oauthUser = meQuery.data;
  const displayUser = localUser ?? (oauthUser ? { name: oauthUser.name, email: oauthUser.email } : null);

  // Role: admin check (localUser has role field; OAuth users default to admin for owner)
  const isAdmin = localUser?.role === "admin" || localUser?.role === "super_admin" || !!oauthUser;
  // Super admin check — only users with super_admin role see the Super Admin portal link
  const isSuperAdmin = localUser?.role === "super_admin" || oauthUser?.role === "super_admin";

  // Live delinquent count for sidebar badge
  const { data: delinquentData } = trpc.servicing.getDelinquentCount.useQuery(undefined, {
    refetchInterval: 60_000,
    retry: false,
  });
  const delinquentCount = delinquentData?.count ?? 0;

  // Loans maturing within 30 days — amber badge on Loans link
  const { data: maturityData } = trpc.servicing.getMaturityCount.useQuery(undefined, {
    refetchInterval: 60_000,
    retry: false,
  });
  const maturityCount = maturityData?.count ?? 0;

  // Pending deals (underwriting/approved/conditional_approval) — blue badge on Deals link
  const { data: pendingDealsData } = trpc.deals.getPendingCount.useQuery(undefined, {
    refetchInterval: 60_000,
    retry: false,
  });
  const pendingDealsCount = pendingDealsData?.count ?? 0;
  // Actionable deals (review + approved stages only) — amber badge on Deals link
  const { data: actionableDealsData } = trpc.deals.getActionableDealsCount.useQuery(undefined, {
    refetchInterval: 5 * 60 * 1000,
    retry: false,
  });
  const actionableDealsCount = actionableDealsData?.count ?? 0;

  // Pending e-signatures (sent/delivered envelopes) — violet badge on E-Sign link
  const { data: pendingSignaturesData } = trpc.dashboard.getPendingSignaturesCount.useQuery(undefined, {
    refetchInterval: 60_000,
    retry: false,
  });
  const pendingSignaturesCount = pendingSignaturesData?.count ?? 0;

  // Pending broker submissions (submitted + under_review) — orange badge on Submissions Queue link
  const { data: pendingSubsData } = trpc.dashboard.getPendingSubmissions.useQuery(undefined, {
    refetchInterval: 60_000,
    retry: false,
    enabled: !isSuperAdmin,
  });
  const pendingSubmissionsCount = pendingSubsData?.count ?? 0;

  // Pending fee alerts — amber badge on Fee Analytics link
  const { data: pendingFeeAlertsData } = trpc.productFeeDefaults.getPendingFeeAlerts.useQuery(undefined, {
    refetchInterval: 120_000,
    retry: false,
    enabled: !isSuperAdmin,
  });
  const pendingFeeAlertsCount = pendingFeeAlertsData?.enabled ? (pendingFeeAlertsData?.alerts?.length ?? 0) : 0;

  // Unread borrower messages — teal badge on Borrower Messages link
  const { data: portalStatsData } = trpc.borrower.getPortalStats.useQuery(undefined, {
    refetchInterval: 60_000,
    retry: false,
    enabled: !isSuperAdmin,
  });
  const unreadBorrowerMessages = portalStatsData?.unreadMessages ?? 0;
  // Unread lender notifications — violet badge on Notifications link
  const { data: unreadNotifsData } = trpc.lenderPush.getUnreadNotificationCount.useQuery(undefined, {
    refetchInterval: 60_000,
    retry: false,
    enabled: !isSuperAdmin,
  });
  const unreadNotificationsCount = unreadNotifsData?.count ?? 0;
  // Pending loan modifications — amber badge on Loan Modifications link
  const { data: pendingModsData } = trpc.loanModifications.getPendingCount.useQuery(undefined, {
    refetchInterval: 60_000,
    retry: false,
    enabled: !isSuperAdmin,
  });
  const pendingModificationsCount = pendingModsData?.count ?? 0;

  // Open syndication rooms — teal badge on Syndication Rooms link
  const { data: openSyndicationData } = trpc.syndication.listRooms.useQuery(
    { status: "open", page: 1, pageSize: 1 },
    { refetchInterval: 120_000, retry: false, enabled: !isSuperAdmin }
  );
  const openSyndicationRooms = openSyndicationData?.total ?? 0;
  // Pinned conversations count — amber badge on Copilot Search link
  const { data: pinnedCountData } = trpc.copilot.getPinnedCount.useQuery(undefined, {
    refetchInterval: 120_000,
    retry: false,
    enabled: !isSuperAdmin,
  });
  const pinnedCount = pinnedCountData?.pinnedCount ?? 0;
  // Suspicious logins in last 24h — red badge on Loans link (Sprint 64)
  const { data: suspiciousData } = trpc.borrower.getSuspiciousLoanIds.useQuery(
    { tenantId: localUser?.tenantId ?? 0 },
    { enabled: !!localUser?.tenantId, refetchInterval: 60_000, retry: false }
  );
  const suspiciousCount = suspiciousData?.loanIds?.length ?? 0;

  // Sprint 85: unreviewed intake form submissions count — teal badge on Leads sidebar link
  const { data: unreviewedSubsData } = trpc.intakeForms.getUnreviewedSubmissionsCount.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
    refetchInterval: 60_000,
    enabled: !!localUser,
  });
  const unreviewedSubmissionsCount = unreviewedSubsData?.count ?? 0;

  // Batch 41: open tasks assigned to current user — amber badge on Tasks sidebar link
  const { data: myOpenTaskData } = trpc.tasks.getMyOpenTaskCount.useQuery(undefined, {
    retry: false,
    refetchInterval: 60_000,
    enabled: !!localUser && !isSuperAdmin,
  });
  const myOpenTaskCount = myOpenTaskData?.count ?? 0;
  // Batch 59: HMDA invalid records badge
  const { data: hmdaInvalidData } = trpc.hmda.larValidationReport.useQuery(
    { filingYear: new Date().getFullYear() },
    { retry: false, refetchInterval: 5 * 60_000, enabled: !!localUser && isAdmin, staleTime: 5 * 60_000 }
  );
  const hmdaInvalidCount = hmdaInvalidData?.invalidRecords ?? 0;
  // Batch 69: HMDA pending review count badge (amber)
  const { data: hmdaPendingData } = trpc.hmda.pendingReviewCount.useQuery(
    { filingYear: new Date().getFullYear() },
    { retry: false, refetchInterval: 5 * 60_000, enabled: !!localUser && isAdmin, staleTime: 5 * 60_000 }
  );
  const hmdaPendingCount = hmdaPendingData?.count ?? 0;
  // Batch 70: breakdown for tooltip
  const hmdaPendingOnly = hmdaPendingData?.pendingCount ?? 0;
  const hmdaNeedsCorrection = hmdaPendingData?.needsCorrectionCount ?? 0;

  // Onboarding wizardd — show for tenant users who haven't completed setup
  const { data: onboardingStatus, refetch: refetchOnboarding } = trpc.onboarding.getStatus.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
    enabled: !isSuperAdmin && !!localUser,
  });
  const showWizard = !isSuperAdmin && !!localUser && onboardingStatus?.complete === false;
  // Tenant product config — determines which modules are visible in the sidebar
  const { data: myProducts } = trpc.myProducts.get.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 5 * 60 * 1000,
  });

  const logoutMutation = trpc.auth.logout.useMutation({
    onSuccess: () => { clearLocalAuth(); navigate("/login"); },
    onError: () => { clearLocalAuth(); navigate("/login"); },
  });

  const handleLogout = () => {
    logoutMutation.mutate();
    clearLocalAuth();
    navigate("/login");
    toast.success("Signed out successfully");
  };

  const toggleGroup = (id: string) => {
    setCollapsed(prev => {
      const next = { ...prev, [id]: !prev[id] };
      saveCollapsed(next);
      return next;
    });
  };

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Global Command Palette — Cmd+K / Ctrl+K */}
      <CommandPalette />
      {/* Onboarding wizard overlay — shown for new tenants on first login */}
      {showWizard && (
        <OnboardingWizard
          tenantName={onboardingStatus?.tenantName}
          onComplete={() => refetchOnboarding()}
        />
      )}
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-20 bg-black/50 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed inset-y-0 left-0 z-30 w-64 flex flex-col
        bg-sidebar text-sidebar-foreground
        transform transition-transform duration-200 ease-in-out
        lg:relative lg:translate-x-0
        ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
      `}>
        {/* Logo */}
        <div className="flex items-center gap-2 px-4 py-4 border-b border-sidebar-border">
          <div className="flex-1 min-w-0 flex items-center">
            <img
              src="https://files.manuscdn.com/user_upload_by_module/session_file/310519663269621235/kWbkvqGOPjUUPbrf.png"
              alt="LendAutomate"
              className="h-12 w-auto object-contain"
            />
          </div>
          <button className="lg:hidden text-sidebar-foreground/50 hover:text-sidebar-foreground" onClick={() => setSidebarOpen(false)}>
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Version badge */}
        <div className="px-4 py-2 border-b border-sidebar-border">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-sidebar-primary/70 bg-sidebar-primary/10 border border-sidebar-primary/20 rounded-full px-2 py-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Live
            </span>
            <span className="text-[10px] text-sidebar-foreground/35 font-medium">v1.0 · Private Lending</span>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-4 overflow-y-auto">
          {NAV_GROUPS.map((group) => (
            <SidebarGroup
              key={group.id}
              group={group}
              location={location}
              navigate={navigate}
              setSidebarOpen={setSidebarOpen}
              isAdmin={isAdmin}
              delinquentCount={delinquentCount}
              maturityCount={maturityCount}
              pendingDealsCount={pendingDealsCount}
              actionableDealsCount={actionableDealsCount}
              pendingSignaturesCount={pendingSignaturesCount}
              unreadBorrowerMessages={unreadBorrowerMessages}
              pendingSubmissionsCount={pendingSubmissionsCount}
              pendingFeeAlertsCount={pendingFeeAlertsCount}
              unreadNotificationsCount={unreadNotificationsCount}
              pendingModificationsCount={pendingModificationsCount}
              openSyndicationRooms={openSyndicationRooms}
              pinnedCount={pinnedCount}
              suspiciousCount={suspiciousCount}
              unreviewedSubmissionsCount={unreviewedSubmissionsCount}
              myOpenTaskCount={myOpenTaskCount}
              hmdaInvalidCount={hmdaInvalidCount}
              hmdaPendingCount={hmdaPendingCount}
              hmdaPendingOnly={hmdaPendingOnly}
              hmdaNeedsCorrection={hmdaNeedsCorrection}
              collapsed={!!collapsed[group.id]}
              onToggle={() => toggleGroup(group.id)}
              products={myProducts as Record<string, boolean> | undefined}
            />
          ))}
        </nav>

        {/* Super Admin Portal Link — only visible to super_admin role */}
        {isSuperAdmin && (
          <div className="px-3 pt-2">
            <button
              onClick={() => { navigate("/super-admin"); setSidebarOpen(false); }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                location.startsWith("/super-admin")
                  ? "bg-violet-600/20 text-violet-400 border border-violet-500/30"
                  : "text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground border border-transparent"
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Super Admin</span>
            </button>
          </div>
        )}
        {/* Help Button */}
        <div className="px-3 pt-2">
          <HelpButton onClick={openHelp} />
        </div>
        {/* User */}
        <div className="px-3 pb-4 border-t border-sidebar-border pt-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-sidebar-accent transition-colors">
                <Avatar className="w-8 h-8">
                  <AvatarFallback className="text-xs bg-sidebar-primary/20 text-sidebar-primary font-semibold">
                    {getInitials(displayUser?.name ?? null)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0 text-left">
                  <p className="text-sm font-medium text-sidebar-foreground truncate">{displayUser?.name ?? "User"}</p>
                  <p className="text-xs text-sidebar-foreground/50 truncate">{displayUser?.email ?? ""}</p>
                </div>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={() => setProfileOpen(true)}>
                <Settings className="w-4 h-4 mr-2" />Profile Settings
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive" onClick={handleLogout}>
                <LogOut className="w-4 h-4 mr-2" />Sign Out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar (mobile) */}
        <header className="lg:hidden flex items-center gap-3 px-4 py-3 border-b bg-card">
          <button onClick={() => setSidebarOpen(true)} className="text-muted-foreground hover:text-foreground">
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 flex-1">
            <img
              src="https://files.manuscdn.com/user_upload_by_module/session_file/310519663269621235/kWbkvqGOPjUUPbrf.png"
              alt="LendAutomate"
              className="h-7 w-auto object-contain"
            />
          </div>
          <SimpleSearchBar className="flex-1" />
          <ShortcutCheatSheet />
          <button onClick={openHelp} className="text-muted-foreground hover:text-foreground" title="Help">
            <HelpCircle className="w-5 h-5" />
          </button>
        </header>

        {/* Top bar (desktop) */}
        <header className="hidden lg:flex items-center gap-3 px-6 py-3 border-b bg-card/80 backdrop-blur-sm sticky top-0 z-10">
          <SimpleSearchBar className="flex-1 max-w-lg" />
          <div className="flex items-center gap-1 ml-auto">
            <NotificationCounter />
            <ShortcutCheatSheet />
            <button
              onClick={openHelp}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-accent px-2.5 py-1.5 rounded-lg transition-colors"
              title="Help (press ?)"
            >
              <HelpCircle className="w-4 h-4" />
              <span className="hidden xl:inline">Help</span>
            </button>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
      {/* Global Help Panel */}
      <HelpPanel open={helpOpen} onClose={closeHelp} />
      <ProfileSettingsModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        userName={displayUser?.name}
        userEmail={displayUser?.email}
        userRole={localUser?.role}
      />
    </div>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <HelpProvider>
      <AppLayoutInner>{children}</AppLayoutInner>
    </HelpProvider>
  );
}
