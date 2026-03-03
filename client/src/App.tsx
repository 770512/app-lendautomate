import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch, useLocation } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { LocalAuthProvider, useLocalAuth } from "./contexts/AuthContext";
import AppLayout from "./components/AppLayout";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Users from "./pages/Users";
import Roles from "./pages/Roles";
import TenantConfig from "./pages/TenantConfig";
import AuditLog from "./pages/AuditLog";
import Leads from "./pages/Leads";
import LeadIntake from "./pages/LeadIntake";
import LeadDetail from "./pages/LeadDetail";
import Deals from "./pages/Deals";
import DealCreate from "./pages/DealCreate";
import DealDetail from "./pages/DealDetail";
import Loans from "./pages/Loans";
import DelinquentLoans from "./pages/DelinquentLoans";
import MaturingSoon from "./pages/MaturingSoon";
import PayoffRequests from "./pages/PayoffRequests";
import LoanDetail from "./pages/LoanDetail";
import Funds from "./pages/Funds";
import FundDetail from "./pages/FundDetail";
import Investors from "./pages/Investors";
import InvestorPortal from "./pages/InvestorPortal";
import BorrowerLogin from "./pages/BorrowerLogin";
import InvestorLogin from "./pages/InvestorLogin";
import InvestorPortalDashboard from "./pages/InvestorPortalDashboard";
import BorrowerPortal from "./pages/BorrowerPortal";
import BorrowerMessages from "./pages/BorrowerMessages";
import BorrowerPortalBranding from "./pages/BorrowerPortalBranding";
import BorrowerAccessLog from "./pages/BorrowerAccessLog";
import Reports from "@/pages/Reports";
import Automation from "@/pages/Automation";
import WorkflowBuilder from "@/pages/WorkflowBuilder";
import IntegrationSettings from "@/pages/IntegrationSettings";
import LenderNotificationSettings from "@/pages/LenderNotificationSettings";
import DocTemplates from "@/pages/DocTemplates";
import Documents from "@/pages/Documents";
import TaxForms from "@/pages/TaxForms";
import Collections from "@/pages/Collections";
import CreditDecisioning from "@/pages/CreditDecisioning";
import { useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { getLoginUrl } from "@/const";
import { Loader2 } from "lucide-react";
import SuperAdminDashboard from "@/pages/superadmin/SuperAdminDashboard";
import TenantManagement from "@/pages/superadmin/TenantManagement";
import TenantDetail from "@/pages/superadmin/TenantDetail";
import UserManagement from "@/pages/superadmin/UserManagement";
import SubscriptionManagement from "@/pages/superadmin/SubscriptionManagement";
import PlatformMonitoring from "@/pages/superadmin/PlatformMonitoring";
import PlatformConfig from "@/pages/superadmin/PlatformConfig";
import SupportTools from "@/pages/superadmin/SupportTools";
import InviteAccept from "@/pages/InviteAccept";
import SetPassword from "@/pages/SetPassword";
import OnboardingChecklist from "@/pages/OnboardingChecklist";
import Brokers from "@/pages/Brokers";
import BrokerDetail from "@/pages/BrokerDetail";
import Brokerages from "@/pages/Brokerages";
import CommissionLedger from "@/pages/CommissionLedger";
import BrokerPortalLogin from "@/pages/BrokerPortalLogin";
import BrokerPortalApp from "@/pages/BrokerPortalApp";
import BrokerSubmissions from "@/pages/BrokerSubmissions";
import ESignQueue from "@/pages/ESignQueue";
import ReminderAnalytics from "@/pages/ReminderAnalytics";
import FeeAnalytics from "@/pages/FeeAnalytics";
import EmailAnalytics from "@/pages/EmailAnalytics";
import ModificationComparison from "@/pages/ModificationComparison";
import ModificationRecommendations from "@/pages/ModificationRecommendations";
import ApprovalWorkflowDashboard from "@/pages/ApprovalWorkflowDashboard";
import MobileModificationComparisonPage from "@/pages/MobileModificationComparison";
import MobileComparisonWithGestures from "@/pages/MobileComparisonWithGestures";
import DeploymentMonitoringUIWithRollback from "@/pages/DeploymentMonitoringUIWithRollback";
import AlertThresholdSettings from "@/pages/AlertThresholdSettings";
import RuleManagementDashboard from "@/pages/RuleManagementDashboard";
import RulePerformanceUIPageIntegrated from "@/pages/RulePerformanceUIPageIntegrated";
import RuleManagementDashboardWithHelp from "@/pages/RuleManagementDashboardWithHelp";
import AdminUserManagement from "@/pages/AdminUserManagement";
import AdminActivityDashboard from "@/pages/AdminActivityDashboard";
import AdminUserManagementIntegrated from "@/pages/AdminUserManagementIntegrated";
import AdminActivityDashboardIntegrated from "@/pages/AdminActivityDashboardIntegrated";
import APIKeyManagement from "@/pages/APIKeyManagement";

/**
 * ProtectedRoute supports two auth modes:
 * 1. Email/password: localUser stored in localStorage (JWT-based)
 * 2. OAuth (Manus): session cookie validated via trpc.auth.me
 *
 * When an OAuth user has tenantId = null (first login before the fix ran),
 * we call provisionTenant to auto-create their tenant, then refetch me.
 */
function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { localUser } = useLocalAuth();
  const [, navigate] = useLocation();

  // OAuth session check (cookie-based)
  const meQuery = trpc.auth.me.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
    enabled: !localUser, // Only run when no local JWT user
  });

  const provisionTenant = trpc.auth.provisionTenant.useMutation({
    onSuccess: () => {
      meQuery.refetch();
    },
  });

  const oauthUser = meQuery.data;
  const isAuthenticated = !!localUser || !!oauthUser;
  const isLoading = !localUser && meQuery.isLoading;

  // Auto-provision tenant for OAuth users that don't have one yet
  useEffect(() => {
    if (oauthUser && !oauthUser.tenantId && !provisionTenant.isPending && !provisionTenant.isSuccess) {
      provisionTenant.mutate();
    }
  }, [oauthUser, provisionTenant]);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      navigate("/login");
    }
  }, [isLoading, isAuthenticated, navigate]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isAuthenticated) return null;

  // Show spinner while provisioning tenant for OAuth users
  if (oauthUser && !oauthUser.tenantId && provisionTenant.isPending) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Setting up your workspace…</p>
        </div>
      </div>
    );
  }

  return (
    <AppLayout>
      <Component />
    </AppLayout>
  );
}

/**
 * AdminProtectedRoute: Restricts access to admin-only pages
 * Checks user role and redirects non-admin users
 */
function AdminProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { localUser } = useLocalAuth();
  const [, navigate] = useLocation();

  // OAuth session check
  const meQuery = trpc.auth.me.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
    enabled: !localUser,
  });

  const oauthUser = meQuery.data;
  const isAuthenticated = !!localUser || !!oauthUser;
  const isLoading = !localUser && meQuery.isLoading;
  const isAdmin = localUser?.role === 'admin' || oauthUser?.role === 'admin';

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      navigate("/login");
    }
  }, [isLoading, isAuthenticated, navigate]);

  // Redirect to dashboard if not admin
  useEffect(() => {
    if (!isLoading && isAuthenticated && !isAdmin) {
      navigate("/dashboard");
    }
  }, [isLoading, isAuthenticated, isAdmin, navigate]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isAuthenticated || !isAdmin) return null;

  return (
    <AppLayout>
      <Component />
    </AppLayout>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      <Route path="/borrower/login" component={BorrowerLogin} />
      <Route path="/borrower/portal" component={BorrowerPortal} />
      <Route path="/borrower" component={BorrowerLogin} />
      <Route path="/investor/login" component={InvestorLogin} />
      <Route path="/investor/portal" component={InvestorPortalDashboard} />
      <Route path="/investor" component={InvestorLogin} />
      <Route path="/borrower-messages" component={() => <ProtectedRoute component={BorrowerMessages} />} />
      <Route path="/borrower-portal-branding" component={() => <ProtectedRoute component={BorrowerPortalBranding} />} />
      <Route path="/borrower-access-log" component={() => <ProtectedRoute component={BorrowerAccessLog} />} />
      <Route path="/dashboard" component={() => <ProtectedRoute component={Dashboard} />} />
      <Route path="/users" component={() => <ProtectedRoute component={Users} />} />
      <Route path="/roles" component={() => <ProtectedRoute component={Roles} />} />
      <Route path="/tenants" component={() => <ProtectedRoute component={TenantConfig} />} />
      <Route path="/audit" component={() => <ProtectedRoute component={AuditLog} />} />
      <Route path="/integrations" component={() => <ProtectedRoute component={IntegrationSettings} />} />
      <Route path="/notifications" component={() => <ProtectedRoute component={LenderNotificationSettings} />} />
      <Route path="/email-analytics" component={() => <ProtectedRoute component={EmailAnalytics} />} />
      <Route path="/doc-templates" component={() => <ProtectedRoute component={DocTemplates} />} />
      <Route path="/documents" component={() => <ProtectedRoute component={Documents} />} />
      <Route path="/tax-forms" component={() => <ProtectedRoute component={TaxForms} />} />
      <Route path="/collections" component={() => <ProtectedRoute component={Collections} />} />
      <Route path="/credit-decisioning" component={() => <ProtectedRoute component={CreditDecisioning} />} />
      <Route path="/leads/new" component={() => <ProtectedRoute component={LeadIntake} />} />
      <Route path="/leads/:id" component={() => <ProtectedRoute component={LeadDetail} />} />
      <Route path="/leads" component={() => <ProtectedRoute component={Leads} />} />
      <Route path="/deals/new" component={() => <ProtectedRoute component={DealCreate} />} />
      <Route path="/deals/:id" component={() => <ProtectedRoute component={DealDetail} />} />
      <Route path="/deals" component={() => <ProtectedRoute component={Deals} />} />
      <Route path="/esign-queue" component={() => <ProtectedRoute component={ESignQueue} />} />
      <Route path="/reminder-analytics" component={() => <ProtectedRoute component={ReminderAnalytics} />} />
      <Route path="/fee-analytics" component={() => <ProtectedRoute component={FeeAnalytics} />} />
      <Route path="/modification-comparison" component={() => <ProtectedRoute component={ModificationComparison} />} />
      <Route path="/modification-recommendations" component={() => <ProtectedRoute component={ModificationRecommendations} />} />
      <Route path="/approval-workflow" component={() => <ProtectedRoute component={ApprovalWorkflowDashboard} />} />
      <Route path="/mobile/modification-comparison" component={() => <ProtectedRoute component={MobileModificationComparisonPage} />} />
      <Route path="/mobile/comparison-gestures" component={() => <ProtectedRoute component={MobileComparisonWithGestures} />} />
      <Route path="/admin/alert-thresholds" component={() => <ProtectedRoute component={AlertThresholdSettings} />} />
      <Route path="/deployments/:id/monitoring" component={() => <ProtectedRoute component={DeploymentMonitoringUIWithRollback} />} />
      <Route path="/rule-management" component={() => <AdminProtectedRoute component={RuleManagementDashboardWithHelp} />} />
      <Route path="/rule-performance" component={() => <AdminProtectedRoute component={RulePerformanceUIPageIntegrated} />} />
      <Route path="/admin/users" component={() => <AdminProtectedRoute component={AdminUserManagementIntegrated} />} />
      <Route path="/admin/activity" component={() => <AdminProtectedRoute component={AdminActivityDashboardIntegrated} />} />
      <Route path="/admin/api-keys" component={() => <AdminProtectedRoute component={APIKeyManagement} />} />
      <Route path="/admin/rules-help" component={() => <AdminProtectedRoute component={RuleManagementDashboardWithHelp} />} />
      <Route path="/loans/delinquent" component={() => <ProtectedRoute component={DelinquentLoans} />} />
      <Route path="/loans/maturing" component={() => <ProtectedRoute component={MaturingSoon} />} />
      <Route path="/loans/payoff-requests" component={() => <ProtectedRoute component={PayoffRequests} />} />
      <Route path="/loans/:id" component={() => <ProtectedRoute component={LoanDetail} />} />
      <Route path="/loans" component={() => <ProtectedRoute component={Loans} />} />
      <Route path="/funds/:id" component={() => <ProtectedRoute component={FundDetail} />} />
      <Route path="/funds" component={() => <ProtectedRoute component={Funds} />} />
      <Route path="/investors" component={() => <ProtectedRoute component={Investors} />} />
      <Route path="/investor-portal" component={() => <ProtectedRoute component={InvestorPortal} />} />
      <Route path="/reports" component={() => <ProtectedRoute component={Reports} />} />
      <Route path="/automation" component={() => <ProtectedRoute component={Automation} />} />
      <Route path="/workflow-builder" component={() => <ProtectedRoute component={WorkflowBuilder} />} />
      <Route path="/super-admin/tenants/:id" component={() => <ProtectedRoute component={TenantDetail} />} />
      <Route path="/super-admin/tenants" component={() => <ProtectedRoute component={TenantManagement} />} />
      <Route path="/super-admin/users" component={() => <ProtectedRoute component={UserManagement} />} />
      <Route path="/super-admin/subscriptions" component={() => <ProtectedRoute component={SubscriptionManagement} />} />
      <Route path="/super-admin/monitoring" component={() => <ProtectedRoute component={PlatformMonitoring} />} />
      <Route path="/super-admin/config" component={() => <ProtectedRoute component={PlatformConfig} />} />
      <Route path="/super-admin/support" component={() => <ProtectedRoute component={SupportTools} />} />
      <Route path="/super-admin" component={() => <ProtectedRoute component={SuperAdminDashboard} />} />
      <Route path="/invite/accept" component={InviteAccept} />
      <Route path="/set-password" component={SetPassword} />
      <Route path="/setup" component={() => <ProtectedRoute component={OnboardingChecklist} />} />
      <Route path="/brokers/:id" component={() => <ProtectedRoute component={BrokerDetail} />} />
      <Route path="/brokers" component={() => <ProtectedRoute component={Brokers} />} />
      <Route path="/broker-submissions" component={() => <ProtectedRoute component={BrokerSubmissions} />} />
      <Route path="/brokerages" component={() => <ProtectedRoute component={Brokerages} />} />
      <Route path="/commissions" component={() => <ProtectedRoute component={CommissionLedger} />} />
      <Route path="/broker-portal/login" component={BrokerPortalLogin} />
      <Route path="/broker-portal" component={BrokerPortalApp} />
      <Route path="/" component={() => {
        const [, nav] = useLocation();
        const { localUser } = useLocalAuth();
        const meQuery = trpc.auth.me.useQuery(undefined, { retry: false, refetchOnWindowFocus: false });
        useEffect(() => {
          if (meQuery.isLoading) return;
          if (localUser || meQuery.data) {
            nav("/dashboard");
          } else {
            nav("/login");
          }
        }, [localUser, meQuery.data, meQuery.isLoading]);
        return (
          <div className="flex items-center justify-center min-h-screen">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        );
      }} />
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <LocalAuthProvider>
          <TooltipProvider>
            <Toaster richColors position="top-right" />
            <Router />
          </TooltipProvider>
        </LocalAuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
export default App;
