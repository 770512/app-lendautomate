import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch, useLocation } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ModuleGate } from "@/components/ModuleGate";
import { ThemeProvider } from "./contexts/ThemeContext";
import { LocalAuthProvider, useLocalAuth } from "./contexts/AuthContext";
import { CopilotProvider } from "./contexts/CopilotContext";
import { CopilotQueryProvider } from "./contexts/CopilotQueryContext";
import AppLayout from "./components/AppLayout";
import { lazy, Suspense, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { getLoginUrl } from "@/const";
import { Loader2 } from "lucide-react";
import {
  TableSkeleton,
  CardGridSkeleton,
  DetailSkeleton,
  FormSkeleton,
  AnalyticsSkeleton,
} from "@/components/PageSkeletons";

// ─── Page-level code splitting ─────────────────────────────────────────────────
// Every page is lazy-loaded so the initial JS bundle only ships the shell.
// Streamdown/KaTeX/Mermaid (pulled in by AIChatBox/Copilot components) are
// deferred until the user actually navigates to a page that needs them.
const NotFound = lazy(() => import("@/pages/NotFound"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Users = lazy(() => import("./pages/Users"));
const Roles = lazy(() => import("./pages/Roles"));
const AccessRequestsQueue = lazy(() => import("./pages/AccessRequestsQueue"));
const TenantConfig = lazy(() => import("./pages/TenantConfig"));
const AuditLog = lazy(() => import("./pages/AuditLog"));
const Tasks = lazy(() => import("./pages/Tasks"));
const TasksUnsubscribe = lazy(() => import("./pages/TasksUnsubscribe"));
const DripUnsubscribe = lazy(() => import("./pages/DripUnsubscribe"));
const TasksResubscribe = lazy(() => import("./pages/TasksResubscribe"));
const Leads = lazy(() => import("./pages/Leads"));
const LeadIntake = lazy(() => import("./pages/LeadIntake"));
const LeadDetail = lazy(() => import("./pages/LeadDetail"));
const Deals = lazy(() => import("./pages/Deals"));
const DealCreate = lazy(() => import("./pages/DealCreate"));
const DealDetail = lazy(() => import("./pages/DealDetail"));
const Loans = lazy(() => import("./pages/Loans"));
const DelinquentLoans = lazy(() => import("./pages/DelinquentLoans"));
const MaturingSoon = lazy(() => import("./pages/MaturingSoon"));
const PayoffRequests = lazy(() => import("./pages/PayoffRequests"));
const LoanModifications = lazy(() => import("./pages/LoanModifications"));
const LoanTapeExport = lazy(() => import("./pages/LoanTapeExport"));
const SyndicationRooms = lazy(() => import("./pages/SyndicationRooms"));
const SyndicationRoomDetail = lazy(() => import("./pages/SyndicationRoomDetail"));
const NativeEnvelopes = lazy(() => import("./pages/NativeEnvelopes"));
const IntakeFormBuilder = lazy(() => import("./pages/IntakeFormBuilder"));
const PublicIntakeForm = lazy(() => import("./pages/PublicIntakeForm"));
const NativeEnvelopesList = lazy(() => import("./pages/NativeEnvelopesList"));
const NativeEnvelopeDetail = lazy(() => import("./pages/NativeEnvelopeDetail"));
const CreateEnvelopePage = lazy(() => import("./pages/CreateEnvelopePage"));
const SigningCeremonyPage = lazy(() => import("./pages/SigningCeremonyPage"));
const EnvelopeTemplateLibrary = lazy(() => import("./pages/EnvelopeTemplateLibrary"));
const LoanDetail = lazy(() => import("./pages/LoanDetail"));
const Funds = lazy(() => import("./pages/Funds"));
const FundDetail = lazy(() => import("./pages/FundDetail"));
const Investors = lazy(() => import("./pages/Investors"));
const InvestorPortal = lazy(() => import("./pages/InvestorPortal"));
const BorrowerLogin = lazy(() => import("./pages/BorrowerLogin"));
const InvestorLogin = lazy(() => import("./pages/InvestorLogin"));
const InvestorPortalDashboard = lazy(() => import("./pages/InvestorPortalDashboard"));
const BorrowerPortal = lazy(() => import("./pages/BorrowerPortal"));
const BorrowerMessages = lazy(() => import("./pages/BorrowerMessages"));
const BorrowerPortalBranding = lazy(() => import("./pages/BorrowerPortalBranding"));
const BorrowerAccessLog = lazy(() => import("./pages/BorrowerAccessLog"));
const BorrowerPortalAnalytics = lazy(() => import("./pages/BorrowerPortalAnalytics"));
const BorrowerSupportInbox = lazy(() => import("./pages/BorrowerSupportInbox"));
const ExpiringDocuments = lazy(() => import("./pages/ExpiringDocuments"));
const Reports = lazy(() => import("@/pages/Reports"));
const Automation = lazy(() => import("@/pages/Automation"));
const WorkflowBuilder = lazy(() => import("@/pages/WorkflowBuilder"));
const IntegrationSettings = lazy(() => import("@/pages/IntegrationSettings"));
// Sprint 285: QBFieldMappingPage — tenant-configurable QB field mapping screen
const QBFieldMappingPage = lazy(() => import("@/pages/QBFieldMappingPage"));
const LenderNotificationSettings = lazy(() => import("@/pages/LenderNotificationSettings"));
const AdminAuditLogs = lazy(() => import("@/pages/AdminAuditLogs"));
const NotificationSettings = lazy(() => import("@/pages/NotificationSettings"));
const DocTemplates = lazy(() => import("@/pages/DocTemplates"));
const Documents = lazy(() => import("@/pages/Documents"));
const TaxForms = lazy(() => import("@/pages/TaxForms"));
const HmdaLar = lazy(() => import("@/pages/HmdaLar"));
const HmdaExportHistory = lazy(() => import("@/pages/HmdaExportHistory"));
const DripCampaigns = lazy(() => import("./pages/DripCampaigns"));
const PaymentVault = lazy(() => import("./pages/PaymentVault"));
const Collections = lazy(() => import("@/pages/Collections"));
const InvestorReplacements = lazy(() => import("@/pages/InvestorReplacements"));
const PowerOfSale = lazy(() => import("@/pages/PowerOfSale"));
const NoteSales = lazy(() => import("@/pages/NoteSales"));
const CreditDecisioning = lazy(() => import("@/pages/CreditDecisioning"));
const PolicyBuilder = lazy(() => import("@/pages/PolicyBuilder"));
const SuperAdminDashboard = lazy(() => import("@/pages/superadmin/SuperAdminDashboard"));
const TenantManagement = lazy(() => import("@/pages/superadmin/TenantManagement"));
const TenantDetail = lazy(() => import("@/pages/superadmin/TenantDetail"));
const UserManagement = lazy(() => import("@/pages/superadmin/UserManagement"));
const SubscriptionManagement = lazy(() => import("@/pages/superadmin/SubscriptionManagement"));
const PlatformMonitoring = lazy(() => import("@/pages/superadmin/PlatformMonitoring"));
const PlatformConfig = lazy(() => import("@/pages/superadmin/PlatformConfig"));
const SupportTools = lazy(() => import("@/pages/superadmin/SupportTools"));
const CopilotAuditLog = lazy(() => import("@/pages/superadmin/CopilotAuditLog"));
const CopilotTagManager = lazy(() => import("@/pages/superadmin/CopilotTagManager"));
const KycOverridesAudit = lazy(() => import("@/pages/superadmin/KycOverridesAudit"));
const CopilotSearch = lazy(() => import("@/pages/CopilotSearch"));
const CopilotRenewPage = lazy(() => import("@/pages/CopilotRenewPage"));
const InviteAccept = lazy(() => import("@/pages/InviteAccept"));
const SetPassword = lazy(() => import("@/pages/SetPassword"));
const OnboardingChecklist = lazy(() => import("@/pages/OnboardingChecklist"));
const Brokers = lazy(() => import("@/pages/Brokers"));
const BrokerDetail = lazy(() => import("@/pages/BrokerDetail"));
const Brokerages = lazy(() => import("@/pages/Brokerages"));
const CommissionLedger = lazy(() => import("@/pages/CommissionLedger"));
const BrokerPortalLogin = lazy(() => import("@/pages/BrokerPortalLogin"));
const BrokerPortalApp = lazy(() => import("@/pages/BrokerPortalApp"));
const ProviderHealthCheck = lazy(() => import("@/pages/ProviderHealthCheck"));
const ErrorAnalyticsDashboard = lazy(() => import("@/pages/ErrorAnalyticsDashboard"));
const ErrorResolutionWorkflow = lazy(() => import("@/pages/ErrorResolutionWorkflow"));
const ErrorTrendingDashboard = lazy(() => import("@/pages/ErrorTrendingDashboard"));
const ErrorSuppressionRules = lazy(() => import("@/pages/ErrorSuppressionRules"));
const ErrorFeedbackDashboard = lazy(() => import("@/pages/ErrorFeedbackDashboard"));
const AggregationAlertsDashboard = lazy(() => import("@/pages/AggregationAlertsDashboard"));
const AlertsDashboard = lazy(() => import("@/pages/AlertsDashboard"));
const AlertTemplateManager = lazy(() => import("@/pages/AlertTemplateManager"));
const ErrorCorrelationDashboard = lazy(() => import("@/pages/ErrorCorrelationDashboard"));
const IncidentTimelineDashboard = lazy(() => import("@/pages/IncidentTimelineDashboard"));
const PatternReviewDashboard = lazy(() => import("@/pages/PatternReviewDashboard"));
const PatternPerformanceDashboard = lazy(() => import("@/pages/PatternPerformanceDashboard"));
const PatternComparisonUI = lazy(() => import("@/pages/PatternComparisonUI"));
const PatternBenchmarkingDashboard = lazy(() => import("@/pages/PatternBenchmarkingDashboard"));
const PatternLifecycleDashboard = lazy(() => import("@/pages/PatternLifecycleDashboard"));
const ErrorResolutionSLADashboard = lazy(() => import("@/pages/ErrorResolutionSLADashboard"));
const BrokerSubmissions = lazy(() => import("@/pages/BrokerSubmissions"));
const ESignQueue = lazy(() => import("@/pages/ESignQueue"));
const ReminderAnalytics = lazy(() => import("@/pages/ReminderAnalytics"));
const FeeAnalytics = lazy(() => import("@/pages/FeeAnalytics"));
const EmailAnalytics = lazy(() => import("@/pages/EmailAnalytics"));
const PerformanceAnalyticsDashboard = lazy(() => import("@/pages/PerformanceAnalyticsDashboard").then(m => ({ default: m.PerformanceAnalyticsDashboard })));
const RiskDashboard = lazy(() => import("@/pages/RiskDashboard"));
const MentorshipProgram = lazy(() => import("@/pages/MentorshipProgram").then(m => ({ default: m.MentorshipProgram })));
const BonusPayoutAutomation = lazy(() => import("@/pages/BonusPayoutAutomation").then(m => ({ default: m.BonusPayoutAutomation })));
const NotificationHistory = lazy(() => import("@/pages/NotificationHistory").then(m => ({ default: m.NotificationHistory })));
const AdminMetricsDashboard = lazy(() => import("@/pages/AdminMetricsDashboard").then(m => ({ default: m.AdminMetricsDashboard })));
const AdminHelpVideos = lazy(() => import("@/pages/AdminHelpVideos"));
const AdminHelpAnalytics = lazy(() => import("@/pages/AdminHelpAnalytics"));
const AdminComplianceReports = lazy(() => import("@/pages/AdminComplianceReports"));
const AdminModelComparison = lazy(() => import("@/pages/admin/AdminModelComparison").then(m => ({ default: m.AdminModelComparison })));
const LLMMonitoringDashboard = lazy(() => import("@/pages/LLMMonitoringDashboard").then(m => ({ default: m.LLMMonitoringDashboard })));
const HelpAnalyticsDashboard = lazy(() => import("@/pages/HelpAnalyticsDashboard"));
const HelpContentManagementCMS = lazy(() => import("@/pages/HelpContentManagementCMS"));
const PromptLibrary = lazy(() => import("@/pages/PromptLibrary"));
const ApiDocs = lazy(() => import("@/pages/ApiDocs"));
const ApiDocsAuth = lazy(() => import("@/pages/ApiDocsAuth"));

const ApiDocsSDK = lazy(() => import("@/pages/ApiDocsSDK"));
const WebhookDocs = lazy(() => import("@/pages/WebhookDocs"));
const ApiKeyManagement = lazy(() => import("@/pages/ApiKeyManagement"));
const IntegrationGuides = lazy(() => import("@/pages/IntegrationGuides"));
const ApiUsageAnalytics = lazy(() => import("@/pages/ApiUsageAnalytics"));
const IntegrationStatus = lazy(() => import("@/pages/IntegrationStatus"));
const AlertRulesAdmin = lazy(() => import("@/pages/AlertRulesAdmin"));
const AlertHistory = lazy(() => import("@/pages/AlertHistory"));
// Sprint 133: AckDisclosure — public disclosure acknowledgement page at /ack/:token
const AckDisclosure = lazy(() => import("@/pages/AckDisclosure"));
// Unsubscribe — public one-click digest unsubscribe page at /unsubscribe?token=...
const Unsubscribe = lazy(() => import("@/pages/Unsubscribe"));
// AgentCostReportUnsubscribed — one-click opt-out confirmation for monthly agent cost report email
const AgentCostReportUnsubscribed = lazy(() => import("@/pages/AgentCostReportUnsubscribed"));
// Settings — user settings and preferences page
const Settings = lazy(() => import("@/pages/Settings"));

// Page-level loading fallback
const PageSpinner = () => (
  <div className="flex items-center justify-center min-h-[60vh]">
    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
  </div>
);

/**
 * ProtectedRoute supports two auth modes:
 * 1. Email/password: localUser stored in localStorage (JWT-based)
 * 2. OAuth (Manus): session cookie validated via trpc.auth.me
 *
 * When an OAuth user has tenantId = null (first login before the fix ran),
 * we call provisionTenant to auto-create their tenant, then refetch me.
 */
function ProtectedRoute({
  component: Component,
  skeleton,
}: {
  component: React.ComponentType;
  skeleton?: React.ReactNode;
}) {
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
      <Suspense fallback={skeleton ?? <PageSpinner />}>
        <Component />
      </Suspense>
    </AppLayout>
  );
}

function Router() {
  return (
    <Suspense fallback={<PageSpinner />}>
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      <Route path="/borrower/login" component={BorrowerLogin} />
      <Route path="/borrower/portal" component={BorrowerPortal} />
      <Route path="/borrower" component={BorrowerLogin} />
      <Route path="/investor/login" component={InvestorLogin} />
      <Route path="/investor/portal" component={InvestorPortalDashboard} />
      <Route path="/investor" component={InvestorLogin} />
      {/* Sprint 77: Public intake form — no auth required, accessible at /forms/:token */}
      <Route path="/forms/:token" component={PublicIntakeForm} />
      {/* Sprint 78-R: /apply/:slug — slug-based public URL for intake forms */}
      <Route path="/apply/:slug" component={PublicIntakeForm} />
      {/* Sprint 133: /ack/:token — public disclosure acknowledgement, no auth required */}
      <Route path="/ack/:token" component={AckDisclosure} />
      {/* Unsubscribe — public one-click digest unsubscribe, no auth required */}
      <Route path="/unsubscribe" component={() => <Suspense fallback={<PageSpinner />}><Unsubscribe /></Suspense>} />
      {/* Drip campaign unsubscribe — public, no auth required */}
      <Route path="/drip-unsubscribe/:token" component={() => <Suspense fallback={<PageSpinner />}><DripUnsubscribe /></Suspense>} />
      <Route path="/intake-forms/:formId" component={() => <ProtectedRoute component={IntakeFormBuilder} skeleton={<FormSkeleton />} />} />
      <Route path="/intake-forms" component={() => <ProtectedRoute component={IntakeFormBuilder} skeleton={<FormSkeleton />} />} />
      <Route path="/borrower-messages" component={() => <ProtectedRoute component={BorrowerMessages} skeleton={<TableSkeleton />} />} />
      <Route path="/borrower-portal-branding" component={() => <ProtectedRoute component={BorrowerPortalBranding} skeleton={<FormSkeleton />} />} />
      <Route path="/borrower-access-log" component={() => <ProtectedRoute component={BorrowerAccessLog} skeleton={<TableSkeleton />} />} />
      <Route path="/borrower-portal-analytics" component={() => <ProtectedRoute component={BorrowerPortalAnalytics} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/borrower-support-inbox" component={() => <ProtectedRoute component={BorrowerSupportInbox} skeleton={<TableSkeleton />} />} />
      <Route path="/expiring-documents" component={() => <ProtectedRoute component={ExpiringDocuments} skeleton={<TableSkeleton />} />} />
      <Route path="/dashboard" component={() => <ProtectedRoute component={Dashboard} skeleton={<CardGridSkeleton />} />} />
      <Route path="/users" component={() => <ProtectedRoute component={Users} skeleton={<TableSkeleton />} />} />
      <Route path="/roles" component={() => <ProtectedRoute component={Roles} skeleton={<TableSkeleton />} />} />
      <Route path="/access-requests" component={() => <ProtectedRoute component={AccessRequestsQueue} skeleton={<TableSkeleton />} />} />
      <Route path="/tenants" component={() => <ProtectedRoute component={TenantConfig} skeleton={<FormSkeleton />} />} />
      <Route path="/audit" component={() => <ProtectedRoute component={AuditLog} skeleton={<TableSkeleton />} />} />
      <Route path="/tasks" component={() => <ProtectedRoute component={Tasks} skeleton={<TableSkeleton />} />} />
      <Route path="/tasks/unsubscribe" component={() => <Suspense fallback={null}><TasksUnsubscribe /></Suspense>} />
      <Route path="/tasks/resubscribe" component={() => <Suspense fallback={null}><TasksResubscribe /></Suspense>} />
      <Route path="/integrations" component={() => <ProtectedRoute component={IntegrationSettings} skeleton={<FormSkeleton />} />} />
      <Route path="/qb-field-mapping" component={() => <ProtectedRoute component={QBFieldMappingPage} skeleton={<FormSkeleton />} />} />
      <Route path="/notifications" component={() => <ProtectedRoute component={LenderNotificationSettings} skeleton={<FormSkeleton />} />} />
      <Route path="/notification-settings" component={() => <ProtectedRoute component={NotificationSettings} skeleton={<FormSkeleton />} />} />
      <Route path="/notification-history" component={() => <ProtectedRoute component={NotificationHistory} skeleton={<TableSkeleton />} />} />
      <Route path="/settings" component={() => <ProtectedRoute component={Settings} skeleton={<FormSkeleton />} />} />
      <Route path="/admin/metrics" component={() => <ProtectedRoute component={AdminMetricsDashboard} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/admin/help-videos" component={() => <ProtectedRoute component={AdminHelpVideos} skeleton={<TableSkeleton />} />} />
      <Route path="/admin/help-analytics" component={() => <ProtectedRoute component={AdminHelpAnalytics} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/admin/audit-logs" component={() => <ProtectedRoute component={AdminAuditLogs} skeleton={<TableSkeleton />} />} />
      <Route path="/admin/provider-health" component={() => <ProtectedRoute component={ProviderHealthCheck} skeleton={<TableSkeleton />} />} />
      <Route path="/admin/error-analytics" component={() => <ProtectedRoute component={ErrorAnalyticsDashboard} skeleton={<TableSkeleton />} />} />
      <Route path="/admin/error-resolution" component={() => <ProtectedRoute component={ErrorResolutionWorkflow} skeleton={<TableSkeleton />} />} />
      <Route path="/admin/error-trends" component={() => <ProtectedRoute component={ErrorTrendingDashboard} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/admin/error-suppression" component={() => <ProtectedRoute component={ErrorSuppressionRules} skeleton={<TableSkeleton />} />} />
      <Route path="/admin/error-feedback" component={() => <ProtectedRoute component={ErrorFeedbackDashboard} skeleton={<TableSkeleton />} />} />
      <Route path="/admin/aggregation-alerts" component={() => <ProtectedRoute component={AggregationAlertsDashboard} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/alerts" component={() => <ProtectedRoute component={AlertsDashboard} skeleton={<TableSkeleton />} />} />
      <Route path="/admin/alert-templates" component={() => <ProtectedRoute component={AlertTemplateManager} skeleton={<FormSkeleton />} />} />
      <Route path="/admin/error-correlation" component={() => <ProtectedRoute component={ErrorCorrelationDashboard} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/admin/error-incidents" component={() => <ProtectedRoute component={IncidentTimelineDashboard} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/admin/error-sla" component={() => <ProtectedRoute component={ErrorResolutionSLADashboard} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/admin/pattern-comparison" component={() => <ProtectedRoute component={PatternComparisonUI} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/admin/pattern-benchmarking" component={() => <ProtectedRoute component={PatternBenchmarkingDashboard} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/admin/pattern-lifecycle" component={() => <ProtectedRoute component={PatternLifecycleDashboard} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/admin/pattern-performance" component={() => <ProtectedRoute component={PatternPerformanceDashboard} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/admin/compliance-reports" component={() => <ProtectedRoute component={() => <ModuleGate moduleKey="compliancePack" skeleton={<TableSkeleton />}><AdminComplianceReports /></ModuleGate>} skeleton={<TableSkeleton />} />} />
      <Route path="/admin/model-comparison" component={() => <ProtectedRoute component={AdminModelComparison} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/admin/llm-monitoring" component={() => <ProtectedRoute component={LLMMonitoringDashboard} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/email-analytics" component={() => <ProtectedRoute component={EmailAnalytics} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/reminder-analytics" component={() => <ProtectedRoute component={ReminderAnalytics} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/fee-analytics" component={() => <ProtectedRoute component={FeeAnalytics} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/doc-templates" component={() => <ProtectedRoute component={DocTemplates} skeleton={<TableSkeleton />} />} />
      <Route path="/documents" component={() => <ProtectedRoute component={Documents} skeleton={<TableSkeleton />} />} />
      <Route path="/tax-forms" component={() => <ProtectedRoute component={TaxForms} skeleton={<TableSkeleton />} />} />
      <Route path="/hmda" component={() => <ProtectedRoute component={HmdaLar} skeleton={<TableSkeleton />} />} />
      <Route path="/hmda/export-history" component={() => <ProtectedRoute component={HmdaExportHistory} skeleton={<TableSkeleton />} />} />
      <Route path="/drip-campaigns" component={() => <ProtectedRoute component={DripCampaigns} skeleton={<TableSkeleton />} />} />
      <Route path="/payment-vault" component={() => <ProtectedRoute component={PaymentVault} skeleton={<TableSkeleton />} />} />
      <Route path="/collections" component={() => <ProtectedRoute component={Collections} skeleton={<TableSkeleton />} />} />
      <Route path="/investor-replacements" component={() => <ProtectedRoute component={InvestorReplacements} skeleton={<TableSkeleton />} />} />
      <Route path="/power-of-sale" component={() => <ProtectedRoute component={PowerOfSale} skeleton={<TableSkeleton />} />} />
      <Route path="/note-sales" component={() => <ProtectedRoute component={NoteSales} skeleton={<TableSkeleton />} />} />
      <Route path="/credit-decisioning" component={() => <ProtectedRoute component={() => <ModuleGate moduleKey="creditDecisioning" skeleton={<AnalyticsSkeleton />}><CreditDecisioning /></ModuleGate>} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/policy-builder" component={() => <ProtectedRoute component={PolicyBuilder} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/prompt-library" component={() => <ProtectedRoute component={PromptLibrary} skeleton={<TableSkeleton />} />} />
      <Route path="/apidocs/integrations" component={() => <ProtectedRoute component={IntegrationGuides} skeleton={<PageSpinner />} />} />
      <Route path="/admin/api-keys" component={() => <ProtectedRoute component={ApiKeyManagement} skeleton={<PageSpinner />} />} />
      <Route path="/admin/api-analytics" component={() => <ProtectedRoute component={ApiUsageAnalytics} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/admin/integration-status" component={() => <ProtectedRoute component={IntegrationStatus} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/admin/alert-rules" component={() => <ProtectedRoute component={AlertRulesAdmin} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/admin/alert-history" component={() => <ProtectedRoute component={AlertHistory} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/apidocs/webhooks" component={() => <ProtectedRoute component={WebhookDocs} skeleton={<PageSpinner />} />} />
      <Route path="/apidocs/sdk" component={() => <ProtectedRoute component={ApiDocsSDK} skeleton={<PageSpinner />} />} />

      <Route path="/apidocs/auth" component={() => <ProtectedRoute component={ApiDocsAuth} skeleton={<PageSpinner />} />} />
      <Route path="/apidocs" component={() => <ProtectedRoute component={ApiDocs} skeleton={<PageSpinner />} />} />
      <Route path="/leads/new" component={() => <ProtectedRoute component={LeadIntake} skeleton={<FormSkeleton />} />} />
      <Route path="/leads/:id" component={() => <ProtectedRoute component={LeadDetail} skeleton={<DetailSkeleton />} />} />
      <Route path="/leads" component={() => <ProtectedRoute component={Leads} skeleton={<TableSkeleton />} />} />
      <Route path="/deals/new" component={() => <ProtectedRoute component={DealCreate} skeleton={<FormSkeleton />} />} />
      <Route path="/deals/:id" component={() => <ProtectedRoute component={DealDetail} skeleton={<DetailSkeleton />} />} />
      <Route path="/deals" component={() => <ProtectedRoute component={Deals} skeleton={<TableSkeleton />} />} />
      <Route path="/esign-queue" component={() => <ProtectedRoute component={ESignQueue} skeleton={<TableSkeleton />} />} />
      {/* ReminderAnalytics and FeeAnalytics are in v1.1.0 */}
      <Route path="/loans/delinquent" component={() => <ProtectedRoute component={DelinquentLoans} skeleton={<TableSkeleton />} />} />
      <Route path="/loans/maturing" component={() => <ProtectedRoute component={MaturingSoon} skeleton={<TableSkeleton />} />} />
      <Route path="/loans/payoff-requests" component={() => <ProtectedRoute component={PayoffRequests} skeleton={<TableSkeleton />} />} />
      <Route path="/loans/modifications" component={() => <ProtectedRoute component={LoanModifications} skeleton={<TableSkeleton />} />} />
      <Route path="/loans/tape" component={() => <ProtectedRoute component={LoanTapeExport} skeleton={<TableSkeleton />} />} />
      <Route path="/syndication/:id" component={() => <ProtectedRoute component={SyndicationRoomDetail} skeleton={<DetailSkeleton />} />} />
      <Route path="/syndication" component={() => <ProtectedRoute component={SyndicationRooms} skeleton={<TableSkeleton />} />} />
      <Route path="/native-esign/templates" component={() => <ProtectedRoute component={EnvelopeTemplateLibrary} skeleton={<TableSkeleton />} />} />
      <Route path="/native-esign/new" component={() => <ProtectedRoute component={CreateEnvelopePage} skeleton={<FormSkeleton />} />} />
      <Route path="/native-esign/:id" component={() => <ProtectedRoute component={NativeEnvelopeDetail} skeleton={<DetailSkeleton />} />} />
      <Route path="/native-esign" component={() => <ProtectedRoute component={NativeEnvelopes} skeleton={<TableSkeleton />} />} />
      <Route path="/sign/:token" component={SigningCeremonyPage} />
      <Route path="/loans/:id" component={() => <ProtectedRoute component={LoanDetail} skeleton={<DetailSkeleton />} />} />
      <Route path="/loans" component={() => <ProtectedRoute component={Loans} skeleton={<TableSkeleton />} />} />
      <Route path="/funds/:id" component={() => <ProtectedRoute component={FundDetail} skeleton={<DetailSkeleton />} />} />
      <Route path="/funds" component={() => <ProtectedRoute component={() => <ModuleGate moduleKey="funds" skeleton={<CardGridSkeleton />}><Funds /></ModuleGate>} skeleton={<CardGridSkeleton />} />} />
      <Route path="/investors" component={() => <ProtectedRoute component={Investors} skeleton={<TableSkeleton />} />} />
      <Route path="/investor-portal" component={() => <ProtectedRoute component={() => <ModuleGate moduleKey="investorPortal" skeleton={<CardGridSkeleton />}><InvestorPortal /></ModuleGate>} skeleton={<CardGridSkeleton />} />} />
      <Route path="/reports" component={() => <ProtectedRoute component={Reports} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/automation" component={() => <ProtectedRoute component={Automation} skeleton={<TableSkeleton />} />} />
      <Route path="/workflow-builder" component={() => <ProtectedRoute component={() => <ModuleGate moduleKey="workflowBuilder" skeleton={<FormSkeleton />}><WorkflowBuilder /></ModuleGate>} skeleton={<FormSkeleton />} />} />
      <Route path="/super-admin/tenants/:id" component={() => <ProtectedRoute component={TenantDetail} skeleton={<DetailSkeleton />} />} />
      <Route path="/super-admin/tenants" component={() => <ProtectedRoute component={TenantManagement} skeleton={<TableSkeleton />} />} />
      <Route path="/super-admin/users" component={() => <ProtectedRoute component={UserManagement} skeleton={<TableSkeleton />} />} />
      <Route path="/super-admin/subscriptions" component={() => <ProtectedRoute component={SubscriptionManagement} skeleton={<TableSkeleton />} />} />
      <Route path="/super-admin/monitoring" component={() => <ProtectedRoute component={PlatformMonitoring} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/super-admin/config" component={() => <ProtectedRoute component={PlatformConfig} skeleton={<FormSkeleton />} />} />
      <Route path="/super-admin/support" component={() => <ProtectedRoute component={SupportTools} skeleton={<TableSkeleton />} />} />
      <Route path="/super-admin/copilot-audit" component={() => <ProtectedRoute component={CopilotAuditLog} skeleton={<TableSkeleton />} />} />
      <Route path="/super-admin/copilot-tags" component={() => <ProtectedRoute component={CopilotTagManager} skeleton={<TableSkeleton />} />} />
      <Route path="/super-admin/kyc-overrides" component={() => <ProtectedRoute component={KycOverridesAudit} skeleton={<TableSkeleton />} />} />
      <Route path="/copilot-search" component={() => <ProtectedRoute component={() => <ModuleGate moduleKey="copilotAccess" skeleton={<TableSkeleton />}><CopilotSearch /></ModuleGate>} skeleton={<TableSkeleton />} />} />
      <Route path="/copilot/renew" component={() => <Suspense fallback={<PageSpinner />}><CopilotRenewPage /></Suspense>} />
      <Route path="/super-admin" component={() => <ProtectedRoute component={SuperAdminDashboard} skeleton={<CardGridSkeleton />} />} />
      <Route path="/agent-cost-report-unsubscribed" component={AgentCostReportUnsubscribed} />
      <Route path="/invite/accept" component={InviteAccept} />
      <Route path="/set-password" component={SetPassword} />
      <Route path="/setup" component={() => <ProtectedRoute component={OnboardingChecklist} skeleton={<FormSkeleton />} />} />
      <Route path="/brokers/:id" component={() => <ProtectedRoute component={BrokerDetail} skeleton={<DetailSkeleton />} />} />
      <Route path="/brokers" component={() => <ProtectedRoute component={Brokers} skeleton={<TableSkeleton />} />} />
      <Route path="/broker-submissions" component={() => <ProtectedRoute component={BrokerSubmissions} skeleton={<TableSkeleton />} />} />
      <Route path="/brokerages" component={() => <ProtectedRoute component={Brokerages} skeleton={<TableSkeleton />} />} />
      <Route path="/commissions" component={() => <ProtectedRoute component={CommissionLedger} skeleton={<TableSkeleton />} />} />
      <Route path="/broker-portal/login" component={BrokerPortalLogin} />
      <Route path="/broker-portal" component={BrokerPortalApp} />
      <Route path="/performance-analytics" component={() => <ProtectedRoute component={PerformanceAnalyticsDashboard} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/risk-dashboard" component={() => <ProtectedRoute component={RiskDashboard} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/mentorship" component={() => <ProtectedRoute component={MentorshipProgram} skeleton={<CardGridSkeleton />} />} />
      <Route path="/bonus-payout" component={() => <ProtectedRoute component={BonusPayoutAutomation} skeleton={<TableSkeleton />} />} />
      <Route path="/help-analytics" component={() => <ProtectedRoute component={HelpAnalyticsDashboard} skeleton={<AnalyticsSkeleton />} />} />
      <Route path="/help-content-management" component={() => <ProtectedRoute component={HelpContentManagementCMS} skeleton={<TableSkeleton />} />} />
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
    </Suspense>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <LocalAuthProvider>
          <CopilotQueryProvider>
            <CopilotProvider>
              <TooltipProvider>
                <Toaster richColors position="bottom-right" closeButton />
                <Router />
              </TooltipProvider>
            </CopilotProvider>
          </CopilotQueryProvider>
        </LocalAuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
export default App;
