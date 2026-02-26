/**
 * Investor Portal Dashboard — Sprint IP-1 (session guard + skeleton)
 * Full capital account data will be added in Sprint IP-2.
 */
import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, LogOut, User } from "lucide-react";
import { toast } from "sonner";

function getStoredToken(): string | null {
  return sessionStorage.getItem("investorToken") ?? localStorage.getItem("investorToken");
}

export default function InvestorPortalDashboard() {
  const [, navigate] = useLocation();
  const [token] = useState<string | null>(() => getStoredToken());

  // Redirect to login if no token
  useEffect(() => {
    if (!token) navigate("/investor/login");
  }, [token, navigate]);

  const { data: branding } = trpc.investorPortal.getBranding.useQuery({});
  const { data: me, isLoading, error } = trpc.investorPortal.getMe.useQuery(
    { token: token ?? "" },
    { enabled: !!token, retry: false }
  );
  const logoutMutation = trpc.investorPortal.logout.useMutation();

  // Session expired — redirect to login
  useEffect(() => {
    if (error) {
      sessionStorage.removeItem("investorToken");
      localStorage.removeItem("investorToken");
      navigate("/investor/login");
    }
  }, [error, navigate]);

  const handleLogout = async () => {
    if (token) {
      await logoutMutation.mutateAsync({ token }).catch(() => {});
    }
    sessionStorage.removeItem("investorToken");
    localStorage.removeItem("investorToken");
    toast.success("Signed out successfully.");
    navigate("/investor/login");
  };

  const brandColor = branding?.primaryColor ?? "#1e3a5f";
  const companyName = branding?.companyName ?? "Investor Portal";

  if (!token || isLoading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-slate-400 text-sm animate-pulse">Loading your account...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white">
      {/* Top nav */}
      <header className="border-b border-slate-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          {branding?.logoUrl ? (
            <img src={branding.logoUrl} alt={companyName} className="h-8 w-8 object-contain rounded-lg" />
          ) : (
            <TrendingUp className="h-6 w-6" style={{ color: brandColor }} />
          )}
          <span className="font-semibold text-white">{companyName}</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-slate-400 text-sm">
            <User className="h-4 w-4" />
            <span>{me?.name ?? me?.email ?? "Investor"}</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="border-slate-700 text-slate-300 hover:bg-slate-800"
            onClick={handleLogout}
            disabled={logoutMutation.isPending}
          >
            <LogOut className="h-4 w-4 mr-1.5" />
            Sign Out
          </Button>
        </div>
      </header>

      {/* Main content */}
      <main className="max-w-5xl mx-auto px-6 py-10 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Welcome back{me?.name ? `, ${me.name.split(" ")[0]}` : ""}
          </h1>
          <p className="text-slate-400 mt-1 text-sm">
            Your capital account dashboard — Sprint IP-2 will populate this with live data.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {["Total Capital Deployed", "Total Distributions Received", "Active Fund Positions"].map((label) => (
            <Card key={label} className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-2">
                <CardTitle className="text-slate-400 text-sm font-medium">{label}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-8 bg-slate-700/50 rounded animate-pulse w-24" />
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="bg-slate-800/60 border-slate-700">
          <CardHeader>
            <CardTitle className="text-white text-base">Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-slate-500 text-sm py-6 text-center">
              Capital account details, distribution history, and loan-level positions will appear here in Sprint IP-2.
            </p>
          </CardContent>
        </Card>
      </main>

      {/* Footer */}
      {(branding?.footerText || branding?.supportEmail) && (
        <footer className="border-t border-slate-800 px-6 py-4 text-slate-600 text-xs text-center">
          {branding.footerText}
          {branding.supportEmail && (
            <> &bull; <a href={`mailto:${branding.supportEmail}`} className="underline hover:text-slate-400">{branding.supportEmail}</a></>
          )}
        </footer>
      )}
    </div>
  );
}
