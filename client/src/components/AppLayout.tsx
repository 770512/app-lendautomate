import { useLocalAuth } from "@/contexts/AuthContext";
import { useLocation } from "wouter";
import { useEffect, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  LayoutDashboard, Users, Shield, Building2, Activity,
  LogOut, ChevronRight, Menu, X, Settings, UserPlus,
  Briefcase, DollarSign, PieChart, UserCheck, Home, BarChart2, Zap
} from "lucide-react";
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

const NAV_ITEMS = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Leads", href: "/leads", icon: UserPlus },
  { label: "Deals", href: "/deals", icon: Briefcase },
  { label: "Loans", href: "/loans", icon: DollarSign },
  { label: "Funds", href: "/funds", icon: PieChart },
  { label: "Investors", href: "/investors", icon: UserCheck },
  { label: "Investor Portal", href: "/investor-portal", icon: Building2 },
  { label: "Borrower Portal", href: "/borrower", icon: Home },
  { label: "Reports", href: "/reports", icon: BarChart2 },
  { label: "Automation", href: "/automation", icon: Zap },
  { label: "Users", href: "/users", icon: Users },
  { label: "Roles & Permissions", href: "/roles", icon: Shield },
  { label: "Tenant Config", href: "/tenants", icon: Building2 },
  { label: "Audit Log", href: "/audit", icon: Activity },
];

function getInitials(name: string | null) {
  if (!name) return "?";
  return name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
}

export default function AppLayout({ children }: { children: ReactNode }) {
  const { localUser, clearLocalAuth } = useLocalAuth();
  const [location, navigate] = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Support OAuth users who don't have a localUser in localStorage
  const meQuery = trpc.auth.me.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
    enabled: !localUser,
  });
  const oauthUser = meQuery.data;

  // Unified display user: prefer localUser (email/password), fall back to OAuth user
  const displayUser = localUser ?? (oauthUser ? { name: oauthUser.name, email: oauthUser.email } : null);

  const logoutMutation = trpc.auth.logout.useMutation({
    onSuccess: () => {
      clearLocalAuth();
      navigate("/login");
    },
    onError: () => {
      clearLocalAuth();
      navigate("/login");
    },
  });

  const handleLogout = () => {
    logoutMutation.mutate();
    clearLocalAuth();
    navigate("/login");
    toast.success("Signed out successfully");
  };

  return (
    <div className="flex h-screen overflow-hidden bg-background">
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
        <div className="flex items-center gap-3 px-5 py-5 border-b border-sidebar-border">
          <div className="w-9 h-9 rounded-xl bg-sidebar-primary flex items-center justify-center flex-shrink-0">
            <Building2 className="w-5 h-5 text-sidebar-primary-foreground" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-bold text-sm text-sidebar-foreground truncate" style={{ fontFamily: "var(--font-heading)" }}>
              Lend Automate
            </p>
            <p className="text-xs text-sidebar-foreground/50">Private Lending Platform</p>
          </div>
          <button className="lg:hidden text-sidebar-foreground/50 hover:text-sidebar-foreground" onClick={() => setSidebarOpen(false)}>
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Phase badge */}
        <div className="px-5 py-3 border-b border-sidebar-border">
          <Badge className="text-xs bg-sidebar-primary/20 text-sidebar-primary border-sidebar-primary/30">
            Phase 1 — IAM & Config
          </Badge>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const isActive = location === item.href || location.startsWith(item.href + "/");
            return (
              <button
                key={item.href}
                onClick={() => { navigate(item.href); setSidebarOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150
                  ${isActive
                    ? "bg-sidebar-accent text-sidebar-foreground"
                    : "text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent/50"
                  }`}
              >
                <item.icon className="w-4 h-4 flex-shrink-0" />
                <span className="flex-1 text-left">{item.label}</span>
                {isActive && <ChevronRight className="w-3.5 h-3.5 opacity-60" />}
              </button>
            );
          })}
        </nav>

        {/* Coming Soon */}
        <div className="px-3 pb-3">
          <div className="px-3 py-2 rounded-lg border border-sidebar-border/50">
            <p className="text-xs font-semibold text-sidebar-foreground/40 uppercase tracking-wider mb-2">Coming in Phase 2</p>
            {["Loan Origination", "Underwriting", "Loan Servicing", "Fund Management"].map((item) => (
              <button key={item} className="w-full flex items-center gap-2 py-1.5 text-xs text-sidebar-foreground/30 hover:text-sidebar-foreground/50 transition-colors"
                onClick={() => toast.info(`${item} — Coming in Phase 2`)}>
                <div className="w-1.5 h-1.5 rounded-full bg-sidebar-foreground/20" />
                {item}
              </button>
            ))}
          </div>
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
              <DropdownMenuItem onClick={() => toast.info("Profile settings coming soon")}>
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
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-primary" />
            <span className="font-semibold text-sm">Lend Automate</span>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
