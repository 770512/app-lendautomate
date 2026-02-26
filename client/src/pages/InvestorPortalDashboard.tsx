/**
 * Investor Portal Dashboard — Sprint IP-2
 * Populated with live capital positions, fund subscriptions, NAV history,
 * distribution history, and capital calls using getInvestorPortalData().
 */
import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  TrendingUp, LogOut, User, DollarSign, BarChart2, Clock,
  AlertCircle, ChevronRight, Building2, Wallet, PieChart,
} from "lucide-react";
import { toast } from "sonner";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getStoredToken(): string | null {
  return sessionStorage.getItem("investorToken") ?? localStorage.getItem("investorToken");
}

function fmt(n: number, decimals = 0): string {
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function fmtDate(ms: number | string | Date | null | undefined): string {
  if (!ms) return "—";
  return new Date(typeof ms === "number" ? ms : ms).toLocaleDateString("en-US", {
    year: "numeric", month: "short", day: "numeric",
  });
}

function statusColor(status: string | null | undefined): string {
  switch (status) {
    case "active": return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400";
    case "closed": return "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400";
    case "pending": return "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400";
    case "paid": return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400";
    case "partial": return "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400";
    case "waived": return "bg-slate-100 text-slate-500";
    default: return "bg-slate-100 text-slate-600";
  }
}

// ─── Stat card ────────────────────────────────────────────────────────────────

function StatCard({
  icon: Icon, label, value, sub, accent,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  sub?: string;
  accent?: string;
}) {
  return (
    <Card className="bg-slate-800/60 border-slate-700">
      <CardContent className="pt-5 pb-4">
        <div className="flex items-start gap-3">
          <div className="rounded-lg p-2 mt-0.5" style={{ background: `${accent ?? "#0d9488"}22` }}>
            <Icon className="w-4 h-4" style={{ color: accent ?? "#0d9488" }} />
          </div>
          <div className="min-w-0">
            <p className="text-slate-400 text-xs">{label}</p>
            <p className="text-white font-bold text-xl mt-0.5 truncate">{value}</p>
            {sub && <p className="text-slate-500 text-xs mt-0.5">{sub}</p>}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Mini NAV sparkline (pure CSS bars) ──────────────────────────────────────

function NavSparkline({ history, color }: {
  history: Array<{ navPerUnit: string; calculatedAt: string | Date }>;
  color: string;
}) {
  if (!history || history.length < 2) return null;
  const vals = history.map(h => parseFloat(h.navPerUnit));
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const range = max - min || 1;
  const bars = vals.slice(-12).reverse();
  return (
    <div className="flex items-end gap-0.5 h-8">
      {bars.map((v, i) => (
        <div
          key={i}
          className="flex-1 rounded-sm min-w-[3px]"
          style={{
            height: `${Math.max(15, ((v - min) / range) * 100)}%`,
            background: i === bars.length - 1 ? color : `${color}66`,
          }}
        />
      ))}
    </div>
  );
}

// ─── Main dashboard ───────────────────────────────────────────────────────────

export default function InvestorPortalDashboard() {
  const [, navigate] = useLocation();
  const [token] = useState<string | null>(() => getStoredToken());
  const [activeTab, setActiveTab] = useState<"overview" | "funds" | "distributions" | "calls">("overview");

  useEffect(() => {
    if (!token) navigate("/investor/login");
  }, [token, navigate]);

  const { data: branding } = trpc.investorPortal.getBranding.useQuery({});
  const { data: me, error: meError } = trpc.investorPortal.getMe.useQuery(
    { token: token ?? "" },
    { enabled: !!token, retry: false }
  );
  const { data: portal, isLoading, error: portalError } = trpc.investorPortal.getPortalData.useQuery(
    { token: token ?? "" },
    { enabled: !!token, retry: false }
  );
  const logoutMutation = trpc.investorPortal.logout.useMutation();

  // Session expired
  useEffect(() => {
    if (meError || portalError) {
      sessionStorage.removeItem("investorToken");
      localStorage.removeItem("investorToken");
      navigate("/investor/login");
    }
  }, [meError, portalError, navigate]);

  const handleLogout = async () => {
    if (token) await logoutMutation.mutateAsync({ token }).catch(() => {});
    sessionStorage.removeItem("investorToken");
    localStorage.removeItem("investorToken");
    toast.success("Signed out successfully.");
    navigate("/investor/login");
  };

  const brandColor = branding?.primaryColor ?? "#1e3a5f";
  const accentColor = branding?.accentColor ?? "#0d9488";
  const companyName = branding?.companyName ?? "Investor Portal";

  if (!token || isLoading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-slate-400 text-sm animate-pulse">Loading your account…</div>
      </div>
    );
  }

  const summary = portal?.summary;
  const subscriptions = portal?.subscriptions ?? [];
  const distributions = portal?.distributions ?? [];
  const capitalCalls = portal?.capitalCalls ?? [];
  const navHistoryByFund = portal?.navHistoryByFund ?? {};

  const pendingCalls = capitalCalls.filter(c => c.status !== "paid" && c.status !== "waived");

  return (
    <div className="min-h-screen bg-slate-900 text-white flex flex-col">
      {/* ── Top nav ── */}
      <header className="border-b border-slate-800 px-6 py-3.5 flex items-center justify-between sticky top-0 z-10 bg-slate-900/95 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          {branding?.logoUrl ? (
            <img src={branding.logoUrl} alt={companyName} className="h-7 w-7 object-contain rounded-lg" />
          ) : (
            <TrendingUp className="h-5 w-5" style={{ color: brandColor }} />
          )}
          <span className="font-semibold text-white text-sm">{companyName}</span>
          <span className="text-slate-600 text-xs hidden sm:block">Investor Portal</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-1.5 text-slate-400 text-xs">
            <User className="h-3.5 w-3.5" />
            <span>{me?.name ?? me?.email ?? "Investor"}</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="border-slate-700 text-slate-300 hover:bg-slate-800 text-xs"
            onClick={handleLogout}
            disabled={logoutMutation.isPending}
          >
            <LogOut className="h-3.5 w-3.5 mr-1" />
            Sign Out
          </Button>
        </div>
      </header>

      {/* ── Pending capital call alert ── */}
      {pendingCalls.length > 0 && (
        <div className="bg-amber-900/30 border-b border-amber-700/40 px-6 py-2.5 flex items-center gap-2.5">
          <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />
          <p className="text-amber-300 text-sm">
            You have <strong>{pendingCalls.length}</strong> outstanding capital call{pendingCalls.length > 1 ? "s" : ""} totalling{" "}
            <strong>{fmt(pendingCalls.reduce((s, c) => s + parseFloat(c.amountDue ?? "0"), 0))}</strong>.
            Contact your fund manager to arrange payment.
          </p>
        </div>
      )}

      {/* ── Welcome + tab bar ── */}
      <div className="px-6 pt-6 pb-0">
        <h1 className="text-xl font-bold text-white">
          Welcome back{me?.name ? `, ${me.name.split(" ")[0]}` : ""}
        </h1>
        {branding?.welcomeMessage && (
          <p className="text-slate-400 text-sm mt-1">{branding.welcomeMessage}</p>
        )}
        {/* Tab bar */}
        <div className="flex gap-1 mt-5 border-b border-slate-800">
          {(["overview", "funds", "distributions", "calls"] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 text-sm font-medium capitalize border-b-2 transition-colors -mb-px ${
                activeTab === tab
                  ? "border-current text-white"
                  : "border-transparent text-slate-500 hover:text-slate-300"
              }`}
              style={activeTab === tab ? { borderColor: accentColor, color: "white" } : {}}
            >
              {tab === "calls" ? "Capital Calls" : tab.charAt(0).toUpperCase() + tab.slice(1)}
              {tab === "calls" && pendingCalls.length > 0 && (
                <span className="ml-1.5 inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-bold bg-amber-500 text-white">
                  {pendingCalls.length}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* ── Content ── */}
      <main className="flex-1 px-6 py-6 max-w-6xl mx-auto w-full space-y-6">

        {/* ── OVERVIEW TAB ── */}
        {activeTab === "overview" && (
          <>
            {/* Summary stat cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard
                icon={Wallet}
                label="Total Committed"
                value={fmt(summary?.totalCommitted ?? 0)}
                sub="Across all funds"
                accent={brandColor}
              />
              <StatCard
                icon={DollarSign}
                label="Capital Deployed"
                value={fmt(summary?.totalFunded ?? 0)}
                sub={`${summary?.totalCommitted ? Math.round((summary.totalFunded / summary.totalCommitted) * 100) : 0}% of commitment`}
                accent={accentColor}
              />
              <StatCard
                icon={BarChart2}
                label="Total Distributions"
                value={fmt(summary?.totalDistributed ?? 0)}
                sub="Lifetime received"
                accent="#6366f1"
              />
              <StatCard
                icon={PieChart}
                label="Units Owned"
                value={(summary?.totalUnits ?? 0).toLocaleString("en-US", { maximumFractionDigits: 4 })}
                sub="Across all funds"
                accent="#f59e0b"
              />
            </div>

            {/* Fund positions summary */}
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-3">
                <CardTitle className="text-white text-base">Fund Positions</CardTitle>
                <CardDescription className="text-slate-400">Your active subscriptions and NAV performance</CardDescription>
              </CardHeader>
              <CardContent>
                {subscriptions.length === 0 ? (
                  <p className="text-slate-500 text-sm py-4 text-center">No fund subscriptions on record.</p>
                ) : (
                  <div className="space-y-3">
                    {subscriptions.map(sub => {
                      const navHistory = navHistoryByFund[sub.fundId] ?? [];
                      const latestNav = navHistory[0];
                      const currentValue = latestNav
                        ? parseFloat(sub.unitsOwned ?? "0") * parseFloat(latestNav.navPerUnit)
                        : null;
                      return (
                        <div key={sub.id} className="flex items-center justify-between gap-4 py-3 border-b border-slate-700/50 last:border-0">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <p className="text-white font-medium text-sm truncate">{sub.fund?.name ?? `Fund #${sub.fundId}`}</p>
                              <Badge className={`text-[10px] px-1.5 py-0 ${statusColor(sub.status)}`}>
                                {sub.status ?? "active"}
                              </Badge>
                            </div>
                            <p className="text-slate-400 text-xs mt-0.5">
                              {parseFloat(sub.unitsOwned ?? "0").toLocaleString("en-US", { maximumFractionDigits: 4 })} units &bull; Committed {fmt(parseFloat(sub.committedAmount ?? "0"))}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            {currentValue !== null ? (
                              <p className="text-white font-semibold text-sm">{fmt(currentValue)}</p>
                            ) : (
                              <p className="text-slate-500 text-xs">NAV pending</p>
                            )}
                            {latestNav && (
                              <p className="text-slate-500 text-xs mt-0.5">
                                {fmt(parseFloat(latestNav.navPerUnit), 4)}/unit
                              </p>
                            )}
                          </div>
                          {navHistory.length > 1 && (
                            <div className="w-16 shrink-0">
                              <NavSparkline history={navHistory} color={accentColor} />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Recent distributions */}
            {distributions.length > 0 && (
              <Card className="bg-slate-800/60 border-slate-700">
                <CardHeader className="pb-3">
                  <CardTitle className="text-white text-base">Recent Distributions</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {distributions.slice(0, 5).map(d => (
                      <div key={d.id} className="flex items-center justify-between py-2 border-b border-slate-700/40 last:border-0">
                        <div>
                          <p className="text-white text-sm">{d.distribution?.distributionType?.replace(/_/g, " ") ?? "Distribution"}</p>
                          <p className="text-slate-500 text-xs">{fmtDate(d.distribution?.paymentDate)}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-emerald-400 font-semibold text-sm">{fmt(parseFloat(d.grossAmount ?? "0"))}</p>
                          <Badge className={`text-[10px] px-1.5 py-0 ${statusColor(d.status)}`}>{d.status}</Badge>
                        </div>
                      </div>
                    ))}
                    {distributions.length > 5 && (
                      <button
                        className="text-xs text-slate-400 hover:text-white flex items-center gap-1 pt-1"
                        onClick={() => setActiveTab("distributions")}
                      >
                        View all {distributions.length} distributions <ChevronRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
          </>
        )}

        {/* ── FUNDS TAB ── */}
        {activeTab === "funds" && (
          <div className="space-y-4">
            {subscriptions.length === 0 ? (
              <Card className="bg-slate-800/60 border-slate-700">
                <CardContent className="py-10 text-center text-slate-500 text-sm">No fund subscriptions on record.</CardContent>
              </Card>
            ) : subscriptions.map(sub => {
              const navHistory = navHistoryByFund[sub.fundId] ?? [];
              const latestNav = navHistory[0];
              const currentValue = latestNav
                ? parseFloat(sub.unitsOwned ?? "0") * parseFloat(latestNav.navPerUnit)
                : null;
              return (
                <Card key={sub.id} className="bg-slate-800/60 border-slate-700">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-white text-base">{sub.fund?.name ?? `Fund #${sub.fundId}`}</CardTitle>
                        <CardDescription className="text-slate-400 text-xs mt-0.5">
                          {sub.fund?.fundType ?? "Fund"} &bull; {sub.fund?.currency ?? "USD"} &bull; Subscribed {fmtDate(sub.subscriptionDate)}
                        </CardDescription>
                      </div>
                      <Badge className={statusColor(sub.status)}>{sub.status ?? "active"}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                      {[
                        { label: "Committed", value: fmt(parseFloat(sub.committedAmount ?? "0")) },
                        { label: "Funded", value: fmt(parseFloat(sub.fundedAmount ?? "0")) },
                        { label: "Units Owned", value: parseFloat(sub.unitsOwned ?? "0").toLocaleString("en-US", { maximumFractionDigits: 4 }) },
                        { label: "Current Value", value: currentValue !== null ? fmt(currentValue) : "—" },
                      ].map(({ label, value }) => (
                        <div key={label} className="bg-slate-700/30 rounded-lg p-3">
                          <p className="text-slate-400 text-xs">{label}</p>
                          <p className="text-white font-semibold text-sm mt-0.5">{value}</p>
                        </div>
                      ))}
                    </div>
                    {navHistory.length > 1 && (
                      <div>
                        <p className="text-slate-400 text-xs mb-2">NAV per Unit — last {Math.min(navHistory.length, 12)} data points</p>
                        <div className="flex items-end gap-1 h-12">
                          {navHistory.slice(0, 12).reverse().map((h, i, arr) => {
                            const vals = arr.map(x => parseFloat(x.navPerUnit));
                            const min = Math.min(...vals);
                            const max = Math.max(...vals);
                            const range = max - min || 1;
                            const pct = ((parseFloat(h.navPerUnit) - min) / range) * 100;
                            return (
                              <div key={i} className="flex-1 flex flex-col items-center gap-1">
                                <div
                                  className="w-full rounded-sm"
                                  style={{
                                    height: `${Math.max(15, pct)}%`,
                                    background: i === arr.length - 1 ? accentColor : `${accentColor}55`,
                                    minHeight: "4px",
                                  }}
                                />
                              </div>
                            );
                          })}
                        </div>
                        <div className="flex justify-between mt-1">
                          <p className="text-slate-600 text-[10px]">{fmtDate(navHistory[Math.min(navHistory.length - 1, 11)]?.calculatedAt)}</p>
                          <p className="text-slate-400 text-[10px] font-medium">
                            Latest: {fmt(parseFloat(latestNav?.navPerUnit ?? "0"), 4)}/unit
                          </p>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* ── DISTRIBUTIONS TAB ── */}
        {activeTab === "distributions" && (
          <Card className="bg-slate-800/60 border-slate-700">
            <CardHeader className="pb-3">
              <CardTitle className="text-white text-base">Distribution History</CardTitle>
              <CardDescription className="text-slate-400">All distributions allocated to your account</CardDescription>
            </CardHeader>
            <CardContent>
              {distributions.length === 0 ? (
                <p className="text-slate-500 text-sm py-6 text-center">No distributions on record.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-700">
                        {["Date", "Description", "Gross Amount", "Net Amount", "Status"].map(h => (
                          <th key={h} className="text-left text-slate-400 text-xs font-medium pb-2 pr-4">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {distributions.map(d => (
                        <tr key={d.id} className="border-b border-slate-700/40 last:border-0">
                          <td className="py-3 pr-4 text-slate-300 text-xs whitespace-nowrap">{fmtDate(d.distribution?.paymentDate)}</td>
                          <td className="py-3 pr-4 text-white">{d.distribution?.distributionType?.replace(/_/g, " ") ?? "Distribution"}</td>
                          <td className="py-3 pr-4 text-emerald-400 font-medium">{fmt(parseFloat(d.grossAmount ?? "0"))}</td>
                          <td className="py-3 pr-4 text-white">{fmt(parseFloat(d.netAmount ?? d.grossAmount ?? "0"))}</td>
                          <td className="py-3">
                            <Badge className={`text-[10px] px-1.5 py-0 ${statusColor(d.status)}`}>{d.status}</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="mt-4 pt-4 border-t border-slate-700 flex justify-between text-sm">
                    <span className="text-slate-400">Total received</span>
                    <span className="text-emerald-400 font-bold">{fmt(summary?.totalDistributed ?? 0)}</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* ── CAPITAL CALLS TAB ── */}
        {activeTab === "calls" && (
          <Card className="bg-slate-800/60 border-slate-700">
            <CardHeader className="pb-3">
              <CardTitle className="text-white text-base">Capital Calls</CardTitle>
              <CardDescription className="text-slate-400">Funding requests from your fund manager</CardDescription>
            </CardHeader>
            <CardContent>
              {capitalCalls.length === 0 ? (
                <p className="text-slate-500 text-sm py-6 text-center">No capital calls on record.</p>
              ) : (
                <div className="space-y-3">
                  {capitalCalls.map(c => (
                    <div key={c.id} className="flex items-center justify-between gap-4 py-3 border-b border-slate-700/40 last:border-0">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-white text-sm font-medium">
                            Call #{c.call?.callNumber ?? c.capitalCallId}
                          </p>
                          <Badge className={`text-[10px] px-1.5 py-0 ${statusColor(c.status)}`}>{c.status}</Badge>
                        </div>
                        <p className="text-slate-400 text-xs mt-0.5">
                          Due {fmtDate(c.call?.dueDate)}
                          {c.paidDate ? ` &bull; Paid ${fmtDate(c.paidDate)}` : ""}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-white font-semibold text-sm">{fmt(parseFloat(c.amountDue ?? "0"))}</p>
                        {c.amountPaid && parseFloat(c.amountPaid) > 0 && (
                          <p className="text-emerald-400 text-xs mt-0.5">Paid: {fmt(parseFloat(c.amountPaid))}</p>
                        )}
                      </div>
                      {(c.status === "pending" || c.status === "partial") && (
                        <Clock className="h-4 w-4 text-amber-400 shrink-0" />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </main>

      {/* ── Footer ── */}
      {(branding?.footerText || branding?.supportEmail) && (
        <footer className="border-t border-slate-800 px-6 py-3 text-slate-600 text-xs text-center">
          {branding.footerText}
          {branding.supportEmail && (
            <>
              {" "}&bull;{" "}
              <a href={`mailto:${branding.supportEmail}`} className="underline hover:text-slate-400">
                {branding.supportEmail}
              </a>
            </>
          )}
        </footer>
      )}
    </div>
  );
}
