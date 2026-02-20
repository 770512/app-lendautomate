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
import LoanDetail from "./pages/LoanDetail";
import Funds from "./pages/Funds";
import FundDetail from "./pages/FundDetail";
import Investors from "./pages/Investors";
import InvestorPortal from "./pages/InvestorPortal";
import BorrowerLogin from "./pages/BorrowerLogin";
import BorrowerPortal from "./pages/BorrowerPortal";
import Reports from "@/pages/Reports";
import Automation from "@/pages/Automation";
import { useEffect } from "react";

const PUBLIC_ROUTES = ["/login", "/register"];

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { localUser } = useLocalAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!localUser) {
      navigate("/login");
    }
  }, [localUser, navigate]);

  if (!localUser) return null;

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
      <Route path="/dashboard" component={() => <ProtectedRoute component={Dashboard} />} />
      <Route path="/users" component={() => <ProtectedRoute component={Users} />} />
      <Route path="/roles" component={() => <ProtectedRoute component={Roles} />} />
      <Route path="/tenants" component={() => <ProtectedRoute component={TenantConfig} />} />
      <Route path="/audit" component={() => <ProtectedRoute component={AuditLog} />} />
      <Route path="/leads/new" component={() => <ProtectedRoute component={LeadIntake} />} />
      <Route path="/leads/:id" component={() => <ProtectedRoute component={LeadDetail} />} />
      <Route path="/leads" component={() => <ProtectedRoute component={Leads} />} />
      <Route path="/deals/new" component={() => <ProtectedRoute component={DealCreate} />} />
      <Route path="/deals/:id" component={() => <ProtectedRoute component={DealDetail} />} />
      <Route path="/deals" component={() => <ProtectedRoute component={Deals} />} />
      <Route path="/loans/delinquent" component={() => <ProtectedRoute component={DelinquentLoans} />} />
      <Route path="/loans/:id" component={() => <ProtectedRoute component={LoanDetail} />} />
      <Route path="/loans" component={() => <ProtectedRoute component={Loans} />} />
      <Route path="/funds/:id" component={() => <ProtectedRoute component={FundDetail} />} />
      <Route path="/funds" component={() => <ProtectedRoute component={Funds} />} />
      <Route path="/investors" component={() => <ProtectedRoute component={Investors} />} />
      <Route path="/investor-portal" component={() => <ProtectedRoute component={InvestorPortal} />} />
      <Route path="/reports" component={() => <ProtectedRoute component={Reports} />} />
      <Route path="/automation" component={() => <ProtectedRoute component={Automation} />} />
      <Route path="/" component={() => { const [, nav] = useLocation(); useEffect(() => nav("/login"), []); return null; }} />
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
