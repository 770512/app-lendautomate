import React from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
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
  ChevronRight,
  AlertTriangle,
  Wrench,
  FileDown,
  Tag,
  ShieldAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";

const navItems = [
  {
    label: "Dashboard",
    href: "/super-admin",
    icon: LayoutDashboard,
  },
  {
    label: "Tenants",
    href: "/super-admin/tenants",
    icon: Building2,
  },
  {
    label: "Users",
    href: "/super-admin/users",
    icon: Users,
  },
  {
    label: "Subscriptions",
    href: "/super-admin/subscriptions",
    icon: CreditCard,
  },
  {
    label: "Monitoring",
    href: "/super-admin/monitoring",
    icon: Activity,
  },
  {
    label: "Configuration",
    href: "/super-admin/config",
    icon: Settings,
  },
  {
    label: "Support Tools",
    href: "/super-admin/support",
    icon: Wrench,
  },
  {
    label: "Copilot Audit Log",
    href: "/super-admin/copilot-audit",
    icon: FileDown,
  },
  {
    label: "Copilot Tag Manager",
    href: "/super-admin/copilot-tags",
    icon: Tag,
  },
  {
    label: "KYC Overrides",
    href: "/super-admin/kyc-overrides",
    icon: ShieldAlert,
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

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 flex-shrink-0 flex flex-col bg-slate-900 border-r border-slate-800">
        {/* Logo / Brand */}
        <div className="px-5 py-5 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center shadow-lg">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-sm font-bold text-white leading-tight">Super Admin</p>
              <p className="text-xs text-slate-400 leading-tight">LendAutomate Platform</p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = item.href === "/super-admin"
              ? location === "/super-admin"
              : location.startsWith(item.href);
            const isConfigItem = item.href === "/super-admin/config";
            const showFailedBadge = isConfigItem && failedWebhookCount > 0;
            return (
              <Link key={item.href} href={item.href}>
                <div
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer transition-all",
                    isActive
                      ? "bg-violet-600/20 text-violet-300 border border-violet-600/30"
                      : "text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                  )}
                >
                  <item.icon className={cn("w-4 h-4 flex-shrink-0", isActive ? "text-violet-400" : "")} />
                  <span className="flex-1">{item.label}</span>
                  {showFailedBadge && (
                    <span
                      className="ml-auto inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold bg-red-600 text-white leading-none"
                      title={`${failedWebhookCount} failed webhook event${failedWebhookCount !== 1 ? 's' : ''} in the last 24h`}
                    >
                      {failedWebhookCount > 99 ? '99+' : failedWebhookCount}
                    </span>
                  )}
                  {isActive && !showFailedBadge && <ChevronRight className="w-3 h-3 ml-auto text-violet-400" />}
                </div>
              </Link>
            );
          })}
        </nav>

        {/* User Footer */}
        <div className="px-3 py-4 border-t border-slate-800">
          <div className="flex items-center gap-3 px-2 mb-3">
            <div className="w-8 h-8 rounded-full bg-violet-600 flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
              {user?.name?.charAt(0)?.toUpperCase() ?? "S"}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-white truncate">{user?.name ?? "Super Admin"}</p>
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-violet-500/50 text-violet-400 mt-0.5">
                super_admin
              </Badge>
            </div>
          </div>
          <Link href="/dashboard">
            <Button variant="ghost" size="sm" className="w-full justify-start text-slate-400 hover:text-white text-xs mb-1">
              ← Back to Platform
            </Button>
          </Link>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start text-slate-400 hover:text-red-400 text-xs"
            onClick={() => logoutMutation.mutate()}
          >
            <LogOut className="w-3.5 h-3.5 mr-2" />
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
