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
  Briefcase, DollarSign, PieChart, UserCheck, Home, BarChart2, Zap,
  AlertTriangle,
} from "lucide-react";
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

// Grouped navigation structure
const NAV_GROUPS = [
  {
    label: null, // no header for the top-level item
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    ],
  },
  {
    label: "Origination",
    items: [
      { label: "Leads", href: "/leads", icon: UserPlus },
      { label: "Deals", href: "/deals", icon: Briefcase },
    ],
  },
  {
    label: "Servicing",
    items: [
      { label: "Loans", href: "/loans", icon: DollarSign },
      { label: "Delinquent Loans", href: "/loans/delinquent", icon: AlertTriangle },
    ],
  },
  {
    label: "Fund Management",
    items: [
      { label: "Funds", href: "/funds", icon: PieChart },
      { label: "Investors", href: "/investors", icon: UserCheck },
      { label: "Investor Portal", href: "/investor-portal", icon: Building2 },
      { label: "Borrower Portal", href: "/borrower", icon: Home },
    ],
  },
  {
    label: "Analytics",
    items: [
      { label: "Reports", href: "/reports", icon: BarChart2 },
      { label: "Automation", href: "/automation", icon: Zap },
    ],
  },
  {
    label: "Admin",
    items: [
      { label: "Users", href: "/users", icon: Users },
      { label: "Roles & Permissions", href: "/roles", icon: Shield },
      { label: "Tenant Config", href: "/tenants", icon: Building2 },
      { label: "Audit Log", href: "/audit", icon: Activity },
    ],
  },
];

function getInitials(name: string | null) {
  if (!name) return "?";
  return name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
}

function NavItem({
  item,
  isActive,
  onClick,
}: {
  item: { label: string; href: string; icon: React.ElementType };
  isActive: boolean;
  onClick: () => void;
}) {
  const isSubItem = item.href.split("/").length > 2; // e.g. /loans/delinquent
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors duration-150
        ${isSubItem ? "pl-7" : ""}
        ${isActive
          ? "bg-sidebar-accent text-sidebar-foreground"
          : "text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent/50"
        }`}
    >
      <item.icon className={`flex-shrink-0 ${isSubItem ? "w-3.5 h-3.5" : "w-4 h-4"}`} />
      <span className="flex-1 text-left">{item.label}</span>
      {isActive && <ChevronRight className="w-3.5 h-3.5 opacity-60" />}
    </button>
  );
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

        {/* Version badge */}
        <div className="px-5 py-3 border-b border-sidebar-border">
          <Badge className="text-xs bg-sidebar-primary/20 text-sidebar-primary border-sidebar-primary/30">
            v1.0 — Private Lending Platform
          </Badge>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-4 overflow-y-auto">
          {NAV_GROUPS.map((group, gi) => (
            <div key={gi}>
              {group.label && (
                <p className="px-3 mb-1 text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/35 select-none">
                  {group.label}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  // Active: exact match OR starts with href + "/"
                  // Special case: /loans should NOT be active when /loans/delinquent is active
                  const isActive =
                    item.href === "/loans"
                      ? location === "/loans" || (location.startsWith("/loans/") && location !== "/loans/delinquent" && !location.startsWith("/loans/delinquent"))
                      : location === item.href || location.startsWith(item.href + "/");
                  return (
                    <NavItem
                      key={item.href}
                      item={item}
                      isActive={isActive}
                      onClick={() => { navigate(item.href); setSidebarOpen(false); }}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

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
