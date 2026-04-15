import React from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Building2,
  Users,
  CreditCard,
  Activity,
  Settings,
  Shield,
  LogOut,
  FileDown,
  Tag,
  ShieldAlert,
  Wrench,
  ChevronLeft,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";

// ── Grouped navigation structure ────────────────────────────────────────────

const NAV_SECTIONS = [
  {
    label: "Overview",
    items: [
      { label: "Dashboard", href: "/super-admin", icon: LayoutDashboard, exact: true },
      { label: "Monitoring", href: "/super-admin/monitoring", icon: Activity },
    ],
  },
  {
    label: "Tenant Management",
    items: [
      { label: "Tenants", href: "/super-admin/tenants", icon: Building2 },
      { label: "Users", href: "/super-admin/users", icon: Users },
      { label: "Subscriptions", href: "/super-admin/subscriptions", icon: CreditCard },
    ],
  },
  {
    label: "Platform",
    items: [
      { label: "Configuration", href: "/super-admin/config", icon: Settings, badgeKey: "failedWebhook" },
      { label: "Support Tools", href: "/super-admin/support", icon: Wrench },
      { label: "KYC Overrides", href: "/super-admin/kyc-overrides", icon: ShieldAlert },
    ],
  },
  {
    label: "Copilot",
    items: [
      { label: "Audit Log", href: "/super-admin/copilot-audit", icon: FileDown },
      { label: "Tag Manager", href: "/super-admin/copilot-tags", icon: Tag },
    ],
  },
];

export function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const logoutMutation = trpc.auth.logout.useMutation({ onSuccess: logout });

  // Poll for failed webhook events in last 24h every 60s for sidebar badge
  const { data: failedWebhookData } = trpc.superAdmin.getFailedWebhookCount.useQuery(undefined, {
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
  const failedWebhookCount = failedWebhookData?.count ?? 0;

  const getBadge = (badgeKey?: string) => {
    if (badgeKey === "failedWebhook" && failedWebhookCount > 0) {
      return failedWebhookCount > 99 ? "99+" : String(failedWebhookCount);
    }
    return null;
  };

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-60 flex-shrink-0 flex flex-col bg-slate-900 border-r border-slate-800/80">
        {/* Logo / Brand */}
        <div className="px-4 py-4 border-b border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center shadow-lg flex-shrink-0">
              <Shield className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white leading-tight">Super Admin</p>
              <p className="text-[10px] text-slate-500 leading-tight mt-0.5 truncate">LendAutomate Platform</p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-2 py-3 overflow-y-auto space-y-4">
          {NAV_SECTIONS.map((section) => (
            <div key={section.label}>
              {/* Section header */}
              <p className="px-3 mb-1 text-[10px] font-semibold uppercase tracking-widest text-slate-600 select-none">
                {section.label}
              </p>
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const isActive = item.exact
                    ? location === item.href
                    : location.startsWith(item.href);
                  const badge = getBadge((item as { badgeKey?: string }).badgeKey);
                  return (
                    <Link key={item.href} href={item.href}>
                      <div
                        className={cn(
                          "relative flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium cursor-pointer transition-all duration-150",
                          isActive
                            ? "bg-violet-600/15 text-violet-300"
                            : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/70"
                        )}
                      >
                        {/* Left active indicator */}
                        {isActive && (
                          <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r-full bg-violet-500" />
                        )}
                        <item.icon
                          className={cn(
                            "w-4 h-4 flex-shrink-0 transition-colors",
                            isActive ? "text-violet-400" : "text-slate-500"
                          )}
                        />
                        <span className="flex-1 truncate">{item.label}</span>
                        {badge && (
                          <span
                            className="ml-auto inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold bg-red-600 text-white leading-none badge-urgent"
                            title={`${failedWebhookCount} failed webhook event${failedWebhookCount !== 1 ? "s" : ""} in the last 24h`}
                          >
                            {badge}
                          </span>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* User Footer */}
        <div className="px-2 py-3 border-t border-slate-800/80 space-y-1">
          {/* User info */}
          <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-slate-800/50 mb-2">
            <div className="w-7 h-7 rounded-full bg-violet-600 flex items-center justify-center text-[11px] font-bold text-white flex-shrink-0">
              {user?.name?.charAt(0)?.toUpperCase() ?? "S"}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-white truncate">{user?.name ?? "Super Admin"}</p>
              <Badge
                variant="outline"
                className="text-[9px] px-1.5 py-0 border-violet-500/40 text-violet-400 mt-0.5 h-4"
              >
                super_admin
              </Badge>
            </div>
          </div>
          <Link href="/dashboard">
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start text-slate-400 hover:text-white hover:bg-slate-800 text-xs h-8"
            >
              <ChevronLeft className="w-3.5 h-3.5 mr-1.5" />
              Back to Platform
            </Button>
          </Link>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start text-slate-400 hover:text-red-400 hover:bg-red-500/10 text-xs h-8"
            onClick={() => logoutMutation.mutate()}
          >
            <LogOut className="w-3.5 h-3.5 mr-1.5" />
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto bg-slate-950">
        {children}
      </main>
    </div>
  );
}
