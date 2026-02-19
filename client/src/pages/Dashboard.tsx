import { useLocalAuth } from "@/contexts/AuthContext";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Users, Building2, Shield, Settings, FileText, Activity,
  TrendingUp, Clock, CheckCircle2, AlertTriangle, ArrowRight
} from "lucide-react";
import { useLocation } from "wouter";

const statCards = [
  { label: "Total Users", icon: Users, color: "text-blue-600", bg: "bg-blue-50", value: "—", description: "Active platform users" },
  { label: "Active Tenants", icon: Building2, color: "text-teal-600", bg: "bg-teal-50", value: "—", description: "Configured organizations" },
  { label: "System Roles", icon: Shield, color: "text-purple-600", bg: "bg-purple-50", value: "10", description: "Pre-defined roles" },
  { label: "Permissions", icon: Settings, color: "text-orange-600", bg: "bg-orange-50", value: "27", description: "Granular access controls" },
];

const quickLinks = [
  { label: "Manage Users", description: "Create, edit, and assign roles to users", href: "/users", icon: Users, color: "bg-blue-500" },
  { label: "Manage Roles", description: "Configure roles and permissions", href: "/roles", icon: Shield, color: "bg-purple-500" },
  { label: "Tenant Config", description: "Branding, products, and settings", href: "/tenants", icon: Building2, color: "bg-teal-500" },
  { label: "Audit Log", description: "Track all system changes", href: "/audit", icon: Activity, color: "bg-orange-500" },
];

const systemRoles = [
  { code: "SA", name: "System Admin", desc: "Full system access" },
  { code: "TA", name: "Tenant Admin", desc: "Full tenant access" },
  { code: "LO", name: "Loan Officer", desc: "Origination workflows" },
  { code: "UW", name: "Underwriter", desc: "Credit & risk review" },
  { code: "CL", name: "Closer/Funder", desc: "Closing & funding" },
  { code: "SV", name: "Servicing Specialist", desc: "Loan servicing" },
  { code: "FM", name: "Fund Manager", desc: "Fund & investor mgmt" },
  { code: "CO", name: "Compliance/Auditor", desc: "Read-only audit access" },
  { code: "BO", name: "Borrower", desc: "Borrower portal" },
  { code: "IN", name: "Investor", desc: "Investor portal" },
];

export default function Dashboard() {
  const { localUser } = useLocalAuth();
  const [, navigate] = useLocation();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Welcome back, <span className="font-medium text-foreground">{localUser?.name ?? "Admin"}</span>
          </p>
        </div>
        <Badge variant="outline" className="text-xs">
          Phase 1 MVP
        </Badge>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat) => (
          <Card key={stat.label} className="border shadow-sm">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-3">
                <div className={`p-2 rounded-lg ${stat.bg}`}>
                  <stat.icon className={`w-5 h-5 ${stat.color}`} />
                </div>
                <span className="text-2xl font-bold text-foreground">{stat.value}</span>
              </div>
              <p className="font-medium text-sm text-foreground">{stat.label}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{stat.description}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quick Actions */}
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-base font-semibold text-foreground">Quick Actions</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {quickLinks.map((link) => (
              <Card key={link.href} className="border shadow-sm hover:shadow-md transition-shadow cursor-pointer group"
                onClick={() => navigate(link.href)}>
                <CardContent className="p-4 flex items-start gap-3">
                  <div className={`p-2 rounded-lg ${link.color} flex-shrink-0`}>
                    <link.icon className="w-4 h-4 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm text-foreground">{link.label}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{link.description}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors flex-shrink-0 mt-0.5" />
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Phase Roadmap */}
          <Card className="border shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Development Roadmap</CardTitle>
              <CardDescription>Phase-by-phase implementation progress</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                { phase: "Phase 1", name: "IAM & Tenant Configuration", status: "active", desc: "Authentication, RBAC, multi-tenant setup" },
                { phase: "Phase 2", name: "CRM & Loan Origination", status: "upcoming", desc: "Leads, deals, loan schedule engine" },
                { phase: "Phase 3", name: "Underwriting & Funding", status: "upcoming", desc: "Credit review, investor allocation" },
                { phase: "Phase 4", name: "Loan Servicing", status: "upcoming", desc: "Payments, collections, renewals" },
                { phase: "Phase 5", name: "Fund Management", status: "upcoming", desc: "Funds, investors, distributions" },
              ].map((item) => (
                <div key={item.phase} className="flex items-start gap-3">
                  <div className={`mt-0.5 flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center
                    ${item.status === "active" ? "bg-green-100" : "bg-muted"}`}>
                    {item.status === "active"
                      ? <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
                      : <Clock className="w-3.5 h-3.5 text-muted-foreground" />}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{item.phase}</span>
                      <span className="text-sm font-medium text-foreground">{item.name}</span>
                      {item.status === "active" && <Badge className="text-xs bg-green-100 text-green-800 border-green-200">Active</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* System Roles */}
        <div className="space-y-4">
          <h2 className="text-base font-semibold text-foreground">System Roles</h2>
          <Card className="border shadow-sm">
            <CardContent className="p-0">
              <div className="divide-y">
                {systemRoles.map((role) => (
                  <div key={role.code} className="flex items-center gap-3 px-4 py-2.5">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <span className="text-xs font-bold text-primary">{role.code}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{role.name}</p>
                      <p className="text-xs text-muted-foreground truncate">{role.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
          <Button variant="outline" className="w-full text-sm" onClick={() => navigate("/roles")}>
            <Shield className="w-4 h-4 mr-2" /> Manage Roles
          </Button>
        </div>
      </div>
    </div>
  );
}
