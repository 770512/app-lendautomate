/**
 * Investor Portal Dashboard — Sprint IP-2
 * Populated with live capital positions, fund subscriptions, NAV history,
 * distribution history, and capital calls using getInvestorPortalData().
 */
import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  TrendingUp, LogOut, User, DollarSign, BarChart2, Clock,
  AlertCircle, ChevronRight, Building2, Wallet, PieChart,
  FileText, Upload, Trash2, CheckCircle, XCircle, Mail, Download, Bell, BellOff,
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
  const [activeTab, setActiveTab] = useState<"overview" | "funds" | "distributions" | "calls" | "tax" | "documents" | "prefs" | "statement">("overview");
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [stmtFromDate, setStmtFromDate] = useState(() => `${new Date().getFullYear()}-01-01`);
  const [stmtToDate, setStmtToDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [emailingStmt, setEmailingStmt] = useState(false);
  // Push notification state
  const [pushSupported, setPushSupported] = useState(false);
  const [pushGranted, setPushGranted] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);
  // PWA install prompt
  const deferredPrompt = useRef<any>(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  useEffect(() => {
    // Detect iOS (Safari doesn't fire beforeinstallprompt)
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !(window as any).MSStream;
    setIsIOS(ios);
    // Check if already installed (standalone mode)
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches
      || (window.navigator as any).standalone === true;
    if (isStandalone) return; // already installed, don't show banner
    // Check if user previously dismissed
    const dismissed = sessionStorage.getItem('pwa_banner_dismissed');
    if (dismissed) return;
    if (ios) {
      // Show iOS instructions banner after a short delay
      const t = setTimeout(() => setShowInstallBanner(true), 3000);
      return () => clearTimeout(t);
    }
    // Android / Chrome: listen for beforeinstallprompt
    const handler = (e: Event) => {
      e.preventDefault();
      deferredPrompt.current = e;
      setShowInstallBanner(true);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);
  const handleInstall = async () => {
    if (deferredPrompt.current) {
      deferredPrompt.current.prompt();
      const { outcome } = await deferredPrompt.current.userChoice;
      deferredPrompt.current = null;
      if (outcome === 'accepted') setShowInstallBanner(false);
    }
  };
  const dismissInstallBanner = () => {
    sessionStorage.setItem('pwa_banner_dismissed', '1');
    setShowInstallBanner(false);
  };
  const [ackCallId, setAckCallId] = useState<number | null>(null);
  const [ackAction, setAckAction] = useState<"confirm" | "decline">("confirm");
  const [ackNotes, setAckNotes] = useState("");
  const [docType, setDocType] = useState<"government_id" | "accreditation" | "tax_id" | "void_cheque" | "bank_statement" | "other">("government_id");

  useEffect(() => {
    if (!token) navigate("/investor/login");
  }, [token, navigate]);

  const { data: branding } = trpc.investorPortal.getBranding.useQuery({});
  const { data: taxForms } = trpc.investorPortal.getMyTaxForms.useQuery(
    { token: token ?? "" },
    { enabled: !!token && activeTab === "tax" }
  );
  const { data: myDocs, refetch: refetchDocs } = trpc.investorPortal.getMyDocuments.useQuery(
    { token: token ?? "" },
    { enabled: !!token && activeTab === "documents" }
  );
  const uploadDocMutation = trpc.investorPortal.uploadDocument.useMutation({
    onSuccess: () => { toast.success("Document uploaded successfully"); refetchDocs(); },
    onError: (e) => toast.error(e.message),
  });
  const { data: notifPrefs, refetch: refetchPrefs } = trpc.investorPortal.getNotificationPrefs.useQuery(
    { token: token ?? "" },
    { enabled: !!token && activeTab === "prefs" }
  );
  const updatePrefsMutation = trpc.investorPortal.updateNotificationPrefs.useMutation({
    onSuccess: () => { toast.success("Preferences saved"); refetchPrefs(); },
    onError: (e) => toast.error(e.message),
  });
  const { data: pushPrefs, refetch: refetchPushPrefs } = trpc.investorPortal.getPushPreferences.useQuery(
    { token: token ?? "" },
    { enabled: !!token && activeTab === "prefs" }
  );
  const subscribePushMutation = trpc.investorPortal.subscribePush.useMutation({
    onSuccess: () => { toast.success("Push notifications enabled!"); refetchPushPrefs(); },
    onError: (e) => toast.error(e.message),
  });
  const unsubscribePushMutation = trpc.investorPortal.unsubscribePush.useMutation({
    onSuccess: () => { toast.success("Push notifications disabled"); refetchPushPrefs(); setPushSubscribed(false); },
    onError: (e) => toast.error(e.message),
  });
  const updatePushPrefsMutation = trpc.investorPortal.updatePushPreferences.useMutation({
    onSuccess: () => { toast.success("Push preferences saved"); refetchPushPrefs(); },
    onError: (e) => toast.error(e.message),
  });
  // Check push support and subscription status
  useEffect(() => {
    if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) return;
    setPushSupported(true);
    setPushGranted(Notification.permission === "granted");
    // Check if already subscribed
    navigator.serviceWorker.ready.then(async (reg) => {
      const sub = await reg.pushManager.getSubscription();
      setPushSubscribed(!!sub);
    }).catch(() => {});
  }, []);
  // Helper: URL-safe base64 to Uint8Array (for VAPID key)
  function urlBase64ToUint8Array(base64String: string): Uint8Array {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    const rawData = window.atob(base64);
    return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
  }
  async function handleSubscribePush() {
    if (!token) return;
    setPushLoading(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        toast.error("Notification permission denied. Please enable it in your browser settings.");
        return;
      }
      setPushGranted(true);
      const reg = await navigator.serviceWorker.ready;
      const vapidKey = import.meta.env.VITE_VAPID_PUBLIC_KEY as string;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });
      const subJson = sub.toJSON();
      await subscribePushMutation.mutateAsync({
        token,
        endpoint: sub.endpoint,
        p256dh: subJson.keys?.p256dh ?? "",
        auth: subJson.keys?.auth ?? "",
        notifyDistributions: true,
        notifyCapitalCalls: true,
        notifyNavUpdates: false,
      });
      setPushSubscribed(true);
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to enable push notifications");
    } finally {
      setPushLoading(false);
    }
  }
  async function handleUnsubscribePush() {
    if (!token) return;
    setPushLoading(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await unsubscribePushMutation.mutateAsync({ token, endpoint: sub.endpoint });
        await sub.unsubscribe();
      }
      setPushSubscribed(false);
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to disable push notifications");
    } finally {
      setPushLoading(false);
    }
  }
  const deleteDocMutation = trpc.investorPortal.deleteDocument.useMutation({
    onSuccess: () => { toast.success("Document removed"); refetchDocs(); },
    onError: (e) => toast.error(e.message),
  });
  const { data: stmtData, isLoading: stmtLoading } = trpc.investorPortal.getStatementData.useQuery(
    { token: token ?? "", fromDate: stmtFromDate, toDate: stmtToDate },
    { enabled: !!token && activeTab === "statement" }
  );
  const emailStatementMutation = trpc.investorPortal.emailStatement.useMutation({
    onSuccess: (res) => toast.success(`Statement sent to ${res.sentTo}`),
    onError: (e) => toast.error(e.message),
  });
  async function handleEmailStatement() {
    if (!token) return;
    setEmailingStmt(true);
    try {
      await emailStatementMutation.mutateAsync({ token, fromDate: stmtFromDate, toDate: stmtToDate });
    } finally {
      setEmailingStmt(false);
    }
  }
  const ackCapitalCallMutation = trpc.investorPortal.acknowledgeCapitalCall.useMutation({
    onSuccess: (res) => {
      toast.success(res.action === "confirm" ? "Capital call confirmed" : "Capital call declined");
      setAckCallId(null);
    },
    onError: (e) => toast.error(e.message),
  });
  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    if (file.size > 15 * 1024 * 1024) { toast.error("File must be under 15 MB"); return; }
    const allowed = new Set(["application/pdf", "image/jpeg", "image/jpg", "image/png", "image/webp"]);
    if (!allowed.has(file.type)) { toast.error("Only PDF, JPG, PNG, or WebP files are accepted"); return; }
    setUploadingDoc(true);
    try {
      const buf = await file.arrayBuffer();
      const base64 = btoa(String.fromCharCode(...Array.from(new Uint8Array(buf))));
      await uploadDocMutation.mutateAsync({ token, docType, fileName: file.name, mimeType: file.type, base64Content: base64 });
    } finally {
      setUploadingDoc(false);
      e.target.value = "";
    }
  }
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

      {/* ── PWA install banner ── */}
      {showInstallBanner && (
        <div className="bg-slate-800 border-b border-slate-700 px-4 py-2.5 flex items-center gap-3">
          <div className="rounded-lg p-1.5 bg-teal-900/50">
            <Download className="h-4 w-4 text-teal-400" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white text-xs font-medium">Install Investor Portal</p>
            {isIOS ? (
              <p className="text-slate-400 text-xs mt-0.5">
                Tap <strong className="text-slate-300">Share</strong> then <strong className="text-slate-300">Add to Home Screen</strong> to install.
              </p>
            ) : (
              <p className="text-slate-400 text-xs mt-0.5">Add to your home screen for quick access.</p>
            )}
          </div>
          {!isIOS && (
            <Button
              size="sm"
              className="text-xs bg-teal-600 hover:bg-teal-700 text-white shrink-0"
              onClick={handleInstall}
            >
              Install
            </Button>
          )}
          <button
            onClick={dismissInstallBanner}
            className="text-slate-500 hover:text-slate-300 p-1 shrink-0"
            aria-label="Dismiss"
          >
            <XCircle className="h-4 w-4" />
          </button>
        </div>
      )}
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
          {(["overview", "funds", "distributions", "calls", "tax", "documents", "prefs", "statement"] as const).map(tab => (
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
              {tab === "calls" ? "Capital Calls" : tab === "tax" ? "Tax Docs" : tab === "documents" ? "My Docs" : tab === "prefs" ? "Preferences" : tab === "statement" ? "Statement" : tab.charAt(0).toUpperCase() + tab.slice(1)}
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

        {/* ── TAX DOCUMENTS TAB ── */}
        {activeTab === "tax" && (
          <Card className="bg-slate-800/60 border-slate-700">
            <CardHeader className="pb-3">
              <CardTitle className="text-white text-base">Tax Documents</CardTitle>
              <CardDescription className="text-slate-400">1099-INT and T5 forms for your investments</CardDescription>
            </CardHeader>
            <CardContent>
              {!taxForms || taxForms.length === 0 ? (
                <div className="text-center py-8">
                  <FileText className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                  <p className="text-slate-500 text-sm">No tax documents available yet.</p>
                  <p className="text-slate-600 text-xs mt-1">Documents will appear here once your lender generates them.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {taxForms.map(form => (
                    <div key={form.id} className="flex items-center justify-between gap-4 py-3 border-b border-slate-700/40 last:border-0">
                      <div className="flex items-center gap-3 min-w-0">
                        <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-white text-sm font-medium">{form.formType?.toUpperCase() ?? "Tax Form"} — {form.taxYear}</p>
                          <p className="text-slate-500 text-xs truncate">{form.lenderName ?? ""}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-emerald-400 text-sm font-medium">${parseFloat(form.interestIncome ?? form.totalInterestPaid ?? "0").toLocaleString()}</span>
                        <Badge className="text-[10px] px-1.5 py-0 bg-slate-700 text-slate-300">{form.status}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}
        {/* ── MY DOCUMENTS TAB ── */}
        {activeTab === "documents" && (
          <div className="space-y-4">
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-3">
                <CardTitle className="text-white text-base">Upload Document</CardTitle>
                <CardDescription className="text-slate-400">Submit KYC, accreditation, or tax documents. Max 15 MB. PDF, JPG, PNG accepted.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap items-end gap-3">
                  <div className="flex-1 min-w-[180px]">
                    <label className="text-slate-400 text-xs mb-1 block">Document type</label>
                    <select value={docType} onChange={e => setDocType(e.target.value as typeof docType)}
                      className="w-full bg-slate-900 border border-slate-600 text-white text-sm rounded px-3 py-2 focus:outline-none focus:border-slate-400">
                      <option value="government_id">Government ID</option>
                      <option value="accreditation">Accreditation Letter</option>
                      <option value="tax_id">Tax ID / SIN / SSN</option>
                      <option value="void_cheque">Void Cheque</option>
                      <option value="bank_statement">Bank Statement</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <label className="cursor-pointer flex items-center gap-2 px-4 py-2 rounded text-sm font-medium text-white transition-colors" style={{ background: accentColor }}>
                    {uploadingDoc ? <span className="text-base">&#9203;</span> : <Upload className="w-4 h-4" />}
                    {uploadingDoc ? "Uploading…" : "Choose File"}
                    <input type="file" className="hidden" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={handleFileUpload} disabled={uploadingDoc} />
                  </label>
                </div>
              </CardContent>
            </Card>
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-3">
                <CardTitle className="text-white text-base">Submitted Documents</CardTitle>
              </CardHeader>
              <CardContent>
                {!myDocs || myDocs.length === 0 ? (
                  <div className="text-center py-8">
                    <FileText className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                    <p className="text-slate-500 text-sm">No documents uploaded yet.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {myDocs.map(doc => (
                      <div key={doc.id} className="flex items-center justify-between gap-3 py-3 border-b border-slate-700/40 last:border-0">
                        <div className="flex items-center gap-3 min-w-0">
                          <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-white text-sm font-medium truncate">{doc.fileName}</p>
                            <p className="text-slate-500 text-xs">{doc.docType?.replace(/_/g, " ")} &bull; {fmtDate(doc.uploadedAt)}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {doc.status === "approved" && <CheckCircle className="w-4 h-4 text-emerald-400" />}
                          {doc.status === "rejected" && <XCircle className="w-4 h-4 text-red-400" />}
                          {doc.status === "pending" && <Clock className="w-4 h-4 text-amber-400" />}
                          <Badge className={`text-[10px] px-1.5 py-0 ${statusColor(doc.status)}`}>{doc.status}</Badge>
                          {doc.status === "pending" && (
                            <button onClick={() => deleteDocMutation.mutate({ token: token!, documentId: doc.id })}
                              className="p-1 rounded hover:bg-slate-700 text-slate-500 hover:text-red-400 transition-colors" title="Remove document">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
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
                      {(c.status === "pending" || c.status === "partial") ? (
                        <button
                          onClick={() => { setAckCallId(c.id); setAckAction("confirm"); setAckNotes(""); }}
                          className="shrink-0 px-2.5 py-1 rounded-lg text-xs font-medium text-white"
                          style={{ background: accentColor }}
                        >
                          Respond
                        </button>
                      ) : (
                        <Clock className="h-4 w-4 text-slate-500 shrink-0" />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* ── PREFERENCES TAB ── */}
        {activeTab === "prefs" && (
          <>
          <Card className="bg-slate-800/60 border-slate-700">
            <CardHeader className="pb-3">
              <CardTitle className="text-white text-base">Notification Preferences</CardTitle>
              <CardDescription className="text-slate-400">Choose which email notifications you receive from your fund manager</CardDescription>
            </CardHeader>
            <CardContent className="space-y-1">
              {([
                { key: "statusEmailsOptOut" as const, label: "All Email Notifications", desc: "Master switch — turn off to stop all investor emails", invert: true },
                { key: "notifLoanFunded" as const, label: "Loan Funded", desc: "Receive an email when a loan in your portfolio is funded" },
                { key: "notifLoanPaidOff" as const, label: "Loan Paid Off", desc: "Receive an email when a loan is fully repaid" },
                { key: "notifLoanDefault" as const, label: "Loan Default", desc: "Receive an email when a loan enters default" },
              ]).map(({ key, label, desc, invert }) => {
                const rawVal = notifPrefs?.[key];
                const isOn = invert ? !(rawVal ?? false) : (rawVal ?? true);
                return (
                  <div key={key} className="flex items-start justify-between gap-4 py-4 border-b border-slate-700/40 last:border-0">
                    <div>
                      <p className="text-white text-sm font-medium">{label}</p>
                      <p className="text-slate-400 text-xs mt-0.5">{desc}</p>
                    </div>
                    <button
                      onClick={() => {
                        const update = invert ? { [key]: isOn } : { [key]: !isOn };
                        updatePrefsMutation.mutate({ token: token ?? "", ...update });
                      }}
                      disabled={updatePrefsMutation.isPending}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none ${
                        isOn ? "bg-emerald-500" : "bg-slate-600"
                      }`}
                      aria-checked={isOn}
                      role="switch"
                    >
                      <span className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform ${
                        isOn ? "translate-x-5" : "translate-x-0"
                      }`} />
                    </button>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* Push Notification Card */}
          {pushSupported && (
            <Card className="bg-slate-800/60 border-slate-700 mt-4">
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-violet-400" />
                  <CardTitle className="text-white text-base">Push Notifications</CardTitle>
                </div>
                <CardDescription className="text-slate-400">
                  Receive real-time alerts on your device — even when the portal is closed
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {!pushSubscribed ? (
                  <div className="flex items-center justify-between gap-4 py-3">
                    <div>
                      <p className="text-white text-sm font-medium">Enable Push Notifications</p>
                      <p className="text-slate-400 text-xs mt-0.5">
                        Get instant alerts for distributions and capital calls on this device
                      </p>
                    </div>
                    <Button
                      size="sm"
                      onClick={handleSubscribePush}
                      disabled={pushLoading}
                      className="bg-violet-600 hover:bg-violet-700 text-white text-xs shrink-0"
                    >
                      <Bell className="h-3.5 w-3.5 mr-1" />
                      {pushLoading ? "Enabling…" : "Enable"}
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-4 py-3 border-b border-slate-700/40">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-emerald-400 inline-block" />
                        <p className="text-white text-sm font-medium">Push notifications active</p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleUnsubscribePush}
                        disabled={pushLoading}
                        className="border-slate-600 text-slate-300 hover:bg-slate-700 text-xs shrink-0"
                      >
                        <BellOff className="h-3.5 w-3.5 mr-1" />
                        {pushLoading ? "Disabling…" : "Disable"}
                      </Button>
                    </div>
                    {([
                      { field: "notifyDistributions" as const, label: "Distribution Alerts", desc: "When a distribution is approved" },
                      { field: "notifyCapitalCalls" as const, label: "Capital Call Alerts", desc: "When a capital call is issued" },
                      { field: "notifyNavUpdates" as const, label: "NAV Updates", desc: "When the fund NAV is updated" },
                    ]).map(({ field, label, desc }) => {
                      const currentSub = pushPrefs?.subscriptions?.[0];
                      const isOn = currentSub ? (currentSub[field] ?? false) : false;
                      return (
                        <div key={field} className="flex items-start justify-between gap-4 py-3 border-b border-slate-700/40 last:border-0">
                          <div>
                            <p className="text-white text-sm font-medium">{label}</p>
                            <p className="text-slate-400 text-xs mt-0.5">{desc}</p>
                          </div>
                          <button
                            onClick={async () => {
                              const reg = await navigator.serviceWorker.ready;
                              const sub = await reg.pushManager.getSubscription();
                              if (!sub || !token) return;
                              const cur = currentSub ?? {};
                              updatePushPrefsMutation.mutate({
                                token, endpoint: sub.endpoint,
                                notifyDistributions: field === "notifyDistributions" ? !isOn : (cur.notifyDistributions ?? true),
                                notifyCapitalCalls: field === "notifyCapitalCalls" ? !isOn : (cur.notifyCapitalCalls ?? true),
                                notifyNavUpdates: field === "notifyNavUpdates" ? !isOn : (cur.notifyNavUpdates ?? false),
                              });
                            }}
                            disabled={updatePushPrefsMutation.isPending}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${isOn ? "bg-violet-500" : "bg-slate-600"}`}
                            aria-checked={isOn} role="switch"
                          >
                            <span className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform ${isOn ? "translate-x-5" : "translate-x-0"}`} />
                          </button>
                        </div>
                      );
                    })}
                  </>
                )}
                </CardContent>
            </Card>
          )}
          </>
        )}

        {/* ── STATEMENT TAB ── */}
        {activeTab === "statement" && (
          <Card className="bg-slate-800/60 border-slate-700">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <CardTitle className="text-white text-base">Account Statement</CardTitle>
                  <CardDescription className="text-slate-400">Period-scoped summary of contributions, distributions, and NAV</CardDescription>
                </div>
                <Button
                  size="sm"
                  className="text-white text-xs print:hidden"
                  style={{ background: accentColor }}
                  onClick={() => window.print()}
                  disabled={stmtLoading || !stmtData}
                >
                  <FileText className="h-3.5 w-3.5 mr-1" />
                  Download PDF
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-xs border-slate-600 text-slate-300 hover:bg-slate-700 print:hidden"
                  onClick={handleEmailStatement}
                  disabled={emailingStmt || stmtLoading || !stmtData}
                >
                  {emailingStmt ? (
                    <span className="animate-spin mr-1">⏳</span>
                  ) : (
                    <Mail className="h-3.5 w-3.5 mr-1" />
                  )}
                  Email Statement
                </Button>
              </div>
              <div className="flex items-center gap-3 mt-3 print:hidden">
                <div className="flex items-center gap-2">
                  <label className="text-slate-400 text-xs">From</label>
                  <input
                    type="date"
                    value={stmtFromDate}
                    onChange={e => setStmtFromDate(e.target.value)}
                    className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-white text-xs"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-slate-400 text-xs">To</label>
                  <input
                    type="date"
                    value={stmtToDate}
                    onChange={e => setStmtToDate(e.target.value)}
                    className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-white text-xs"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {stmtLoading ? (
                <div className="text-slate-400 text-sm py-8 text-center animate-pulse">Loading statement…</div>
              ) : !stmtData ? (
                <div className="text-slate-500 text-sm py-8 text-center">No statement data for this period.</div>
              ) : (
                <div className="space-y-6">
                  {/* Summary row */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                      { label: "Opening Balance", value: fmt(parseFloat(stmtData.openingBalance ?? "0")) },
                      { label: "Contributions", value: fmt(parseFloat(stmtData.contributions ?? "0")) },
                      { label: "Distributions", value: fmt(parseFloat(stmtData.distributions ?? "0")) },
                      { label: "Closing Balance", value: fmt(parseFloat(stmtData.closingBalance ?? "0")) },
                    ].map(({ label, value }) => (
                      <div key={label} className="bg-slate-700/40 rounded-lg p-3">
                        <p className="text-slate-400 text-xs">{label}</p>
                        <p className="text-white font-bold text-lg mt-0.5">{value}</p>
                      </div>
                    ))}
                  </div>
                  {/* Distribution rows */}
                  {stmtData.distributions && stmtData.distributions.length > 0 && (
                    <div>
                      <p className="text-slate-300 text-sm font-medium mb-2">Distributions in Period</p>
                      <div className="space-y-2">
                        {stmtData.distributions.map((d: { id: number; grossAmount: string; netAmount: string; paidDate: string | Date | null; distributionType: string | null }) => (
                          <div key={d.id} className="flex items-center justify-between py-2 border-b border-slate-700/40 last:border-0">
                            <div>
                              <p className="text-white text-sm capitalize">{(d.distributionType ?? "distribution").replace(/_/g, " ")}</p>
                              <p className="text-slate-400 text-xs">{fmtDate(d.paidDate)}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-emerald-400 font-semibold text-sm">{fmt(parseFloat(d.netAmount ?? "0"))}</p>
                              {parseFloat(d.grossAmount) !== parseFloat(d.netAmount) && (
                                <p className="text-slate-500 text-xs">Gross: {fmt(parseFloat(d.grossAmount ?? "0"))}</p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {/* Capital calls */}
                  {stmtData.capitalCalls && stmtData.capitalCalls.length > 0 && (
                    <div>
                      <p className="text-slate-300 text-sm font-medium mb-2">Capital Calls in Period</p>
                      <div className="space-y-2">
                        {stmtData.capitalCalls.map((c: { id: number; amountDue: string; amountPaid: string | null; status: string; paidDate: string | Date | null }) => (
                          <div key={c.id} className="flex items-center justify-between py-2 border-b border-slate-700/40 last:border-0">
                            <div>
                              <p className="text-white text-sm">Capital Call</p>
                              <p className="text-slate-400 text-xs">{fmtDate(c.paidDate)}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-white font-semibold text-sm">{fmt(parseFloat(c.amountDue ?? "0"))}</p>
                              <Badge className={`text-[10px] px-1.5 py-0 ${statusColor(c.status)}`}>{c.status}</Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* ── CAPITAL CALL RESPOND MODAL (inline) ── */}
        {ackCallId !== null && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <Card className="bg-slate-800 border-slate-700 w-full max-w-md">
              <CardHeader>
                <CardTitle className="text-white text-base">
                  {ackAction === "confirm" ? "Confirm Capital Call" : "Decline Capital Call"}
                </CardTitle>
                <CardDescription className="text-slate-400">Add a note for your fund manager (optional)</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-3">
                  <button
                    onClick={() => setAckAction("confirm")}
                    className={`flex-1 py-2 rounded-lg text-sm font-medium border transition-colors ${
                      ackAction === "confirm" ? "bg-emerald-600 border-emerald-500 text-white" : "bg-slate-700 border-slate-600 text-slate-300"
                    }`}
                  >
                    <CheckCircle className="h-4 w-4 inline mr-1" /> Confirm
                  </button>
                  <button
                    onClick={() => setAckAction("decline")}
                    className={`flex-1 py-2 rounded-lg text-sm font-medium border transition-colors ${
                      ackAction === "decline" ? "bg-red-600 border-red-500 text-white" : "bg-slate-700 border-slate-600 text-slate-300"
                    }`}
                  >
                    <XCircle className="h-4 w-4 inline mr-1" /> Decline
                  </button>
                </div>
                <textarea
                  value={ackNotes}
                  onChange={e => setAckNotes(e.target.value)}
                  placeholder="Optional note…"
                  rows={3}
                  className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm resize-none"
                />
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    className="flex-1 border-slate-600 text-slate-300"
                    onClick={() => setAckCallId(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    className="flex-1 text-white"
                    style={{ background: accentColor }}
                    disabled={ackCapitalCallMutation.isPending}
                    onClick={() => {
                      if (!token) return;
                      ackCapitalCallMutation.mutate({ token, capitalCallResponseId: ackCallId, action: ackAction, notes: ackNotes || undefined });
                    }}
                  >
                    {ackCapitalCallMutation.isPending ? "Submitting…" : "Submit Response"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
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
