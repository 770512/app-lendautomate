import { useAuth } from "@/contexts/AuthContext";
import { trpc } from "@/lib/trpc";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { getLoginUrl } from "@/const";
import { useIsMobile } from "@/hooks/useMobile";
import { LayoutDashboard, LogOut, PanelLeft, Users, BarChart3, FileText, RotateCcw, FlaskConical, Bell } from "lucide-react";
import { toast } from "sonner";
import { CSSProperties, useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { DashboardLayoutSkeleton } from './DashboardLayoutSkeleton';
import { Button } from "./ui/button";
import { NotificationBell } from "./NotificationBell";
import { DemoModeBanner } from "./DemoModeBanner";

/** Small component so it can use hooks without breaking the rules-of-hooks in DashboardLayoutContent */
function ReShowChecklistMenuItem() {
  const utils = trpc.useUtils();
  const { data: checklist } = trpc.dashboard.getOnboardingChecklist.useQuery(undefined, {
    staleTime: 30_000,
  });
  const reset = trpc.dashboard.resetOnboarding.useMutation({
    onSuccess: () => utils.dashboard.getOnboardingChecklist.invalidate(),
  });

  // Only show the option when the checklist was explicitly dismissed
  if (!checklist?.dismissed) return null;

  return (
    <>
      <DropdownMenuItem
        onClick={() => reset.mutate()}
        className="cursor-pointer"
        disabled={reset.isPending}
      >
        <RotateCcw className="mr-2 h-4 w-4" />
        <span>{reset.isPending ? "Restoring…" : "Re-show checklist"}</span>
      </DropdownMenuItem>
      <DropdownMenuSeparator />
    </>
  );
}

function NotificationsBadge() {
  const { data } = trpc.notificationCenter.getUnreadCount.useQuery(undefined, {
    refetchInterval: 30_000,
    staleTime: 15_000,
  });
  const count = data?.count ?? 0;
  if (count === 0) return null;
  return (
    <SidebarMenuBadge className="bg-red-500 text-white text-[10px] min-w-[18px] h-[18px] rounded-full flex items-center justify-center px-1">
      {count > 99 ? '99+' : count}
    </SidebarMenuBadge>
  );
}

function AlertsBadge() {
  const { data } = trpc.alerts.getUnresolvedAlerts.useQuery(
    { limit: 1000 },
    {
      refetchInterval: 30_000,
      staleTime: 15_000,
      retry: false,
    }
  );
  const count = data?.total ?? 0;
  if (count === 0) return null;
  
  // Use different colors based on alert severity
  const hasHighSeverity = data?.alerts?.some(a => a.severity === 'critical' || a.severity === 'high');
  const badgeColor = hasHighSeverity ? 'bg-red-500' : 'bg-amber-500';
  
  return (
    <SidebarMenuBadge className={`${badgeColor} text-white text-[10px] min-w-[18px] h-[18px] rounded-full flex items-center justify-center px-1`}>
      {count > 99 ? '99+' : count}
    </SidebarMenuBadge>
  );
}

const menuItems = [
  { icon: LayoutDashboard, label: "Page 1", path: "/" },
  { icon: Users, label: "Page 2", path: "/some-path" },
  { icon: Bell, label: "Notifications", path: "/notifications" },
  { icon: Bell, label: "Alerts", path: "/alerts" },
];

const adminMenuItems = [
  { icon: BarChart3, label: "Help Analytics", path: "/help-analytics" },
  { icon: FileText, label: "Help Content", path: "/help-content-management" },
  { icon: BarChart3, label: "Help Search Insights", path: "/admin/help-analytics" },
  { icon: FileText, label: "Help Videos", path: "/admin/help-videos" },
];

const SIDEBAR_WIDTH_KEY = "sidebar-width";
const DEFAULT_WIDTH = 280;
const MIN_WIDTH = 200;
const MAX_WIDTH = 480;

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const saved = localStorage.getItem(SIDEBAR_WIDTH_KEY);
    return saved ? parseInt(saved, 10) : DEFAULT_WIDTH;
  });
  const { loading, user } = useAuth();

  useEffect(() => {
    localStorage.setItem(SIDEBAR_WIDTH_KEY, sidebarWidth.toString());
  }, [sidebarWidth]);

  if (loading) {
    return <DashboardLayoutSkeleton />
  }

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="flex flex-col items-center gap-8 p-8 max-w-md w-full">
          <div className="flex flex-col items-center gap-6">
            <h1 className="text-2xl font-semibold tracking-tight text-center">
              Sign in to continue
            </h1>
            <p className="text-sm text-muted-foreground text-center max-w-sm">
              Access to this dashboard requires authentication. Continue to launch the login flow.
            </p>
          </div>
          <Button
            onClick={() => {
              window.location.href = getLoginUrl();
            }}
            size="lg"
            className="w-full shadow-lg hover:shadow-xl transition-all"
          >
            Sign in
          </Button>
        </div>
      </div>
    );
  }

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": `${sidebarWidth}px`,
        } as CSSProperties
      }
    >
      <DashboardLayoutContent setSidebarWidth={setSidebarWidth}>
        {children}
      </DashboardLayoutContent>
    </SidebarProvider>
  );
}

type DashboardLayoutContentProps = {
  children: React.ReactNode;
  setSidebarWidth: (width: number) => void;
};

/** Walkthrough Mode toggle — super admin only, shown in the top-right header bar */
function WalkthroughModeToggle() {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const { data: settings } = trpc.superAdmin.getAppSettings.useQuery(undefined, {
    retry: false,
    refetchInterval: 30_000,
  });
  const setDemoMode = trpc.superAdmin.setDemoMode.useMutation({
    onSuccess: (result) => {
      utils.superAdmin.getAppSettings.invalidate();
      if (result.demoMode) {
        toast.success("Walkthrough Mode ON", { description: "Demo banner is now visible. Sample data is active." });
      } else {
        toast("Walkthrough Mode OFF", { description: "Demo banner hidden. Platform is in normal mode." });
      }
    },
  });

  // Only render for super admins
  if (user?.role !== "super_admin") return null;

  const isDemoMode = settings?.demoMode ?? false;

  return (
    <button
      onClick={() => setDemoMode.mutate({ enabled: !isDemoMode })}
      disabled={setDemoMode.isPending}
      title={isDemoMode ? "Walkthrough Mode ON — click to disable" : "Walkthrough Mode OFF — click to enable"}
      className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors border ${
        isDemoMode
          ? "bg-amber-400/20 border-amber-500/50 text-amber-400 hover:bg-amber-400/30"
          : "bg-muted/40 border-border text-muted-foreground hover:bg-muted/70"
      } ${setDemoMode.isPending ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
    >
      <FlaskConical className="h-3.5 w-3.5" />
      <span>{isDemoMode ? "Walkthrough ON" : "Walkthrough OFF"}</span>
    </button>
  );
}

function DashboardLayoutContent({
  children,
  setSidebarWidth,
}: DashboardLayoutContentProps) {
  const { user, logout } = useAuth();
  const [location, setLocation] = useLocation();
  const { state, toggleSidebar } = useSidebar();
  const isCollapsed = state === "collapsed";
  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const activeMenuItem = menuItems.find(item => item.path === location);
  const isMobile = useIsMobile();

  useEffect(() => {
    if (isCollapsed) {
      setIsResizing(false);
    }
  }, [isCollapsed]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;

      const sidebarLeft = sidebarRef.current?.getBoundingClientRect().left ?? 0;
      const newWidth = e.clientX - sidebarLeft;
      if (newWidth >= MIN_WIDTH && newWidth <= MAX_WIDTH) {
        setSidebarWidth(newWidth);
      }
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    if (isResizing) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    }

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [isResizing, setSidebarWidth]);

  return (
    <>
      <div className="relative" ref={sidebarRef}>
        <Sidebar
          collapsible="icon"
          className="border-r-0"
          disableTransition={isResizing}
        >
          <SidebarHeader className="h-16 justify-center">
            <div className="flex items-center gap-3 px-2 transition-all w-full">
              <button
                onClick={toggleSidebar}
                className="h-8 w-8 flex items-center justify-center hover:bg-accent rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring shrink-0"
                aria-label="Toggle navigation"
              >
                <PanelLeft className="h-4 w-4 text-muted-foreground" />
              </button>
              {!isCollapsed ? (
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-semibold tracking-tight truncate">
                    Navigation
                  </span>
                </div>
              ) : null}
            </div>
          </SidebarHeader>

          <SidebarContent className="gap-0">
            <SidebarMenu className="px-2 py-1">
              {menuItems.map(item => {
                const isActive = location === item.path;
                const isNotifications = item.path === '/notifications';
                return (
                  <SidebarMenuItem key={item.path}>
                    <SidebarMenuButton
                      isActive={isActive}
                      onClick={() => setLocation(item.path)}
                      tooltip={item.label}
                      className={`h-10 transition-all font-normal`}
                    >
                      <item.icon
                        className={`h-4 w-4 ${isActive ? "text-primary" : ""}`}
                      />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                    {isNotifications && <NotificationsBadge />}
                    {item.path === '/alerts' && <AlertsBadge />}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
            
            {/* Admin Section */}
            {user?.role === 'admin' && (
              <>
                <div className="px-2 py-3 mt-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Admin</p>
                </div>
                <SidebarMenu className="px-2 py-1">
                  {adminMenuItems.map(item => {
                    const isActive = location === item.path;
                    return (
                      <SidebarMenuItem key={item.path}>
                        <SidebarMenuButton
                          isActive={isActive}
                          onClick={() => setLocation(item.path)}
                          tooltip={item.label}
                          className={`h-10 transition-all font-normal`}
                        >
                          <item.icon
                            className={`h-4 w-4 ${isActive ? "text-primary" : ""}`}
                          />
                          <span>{item.label}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </>
            )}
          </SidebarContent>

          <SidebarFooter className="p-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-3 rounded-lg px-1 py-1 hover:bg-accent/50 transition-colors w-full text-left group-data-[collapsible=icon]:justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <Avatar className="h-9 w-9 border shrink-0">
                    <AvatarFallback className="text-xs font-medium">
                      {user?.name?.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0 group-data-[collapsible=icon]:hidden">
                    <p className="text-sm font-medium truncate leading-none">
                      {user?.name || "-"}
                    </p>
                    <p className="text-xs text-muted-foreground truncate mt-1.5">
                      {user?.email || "-"}
                    </p>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <ReShowChecklistMenuItem />
                <DropdownMenuItem
                  onClick={logout}
                  className="cursor-pointer text-destructive focus:text-destructive"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Sign out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarFooter>
        </Sidebar>
        <div
          className={`absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-primary/20 transition-colors ${isCollapsed ? "hidden" : ""}`}
          onMouseDown={() => {
            if (isCollapsed) return;
            setIsResizing(true);
          }}
          style={{ zIndex: 50 }}
        />
      </div>

      <SidebarInset>
        <DemoModeBanner />
        {/* Top bar — always visible, contains notification bell */}
        <div className="flex border-b h-14 items-center justify-between bg-background/95 px-2 backdrop-blur supports-[backdrop-filter]:backdrop-blur sticky top-0 z-40">
          <div className="flex items-center gap-2">
            {isMobile && <SidebarTrigger className="h-9 w-9 rounded-lg bg-background" />}
            <div className="flex items-center gap-3">
              <div className="flex flex-col gap-1">
                <span className="tracking-tight text-foreground font-medium">
                  {activeMenuItem?.label ?? ""}
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 pr-1">
            <WalkthroughModeToggle />
            <NotificationBell />
          </div>
        </div>
        <main className="flex-1 p-4">{children}</main>
      </SidebarInset>
    </>
  );
}
