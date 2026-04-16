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
  FileText, Upload, Trash2, CheckCircle, XCircle, Mail, Download, Bell, BellOff, Fingerprint,
} from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { toast } from "sonner";
import {
  cachePortalData, getCachedPortalDataStale,
  cacheStatement, getCachedStatementStale,
  isOfflineCacheSupported, formatCacheAge,
} from "@/lib/offlineCache";
import { PageHelpButton } from "@/components/PageHelpButton";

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
    <Card className="bg-slate-800/60 border-slate-700"><CardContent className="pt-5 pb-4">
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
  const helpTemplate = useHelpTemplate('investors');
  const [, navigate] = useLocation();
  const [token] = useState<string | null>(() => getStoredToken());
  const [activeTab, setActiveTab] = useState<"overview" | "funds" | "distributions" | "calls" | "tax" | "documents" | "prefs" | "statement" | "notifications" | "tranches">("overview");
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [stmtFromDate, setStmtFromDate] = useState(() => `${new Date().getFullYear()}-01-01`);
  const [stmtToDate, setStmtToDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [emailingStmt, setEmailingStmt] = useState(false);
  // Push notification state
  const [pushSupported, setPushSupported] = useState(false);
  const [pushGranted, setPushGranted] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);
  // Offline / cache state
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [cachedPortalAge, setCachedPortalAge] = useState<string | null>(null);
  const [cachedStmtAge, setCachedStmtAge] = useState<string | null>(null);
  const [offlinePortalData, setOfflinePortalData] = useState<any>(null);
  const [offlineStmtData, setOfflineStmtData] = useState<any>(null);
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
  // ── Online / offline listeners ───────────────────────────────────────────
  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);
  // ── Load stale cache when offline ─────────────────────────────────────────
  useEffect(() => {
    if (!isOffline || !token || !isOfflineCacheSupported()) return;
    // Try to load cached portal data
    getCachedPortalDataStale(token).then((cached) => {
      if (cached) {
        setOfflinePortalData(cached.data);
        setCachedPortalAge(formatCacheAge(cached.cachedAt));
      }
    });
  }, [isOffline, token]);
  useEffect(() => {
    if (!isOffline || !token || !isOfflineCacheSupported()) return;
    getCachedStatementStale(token, stmtFromDate, stmtToDate).then((cached) => {
      if (cached) {
        setOfflineStmtData(cached.data);
        setCachedStmtAge(formatCacheAge(cached.cachedAt));
      }
    });
  }, [isOffline, token, stmtFromDate, stmtToDate]);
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
  // ── Tranche Capital Calls state ─────────────────────────────────────────────
  const [trancheRespondId, setTrancheRespondId] = useState<number | null>(null);
  const [trancheRespondAmount, setTrancheRespondAmount] = useState<number>(0);
  const [trancheDecision, setTrancheDecision] = useState<"accepted" | "declined" | "partial">("accepted");
  const [trancheAmount, setTrancheAmount] = useState("");
  const [trancheNotes, setTrancheNotes] = useState("");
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
  const { data: tranchePositionsRaw, isLoading: trancheLoading } = (trpc as any).investorPortal.getMyTranchePositions.useQuery(
    { investorId: me?.id ?? 0 },
    { enabled: !!token && !!me?.id && activeTab === "tranches" }
  );
  const tranchePositions = tranchePositionsRaw as any;
  const { data: trancheNotifPrefsRaw, refetch: refetchTranchePrefs } = trpc.investorPortal.getNotificationPrefs.useQuery(
    { investorId: me?.id ?? 0 },
    { enabled: !!token && !!me?.id && activeTab === "tranches" }
  );
  const trancheNotifPrefs = trancheNotifPrefsRaw as any;
  const updateTrancheNotifPrefsMutation = trpc.investorPortal.updateNotificationPrefs.useMutation({
    onSuccess: () => { toast.success("Notification preferences saved"); refetchTranchePrefs(); },
    onError: (e: any) => toast.error(e.message),
  });

  const { data: notifPrefsRaw, refetch: refetchPrefs } = trpc.investorPortal.getNotificationPrefs.useQuery(
    { token: token ?? "" },
    { enabled: !!token && activeTab === "prefs" }
  );
  const notifPrefs = notifPrefsRaw as any;
  const updatePrefsMutation = trpc.investorPortal.updateNotificationPrefs.useMutation({
    onSuccess: () => { toast.success("Preferences saved"); refetchPrefs(); },
    onError: (e) => toast.error(e.message),
  });
  const { data: pushPrefsRaw, refetch: refetchPushPrefs } = trpc.investorPortal.getPushPreferences.useQuery(
    { token: token ?? "" },
    { enabled: !!token && activeTab === "prefs" }
  );
  const pushPrefs = pushPrefsRaw as any;
  const { data: fundNotifPrefsData, refetch: refetchFundPrefs } = trpc.investorPortal.getFundNotificationPrefs.useQuery(
    { token: token ?? "" },
    { enabled: !!token && activeTab === "prefs" }
  );
  const updateFundPrefMutation = trpc.investorPortal.updateFundNotificationPref.useMutation({
    onSuccess: () => { refetchFundPrefs(); toast.success("Fund preference updated."); },
    onError: () => toast.error("Failed to update preference."),
  });
  const snoozeMut = trpc.investorPortal.snoozeFundAlerts.useMutation({
    onSuccess: (res) => { refetchFundPrefs(); toast.success(`Alerts snoozed until ${new Date(res.snoozedUntil).toLocaleDateString()}`); },
    onError: () => toast.error("Failed to snooze alerts."),
  });
  const snoozeClearMut = trpc.investorPortal.clearFundSnooze.useMutation({
    onSuccess: () => { refetchFundPrefs(); toast.success("Snooze cleared."); },
    onError: () => toast.error("Failed to clear snooze."),
  });
  const snoozeAllMut = trpc.investorPortal.snoozeAllFunds.useMutation({
    onSuccess: (res) => { refetchFundPrefs(); toast.success(`All fund alerts snoozed until ${new Date(res.snoozedUntil).toLocaleDateString()}`); },
    onError: () => toast.error("Failed to snooze all funds."),
  });
  const clearAllSnoozesMut = trpc.investorPortal.clearAllFundSnoozes.useMutation({
    onSuccess: () => { refetchFundPrefs(); toast.success("All snoozes cleared."); },
    onError: () => toast.error("Failed to clear all snoozes."),
  });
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
  const [historyOffset, setHistoryOffset] = useState(0);
  const [allHistory, setAllHistory] = useState<any[]>([]);
  const [historyHasMore, setHistoryHasMore] = useState(false);
  // Statement History filter state
  const [histFromDate, setHistFromDate] = useState("");
  const [histToDate, setHistToDate] = useState("");
  const [histFundId, setHistFundId] = useState<number | null>(null);
  const { data: stmtHistoryData, refetch: refetchStmtHistory, isFetching: historyFetching } = trpc.investorPortal.getStatementHistory.useQuery(
    {
      token: token ?? "",
      limit: 10,
      offset: historyOffset,
      fromDateFilter: histFromDate || undefined,
      toDateFilter: histToDate || undefined,
    },
    {
      enabled: !!token && activeTab === "statement",
      onSuccess: (data: any) => {
        if (historyOffset === 0) {
          setAllHistory(data.history);
        } else {
          setAllHistory(prev => [...prev, ...data.history]);
        }
        setHistoryHasMore(data.hasMore ?? false);
      },
    }
  );
  // Reset history when switching to statement tab or when filters change
  useEffect(() => {
    if (activeTab === "statement") {
      setHistoryOffset(0);
      setAllHistory([]);
    }
  }, [activeTab, histFromDate, histToDate, histFundId]);
  const { data: notifHistory, isLoading: notifLoading, refetch: refetchNotifHistory } = trpc.investorPortal.getNotificationHistory.useQuery(
    { token: token! },
    { enabled: !!token && activeTab === "notifications" }
  );
  const { data: unreadNotifData, refetch: refetchUnreadCount } = trpc.investorPortal.getUnreadNotificationCount.useQuery(
    { token: token ?? "" },
    { enabled: !!token, refetchInterval: 60_000 }
  );
  const unreadNotifCount = unreadNotifData?.count ?? 0;
  const markNotificationsReadMut = trpc.investorPortal.markNotificationsRead.useMutation({
    onSuccess: () => { refetchUnreadCount(); refetchNotifHistory(); },
  });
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

  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const generatePdfMutation = trpc.investorPortal.generateStatementPdf.useMutation({
    onError: (e) => toast.error(`PDF generation failed: ${e.message}`),
  });
  async function handleDownloadPdf() {
    if (!token) return;
    setDownloadingPdf(true);
    try {
      const result = await generatePdfMutation.mutateAsync({ token, fromDate: stmtFromDate, toDate: stmtToDate });
      const byteCharacters = atob(result.pdfBase64);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const blob = new Blob([new Uint8Array(byteNumbers)], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = result.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success("Statement PDF downloaded");
      // Refresh history list so the new entry appears immediately
      refetchStmtHistory();
    } finally {
      setDownloadingPdf(false);
    }
  }

  const [deletingStmtId, setDeletingStmtId] = useState<number | null>(null);
  const deleteStatementMutation = trpc.investorPortal.deleteStatementHistory.useMutation({
    onSuccess: (res) => {
      setAllHistory(prev => prev.filter((h: any) => h.id !== res.deletedId));
      toast.success("Statement deleted");
    },
    onError: (e) => toast.error(`Delete failed: ${e.message}`),
    onSettled: () => setDeletingStmtId(null),
  });
  async function handleDeleteStatement(statementId: number) {
    if (!token) return;
    setDeletingStmtId(statementId);
    await deleteStatementMutation.mutateAsync({ token, statementId });
  }

  const ackCapitalCallMutation = trpc.investorPortal.acknowledgeCapitalCall.useMutation({
    onSuccess: (res) => {
      toast.success(res.action === "confirm" ? "Capital call confirmed" : "Capital call declined");
      setAckCallId(null);
    },
    onError: (e) => toast.error(e.message),
  });
  // ── Tranche Capital Calls query & mutation ────────────────────────────────────
  const { data: trancheCallsData, refetch: refetchTrancheCalls } = trpc.investorPortal.listMyTrancheCapitalCalls.useQuery(
    { token: token ?? "" },
    { enabled: !!token && activeTab === "calls" }
  );
  const respondTrancheMutation = trpc.investorPortal.respondToTrancheCapitalCall.useMutation({
    onSuccess: () => {
      toast.success("Response submitted successfully");
      setTrancheRespondId(null);
      refetchTrancheCalls();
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
    {
      enabled: !!token && !isOffline,
      retry: false,
      onSuccess: (data: any) => {
        if (token && isOfflineCacheSupported()) {
          cachePortalData(token, data).catch(() => {});
        }
      },
    }
  );
  const logoutMutation = trpc.investorPortal.logout.useMutation();

  // ── Push deep-link: handle service worker PUSH_DEEP_LINK messages ────────────
  useEffect(() => {
    // Also handle ?tab= URL param on initial load (e.g. when SW opens a new window)
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab");
    const tabMap: Record<string, typeof activeTab> = {
      distributions: "distributions",
      "capital-calls": "calls",
      positions: "funds",
      notifications: "notifications",
      statement: "statement",
      prefs: "prefs",
    };
    if (tabParam && tabMap[tabParam]) {
      setActiveTab(tabMap[tabParam]);
    }
    // Handle ?callId= deep-link from capital call notice emails (Feature AR: HMAC token validation)
    const callIdParam = params.get("callId");
    const tokenParam = params.get("token");
    if (callIdParam) {
      const parsed = parseInt(callIdParam, 10);
      if (!isNaN(parsed)) {
        // If a token is present, validate it client-side by calling the server
        // For now: accept the deep-link but show a warning banner if token is missing
        const hasToken = !!tokenParam;
        if (!hasToken) {
          // Plain URL without token — still navigate but mark as unverified
          console.warn("[AR] Capital call deep-link arrived without HMAC token — link may be stale");
        }
        setActiveTab("calls");
        setTrancheRespondId(parsed);
        // Store token status for optional UI feedback
        sessionStorage.setItem("capitalCallDeepLinkVerified", hasToken ? "true" : "false");
        // Scroll to the highlighted call row after the DOM has rendered
        setTimeout(() => {
          const el = document.getElementById(`capital-call-${parsed}`);
          if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 400);
      }
    }
    // Listen for postMessage from service worker (when app is already open)
    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === "PUSH_DEEP_LINK" && event.data?.tab) {
        const mapped = tabMap[event.data.tab as string];
        if (mapped) setActiveTab(mapped);
      }
    };
    navigator.serviceWorker?.addEventListener("message", handleSwMessage);
    return () => navigator.serviceWorker?.removeEventListener("message", handleSwMessage);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

   // When offline, fall back to cached portal data
  const effectivePortal = portal ?? (isOffline ? offlinePortalData : null);
  if (!token || (isLoading && !effectivePortal)) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-slate-400 text-sm animate-pulse">Loading your account…</div>
      </div>
    );
  }
  const summary = effectivePortal?.summary;
  const subscriptions = effectivePortal?.subscriptions ?? [];
  const distributions = effectivePortal?.distributions ?? [];
  const capitalCalls = effectivePortal?.capitalCalls ?? [];
  const navHistoryByFund = effectivePortal?.navHistoryByFund ?? {};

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

      {/* ── Offline banner ── */}
      {isOffline && (
        <div className="bg-amber-900/80 border-b border-amber-700 px-6 py-2 flex items-center gap-2 text-amber-200 text-xs">
          <svg className="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>
            You are offline.{" "}
            {cachedPortalAge
              ? `Showing cached data from ${cachedPortalAge}.`
              : "No cached data available — connect to the internet to load your portfolio."}
          </span>
        </div>
      )}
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
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-xl font-bold text-white">
          Welcome back{me?.name ? `, ${me.name.split(" ")[0]}` : ""}
        </h1>
          <PageHelpButton />
        </div>
        {branding?.welcomeMessage && (
          <p className="text-slate-400 text-sm mt-1">{branding.welcomeMessage}</p>
        )}
        {/* Tab bar */}
        <div className="flex gap-1 mt-5 border-b border-slate-800">
          {(["overview", "funds", "distributions", "calls", "tax", "documents", "tranches", "notifications", "prefs", "statement"] as const).map(tab => (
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
              {tab === "calls" ? "Capital Calls" : tab === "tax" ? "Tax Docs" : tab === "documents" ? "My Docs" : tab === "prefs" ? "Preferences" : tab === "statement" ? "Statement" : tab === "notifications" ? "Notifications" : tab === "tranches" ? "My Tranches" : tab.charAt(0).toUpperCase() + tab.slice(1)}
              {tab === "calls" && pendingCalls.length > 0 && (
                <span className="ml-1.5 inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-bold bg-amber-500 text-white">
                  {pendingCalls.length}
                </span>
              )}
              {tab === "notifications" && unreadNotifCount > 0 && (
                <span className="ml-1.5 inline-flex items-center justify-center min-w-[1rem] h-4 px-1 rounded-full text-[10px] font-bold bg-violet-500 text-white">
                  {unreadNotifCount > 99 ? "99+" : unreadNotifCount}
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
          <div className="space-y-4">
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

          {/* ── Tranche Capital Calls section ── */}
          {trancheCallsData && trancheCallsData.calls.length > 0 && (
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-white text-base">Tranche Capital Calls</CardTitle>
                    <CardDescription className="text-slate-400">Direct funding requests for your tranche allocations</CardDescription>
                  </div>
                  {trancheCallsData.summary.pendingResponseCount > 0 && (
                    <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/30">
                      {trancheCallsData.summary.pendingResponseCount} awaiting response
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-3 mb-4">
                  <div className="bg-slate-700/40 rounded-lg p-3 text-center">
                    <p className="text-slate-400 text-xs">Open Calls</p>
                    <p className="text-white font-bold text-lg">{trancheCallsData.summary.openCallCount}</p>
                  </div>
                  <div className="bg-slate-700/40 rounded-lg p-3 text-center">
                    <p className="text-slate-400 text-xs">Total Called</p>
                    <p className="text-white font-bold text-lg">{fmt(trancheCallsData.summary.totalCalled)}</p>
                  </div>
                  <div className="bg-slate-700/40 rounded-lg p-3 text-center">
                    <p className="text-slate-400 text-xs">My Committed</p>
                    <p className="text-emerald-400 font-bold text-lg">{fmt(trancheCallsData.summary.totalCommitted)}</p>
                  </div>
                </div>
                <div className="space-y-3">
                  {trancheCallsData.calls.map(call => (
                    <div
                      key={call.id}
                      id={`capital-call-${call.id}`}
                      className={`flex items-start justify-between gap-4 py-3 border-b border-slate-700/40 last:border-0 rounded-lg transition-all ${
                        trancheRespondId === call.id
                          ? "bg-amber-500/10 border border-amber-500/40 px-3 -mx-1"
                          : ""
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-white text-sm font-medium font-mono">{call.referenceCode}</p>
                          <Badge className={`text-[10px] px-1.5 py-0 ${call.status === 'pending' ? 'bg-amber-500/20 text-amber-300' : call.status === 'fully_funded' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-600 text-slate-300'}`}>
                            {call.status.replace(/_/g, ' ')}
                          </Badge>
                          {call.isOverdue && <Badge className="text-[10px] px-1.5 py-0 bg-red-500/20 text-red-300">Overdue</Badge>}
                        </div>
                        <p className="text-slate-400 text-xs mt-0.5">
                          Due {call.dueDate ? fmtDate(call.dueDate) : '—'}
                          {call.notes ? ` • ${call.notes}` : ''}
                        </p>
                        {call.hasResponded && call.myResponse && (
                          <p className="text-xs mt-1">
                            <span className={`font-medium ${call.myResponse.decision === 'accepted' ? 'text-emerald-400' : call.myResponse.decision === 'declined' ? 'text-red-400' : 'text-amber-400'}`}>
                              You responded: {call.myResponse.decision} — {fmt(call.myResponse.amountCommitted)}
                            </span>
                          </p>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-white font-semibold text-sm">{fmt(call.amountCalled)}</p>
                        <p className="text-slate-500 text-xs">called</p>
                      </div>
                      {call.status === 'pending' && !call.hasResponded && (
                        <button
                          onClick={() => {
                            setTrancheRespondId(call.id);
                            setTrancheRespondAmount(call.amountCalled);
                            setTrancheDecision('accepted');
                            setTrancheAmount(String(call.amountCalled));
                            setTrancheNotes('');
                          }}
                          className="shrink-0 px-2.5 py-1 rounded-lg text-xs font-medium text-white"
                          style={{ background: accentColor }}
                        >
                          Respond
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
          </div>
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
                    {/* ── DND / Quiet Hours ── */}
                    {pushSubscribed && (
                      <div className="pt-3 border-t border-slate-700/40">
                        <div className="flex items-start justify-between gap-4 py-2">
                          <div>
                            <p className="text-white text-sm font-medium flex items-center gap-1.5">
                              <span>🌙</span> Do Not Disturb
                            </p>
                            <p className="text-slate-400 text-xs mt-0.5">Suppress push alerts during off-hours</p>
                          </div>
                          <button
                            onClick={async () => {
                              const reg = await navigator.serviceWorker.ready;
                              const sub = await reg.pushManager.getSubscription();
                              if (!sub || !token) return;
                              const cur = pushPrefs?.subscriptions?.[0];
                              updatePushPrefsMutation.mutate({
                                token, endpoint: sub.endpoint,
                                quietHoursEnabled: !(cur?.quietHoursEnabled ?? false),
                              });
                            }}
                            disabled={updatePushPrefsMutation.isPending}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${pushPrefs?.subscriptions?.[0]?.quietHoursEnabled ? "bg-violet-500" : "bg-slate-600"}`}
                            role="switch" aria-checked={!!pushPrefs?.subscriptions?.[0]?.quietHoursEnabled}
                          >
                            <span className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform ${pushPrefs?.subscriptions?.[0]?.quietHoursEnabled ? "translate-x-5" : "translate-x-0"}`} />
                          </button>
                        </div>
                        {!!pushPrefs?.subscriptions?.[0]?.quietHoursEnabled && (
                          <div className="grid grid-cols-2 gap-3 mt-3">
                            <div>
                              <p className="text-slate-400 text-xs mb-1">Quiet from</p>
                              <select
                                className="w-full rounded-md border border-slate-600 bg-slate-700 text-white px-2 py-1.5 text-xs"
                                value={pushPrefs?.subscriptions?.[0]?.quietHoursStart ?? 22}
                                onChange={async (e) => {
                                  const reg = await navigator.serviceWorker.ready;
                                  const sub = await reg.pushManager.getSubscription();
                                  if (!sub || !token) return;
                                  updatePushPrefsMutation.mutate({ token, endpoint: sub.endpoint, quietHoursStart: parseInt(e.target.value) });
                                }}
                              >
                                {Array.from({ length: 24 }, (_, h) => (
                                  <option key={h} value={h}>{h.toString().padStart(2, "0")}:00</option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <p className="text-slate-400 text-xs mb-1">Quiet until</p>
                              <select
                                className="w-full rounded-md border border-slate-600 bg-slate-700 text-white px-2 py-1.5 text-xs"
                                value={pushPrefs?.subscriptions?.[0]?.quietHoursEnd ?? 8}
                                onChange={async (e) => {
                                  const reg = await navigator.serviceWorker.ready;
                                  const sub = await reg.pushManager.getSubscription();
                                  if (!sub || !token) return;
                                  updatePushPrefsMutation.mutate({ token, endpoint: sub.endpoint, quietHoursEnd: parseInt(e.target.value) });
                                }}
                              >
                                {Array.from({ length: 24 }, (_, h) => (
                                  <option key={h} value={h}>{h.toString().padStart(2, "0")}:00</option>
                                ))}
                              </select>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
                </CardContent>
            </Card>
          )}

          {/* Passkey Management Card */}
          <Card className="bg-slate-800/60 border-slate-700 mt-4">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Fingerprint className="h-4 w-4 text-teal-400" />
                <CardTitle className="text-white text-base">Passkeys &amp; Biometric Login</CardTitle>
              </div>
              <CardDescription className="text-slate-400">
                Sign in with Face ID, Touch ID, or your device PIN — no email code required
              </CardDescription>
            </CardHeader>
            <CardContent>
              <PasskeyManager token={token} />
            </CardContent>
          </Card>
          {/* Per-Fund Notification Preferences Card */}
          <Card className="bg-slate-800/60 border-slate-700 mt-4">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-indigo-400" />
                  <CardTitle className="text-white text-base">Per-Fund Alert Preferences</CardTitle>
                </div>
                {fundNotifPrefsData && fundNotifPrefsData.funds.length > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-slate-500">Snooze all:</span>
                    {([7, 30] as const).map((days) => (
                      <button
                        key={`snooze-all-${days}`}
                        onClick={() => token && snoozeAllMut.mutate({ token, days })}
                        disabled={snoozeAllMut.isPending}
                        className="text-[10px] px-2 py-1 rounded bg-violet-600 text-white hover:bg-violet-700 transition-colors disabled:opacity-50"
                      >
                        {snoozeAllMut.isPending ? "..." : `${days}d`}
                      </button>
                    ))}
                    <button
                      onClick={() => token && clearAllSnoozesMut.mutate({ token })}
                      disabled={clearAllSnoozesMut.isPending}
                      className="text-[10px] px-2 py-1 rounded bg-slate-700 text-slate-300 hover:bg-slate-600 transition-colors disabled:opacity-50"
                    >
                      {clearAllSnoozesMut.isPending ? "..." : "Clear all"}
                    </button>
                  </div>
                )}
              </div>
              <CardDescription className="text-slate-400">
                Choose which funds send you push notifications for distributions, capital calls, and NAV updates
              </CardDescription>
            </CardHeader>
            <CardContent>
              {(!fundNotifPrefsData || fundNotifPrefsData.funds.length === 0) ? (
                <p className="text-slate-400 text-sm">No fund subscriptions found.</p>
              ) : (
                <div className="space-y-3">
                  {fundNotifPrefsData.funds.map((f: any) => {
                    const snoozedUntil = f.prefs?.snoozedUntil ? new Date(f.prefs.snoozedUntil) : null;
                    const isSnoozed = snoozedUntil && snoozedUntil > new Date();
                    return (
                    <div key={f.fundId} className="py-2 border-b border-slate-700/50 last:border-0">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-white text-sm font-medium">{f.fundName}</p>
                          {isSnoozed ? (
                            <p className="text-amber-400 text-xs">Snoozed until {snoozedUntil!.toLocaleDateString()}</p>
                          ) : (
                            <p className="text-slate-400 text-xs">Fund alerts</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {(["distributions", "capitalCalls", "navUpdates"] as const).map((evtKey) => {
                            const labels: Record<string, string> = { distributions: "Dist", capitalCalls: "Calls", navUpdates: "NAV" };
                            const enabled = f.prefs?.[evtKey] !== false;
                            return (
                              <button
                                key={evtKey}
                                onClick={() => updateFundPrefMutation.mutate({ token: token ?? "", fundId: f.fundId, eventType: evtKey, enabled: !enabled })}
                                className={`px-2 py-1 rounded text-xs font-medium transition-colors ${enabled ? "bg-indigo-600 text-white" : "bg-slate-700 text-slate-400"}`}
                              >
                                {labels[evtKey]}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 mt-1.5">
                        {isSnoozed ? (
                          <button
                            onClick={() => token && snoozeClearMut.mutate({ token, fundId: f.fundId })}
                            className="text-[10px] text-amber-400 hover:text-amber-300 underline"
                          >
                            Clear snooze
                          </button>
                        ) : (
                          <>
                            <span className="text-[10px] text-slate-500">Snooze:</span>
                            {([7, 30] as const).map((days) => (
                              <button
                                key={days}
                                onClick={() => token && snoozeMut.mutate({ token, fundId: f.fundId, days })}
                                className="text-[10px] px-1.5 py-0.5 rounded bg-slate-700 text-slate-400 hover:bg-amber-700 hover:text-amber-100 transition-colors"
                              >
                                {days}d
                              </button>
                            ))}
                          </>
                        )}
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
          </>
        )}
        {/* ── NOTIFICATIONS TAB ── */}
        {activeTab === "notifications" && (
          <Card className="bg-slate-800/60 border-slate-700">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-white text-base flex items-center gap-2">
                    Notification History
                    {unreadNotifCount > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded-full text-[10px] font-bold bg-violet-500 text-white">
                        {unreadNotifCount > 99 ? "99+" : unreadNotifCount}
                      </span>
                    )}
                  </CardTitle>
                  <CardDescription className="text-slate-400">Last 30 alerts sent to your account</CardDescription>
                </div>
                {unreadNotifCount > 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-xs border-slate-600 text-slate-300 hover:text-white"
                    onClick={() => token && markNotificationsReadMut.mutate({ token })}
                    disabled={markNotificationsReadMut.isLoading}
                  >
                    Mark all read
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {notifLoading ? (
                <div className="space-y-3">
                  {[1,2,3].map(i => <div key={i} className="h-12 bg-slate-700/40 rounded animate-pulse" />)}
                </div>
              ) : !notifHistory?.notifications?.length ? (
                <div className="text-center py-10">
                  <Bell className="h-8 w-8 text-slate-600 mx-auto mb-3" />
                  <p className="text-slate-500 text-sm">No notifications yet.</p>
                  <p className="text-slate-600 text-xs mt-1">You'll see distribution alerts, capital calls, and other updates here.</p>
                </div>
              ) : (
                <div className="space-y-1">
                  {notifHistory.notifications.map(n => (
                    <div key={n.id} className={`flex items-start gap-3 py-3 border-b border-slate-700/40 last:border-0 ${!n.readAt ? 'bg-violet-500/5 rounded-lg px-2' : ''}`}>
                      <div className={`mt-0.5 h-2 w-2 rounded-full shrink-0 ${
                        n.status === "sent" ? "bg-emerald-400" :
                        n.status === "failed" ? "bg-red-400" : "bg-slate-500"
                      }`} />
                      <div className="flex-1 min-w-0">
                        <p className="text-white text-sm font-medium truncate">{n.subject}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-slate-500 text-xs">{new Date(n.sentAt).toLocaleString()}</span>
                          <span className="text-slate-600 text-xs">&bull;</span>
                          <span className="text-slate-500 text-xs capitalize">{n.eventType.replace(/_/g, " ")}</span>
                          {n.status === "failed" && (
                            <Badge className="text-[10px] px-1 py-0 bg-red-900/40 text-red-400 border-red-800">Failed</Badge>
                          )}
                        </div>
                      </div>
                      <span className="text-slate-600 text-xs shrink-0">{n.sentTo}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}
        {/* ── STATEMENT TAB ── */}
        {activeTab === "statement" && (
          <>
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
                  onClick={handleDownloadPdf}
                  disabled={downloadingPdf || stmtLoading}
                >
                  {downloadingPdf ? (
                    <span className="animate-spin mr-1 text-xs">⏳</span>
                  ) : (
                    <Download className="h-3.5 w-3.5 mr-1" />
                  )}
                  {downloadingPdf ? "Generating…" : "Download PDF"}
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
              {stmtLoading && !isOffline ? (
                <div className="text-slate-400 text-sm py-8 text-center animate-pulse">Loading statement…</div>
              ) : !(stmtData ?? (isOffline ? offlineStmtData : null)) ? (
                <div className="text-slate-500 text-sm py-8 text-center">
                  {isOffline ? "No cached statement available. Connect to the internet to load your statement." : "No statement data for this period."}
                </div>
              ) : (() => {
                const sd = stmtData ?? offlineStmtData;
                if (!sd) return null;
                return (
                <div className="space-y-6">
                  {/* Offline cache notice */}
                  {isOffline && cachedStmtAge && (
                    <div className="text-amber-400 text-xs bg-amber-900/30 rounded px-3 py-2">
                      Showing cached statement from {cachedStmtAge}. Connect to internet to refresh.
                    </div>
                  )}
                  {/* Summary row */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                      { label: "Opening Balance", value: fmt(parseFloat(sd.openingBalance ?? "0")) },
                      { label: "Contributions", value: fmt(parseFloat(sd.contributions ?? "0")) },
                      { label: "Distributions", value: fmt(parseFloat(sd.distributions ?? "0")) },
                      { label: "Closing Balance", value: fmt(parseFloat(sd.closingBalance ?? "0")) },
                    ].map(({ label, value }) => (
                      <div key={label} className="bg-slate-700/40 rounded-lg p-3">
                        <p className="text-slate-400 text-xs">{label}</p>
                        <p className="text-white font-bold text-lg mt-0.5">{value}</p>
                      </div>
                    ))}
                  </div>
                  {/* Distribution rows */}
                  {sd.distributions && sd.distributions.length > 0 && (
                    <div>
                      <p className="text-slate-300 text-sm font-medium mb-2">Distributions in Period</p>
                      <div className="space-y-2">
                        {sd.distributions.map((d: { id: number; grossAmount: string; netAmount: string; paidDate: string | Date | null; distributionType: string | null }) => (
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
                  {sd.capitalCalls && sd.capitalCalls.length > 0 && (
                    <div>
                      <p className="text-slate-300 text-sm font-medium mb-2">Capital Calls in Period</p>
                      <div className="space-y-2">
                        {sd.capitalCalls.map((c: { id: number; amountDue: string; amountPaid: string | null; status: string; paidDate: string | Date | null }) => (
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
                );
              })()}
             </CardContent>
          </Card>

          {/* ── Statement History ── */}
          <Card className="bg-slate-800 border-slate-700 mt-4">
            <CardHeader className="pb-3">
              <CardTitle className="text-white text-sm flex items-center gap-2">
                <FileText className="h-4 w-4" style={{ color: accentColor }} />
                Statement History
                <span className="text-slate-500 text-xs font-normal ml-1">({allHistory.length}{historyHasMore ? "+" : ""} statements)</span>
              </CardTitle>
              <CardDescription className="text-slate-400 text-xs">Previously generated statements — click to re-download</CardDescription>
              {/* Filter controls */}
              <div className="flex flex-wrap items-center gap-2 mt-2">
                <div className="flex items-center gap-1.5">
                  <label className="text-slate-400 text-xs whitespace-nowrap">From</label>
                  <input
                    type="date"
                    value={histFromDate}
                    onChange={e => setHistFromDate(e.target.value)}
                    className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-teal-500"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <label className="text-slate-400 text-xs whitespace-nowrap">To</label>
                  <input
                    type="date"
                    value={histToDate}
                    onChange={e => setHistToDate(e.target.value)}
                    className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-teal-500"
                  />
                </div>
                {subscriptions.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <label className="text-slate-400 text-xs whitespace-nowrap">Fund</label>
                    <select
                      value={histFundId ?? ""}
                      onChange={e => setHistFundId(e.target.value ? Number(e.target.value) : null)}
                      className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-teal-500 max-w-[140px]"
                    >
                      <option value="">All Funds</option>
                      {subscriptions.map(sub => (
                        <option key={sub.fundId} value={sub.fundId}>
                          {sub.fund?.name ?? `Fund #${sub.fundId}`}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {(histFromDate || histToDate || histFundId) && (
                  <button
                    onClick={() => { setHistFromDate(""); setHistToDate(""); setHistFundId(null); }}
                    className="text-xs text-slate-400 hover:text-white underline"
                  >
                    Clear
                  </button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {(() => {
                // Client-side fund filter: if a fund is selected, only show statements
                // whose period overlaps with the investor's subscription to that fund
                const filteredHistory = histFundId
                  ? (() => {
                      const sub = subscriptions.find(s => s.fundId === histFundId);
                      if (!sub) return allHistory;
                      const subStart = sub.subscribedAt ? new Date(sub.subscribedAt).toISOString().slice(0, 10) : null;
                      return allHistory.filter(h => !subStart || h.toDate >= subStart);
                    })()
                  : allHistory;
                return filteredHistory.length === 0 && !historyFetching ? (
                  <p className="text-slate-500 text-xs text-center py-4">No statements found{(histFromDate || histToDate || histFundId) ? " for the selected filters" : ""}.</p>
                ) : (
                  <>
                    <div className="space-y-2">
                      {filteredHistory.map((h: any) => (
                        <div key={h.id} className="flex items-center justify-between bg-slate-700/50 rounded-lg px-3 py-2.5">
                          <div>
                            <p className="text-white text-xs font-medium">{h.fromDate} → {h.toDate}</p>
                            <p className="text-slate-400 text-xs mt-0.5">{new Date(h.generatedAt).toLocaleString()}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <a
                              href={h.s3Url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-md text-white font-medium"
                              style={{ background: accentColor }}
                            >
                              <Download className="h-3 w-3" /> Download
                            </a>
                            <button
                              onClick={() => handleDeleteStatement(h.id)}
                              disabled={deletingStmtId === h.id}
                              className="flex items-center justify-center w-7 h-7 rounded-md bg-slate-600 hover:bg-red-600/80 text-slate-300 hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                              title="Delete statement"
                            >
                              {deletingStmtId === h.id
                                ? <span className="animate-spin text-xs">&#9696;</span>
                                : <Trash2 className="h-3.5 w-3.5" />}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                    {historyHasMore && (
                      <div className="mt-3 text-center">
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-xs border-slate-600 text-slate-300 hover:bg-slate-700"
                          onClick={() => setHistoryOffset(prev => prev + 10)}
                          disabled={historyFetching}
                        >
                          {historyFetching ? (
                            <span className="animate-spin mr-1.5 text-xs">&#9696;</span>
                          ) : (
                            <ChevronRight className="h-3 w-3 mr-1 rotate-90" />
                          )}
                          {historyFetching ? "Loading…" : "Load More"}
                        </Button>
                      </div>
                    )}
                  </>
                );
              })()}
            </CardContent>
          </Card>
          </>
        )}
        {/* ── TRANCHES TAB ── */}
        {activeTab === "tranches" && (
          <>
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-3">
                <CardTitle className="text-white text-base">My Tranche Positions</CardTitle>
                <CardDescription className="text-slate-400">
                  Your A/B-piece and mezzanine allocations across all loans
                </CardDescription>
              </CardHeader>
              <CardContent>
                {trancheLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <span className="text-slate-400 text-sm">Loading positions…</span>
                  </div>
                ) : !tranchePositions || tranchePositions.positions.length === 0 ? (
                  <div className="text-center py-10">
                    <PieChart className="h-10 w-10 text-slate-600 mx-auto mb-3" />
                    <p className="text-slate-400 text-sm">No tranche positions found.</p>
                    <p className="text-slate-500 text-xs mt-1">Contact your fund manager to be added to a tranche.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Blended rate banner */}
                    <div className="rounded-lg px-4 py-3 flex items-center justify-between" style={{ background: `${accentColor}22`, border: `1px solid ${accentColor}44` }}>
                      <div>
                        <p className="text-xs text-slate-400">Blended Rate Across All Positions</p>
                        <p className="text-2xl font-bold text-white">{tranchePositions.blendedRate.toFixed(2)}%</p>
                      </div>
                      <TrendingUp className="h-8 w-8" style={{ color: accentColor }} />
                    </div>
                    {/* Position cards */}
                    {tranchePositions.positions.map((pos: any, idx: number) => (
                      <div key={idx} className="bg-slate-700/40 rounded-lg p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-white font-semibold text-sm">{pos.trancheName}</p>
                            <p className="text-slate-400 text-xs mt-0.5 capitalize">{pos.trancheType.replace(/_/g, " ")} &bull; Priority {pos.priority}</p>
                          </div>
                          <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: `${accentColor}22`, color: accentColor }}>
                            {pos.effectiveRate.toFixed(2)}% p.a.
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-3">
                          <div>
                            <p className="text-slate-500 text-xs">Funded Amount</p>
                            <p className="text-white text-sm font-medium">{fmt(pos.fundedAmount)}</p>
                          </div>
                          <div>
                            <p className="text-slate-500 text-xs">Monthly Interest</p>
                            <p className="text-emerald-400 text-sm font-medium">{fmt((pos.fundedAmount * pos.effectiveRate) / 100 / 12, 2)}</p>
                          </div>
                          <div>
                            <p className="text-slate-500 text-xs">Total Received</p>
                            <p className="text-white text-sm font-medium">{fmt(pos.totalInterestReceived, 2)}</p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-700">
                          <span>{pos.paymentCount} payment{pos.paymentCount !== 1 ? "s" : ""} received</span>
                          <span>Last: {pos.lastPaymentDate ? fmtDate(pos.lastPaymentDate) : "—"}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Tranche Notification Preferences */}
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-3">
                <CardTitle className="text-white text-base flex items-center gap-2">
                  <Bell className="h-4 w-4" style={{ color: accentColor }} />
                  Payment Receipt Preferences
                </CardTitle>
                <CardDescription className="text-slate-400">
                  Control how and when you receive payment receipt emails for your tranche allocations
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {!trancheNotifPrefs ? (
                  <p className="text-slate-500 text-sm">Loading preferences…</p>
                ) : (
                  <>
                    {/* Opt-out toggle */}
                    <div className="flex items-center justify-between py-2 border-b border-slate-700">
                      <div>
                        <p className="text-white text-sm font-medium">Payment Receipt Emails</p>
                        <p className="text-slate-400 text-xs mt-0.5">Receive an email each time a tranche payment is recorded</p>
                      </div>
                      <button
                        onClick={() => updateTrancheNotifPrefsMutation.mutate({ investorId: me?.id ?? 0, paymentReceipts: !trancheNotifPrefs.paymentReceipts })}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                          trancheNotifPrefs.paymentReceipts ? "bg-emerald-600" : "bg-slate-600"
                        }`}
                      >
                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          trancheNotifPrefs.paymentReceipts ? "translate-x-6" : "translate-x-1"
                        }`} />
                      </button>
                    </div>
                    {/* Email format */}
                    <div className="flex items-center justify-between py-2 border-b border-slate-700">
                      <div>
                        <p className="text-white text-sm font-medium">Email Format</p>
                        <p className="text-slate-400 text-xs mt-0.5">HTML includes charts and branding; plain text is simpler</p>
                      </div>
                      <div className="flex gap-2">
                        {(["html", "plain_text"] as const).map(fmt => (
                          <button
                            key={fmt}
                            onClick={() => updateTrancheNotifPrefsMutation.mutate({ investorId: me?.id ?? 0, emailFormat: fmt })}
                            className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors ${
                              trancheNotifPrefs.emailFormat === fmt
                                ? "border-teal-500 text-teal-300 bg-teal-900/30"
                                : "border-slate-600 text-slate-400 bg-slate-700/40"
                            }`}
                          >
                            {fmt === "html" ? "HTML" : "Plain Text"}
                          </button>
                        ))}
                      </div>
                    </div>
                    {/* Digest frequency */}
                    <div className="flex items-center justify-between py-2">
                      <div>
                        <p className="text-white text-sm font-medium">Delivery Frequency</p>
                        <p className="text-slate-400 text-xs mt-0.5">How often to batch and send payment notifications</p>
                      </div>
                      <div className="flex gap-2 flex-wrap justify-end">
                        {(["immediate", "daily", "weekly", "off"] as const).map(freq => (
                          <button
                            key={freq}
                            onClick={() => updateTrancheNotifPrefsMutation.mutate({ investorId: me?.id ?? 0, digestFrequency: freq })}
                            className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors capitalize ${
                              trancheNotifPrefs.digestFrequency === freq
                                ? "border-teal-500 text-teal-300 bg-teal-900/30"
                                : "border-slate-600 text-slate-400 bg-slate-700/40"
                            }`}
                          >
                            {freq}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </>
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

        {/* ── Tranche Capital Call Response Dialog ── */}
        {trancheRespondId !== null && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <Card className="bg-slate-800 border-slate-700 w-full max-w-md">
              <CardHeader>
                <CardTitle className="text-white text-base">Respond to Tranche Capital Call</CardTitle>
                <CardDescription className="text-slate-400">
                  Amount called: <strong className="text-white">{fmt(trancheRespondAmount)}</strong>
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-2">
                  {(["accepted", "partial", "declined"] as const).map(d => (
                    <button
                      key={d}
                      onClick={() => setTrancheDecision(d)}
                      className={`flex-1 py-2 rounded-lg text-xs font-medium border transition-colors ${
                        trancheDecision === d
                          ? d === "accepted" ? "bg-emerald-600 border-emerald-500 text-white"
                          : d === "declined" ? "bg-red-600 border-red-500 text-white"
                          : "bg-amber-600 border-amber-500 text-white"
                          : "bg-slate-700 border-slate-600 text-slate-300"
                      }`}
                    >
                      {d.charAt(0).toUpperCase() + d.slice(1)}
                    </button>
                  ))}
                </div>
                {trancheDecision === "partial" && (
                  <div>
                    <label className="text-slate-400 text-xs block mb-1">Amount you can commit ($)</label>
                    <input
                      type="number"
                      value={trancheAmount}
                      onChange={e => setTrancheAmount(e.target.value)}
                      placeholder="Enter partial amount"
                      className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm"
                    />
                  </div>
                )}
                <textarea
                  value={trancheNotes}
                  onChange={e => setTrancheNotes(e.target.value)}
                  placeholder="Optional note for the fund manager…"
                  rows={3}
                  className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm resize-none"
                />
                <div className="flex gap-3">
                  <Button variant="outline" className="flex-1 border-slate-600 text-slate-300" onClick={() => setTrancheRespondId(null)}>
                    Cancel
                  </Button>
                  <Button
                    className="flex-1 text-white"
                    style={{ background: accentColor }}
                    disabled={respondTrancheMutation.isPending}
                    onClick={() => {
                      if (!token) return;
                      const amount = trancheDecision === "partial" ? parseFloat(trancheAmount) || 0 : trancheRespondAmount;
                      respondTrancheMutation.mutate({
                        token,
                        capitalCallId: trancheRespondId,
                        decision: trancheDecision,
                        amountCommitted: amount,
                        notes: trancheNotes || undefined,
                        origin: window.location.origin,
                      });
                    }}
                  >
                    {respondTrancheMutation.isPending ? "Submitting…" : "Submit Response"}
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

// ── PasskeyManager sub-component ─────────────────────────────────────────────
function PasskeyManager({ token }: { token: string | null }) {
  const [registering, setRegistering] = useState(false);
  const [deviceLabel, setDeviceLabel] = useState("");

  const webAuthnSupported = typeof window !== "undefined" &&
    "PublicKeyCredential" in window;

  const { data: passkeys, refetch: refetchPasskeys } = trpc.investorPortal.listPasskeys.useQuery(
    { token: token! },
    { enabled: !!token }
  );

  const registerChallengeMutation = trpc.investorPortal.passkeyRegisterChallenge.useMutation();
  const registerVerifyMutation = trpc.investorPortal.passkeyRegisterVerify.useMutation();
  const deletePasskeyMutation = trpc.investorPortal.deletePasskey.useMutation();

  /** Convert base64url to Uint8Array */
  function b64uToArr(b: string): Uint8Array {
    const pad = "=".repeat((4 - (b.length % 4)) % 4);
    const base64 = (b + pad).replace(/-/g, "+").replace(/_/g, "/");
    return Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  }
  /** Convert ArrayBuffer to base64url */
  function arrToB64u(buf: ArrayBuffer): string {
    const bytes = new Uint8Array(buf);
    let s = "";
    for (let i = 0; i < bytes.byteLength; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
  }

  const handleRegisterPasskey = async () => {
    if (!token) return;
    setRegistering(true);
    try {
      // Step 1: Get registration challenge
      const challengeData = await registerChallengeMutation.mutateAsync({ token });

      // Step 2: Create credential via browser WebAuthn API
      const credential = await navigator.credentials.create({
        publicKey: {
          challenge: b64uToArr(challengeData.challenge),
          rp: { name: "Investor Portal", id: window.location.hostname },
          user: {
            id: b64uToArr(challengeData.userId),
            name: challengeData.userName,
            displayName: challengeData.userName,
          },
          pubKeyCredParams: [
            { type: "public-key", alg: -7 },   // ES256
            { type: "public-key", alg: -257 },  // RS256
          ],
          excludeCredentials: (challengeData.excludeCredentials ?? []).map(c => ({
            id: b64uToArr(c.id),
            type: "public-key" as const,
          })),
          authenticatorSelection: {
            userVerification: "preferred",
            residentKey: "preferred",
          },
          timeout: 60000,
        },
      }) as PublicKeyCredential | null;

      if (!credential) { toast.error("Passkey registration was cancelled."); return; }

      const resp = credential.response as AuthenticatorAttestationResponse;

      // Extract public key from attestation (SPKI format)
      let publicKey = "";
      try {
        const pk = resp.getPublicKey?.();
        if (pk) publicKey = arrToB64u(pk);
      } catch {
        // getPublicKey not available in all browsers — store empty, server will handle
      }

      // Step 3: Verify and store
      await registerVerifyMutation.mutateAsync({
        token,
        credentialId: arrToB64u(credential.rawId),
        publicKey,
        counter: 0,
        deviceLabel: deviceLabel.trim() || getDefaultDeviceLabel(),
        transports: (resp.getTransports?.() ?? []),
      });

      toast.success("Passkey registered! You can now sign in with biometrics.");
      setDeviceLabel("");
      refetchPasskeys();
    } catch (err: any) {
      if (err?.name === "NotAllowedError") {
        toast.error("Passkey registration was cancelled.");
      } else if (err?.name === "InvalidStateError") {
        toast.error("A passkey for this device is already registered.");
      } else {
        toast.error("Failed to register passkey. Please try again.");
      }
    } finally {
      setRegistering(false);
    }
  };

  const handleDeletePasskey = async (id: number, label: string) => {
    if (!token) return;
    if (!window.confirm(`Remove passkey "${label}"? You can always add it back.`)) return;
    try {
      await deletePasskeyMutation.mutateAsync({ token, passkeyId: id });
      toast.success("Passkey removed.");
      refetchPasskeys();
    } catch {
      toast.error("Failed to remove passkey.");
    }
  };

  function getDefaultDeviceLabel(): string {
    const ua = navigator.userAgent;
    if (/iPhone/.test(ua)) return "iPhone";
    if (/iPad/.test(ua)) return "iPad";
    if (/Android/.test(ua)) return "Android Device";
    if (/Mac/.test(ua)) return "Mac";
    if (/Windows/.test(ua)) return "Windows PC";
    return "My Device";
  }

  if (!webAuthnSupported) {
    return (
      <p className="text-slate-500 text-sm py-2">
        Your browser does not support passkeys. Try Chrome, Safari 16+, or Edge.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {/* Registered passkeys list */}
      {passkeys && passkeys.length > 0 ? (
        <div className="space-y-2">
          {passkeys.map(pk => (
            <div key={pk.id} className="flex items-center justify-between gap-3 py-2.5 border-b border-slate-700/40 last:border-0">
              <div className="flex items-center gap-3">
                <Fingerprint className="h-4 w-4 text-teal-400 shrink-0" />
                <div>
                  <p className="text-white text-sm font-medium">{pk.deviceLabel ?? "Passkey"}</p>
                  <p className="text-slate-500 text-xs">
                    Added {pk.createdAt ? new Date(pk.createdAt).toLocaleDateString() : "—"}
                    {pk.lastUsedAt && ` · Last used ${new Date(pk.lastUsedAt).toLocaleDateString()}`}
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleDeletePasskey(pk.id, pk.deviceLabel ?? "Passkey")}
                disabled={deletePasskeyMutation.isPending}
                className="border-slate-600 text-slate-400 hover:text-red-400 hover:border-red-600 text-xs shrink-0"
              >
                <Trash2 className="h-3 w-3 mr-1" />
                Remove
              </Button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-slate-400 text-sm py-2">No passkeys registered yet. Add one below to enable biometric login.</p>
      )}

      {/* Register new passkey */}
      <div className="pt-2 space-y-3">
        <div>
          <label className="text-slate-300 text-xs font-medium block mb-1">Device label (optional)</label>
          <input
            type="text"
            value={deviceLabel}
            onChange={e => setDeviceLabel(e.target.value)}
            placeholder={getDefaultDeviceLabel()}
            className="w-full bg-slate-700/50 border border-slate-600 rounded-md px-3 py-1.5 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-teal-500"
            maxLength={40}
          />
        </div>
        <Button
          onClick={handleRegisterPasskey}
          disabled={registering}
          className="bg-teal-600 hover:bg-teal-700 text-white text-sm flex items-center gap-2"
        >
          <Fingerprint className="h-4 w-4" />
          {registering ? "Registering…" : "Add Passkey for This Device"}
        </Button>
      </div>
    </div>
  );
}
