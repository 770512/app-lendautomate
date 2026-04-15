import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { useLocalAuth } from "@/contexts/AuthContext";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHelpButton } from "@/components/PageHelpButton";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Users, Building2, Shield, Activity, ArrowRight, PenLine,
  DollarSign, AlertTriangle, Briefcase, PieChart, UserCheck, FileText,
  CreditCard, GitBranch, PhoneCall, Clock, CalendarClock, Hourglass,
  CheckCircle2, AlertCircle, Settings, Timer, Bell, Banknote, Send, XCircle, ShieldAlert, X, ShieldCheck,
} from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';
import { useLocation } from "wouter";
import { PieChart as RechartsPie, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { MapView } from "@/components/Map";
import confetti from "canvas-confetti";

/**
 * LazyMount — renders children only after the wrapper enters the viewport.
 * Defers heavy components (e.g. GeoHeatMapCard) so the Maps JS API is not
 * loaded until the user scrolls down to that section.
 */
function LazyMount({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const onIntersect = useCallback<IntersectionObserverCallback>((entries) => {
    if (entries[0]?.isIntersecting) setVisible(true);
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el || visible) return;
    const observer = new IntersectionObserver(onIntersect, { rootMargin: "200px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible, onIntersect]);
  return <div ref={ref} className={className}>{visible ? children : null}</div>;
}

function formatCurrency(value: number) {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(0)}K`;
  return `$${value.toFixed(0)}`;
}

function formatRelativeTime(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const diff = Date.now() - d.getTime();
  const mins = Math.floor(diff / 60_000);
  const hours = Math.floor(diff / 3_600_000);
  const days = Math.floor(diff / 86_400_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString();
}

const STAGE_LABELS: Record<string, string> = {
  application: "Application",
  processing: "Processing",
  underwriting: "Underwriting",
  approved: "Approved",
  conditional_approval: "Cond. Approval",
  clear_to_close: "Clear to Close",
  closing: "Closing",
  funded: "Funded",
  withdrawn: "Withdrawn",
  declined: "Declined",
};

const STAGE_COLORS: Record<string, string> = {
  application: "bg-slate-100 text-slate-700",
  processing: "bg-blue-100 text-blue-700",
  underwriting: "bg-indigo-100 text-indigo-700",
  approved: "bg-emerald-100 text-emerald-700",
  conditional_approval: "bg-yellow-100 text-yellow-700",
  clear_to_close: "bg-teal-100 text-teal-700",
  closing: "bg-orange-100 text-orange-700",
  funded: "bg-green-100 text-green-700",
  withdrawn: "bg-gray-100 text-gray-500",
  declined: "bg-red-100 text-red-700",
};

const quickLinks = [
  { label: "New Lead", description: "Start a new borrower lead", href: "/leads/new", icon: FileText, color: "bg-blue-500" },
  { label: "New Deal", description: "Create a loan origination deal", href: "/deals/new", icon: Briefcase, color: "bg-indigo-500" },
  { label: "Loans", description: "View and service active loans", href: "/loans", icon: DollarSign, color: "bg-emerald-500" },
  { label: "Funds", description: "Manage private lending funds", href: "/funds", icon: PieChart, color: "bg-purple-500" },
  { label: "Investors", description: "Investor KYC and subscriptions", href: "/investors", icon: UserCheck, color: "bg-teal-500" },
  { label: "Audit Log", description: "Track all system changes", href: "/audit", icon: Activity, color: "bg-orange-500" },
];

type ActivityType = "payment" | "deal_stage" | "capital_call" | "loan_activated";

const ACTIVITY_CONFIG: Record<ActivityType, { icon: React.ElementType; iconBg: string; iconColor: string }> = {
  payment: { icon: CreditCard, iconBg: "bg-emerald-100", iconColor: "text-emerald-600" },
  deal_stage: { icon: GitBranch, iconBg: "bg-blue-100", iconColor: "text-blue-600" },
  capital_call: { icon: PhoneCall, iconBg: "bg-purple-100", iconColor: "text-purple-600" },
  loan_activated: { icon: DollarSign, iconBg: "bg-teal-100", iconColor: "text-teal-600" },
};

// ─── US State Abbreviation → Full Name ───────────────────────────────────────
const STATE_NAMES: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California",
  CO: "Colorado", CT: "Connecticut", DE: "Delaware", FL: "Florida", GA: "Georgia",
  HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa",
  KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland",
  MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri",
  MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey",
  NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio",
  OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina",
  SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont",
  VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
  DC: "District of Columbia",
};

const RISK_COLORS: Record<string, string> = {
  low: "#22c55e",
  medium: "#f59e0b",
  high: "#ef4444",
  critical: "#7f1d1d",
};

type GeoSummaryState = {
  state: string;
  loanCount: number;
  totalUpb: number;
  avgLtv: number;
  avgInterestRate: number;
  avgDpd: number;
  delinquentCount: number;
  concentrationPct: number;
  riskTier: "low" | "medium" | "high" | "critical";
};

type GeoSummaryData = {
  states: GeoSummaryState[];
  totalUpb: number;
  totalLoanCount: number;
  concentrationAlerts: Array<{ state: string; concentrationPct: number; threshold: number; severity: string; message: string }>;
  generatedAt: Date | string;
};

function GeoHeatMapCard({ geoSummary, isLoading }: { geoSummary: GeoSummaryData | undefined; isLoading: boolean }) {
  const mapRef = useRef<google.maps.Map | null>(null);
  const polygonsRef = useRef<google.maps.Polygon[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const [viewMode, setViewMode] = useState<"loanCount" | "upb" | "risk">("upb");
  const [hoveredState, setHoveredState] = useState<GeoSummaryState | null>(null);

  const stateMap = useMemo(() => {
    const m = new Map<string, GeoSummaryState>();
    (geoSummary?.states ?? []).forEach((s) => m.set(s.state, s));
    return m;
  }, [geoSummary]);

  const maxLoanCount = useMemo(() => Math.max(1, ...((geoSummary?.states ?? []).map(s => s.loanCount))), [geoSummary]);
  const maxUpb = useMemo(() => Math.max(1, ...((geoSummary?.states ?? []).map(s => s.totalUpb))), [geoSummary]);

  function getFillColor(stateAbbr: string): string {
    const s = stateMap.get(stateAbbr);
    if (!s) return "#e5e7eb"; // gray for no loans
    if (viewMode === "risk") return RISK_COLORS[s.riskTier] ?? "#22c55e";
    const ratio = viewMode === "loanCount" ? s.loanCount / maxLoanCount : s.totalUpb / maxUpb;
    // Blue gradient: light → dark
    const r = Math.round(219 - ratio * 180);
    const g = Math.round(234 - ratio * 150);
    const b = Math.round(254 - ratio * 100);
    return `rgb(${r},${g},${b})`;
  }

  function getFillOpacity(stateAbbr: string): number {
    const s = stateMap.get(stateAbbr);
    if (!s) return 0.15;
    return 0.6 + 0.35 * (viewMode === "loanCount" ? s.loanCount / maxLoanCount : s.totalUpb / maxUpb);
  }

  const applyPolygonStyles = () => {
    polygonsRef.current.forEach((poly) => {
      const abbr = (poly as unknown as { _stateAbbr: string })._stateAbbr;
      poly.setOptions({
        fillColor: getFillColor(abbr),
        fillOpacity: getFillOpacity(abbr),
      });
    });
  };

  useEffect(() => {
    applyPolygonStyles();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, stateMap, maxLoanCount, maxUpb]);

  const handleMapReady = async (map: google.maps.Map) => {
    mapRef.current = map;
    infoWindowRef.current = new google.maps.InfoWindow();
    // Load US state boundaries from Google Maps Data layer
    const dataLayer = map.data;
    dataLayer.loadGeoJson(
      "https://raw.githubusercontent.com/PublicaMundi/MappingAPI/master/data/geojson/us-states.json",
      {},
      () => {
        dataLayer.setStyle((feature) => {
          const name = feature.getProperty("name") as string;
          // Find abbreviation by full name
          const abbr = Object.entries(STATE_NAMES).find(([, v]) => v === name)?.[0] ?? name;
          return {
            fillColor: getFillColor(abbr),
            fillOpacity: getFillOpacity(abbr),
            strokeColor: "#6b7280",
            strokeWeight: 0.8,
          };
        });
        dataLayer.addListener("mouseover", (event: google.maps.Data.MouseEvent) => {
          const name = event.feature.getProperty("name") as string;
          const abbr = Object.entries(STATE_NAMES).find(([, v]) => v === name)?.[0] ?? name;
          const s = stateMap.get(abbr);
          if (s) {
            setHoveredState(s);
            dataLayer.overrideStyle(event.feature, { strokeWeight: 2.5, strokeColor: "#1d4ed8" });
          }
        });
        dataLayer.addListener("mouseout", (event: google.maps.Data.MouseEvent) => {
          setHoveredState(null);
          dataLayer.revertStyle(event.feature);
        });
      }
    );
  };

  if (isLoading) {
    return (
      <Card className="border shadow-sm">
        <CardHeader className="pb-2">
          <Skeleton className="w-48 h-5 rounded" />
        </CardHeader>
        <CardContent>
          <Skeleton className="w-full h-64 rounded" />
        </CardContent>
      </Card>
    );
  }

  const topStates = (geoSummary?.states ?? []).slice(0, 5);

  return (
    <Card className="border shadow-sm">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-base flex items-center gap-1.5">
              <span className="text-lg">🗺️</span> Geographic Portfolio
            </CardTitle>
            <CardDescription className="text-xs mt-0.5">
              {geoSummary?.totalLoanCount ?? 0} loans · {geoSummary ? formatCurrency(geoSummary.totalUpb) : "$0"} total UPB
            </CardDescription>
          </div>
          <div className="flex gap-1">
            {(["upb", "loanCount", "risk"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setViewMode(m)}
                className={`px-2 py-0.5 rounded text-xs font-medium transition-colors ${
                  viewMode === m ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"
                }`}
              >
                {m === "upb" ? "UPB" : m === "loanCount" ? "Count" : "Risk"}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-3 pt-0">
        {/* Concentration alerts */}
        {(geoSummary?.concentrationAlerts ?? []).length > 0 && (
          <div className="mb-2 space-y-1">
            {geoSummary!.concentrationAlerts.slice(0, 2).map((alert) => (
              <div
                key={alert.state}
                className={`flex items-start gap-2 text-xs px-2 py-1.5 rounded ${
                  alert.severity === "critical" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"
                }`}
              >
                <AlertTriangle className="w-3 h-3 mt-0.5 flex-shrink-0" />
                <span>{alert.message}</span>
              </div>
            ))}
          </div>
        )}
        {/* Map */}
        <div className="relative">
          <MapView
            className="w-full h-52 rounded-md overflow-hidden"
            initialCenter={{ lat: 39.5, lng: -98.35 }}
            initialZoom={3}
            onMapReady={handleMapReady}
          />
          {/* Hover tooltip */}
          {hoveredState && (
            <div className="absolute top-2 left-2 bg-white/95 border border-gray-200 rounded-md shadow-md p-2 text-xs pointer-events-none z-10">
              <p className="font-semibold text-sm">{STATE_NAMES[hoveredState.state] ?? hoveredState.state}</p>
              <p className="text-muted-foreground">{hoveredState.loanCount} loan{hoveredState.loanCount !== 1 ? "s" : ""}</p>
              <p className="text-muted-foreground">{formatCurrency(hoveredState.totalUpb)} UPB</p>
              <p className="text-muted-foreground">{hoveredState.concentrationPct.toFixed(1)}% of portfolio</p>
              <span className={`inline-block mt-0.5 px-1.5 py-0.5 rounded-full text-white text-[10px] font-medium`}
                style={{ backgroundColor: RISK_COLORS[hoveredState.riskTier] }}>
                {hoveredState.riskTier.toUpperCase()}
              </span>
            </div>
          )}
        </div>
        {/* Top states table */}
        {topStates.length > 0 && (
          <div className="mt-3">
            <p className="text-xs font-medium text-muted-foreground mb-1.5">Top States by UPB</p>
            <div className="space-y-1">
              {topStates.map((s) => (
                <div key={s.state} className="flex items-center gap-2">
                  <span className="text-xs font-mono font-semibold w-8 text-foreground">{s.state}</span>
                  <div className="flex-1 bg-muted rounded-full h-1.5 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${(s.totalUpb / maxUpb) * 100}%`,
                        backgroundColor: RISK_COLORS[s.riskTier],
                      }}
                    />
                  </div>
                  <span className="text-xs text-muted-foreground w-16 text-right">{formatCurrency(s.totalUpb)}</span>
                  <span className="text-xs text-muted-foreground w-10 text-right">{s.loanCount}L</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {topStates.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-4">No active loans with property state data yet.</p>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Onboarding Checklist Component ─────────────────────────────────────────
function OnboardingChecklist({ navigate }: { navigate: (path: string) => void }) {
  const utils = trpc.useUtils();
  const { data, isLoading } = trpc.dashboard.getOnboardingChecklist.useQuery();
  const dismiss = trpc.dashboard.dismissOnboarding.useMutation({
    onSuccess: () => utils.dashboard.getOnboardingChecklist.invalidate(),
  });
  const prevAllDone = useRef(false);

  // Fire confetti exactly once when allDone transitions false → true,
  // but ONLY if the checklist has NOT been previously dismissed.
  // When dismissed=true the checklist is already hidden, so allDone fires
  // on every mount (prevAllDone.current resets to false) — guard against it.
  useEffect(() => {
    if (data?.allDone && !data?.dismissed && !prevAllDone.current) {
      prevAllDone.current = true;
      // useWorker: false avoids the OffscreenCanvas path where getBoundingClientRect
      // is unavailable, which throws a TypeError in some browser environments.
      const fire = (ratio: number, opts: confetti.Options) =>
        confetti({ origin: { y: 0.6 }, ...opts, particleCount: Math.floor(200 * ratio), useWorker: false });
      // Left cannon
      fire(0.25, { spread: 26, startVelocity: 55, angle: 60, origin: { x: 0.1, y: 0.6 } });
      fire(0.35, { spread: 100, decay: 0.91, scalar: 0.8, angle: 60, origin: { x: 0.1, y: 0.6 } });
      fire(0.1,  { spread: 120, startVelocity: 45, angle: 60, origin: { x: 0.1, y: 0.6 } });
      // Right cannon
      fire(0.25, { spread: 26, startVelocity: 55, angle: 120, origin: { x: 0.9, y: 0.6 } });
      fire(0.35, { spread: 100, decay: 0.91, scalar: 0.8, angle: 120, origin: { x: 0.9, y: 0.6 } });
      fire(0.1,  { spread: 120, startVelocity: 45, angle: 120, origin: { x: 0.9, y: 0.6 } });
    } else if (!data?.allDone) {
      prevAllDone.current = false;
    }
  }, [data?.allDone, data?.dismissed]);

  // Don't render while loading, when all steps are done, or when dismissed
  if (isLoading || !data || data.allDone || !data.showChecklist) return null;

  const stepConfig = [
    {
      id: "account",
      label: "Account created",
      description: "Your workspace is ready",
      action: null,
      actionLabel: null,
    },
    {
      id: "first_deal",
      label: "Create first deal",
      description: "Start tracking your loan pipeline",
      action: "/deals/new",
      actionLabel: "Create Deal",
    },
    {
      id: "funded_loan",
      label: "Fund first loan",
      description: "Activate a loan to begin servicing",
      action: "/loans/new",
      actionLabel: "Add Loan",
    },
  ];

  const completedCount = data.steps.filter(s => s.done).length;
  const totalCount = data.steps.length;
  const progressPct = Math.round((completedCount / totalCount) * 100);

  return (
    <div className="rounded-xl border border-primary/20 bg-primary/5 p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-primary" />
            Getting started
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">{completedCount} of {totalCount} steps complete</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm font-bold text-primary">{progressPct}%</span>
          <button
            onClick={() => dismiss.mutate()}
            disabled={dismiss.isPending}
            title="Dismiss checklist"
            className="text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
      {/* Progress bar */}
      <div className="w-full bg-muted rounded-full h-1.5 mb-5 overflow-hidden">
        <div
          className="h-full bg-primary rounded-full transition-all duration-500"
          style={{ width: `${progressPct}%` }}
        />
      </div>
      {/* Steps */}
      <div className="flex flex-col sm:flex-row gap-3">
        {data.steps.map((step, idx) => {
          const cfg = stepConfig[idx];
          return (
            <div
              key={step.id}
              className={`flex-1 flex items-start gap-3 rounded-lg p-3 border transition-colors ${
                step.done
                  ? "bg-emerald-50 border-emerald-200"
                  : "bg-background border-border"
              }`}
            >
              <div className={`mt-0.5 flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center ${
                step.done ? "bg-emerald-500" : "bg-muted border-2 border-muted-foreground/30"
              }`}>
                {step.done ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                ) : (
                  <span className="text-[10px] font-bold text-muted-foreground">{idx + 1}</span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-medium leading-tight ${
                  step.done ? "text-emerald-800 line-through decoration-emerald-400" : "text-foreground"
                }`}>
                  {cfg?.label ?? step.label}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">{cfg?.description}</p>
                {!step.done && cfg?.action && (
                  <button
                    onClick={() => navigate(cfg.action!)}
                    className="mt-2 text-xs font-medium text-primary hover:underline flex items-center gap-1"
                  >
                    {cfg.actionLabel} <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function StatCardSkeleton() {
  return (
    <Card className="border shadow-sm">
      <CardContent className="p-5">
        <div className="flex items-center justify-between mb-3">
          <Skeleton className="w-9 h-9 rounded-lg" />
          <Skeleton className="w-16 h-7 rounded" />
        </div>
        <Skeleton className="w-24 h-4 rounded mb-1" />
        <Skeleton className="w-32 h-3 rounded" />
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const helpTemplate = useHelpTemplate('admin');
  const { localUser } = useLocalAuth();
  const [, navigate] = useLocation();
  const { data: stats, isLoading } = trpc.dashboard.getStats.useQuery();
  const { data: activity, isLoading: activityLoading } = trpc.dashboard.getRecentActivity.useQuery({ limit: 12 });
  const { data: upcomingCalls, isLoading: callsLoading } = trpc.funds.getUpcomingCapitalCalls.useQuery({ daysAhead: 14 });
  const { data: maturityAlerts, isLoading: maturityLoading } = trpc.servicing.getMaturityAlerts.useQuery({ daysAhead: 90 });
  const { data: portfolioBreakdown, isLoading: breakdownLoading } = trpc.servicing.portfolioBreakdown.useQuery();
  const { data: loWorkload, isLoading: loWorkloadLoading } = trpc.dashboard.getLOWorkload.useQuery();
  const { data: uwWorkload, isLoading: uwWorkloadLoading } = trpc.dashboard.getUWWorkload.useQuery();
  const { data: pendingSignatures, isLoading: pendingSignaturesLoading } = trpc.dashboard.getPendingSignatures.useQuery();
  const { data: remindersSentToday, isLoading: remindersLoading } = trpc.esign.getRemindersSentToday.useQuery();
  const { data: esignActivity, isLoading: esignActivityLoading } = trpc.nativeEsign.getNativeEsignActivity.useQuery({ limit: 5 });
  const { data: geoSummary, isLoading: geoLoading } = trpc.loans.getPortfolioGeoSummary.useQuery(undefined, { staleTime: 5 * 60_000 });
  const { data: tenantSettingsData } = trpc.tenants.getSettings.useQuery(
    { tenantId: localUser?.tenantId ?? 0 },
    { enabled: !!localUser?.tenantId }
  );
  const esignOverdueDays = tenantSettingsData?.esignOverdueDays ?? 7;
  const overdueThresholdDays = tenantSettingsData?.overdueThresholdDays ?? 1;
  const { data: delinquentData } = trpc.servicing.getDelinquentItems.useQuery(
    undefined,
    { refetchInterval: 5 * 60 * 1000 } // auto-refresh every 5 min
  );
  const SNOOZE_MS = 24 * 60 * 60 * 1000; // 24 hours
  const slaBannerKey = `sla_banner_snoozed_until_${localUser?.tenantId ?? 0}`;
  const [slaBannerDismissed, setSlaBannerDismissed] = useState(() => {
    try {
      const until = parseInt(localStorage.getItem(slaBannerKey) ?? "0", 10);
      return Date.now() < until;
    } catch { return false; }
  });
  const dismissSlaBanner = () => {
    try { localStorage.setItem(slaBannerKey, String(Date.now() + SNOOZE_MS)); } catch { /* noop */ }
    setSlaBannerDismissed(true);
  };
  const slaBreachedCount = (delinquentData?.items ?? []).filter(
    (item) => (item.daysPastDue ?? 0) >= overdueThresholdDays
  ).length;
  const showSlaBanner = slaBreachedCount > 0 && !slaBannerDismissed;

  // Maturity alert banner
  const { data: maturingData } = trpc.servicing.getMaturingLoansForBanner.useQuery(
    undefined,
    { refetchInterval: 5 * 60 * 1000 }
  );
  const maturityAlertDays = maturingData?.maturityAlertDays ?? 30;
  const maturingCount = maturingData?.loans?.length ?? 0;
  const maturityBannerKey = `maturity_banner_snoozed_until_${localUser?.tenantId ?? 0}`;
  const [maturityBannerDismissed, setMaturityBannerDismissed] = useState(() => {
    try {
      const until = parseInt(localStorage.getItem(maturityBannerKey) ?? "0", 10);
      return Date.now() < until;
    } catch { return false; }
  });
  const dismissMaturityBanner = () => {
    try { localStorage.setItem(maturityBannerKey, String(Date.now() + SNOOZE_MS)); } catch { /* noop */ }
    setMaturityBannerDismissed(true);
  };
  const showMaturityBanner = maturingCount > 0 && !maturityBannerDismissed;

  const { data: pendingSubmissions } = trpc.dashboard.getPendingSubmissions.useQuery();
  const { data: pendingCCSummary } = trpc.funds.getPendingCapitalCallsSummary.useQuery();
  const pendingCCCount = pendingCCSummary?.callCount ?? 0;
  const pendingCCTotal = pendingCCSummary?.totalOutstanding ?? 0;
  const { data: agingDraws, isLoading: agingDrawsLoading } = trpc.draws.getAgingDraws.useQuery({ thresholdDays: 5 });
  const { data: budgetAlerts } = trpc.draws.getBudgetVarianceAlerts.useQuery({ thresholdPct: 90 });
  const { data: highResistanceData } = trpc.dashboard.getHighResistanceEnvelopes.useQuery();
  const { data: pendingFeeAlerts } = trpc.productFeeDefaults.getPendingFeeAlerts.useQuery();
  const { data: suspiciousData } = trpc.borrower.getSuspiciousLoanIds.useQuery(
    { tenantId: localUser?.tenantId ?? 0 },
    { enabled: !!localUser?.tenantId }
  );
  const suspiciousCount = suspiciousData?.loanIds?.length ?? 0;
  // UX-47: Pending Access Requests count card
  const { data: pendingAccessRequestsData } = trpc.accessRequests.pendingCount.useQuery(
    undefined,
    { enabled: !!localUser && (localUser.role === "admin" || localUser.role === "super_admin"), refetchInterval: 60_000 }
  );
  const pendingAccessRequestsCount = pendingAccessRequestsData?.count ?? 0;
  const currentTaxYear = new Date().getFullYear() - 1;
  const { data: fireSummary } = trpc.fireSubmissions.getSummary.useQuery({ taxYear: currentTaxYear });
  const [leaderboardPeriod, setLeaderboardPeriod] = useState<"month" | "quarter" | "all">("month");
  const { data: topBrokers, isLoading: topBrokersLoading } = trpc.broker.getTopBrokers.useQuery({ limit: 5, period: leaderboardPeriod });
  const { data: onboardingStatus } = trpc.onboarding.getStatus.useQuery(
    undefined,
    { enabled: !!localUser && localUser.role === "admin" }
  );
  const bannerDismissKey = `setup_banner_dismissed_${localUser?.tenantId ?? 0}`;
  const [bannerDismissed, setBannerDismissed] = useState(() => {
    try { return localStorage.getItem(bannerDismissKey) === "true"; } catch { return false; }
  });
  const dismissBanner = () => {
    try { localStorage.setItem(bannerDismissKey, "true"); } catch { /* noop */ }
    setBannerDismissed(true);
  };
  const showSetupBanner = localUser?.role === "admin" && onboardingStatus?.complete === false && !bannerDismissed;

  const totalAUM = (stats?.loans.totalPortfolio ?? 0) + (stats?.funds.totalAUM ?? 0);
  const pipelineCount = stats?.deals.pipelineCount ?? 0;
  const delinquentCount = stats?.loans.delinquent ?? 0;
  const totalInvestors = stats?.funds.totalInvestors ?? 0;

  const statCards = [
    {
      label: "Total AUM",
      icon: DollarSign,
      color: "text-emerald-600",
      bg: "bg-emerald-50",
      value: isLoading ? null : formatCurrency(totalAUM),
      description: `${stats?.loans.active ?? "\u2014"} active loans + ${stats?.funds.active ?? "\u2014"} active funds`,
      href: "/loans",
    },
    {
      label: "Pipeline Deals",
      icon: Briefcase,
      color: "text-blue-600",
      bg: "bg-blue-50",
      value: isLoading ? null : String(pipelineCount),
      description: `${stats?.deals.fundedCount ?? "\u2014"} funded this period`,
      href: "/deals",
    },
    {
      label: "Delinquent Loans",
      icon: AlertTriangle,
      color: delinquentCount > 0 ? "text-red-600" : "text-slate-400",
      bg: delinquentCount > 0 ? "bg-red-50" : "bg-slate-50",
      value: isLoading ? null : String(delinquentCount),
      description: `${stats?.loans.total ?? "\u2014"} total loans in portfolio`,
      href: delinquentCount > 0 ? "/loans/delinquent" : undefined,
    },
    {
      label: "Fund Investors",
      icon: Users,
      color: "text-purple-600",
      bg: "bg-purple-50",
      value: isLoading ? null : String(totalInvestors),
      description: `${stats?.funds.total ?? "\u2014"} funds \u00b7 ${formatCurrency(stats?.funds.totalCommitted ?? 0)} committed`,
      href: "/investors",
    },
    {
      label: "Pending Submissions",
      icon: FileText,
      color: (pendingSubmissions?.count ?? 0) > 0 ? "text-amber-600" : "text-slate-400",
      bg: (pendingSubmissions?.count ?? 0) > 0 ? "bg-amber-50" : "bg-slate-50",
      value: isLoading ? null : String(pendingSubmissions?.count ?? 0),
      description: "Broker submissions awaiting review",
      href: "/brokers",
    },
    {
      label: "Pending Capital Calls",
      icon: PhoneCall,
      color: pendingCCCount > 0 ? "text-purple-600" : "text-slate-400",
      bg: pendingCCCount > 0 ? "bg-purple-50" : "bg-slate-50",
      value: isLoading ? null : String(pendingCCCount),
      description: pendingCCCount > 0 ? `${formatCurrency(pendingCCTotal)} outstanding` : "No open capital calls",
      href: pendingCCCount > 0 ? "/funds" : undefined,
    },
    {
      label: "Suspicious Logins",
      icon: ShieldAlert,
      color: suspiciousCount > 0 ? "text-red-600" : "text-slate-400",
      bg: suspiciousCount > 0 ? "bg-red-50" : "bg-slate-50",
      value: isLoading ? null : String(suspiciousCount),
      description: suspiciousCount > 0 ? `${suspiciousCount} loan${suspiciousCount === 1 ? "" : "s"} with suspicious IP activity` : "No suspicious login activity",
      href: suspiciousCount > 0 ? "/loans?filter=suspicious" : undefined,
    },
    // UX-47: Pending Access Requests widget — only shown to admins
    ...(localUser?.role === "admin" || localUser?.role === "super_admin" ? [{
      label: "Pending Access Requests",
      icon: ShieldCheck,
      color: pendingAccessRequestsCount > 0 ? "text-violet-600" : "text-slate-400",
      bg: pendingAccessRequestsCount > 0 ? "bg-violet-50" : "bg-slate-50",
      value: String(pendingAccessRequestsCount),
      description: pendingAccessRequestsCount > 0
        ? `${pendingAccessRequestsCount} request${pendingAccessRequestsCount === 1 ? "" : "s"} awaiting admin review`
        : "No pending access requests",
      href: pendingAccessRequestsCount > 0 ? "/access-requests" : undefined,
    }] : []),
  ];

  const pipelineOrder = ["application", "processing", "underwriting", "approved", "conditional_approval", "clear_to_close", "closing", "funded", "withdrawn", "declined"];
  const sortedStageCounts = [...(stats?.deals.stageCounts ?? [])].sort(
    (a, b) => pipelineOrder.indexOf(a.stage) - pipelineOrder.indexOf(b.stage)
  );

  function handleActivityClick(event: { type: ActivityType; entityId: number }) {
    if (event.type === "payment" || event.type === "loan_activated") {
      navigate(`/loans/${event.entityId}`);
    } else if (event.type === "deal_stage") {
      navigate(`/deals/${event.entityId}`);
    } else if (event.type === "capital_call") {
      navigate(`/funds/${event.entityId}`);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="page-heading">Dashboard</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Welcome back,{" "}
            <span className="font-semibold text-foreground">{localUser?.name ?? "Admin"}</span>
            {" · "}
            <span className="text-muted-foreground/70">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <PageHelpButton />
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2.5 py-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Live
          </span>
        </div>
      </div>

      {/* Maturity Alert Banner */}
      {showMaturityBanner && (
        <div className="flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          <div className="flex-1">
            <span className="font-medium text-amber-800">
              {maturingCount} loan{maturingCount !== 1 ? 's' : ''} maturing within {maturityAlertDays} day{maturityAlertDays !== 1 ? 's' : ''}
            </span>
            <span className="text-amber-700 ml-1">
              — Review and prepare renewal or payoff options.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              size="sm"
              variant="outline"
              className="border-amber-300 text-amber-800 hover:bg-amber-100"
              onClick={() => navigate("/loans?filter=maturing")}
            >
              <AlertCircle className="w-3.5 h-3.5 mr-1.5" />
              View Maturing Loans
            </Button>
            <button
              onClick={dismissMaturityBanner}
              className="text-amber-400 hover:text-amber-600 p-1 rounded transition-colors"
              aria-label="Dismiss maturity banner"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
            </button>
          </div>
        </div>
      )}
      {/* SLA Overdue Banner */}
      {showSlaBanner && (
        <div className="flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm">
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          <div className="flex-1">
            <span className="font-medium text-red-800">
              {slaBreachedCount} loan{slaBreachedCount !== 1 ? 's' : ''} past SLA threshold
            </span>
            <span className="text-red-700 ml-1">
              — {slaBreachedCount === 1 ? 'This loan has' : 'These loans have'} exceeded the {overdueThresholdDays}-day overdue threshold.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              size="sm"
              variant="outline"
              className="border-red-300 text-red-800 hover:bg-red-100"
              onClick={() => navigate("/loans/delinquent")}
            >
              <AlertTriangle className="w-3.5 h-3.5 mr-1.5" />
              View Delinquent Loans
            </Button>
            <button
              onClick={dismissSlaBanner}
              className="text-red-400 hover:text-red-600 p-1 rounded transition-colors"
              aria-label="Dismiss SLA banner"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
            </button>
          </div>
        </div>
      )}

      {/* Setup Incomplete Banner */}
      {showSetupBanner && (
        <div className="flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          <div className="flex-1">
            <span className="font-medium text-amber-800">Setup incomplete</span>
            <span className="text-amber-700 ml-1">— Complete your platform configuration to get the most out of LendAutomate.</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              size="sm"
              variant="outline"
              className="border-amber-300 text-amber-800 hover:bg-amber-100"
              onClick={() => navigate("/setup")}
            >
              <Settings className="w-3.5 h-3.5 mr-1.5" />
              Complete Setup
            </Button>
            <button
              onClick={dismissBanner}
              className="text-amber-500 hover:text-amber-700 p-1 rounded transition-colors"
              aria-label="Dismiss"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
            </button>
          </div>
        </div>
      )}

      {/* Onboarding checklist — 3-step progress card */}
      <OnboardingChecklist navigate={navigate} />

      {/* Stat Cards */}
      <div data-tour="kpi-cards" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {isLoading
          ? Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)
          : statCards.map((stat) => {
            const hasLink = 'href' in stat && stat.href;
            return (
              <Card
                key={stat.label}
                className={`border shadow-sm overflow-hidden relative card-hover stat-card-accent ${
                  hasLink ? "cursor-pointer" : ""
                }`}
                style={{ "--stat-accent": stat.color.includes("emerald") ? "oklch(0.60 0.15 162)" : stat.color.includes("blue") ? "oklch(0.55 0.18 240)" : stat.color.includes("red") ? "oklch(0.55 0.22 25)" : stat.color.includes("purple") ? "oklch(0.55 0.18 290)" : stat.color.includes("amber") ? "oklch(0.65 0.18 75)" : "oklch(0.55 0.10 240)" } as React.CSSProperties}
                onClick={() => hasLink ? navigate(stat.href as string) : undefined}
              >
                <CardContent className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className={`p-2 rounded-lg ${stat.bg} flex-shrink-0`}>
                      <stat.icon className={`w-4 h-4 ${stat.color}`} />
                    </div>
                    {hasLink && (
                      <span className={`text-[10px] font-medium ${stat.color} opacity-60 flex items-center gap-0.5`}>
                        View <ArrowRight className="w-3 h-3" />
                      </span>
                    )}
                  </div>
                  <p className="text-[2rem] font-extrabold text-foreground tracking-tight leading-none">{stat.value ?? "—"}</p>
                  <p className="font-semibold text-sm text-foreground mt-2 leading-tight">{stat.label}</p>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{stat.description}</p>
                </CardContent>
              </Card>
            );
          })}
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2/3 */}
        <div className="lg:col-span-2 space-y-6">
          {/* Quick Actions */}
          <div data-tour="quick-actions">
            <h2 className="text-base font-semibold text-foreground mb-3">Quick Actions</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {quickLinks.map((link) => (
                <button
                  key={link.href}
                  className="group flex flex-col items-start gap-2 rounded-xl border bg-card p-4 text-left shadow-sm card-hover focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => navigate(link.href)}
                >
                  <div className={`p-2 rounded-lg ${link.color} flex-shrink-0`}>
                    <link.icon className="w-4 h-4 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm text-foreground flex items-center gap-1">
                      {link.label}
                      <ArrowRight className="w-3 h-3 text-muted-foreground/50 group-hover:text-foreground group-hover:translate-x-0.5 transition-all" />
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{link.description}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Deal Pipeline */}
          <Card className="border shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">Deal Pipeline</CardTitle>
                  <CardDescription>Deals by current stage</CardDescription>
                </div>
                <Button variant="ghost" size="sm" onClick={() => navigate("/deals")} className="text-xs">
                  View All <ArrowRight className="w-3 h-3 ml-1" />
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="space-y-2">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <Skeleton className="w-28 h-5 rounded" />
                      <Skeleton className="flex-1 h-2 rounded-full" />
                      <Skeleton className="w-6 h-4 rounded" />
                    </div>
                  ))}
                </div>
              ) : sortedStageCounts.length === 0 ? (
                <div className="text-center py-6 text-muted-foreground text-sm">
                  No deals yet.{" "}
                  <button className="text-primary underline" onClick={() => navigate("/deals/new")}>
                    Create the first deal
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {sortedStageCounts.map((item) => {
                    const count = Number(item.count);
                    const total = sortedStageCounts.reduce((s, d) => s + Number(d.count), 0);
                    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                    return (
                      <div key={item.stage} className="flex items-center gap-3">
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0 w-36 text-center ${STAGE_COLORS[item.stage] ?? "bg-gray-100 text-gray-700"}`}>
                          {STAGE_LABELS[item.stage] ?? item.stage}
                        </span>
                        <div className="flex-1 bg-muted rounded-full h-2 overflow-hidden">
                          <div className="h-full bg-primary/60 rounded-full transition-all" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-sm font-semibold text-foreground w-6 text-right">{count}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent Activity Feed */}
          <Card data-tour="activity-feed" className="border shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">Recent Activity</CardTitle>
                  <CardDescription>Latest payments, stage changes, and capital calls</CardDescription>
                </div>
                <Clock className="w-4 h-4 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {activityLoading ? (
                <div className="px-4 py-2 space-y-3">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="flex items-start gap-3">
                      <Skeleton className="w-8 h-8 rounded-full flex-shrink-0" />
                      <div className="flex-1 space-y-1">
                        <Skeleton className="w-40 h-3.5 rounded" />
                        <Skeleton className="w-56 h-3 rounded" />
                      </div>
                      <Skeleton className="w-12 h-3 rounded" />
                    </div>
                  ))}
                </div>
              ) : !activity || activity.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground text-sm px-4">
                  No recent activity yet. Activity will appear here as you post payments, advance deals, and issue capital calls.
                </div>
              ) : (
                <div className="divide-y">
                  {activity.map((event) => {
                    const cfg = ACTIVITY_CONFIG[event.type as ActivityType] ?? ACTIVITY_CONFIG.payment;
                    const Icon = cfg.icon;
                    return (
                      <button
                        key={event.id}
                        onClick={() => handleActivityClick(event as { type: ActivityType; entityId: number })}
                        className="w-full flex items-start gap-3 px-4 py-3 hover:bg-muted/40 transition-colors text-left group"
                      >
                        <div className={`p-1.5 rounded-full ${cfg.iconBg} flex-shrink-0 mt-0.5`}>
                          <Icon className={`w-3.5 h-3.5 ${cfg.iconColor}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground leading-snug">{event.title}</p>
                          <p className="text-xs text-muted-foreground mt-0.5 truncate">{event.description}</p>
                          {event.amount != null && (
                            <p className="text-xs font-semibold text-emerald-600 mt-0.5">{formatCurrency(event.amount)}</p>
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground flex-shrink-0 mt-0.5">
                          {formatRelativeTime(event.createdAt)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Geographic Portfolio Heat Map — deferred until scrolled into view */}
          <LazyMount>
            <GeoHeatMapCard geoSummary={geoSummary as GeoSummaryData | undefined} isLoading={geoLoading} />
          </LazyMount>
        </div>

        {/* Right 1/3 */}
        <div className="space-y-4">
          {/* LO Workload Summary */}
          <Card className="border shadow-sm">
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">LO Workload</CardTitle>
                <CardDescription className="text-xs">Open deals &amp; pipeline per officer</CardDescription>
              </div>
              <Button size="sm" variant="ghost" className="text-xs h-7 px-2" onClick={() => navigate("/deals")}>
                View All
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              {loWorkloadLoading ? (
                <div className="px-4 py-3 space-y-2.5">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <Skeleton className="w-8 h-8 rounded-full flex-shrink-0" />
                      <div className="flex-1 space-y-1">
                        <Skeleton className="w-28 h-3.5 rounded" />
                        <Skeleton className="w-20 h-3 rounded" />
                      </div>
                      <Skeleton className="w-12 h-5 rounded" />
                    </div>
                  ))}
                </div>
              ) : !loWorkload || loWorkload.length === 0 ? (
                <div className="px-4 py-5 text-center">
                  <p className="text-xs text-muted-foreground">No open deals assigned yet</p>
                </div>
              ) : (
                <div className="divide-y">
                  {loWorkload.map((lo, idx) => {
                    const vol = lo.pipelineVolume >= 1_000_000
                      ? `$${(lo.pipelineVolume / 1_000_000).toFixed(1)}M`
                      : `$${(lo.pipelineVolume / 1_000).toFixed(0)}K`;
                    const medals = ["\uD83E\uDD47", "\uD83E\uDD48", "\uD83E\uDD49"];
                    return (
                      <div key={lo.loId ?? "unassigned"} className="px-4 py-2.5 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0">
                          <span className="text-sm">{idx < 3 ? medals[idx] : `#${idx + 1}`}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{lo.loName}</p>
                          <p className="text-xs text-muted-foreground">{lo.openDeals} open deal{lo.openDeals !== 1 ? "s" : ""}</p>
                        </div>
                        <span className="text-sm font-semibold text-indigo-700 flex-shrink-0">{vol}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
          {/* UW Workload Summary */}
          <Card className="border shadow-sm">
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">UW Workload</CardTitle>
                <CardDescription className="text-xs">Open deals &amp; pipeline per underwriter</CardDescription>
              </div>
              <Button size="sm" variant="ghost" className="text-xs h-7 px-2" onClick={() => navigate("/deals")}>
                View All
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              {uwWorkloadLoading ? (
                <div className="px-4 py-3 space-y-2.5">
                  {Array.from({ length: 2 }).map((_, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <Skeleton className="w-8 h-8 rounded-full flex-shrink-0" />
                      <div className="flex-1 space-y-1">
                        <Skeleton className="w-28 h-3.5 rounded" />
                        <Skeleton className="w-20 h-3 rounded" />
                      </div>
                      <Skeleton className="w-12 h-5 rounded" />
                    </div>
                  ))}
                </div>
              ) : !uwWorkload || uwWorkload.length === 0 ? (
                <div className="px-4 py-5 text-center">
                  <p className="text-xs text-muted-foreground">No open deals assigned to underwriters yet</p>
                </div>
              ) : (
                <div className="divide-y">
                  {uwWorkload.map((uw, idx) => {
                    const vol = uw.pipelineVolume >= 1_000_000
                      ? `$${(uw.pipelineVolume / 1_000_000).toFixed(1)}M`
                      : `$${(uw.pipelineVolume / 1_000).toFixed(0)}K`;
                    const medals = ["\uD83E\uDD47", "\uD83E\uDD48", "\uD83E\uDD49"];
                    return (
                      <div key={uw.uwId ?? "unassigned"} className="px-4 py-2.5 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-teal-100 flex items-center justify-center flex-shrink-0">
                          <span className="text-sm">{idx < 3 ? medals[idx] : `#${idx + 1}`}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{uw.uwName}</p>
                          <p className="text-xs text-muted-foreground">{uw.openDeals} open deal{uw.openDeals !== 1 ? "s" : ""}</p>
                        </div>
                        <span className="text-sm font-semibold text-teal-700 flex-shrink-0">{vol}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
          {/* Top Brokers Leaderboard */}
          <Card className="border shadow-sm">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">Top Brokers</CardTitle>
                  <CardDescription className="text-xs">Ranked by approved submissions</CardDescription>
                </div>
                <Button size="sm" variant="ghost" className="text-xs h-7 px-2" onClick={() => navigate("/brokers")}>
                  View All
                </Button>
              </div>
              <div className="flex gap-1 mt-2">
                {(["month", "quarter", "all"] as const).map((p) => (
                  <button
                    key={p}
                    onClick={() => setLeaderboardPeriod(p)}
                    className={`px-2.5 py-0.5 rounded text-xs font-medium transition-colors ${
                      leaderboardPeriod === p
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground hover:bg-muted/80"
                    }`}
                  >
                    {p === "month" ? "This Month" : p === "quarter" ? "This Quarter" : "All Time"}
                  </button>
                ))}
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {topBrokersLoading ? (
                <div className="px-4 py-3 space-y-2.5">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <Skeleton className="w-8 h-8 rounded-full flex-shrink-0" />
                      <div className="flex-1 space-y-1">
                        <Skeleton className="w-28 h-3.5 rounded" />
                        <Skeleton className="w-20 h-3 rounded" />
                      </div>
                      <Skeleton className="w-12 h-5 rounded" />
                    </div>
                  ))}
                </div>
              ) : !topBrokers || topBrokers.length === 0 ? (
                <div className="px-4 py-5 text-center">
                  <p className="text-xs text-muted-foreground">No broker submissions yet</p>
                </div>
              ) : (
                <div className="divide-y">
                  {topBrokers.map((b, idx) => {
                    const medals = ["\uD83E\uDD47", "\uD83E\uDD48", "\uD83E\uDD49"];
                    const rateColor = b.approvalRate >= 70 ? "text-emerald-600" : b.approvalRate >= 40 ? "text-amber-600" : "text-red-500";
                    return (
                      <button
                        key={b.brokerId}
                        onClick={() => navigate(`/brokers/${b.brokerId}`)}
                        className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-muted/40 transition-colors text-left"
                      >
                        <div className="w-8 h-8 rounded-full bg-amber-50 flex items-center justify-center flex-shrink-0">
                          <span className="text-sm">{idx < 3 ? medals[idx] : `#${idx + 1}`}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{b.brokerFirstName} {b.brokerLastName}</p>
                          <p className="text-xs text-muted-foreground truncate">{b.brokerageName ?? "Independent"} · {b.total} submission{b.total !== 1 ? "s" : ""}</p>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className={`text-sm font-semibold ${rateColor}`}>{b.approvalRate}%</p>
                          <p className="text-xs text-muted-foreground">{b.approved} approved</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
          {/* Portfolio Breakdown Chart */}
          <Card data-tour="portfolio-chart" className="border shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Portfolio Breakdown</CardTitle>
              <CardDescription className="text-xs">Loan count by status</CardDescription>
            </CardHeader>
            <CardContent>
              {breakdownLoading ? (
                <div className="flex items-center justify-center h-40">
                  <Skeleton className="w-32 h-32 rounded-full" />
                </div>
              ) : !portfolioBreakdown || portfolioBreakdown.length === 0 ? (
                <div className="flex items-center justify-center h-40 text-sm text-muted-foreground">No loan data yet</div>
              ) : (
                <ResponsiveContainer width="100%" height={180}>
                  <RechartsPie>
                    <Pie
                      data={portfolioBreakdown.map((r) => ({
                        name: r.status.replace(/_/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase()),
                        value: r.count,
                        principal: r.totalPrincipal,
                      }))}
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={72}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {portfolioBreakdown.map((r, i) => {
                        const COLORS: Record<string, string> = {
                          active: "#10b981",
                          delinquent: "#f59e0b",
                          default: "#ef4444",
                          foreclosure: "#dc2626",
                          paid_off: "#6366f1",
                          charged_off: "#6b7280",
                        };
                        return <Cell key={i} fill={COLORS[r.status] ?? "#94a3b8"} />;
                      })}
                    </Pie>
                    <Tooltip
                      formatter={(value: number, name: string, props: any) => [
                        `${value} loan${value !== 1 ? "s" : ""} \u00b7 $${(props.payload.principal / 1_000_000).toFixed(1)}M`,
                        name,
                      ]}
                    />
                    <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: "11px" }} />
                  </RechartsPie>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Portfolio Summary */}
          <Card data-tour="portfolio-summary" className="border shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Portfolio Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="flex justify-between items-center">
                    <Skeleton className="w-28 h-4 rounded" />
                    <Skeleton className="w-16 h-4 rounded" />
                  </div>
                ))
              ) : (
                <>
                  <button onClick={() => navigate("/loans")} className="w-full flex justify-between items-center text-sm hover:bg-muted/50 rounded px-1 py-0.5 -mx-1 transition-colors group">
                    <span className="text-muted-foreground group-hover:text-foreground transition-colors">Loan Portfolio</span>
                    <span className="font-semibold text-foreground flex items-center gap-1">{formatCurrency(stats?.loans.totalPortfolio ?? 0)}<ArrowRight className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" /></span>
                  </button>
                  <button onClick={() => navigate("/loans")} className="w-full flex justify-between items-center text-sm hover:bg-muted/50 rounded px-1 py-0.5 -mx-1 transition-colors group">
                    <span className="text-muted-foreground group-hover:text-foreground transition-colors">Accrued Interest</span>
                    <span className="font-semibold text-foreground flex items-center gap-1">{formatCurrency(stats?.loans.totalAccruedInterest ?? 0)}<ArrowRight className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" /></span>
                  </button>
                  <div className="border-t my-1" />
                  <button onClick={() => navigate("/funds")} className="w-full flex justify-between items-center text-sm hover:bg-muted/50 rounded px-1 py-0.5 -mx-1 transition-colors group">
                    <span className="text-muted-foreground group-hover:text-foreground transition-colors">Fund AUM</span>
                    <span className="font-semibold text-foreground flex items-center gap-1">{formatCurrency(stats?.funds.totalAUM ?? 0)}<ArrowRight className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" /></span>
                  </button>
                  <button onClick={() => navigate("/funds")} className="w-full flex justify-between items-center text-sm hover:bg-muted/50 rounded px-1 py-0.5 -mx-1 transition-colors group">
                    <span className="text-muted-foreground group-hover:text-foreground transition-colors">Committed Capital</span>
                    <span className="font-semibold text-foreground flex items-center gap-1">{formatCurrency(stats?.funds.totalCommitted ?? 0)}<ArrowRight className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" /></span>
                  </button>
                  <div className="border-t my-1" />
                  <button onClick={() => navigate("/loans")} className="w-full flex justify-between items-center text-sm font-semibold hover:bg-muted/50 rounded px-1 py-0.5 -mx-1 transition-colors group">
                    <span className="text-foreground">Total AUM</span>
                    <span className="text-emerald-600 flex items-center gap-1">{formatCurrency(totalAUM)}<ArrowRight className="w-3 h-3 text-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity" /></span>
                  </button>
                </>
              )}
            </CardContent>
          </Card>

          {/* Administration */}
          <Card className="border shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Administration</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y">
                {[
                  { label: "Users", href: "/users", icon: Users },
                  { label: "Roles & Permissions", href: "/roles", icon: Shield },
                  { label: "Tenant Config", href: "/tenants", icon: Building2 },
                  { label: "Audit Log", href: "/audit", icon: Activity },
                ].map((item) => (
                  <button
                    key={item.href}
                    onClick={() => navigate(item.href)}
                    className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-muted/50 transition-colors text-left"
                  >
                    <item.icon className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                    <span className="text-sm text-foreground">{item.label}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-muted-foreground ml-auto" />
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Upcoming Capital Calls */}
          <Card className="border shadow-sm">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base flex items-center gap-1.5">
                    <CalendarClock className="w-4 h-4 text-purple-500" />
                    Upcoming Capital Calls
                  </CardTitle>
                  <CardDescription className="text-xs mt-0.5">Due within the next 14 days</CardDescription>
                </div>
                <Button variant="ghost" size="sm" onClick={() => navigate("/funds")} className="text-xs">
                  Funds <ArrowRight className="w-3 h-3 ml-1" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {callsLoading ? (
                <div className="px-4 py-3 space-y-3">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="space-y-1.5">
                      <Skeleton className="w-40 h-3.5 rounded" />
                      <Skeleton className="w-full h-1.5 rounded-full" />
                      <Skeleton className="w-28 h-3 rounded" />
                    </div>
                  ))}
                </div>
              ) : !upcomingCalls || upcomingCalls.length === 0 ? (
                <div className="px-4 py-5 text-center">
                  <CalendarClock className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" />
                  <p className="text-xs text-muted-foreground">No capital calls due in the next 14 days</p>
                </div>
              ) : (
                <div className="divide-y">
                  {upcomingCalls.map((call) => {
                    const urgency = call.daysUntilDue <= 3
                      ? { bar: "bg-red-500", text: "text-red-600", badge: "bg-red-100 text-red-700" }
                      : call.daysUntilDue <= 7
                      ? { bar: "bg-orange-500", text: "text-orange-600", badge: "bg-orange-100 text-orange-700" }
                      : { bar: "bg-purple-500", text: "text-purple-600", badge: "bg-purple-100 text-purple-700" };
                    return (
                      <button
                        key={call.id}
                        onClick={() => navigate(`/funds/${call.fundId}`)}
                        className="w-full px-4 py-3 text-left hover:bg-muted/40 transition-colors group"
                      >
                        <div className="flex items-start justify-between gap-2 mb-1.5">
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold text-foreground truncate">{call.fundName}</p>
                            <p className="text-xs text-muted-foreground">Call #{call.callNumber}</p>
                          </div>
                          <span className={`text-xs font-medium px-1.5 py-0.5 rounded flex-shrink-0 ${urgency.badge}`}>
                            {call.daysUntilDue === 0 ? "Today" : call.daysUntilDue === 1 ? "Tomorrow" : `${call.daysUntilDue}d`}
                          </span>
                        </div>
                        {/* Progress bar */}
                        <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden mb-1">
                          <div
                            className={`h-full rounded-full transition-all ${urgency.bar}`}
                            style={{ width: `${call.pct}%` }}
                          />
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-muted-foreground">
                            {formatCurrency(call.amountPaid)} / {formatCurrency(call.totalAmount)}
                          </span>
                          <span className={`text-xs font-semibold ${urgency.text}`}>{call.pct}% collected</span>
                        </div>
                        {call.remaining > 0 && (
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {formatCurrency(call.remaining)} remaining
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Maturity Alerts */}
          <Card className="border shadow-sm">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base flex items-center gap-1.5">
                    <Hourglass className="w-4 h-4 text-amber-500" />
                    Maturing Soon
                  </CardTitle>
                  <CardDescription className="text-xs mt-0.5">Loans maturing within 90 days</CardDescription>
                </div>
                <Button variant="ghost" size="sm" onClick={() => navigate("/loans")} className="text-xs">
                  Loans <ArrowRight className="w-3 h-3 ml-1" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {maturityLoading ? (
                <div className="px-4 py-3 space-y-2.5">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <Skeleton className="w-8 h-8 rounded-full flex-shrink-0" />
                      <div className="flex-1 space-y-1">
                        <Skeleton className="w-36 h-3.5 rounded" />
                        <Skeleton className="w-24 h-3 rounded" />
                      </div>
                      <Skeleton className="w-10 h-5 rounded" />
                    </div>
                  ))}
                </div>
              ) : !maturityAlerts || maturityAlerts.length === 0 ? (
                <div className="px-4 py-5 text-center">
                  <Hourglass className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" />
                  <p className="text-xs text-muted-foreground">No loans maturing in the next 90 days</p>
                </div>
              ) : (
                <div className="divide-y">
                  {maturityAlerts.map((loan) => {
                    const urgency = loan.daysToMaturity <= 30
                      ? { badge: "bg-red-100 text-red-700", dot: "bg-red-500", text: "text-red-600" }
                      : loan.daysToMaturity <= 60
                      ? { badge: "bg-orange-100 text-orange-700", dot: "bg-orange-500", text: "text-orange-600" }
                      : { badge: "bg-amber-100 text-amber-700", dot: "bg-amber-400", text: "text-amber-600" };
                    const principal = loan.currentPrincipal >= 1_000_000
                      ? `$${(loan.currentPrincipal / 1_000_000).toFixed(1)}M`
                      : `$${(loan.currentPrincipal / 1_000).toFixed(0)}K`;
                    return (
                      <button
                        key={loan.id}
                        onClick={() => navigate(`/loans/${loan.id}`)}
                        className="w-full px-4 py-2.5 text-left hover:bg-muted/40 transition-colors group flex items-center gap-3"
                      >
                        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${urgency.dot}`} />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-foreground truncate">{loan.borrowerName}</p>
                          <p className="text-xs text-muted-foreground font-mono">{loan.loanNumber}</p>
                          <p className="text-xs text-muted-foreground">
                            {principal} · {(loan.interestRate).toFixed(2)}% · {loan.productType}
                          </p>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <span className={`text-xs font-semibold px-1.5 py-0.5 rounded ${urgency.badge}`}>
                            {loan.daysToMaturity === 0 ? "Today" : loan.daysToMaturity === 1 ? "1d" : `${loan.daysToMaturity}d`}
                          </span>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {new Date(loan.maturityDate).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Pending Signatures Widget */}
          <Card className="border shadow-sm">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base flex items-center gap-1.5">
                    <PenLine className="w-4 h-4 text-violet-500" />
                    Pending Signatures
                    {!pendingSignaturesLoading && pendingSignatures && pendingSignatures.length > 0 && (
                      <span className="ml-1 text-xs font-semibold bg-violet-100 text-violet-700 px-1.5 py-0.5 rounded-full">
                        {pendingSignatures.length}
                      </span>
                    )}
                    {!pendingSignaturesLoading && pendingSignatures && pendingSignatures.filter(e => e.daysSinceSent >= esignOverdueDays).length > 0 && (
                      <span className="ml-1 text-xs font-semibold bg-red-100 text-red-700 px-1.5 py-0.5 rounded-full">
                        {pendingSignatures.filter(e => e.daysSinceSent >= esignOverdueDays).length} overdue
                      </span>
                    )}
                  </CardTitle>
                  <CardDescription className="text-xs mt-0.5">Envelopes awaiting borrower signature</CardDescription>
                </div>
                <Button variant="ghost" size="sm" className="text-xs" onClick={() => navigate("/esign-queue")}>
                  View Queue <ArrowRight className="w-3 h-3 ml-1" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {pendingSignaturesLoading ? (
                <div className="px-4 py-3 space-y-2.5">
                  {Array.from({ length: 2 }).map((_, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <Skeleton className="w-8 h-8 rounded-full flex-shrink-0" />
                      <div className="flex-1 space-y-1">
                        <Skeleton className="w-40 h-3.5 rounded" />
                        <Skeleton className="w-28 h-3 rounded" />
                      </div>
                      <Skeleton className="w-10 h-5 rounded" />
                    </div>
                  ))}
                </div>
              ) : !pendingSignatures || pendingSignatures.length === 0 ? (
                <div className="px-4 py-5 text-center">
                  <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                  <p className="text-xs text-muted-foreground">All signatures collected — nothing pending</p>
                </div>
              ) : (
                <div className="divide-y">
                  {pendingSignatures.map((env) => {
                    const urgency = env.daysSinceSent >= esignOverdueDays
                      ? { badge: "bg-red-100 text-red-700", icon: AlertCircle, iconColor: "text-red-500" }
                      : env.daysSinceSent >= Math.max(1, Math.floor(esignOverdueDays / 2))
                      ? { badge: "bg-amber-100 text-amber-700", icon: AlertCircle, iconColor: "text-amber-500" }
                      : { badge: "bg-violet-100 text-violet-700", icon: PenLine, iconColor: "text-violet-500" };
                    const UrgencyIcon = urgency.icon;
                    return (
                      <button
                        key={env.id}
                        onClick={() => env.dealId ? navigate(`/deals/${env.dealId}`) : env.loanId ? navigate(`/loans/${env.loanId}`) : undefined}
                        className="w-full px-4 py-2.5 text-left hover:bg-muted/40 transition-colors group flex items-start gap-3"
                      >
                        <div className="w-8 h-8 rounded-full bg-violet-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <UrgencyIcon className={`w-4 h-4 ${urgency.iconColor}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-foreground truncate">{env.subject}</p>
                          {env.borrowerName && (
                            <p className="text-xs text-muted-foreground">{env.borrowerName}{env.loanNumber ? ` · ${env.loanNumber}` : ""}</p>
                          )}
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {env.pendingSigners} of {env.totalSigners} signer{env.totalSigners !== 1 ? "s" : ""} pending
                            {env.pendingSignerNames.length > 0 && (
                              <span className="ml-1 text-muted-foreground/70">({env.pendingSignerNames.slice(0, 2).join(", ")})</span>
                            )}
                          </p>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <span className={`text-xs font-semibold px-1.5 py-0.5 rounded ${urgency.badge}`}>
                            {env.daysSinceSent === 0 ? "Today" : `${env.daysSinceSent}d`}
                          </span>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {env.status === "delivered" ? "Delivered" : "Sent"}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Reminders Sent Today Widget */}
          {(remindersLoading || (remindersSentToday && remindersSentToday.total > 0)) && (
            <Card className="border shadow-sm">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-base flex items-center gap-1.5">
                      <Bell className="w-4 h-4 text-violet-500" />
                      Reminders Sent Today
                      {!remindersLoading && remindersSentToday && remindersSentToday.total > 0 && (
                        <span className="ml-1 text-xs font-semibold bg-violet-100 text-violet-700 px-1.5 py-0.5 rounded-full">
                          {remindersSentToday.total}
                        </span>
                      )}
                    </CardTitle>
                    <CardDescription className="text-xs mt-0.5">Auto and manual reminders fired since midnight UTC</CardDescription>
                  </div>
                  <Button variant="ghost" size="sm" className="text-xs h-7" onClick={() => navigate("/esign-queue")}>
                    View Queue <ArrowRight className="w-3 h-3 ml-1" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="pt-0 pb-4">
                {remindersLoading ? (
                  <div className="flex gap-4">
                    <Skeleton className="w-24 h-14 rounded-lg" />
                    <Skeleton className="w-24 h-14 rounded-lg" />
                  </div>
                ) : remindersSentToday && remindersSentToday.total > 0 ? (
                  <div className="flex gap-3">
                    <button
                      className="flex-1 rounded-lg bg-violet-50 border border-violet-100 px-3 py-2.5 text-center hover:bg-violet-100 transition-colors cursor-pointer"
                      onClick={() => navigate("/esign-queue?reminderFilter=all")}
                      title="View all envelopes that received a reminder today"
                    >
                      <p className="text-2xl font-bold text-violet-700">{remindersSentToday.total}</p>
                      <p className="text-xs text-violet-600 mt-0.5">Total</p>
                    </button>
                    <button
                      className="flex-1 rounded-lg bg-blue-50 border border-blue-100 px-3 py-2.5 text-center hover:bg-blue-100 transition-colors cursor-pointer"
                      onClick={() => navigate("/esign-queue?reminderFilter=manual")}
                      title="View envelopes that received a manual reminder today"
                    >
                      <p className="text-2xl font-bold text-blue-700">{remindersSentToday.manual}</p>
                      <p className="text-xs text-blue-600 mt-0.5">Manual</p>
                    </button>
                    <button
                      className="flex-1 rounded-lg bg-emerald-50 border border-emerald-100 px-3 py-2.5 text-center hover:bg-emerald-100 transition-colors cursor-pointer"
                      onClick={() => navigate("/esign-queue?reminderFilter=auto")}
                      title="View envelopes that received an auto reminder today"
                    >
                      <p className="text-2xl font-bold text-emerald-700">{remindersSentToday.auto}</p>
                      <p className="text-xs text-emerald-600 mt-0.5">Auto</p>
                    </button>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          )}
          {/* Aging Draws Widget */}
          {(agingDrawsLoading || (agingDraws && agingDraws.length > 0)) && (
            <Card className="border shadow-sm">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-base flex items-center gap-1.5">
                      <Timer className="w-4 h-4 text-amber-500" />
                      Aging Draw Requests
                      {!agingDrawsLoading && agingDraws && agingDraws.length > 0 && (
                        <span className="ml-1 text-xs font-semibold bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full">
                          {agingDraws.length}
                        </span>
                      )}
                    </CardTitle>
                    <CardDescription className="text-xs mt-0.5">Draws pending &gt;5 days without action</CardDescription>
                  </div>
                  <Button variant="ghost" size="sm" className="text-xs h-7" onClick={() => navigate("/reports?tab=construction_draws")}>
                    View Report
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {agingDrawsLoading ? (
                  <div className="px-4 py-3 space-y-2.5">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <Skeleton className="w-8 h-8 rounded-full flex-shrink-0" />
                        <div className="flex-1 space-y-1">
                          <Skeleton className="w-36 h-3.5 rounded" />
                          <Skeleton className="w-24 h-3 rounded" />
                        </div>
                        <Skeleton className="w-10 h-5 rounded" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="divide-y">
                    {(agingDraws ?? []).slice(0, 8).map((draw) => {
                      const urgency = draw.ageDays >= 10
                        ? { badge: "bg-red-100 text-red-700", dot: "bg-red-500" }
                        : draw.ageDays >= 7
                        ? { badge: "bg-orange-100 text-orange-700", dot: "bg-orange-500" }
                        : { badge: "bg-amber-100 text-amber-700", dot: "bg-amber-400" };
                      const fmtAmt = draw.requestedAmount >= 1_000_000
                        ? `$${(draw.requestedAmount / 1_000_000).toFixed(1)}M`
                        : `$${(draw.requestedAmount / 1_000).toFixed(0)}K`;
                      return (
                        <button
                          key={draw.drawId}
                          onClick={() => navigate(`/loans/${draw.loanId}`)}
                          className="w-full px-4 py-2.5 text-left hover:bg-muted/40 transition-colors flex items-center gap-3"
                        >
                          <div className={`w-2 h-2 rounded-full flex-shrink-0 ${urgency.dot}`} />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold text-foreground truncate">{draw.borrowerName}</p>
                            <p className="text-xs text-muted-foreground">
                              {draw.loanNumber} · Draw #{draw.drawNumber} · {draw.status.replace("_", " ")}
                            </p>
                          </div>
                          <div className="text-right flex-shrink-0">
                            <span className={`text-xs font-semibold px-1.5 py-0.5 rounded ${urgency.badge}`}>
                              {draw.ageDays}d
                            </span>
                            <p className="text-xs text-muted-foreground mt-0.5">{fmtAmt}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
          {/* Budget Variance Alert */}
          {budgetAlerts && budgetAlerts.length > 0 && (
            <Card className="border border-amber-200 shadow-sm bg-amber-50">
              <CardHeader className="p-4 pb-2">
                <CardTitle className="text-sm font-semibold text-amber-800 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  Budget Variance — {budgetAlerts.length} Loan{budgetAlerts.length !== 1 ? "s" : ""} Near Limit
                </CardTitle>
                <CardDescription className="text-xs text-amber-700">Construction loans with ≥90% of budget disbursed</CardDescription>
              </CardHeader>
              <CardContent className="p-4 pt-0 space-y-2">
                {budgetAlerts.slice(0, 5).map(alert => (
                  <div key={alert.loanId} className="flex items-center justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-amber-900 truncate">{alert.borrowerName}</p>
                      <p className="text-xs text-amber-700">{alert.loanNumber}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <span className="text-xs font-bold text-amber-800">{alert.pct}%</span>
                      <p className="text-xs text-amber-600">${alert.holdback.toLocaleString()} left</p>
                    </div>
                    <div className="w-16">
                      <div className="h-1.5 rounded-full bg-amber-200">
                        <div className="h-1.5 rounded-full bg-amber-500" style={{ width: `${Math.min(alert.pct, 100)}%` }} />
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* High Resistance Envelopes */}
          {highResistanceData && !highResistanceData.escalationEnabled && highResistanceData.envelopes.length > 0 && (
            <Card className="border border-orange-200 shadow-sm bg-orange-50">
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <div className="p-1.5 bg-orange-100 rounded-lg flex-shrink-0">
                    <Bell className="w-4 h-4 text-orange-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-orange-800">
                      {highResistanceData.envelopes.length} High-Resistance Envelope{highResistanceData.envelopes.length !== 1 ? "s" : ""}
                    </p>
                    <p className="text-xs text-orange-700 mt-0.5">
                      {highResistanceData.envelopes.length} envelope{highResistanceData.envelopes.length !== 1 ? "s have" : " has"} reached the escalation threshold but escalation is not enabled.
                    </p>
                    {highResistanceData.envelopes.slice(0, 2).map((env: any) => (
                      <p key={env.id} className="text-xs text-orange-600 mt-1 truncate">
                        • {env.subject} ({env.reminderCount} reminders)
                      </p>
                    ))}
                  </div>
                  <Button size="sm" variant="outline" className="text-xs border-orange-300 text-orange-700 hover:bg-orange-100 flex-shrink-0"
                    onClick={() => navigate("/esign-queue")}>
                    View
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
          {/* Pending Fee Alert */}
          {pendingFeeAlerts?.enabled && (pendingFeeAlerts?.alerts ?? []).length > 0 && (
            <Card className="border border-amber-200 shadow-sm bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800">
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <div className="p-1.5 bg-amber-100 dark:bg-amber-900/40 rounded-lg flex-shrink-0">
                    <Banknote className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                      {pendingFeeAlerts.alerts.length} Deal{pendingFeeAlerts.alerts.length !== 1 ? "s" : ""} with Overdue Fees
                    </p>
                    <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
                      Fees pending for more than {pendingFeeAlerts.thresholdDays} days
                    </p>
                    {pendingFeeAlerts.alerts.slice(0, 3).map((alert: any) => (
                      <p key={alert.dealId} className="text-xs text-amber-700 dark:text-amber-400 mt-1 truncate">
                        • {alert.loanNumber} — {alert.borrowerName} — ${alert.pendingAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })} pending ({alert.daysPending}d)
                      </p>
                    ))}
                    {pendingFeeAlerts.alerts.length > 3 && (
                      <p className="text-xs text-amber-600 dark:text-amber-500 mt-1">+{pendingFeeAlerts.alerts.length - 3} more</p>
                    )}
                  </div>
                  <Button size="sm" variant="outline" className="text-xs border-amber-300 text-amber-800 hover:bg-amber-100 dark:border-amber-700 dark:text-amber-300 dark:hover:bg-amber-900/30 flex-shrink-0"
                    onClick={() => navigate("/fee-analytics")}>
                    View
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
          {/* FIRE Submissions Status Widget */}
          {fireSummary && (fireSummary.pending > 0 || fireSummary.rejected > 0) && (
            <Card
              className={`border shadow-sm ${
                fireSummary.rejected > 0
                  ? "border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-800"
                  : "border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800"
              }`}
              data-testid="fire-status-widget"
            >
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <div className={`p-1.5 rounded-lg flex-shrink-0 ${
                    fireSummary.rejected > 0
                      ? "bg-red-100 dark:bg-red-900/40"
                      : "bg-amber-100 dark:bg-amber-900/40"
                  }`}>
                    <Send className={`w-4 h-4 ${
                      fireSummary.rejected > 0
                        ? "text-red-700 dark:text-red-400"
                        : "text-amber-700 dark:text-amber-400"
                    }`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-semibold ${
                      fireSummary.rejected > 0
                        ? "text-red-900 dark:text-red-200"
                        : "text-amber-900 dark:text-amber-200"
                    }`}>
                      IRS FIRE Submissions — {currentTaxYear}
                    </p>
                    <div className="flex items-center gap-3 mt-1">
                      {fireSummary.pending > 0 && (
                        <span className="flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400">
                          <Clock className="w-3 h-3" />
                          {fireSummary.pending} pending
                        </span>
                      )}
                      {fireSummary.rejected > 0 && (
                        <span className="flex items-center gap-1 text-xs text-red-700 dark:text-red-400">
                          <XCircle className="w-3 h-3" />
                          {fireSummary.rejected} rejected
                        </span>
                      )}
                      {fireSummary.accepted > 0 && (
                        <span className="flex items-center gap-1 text-xs text-green-700 dark:text-green-400">
                          <CheckCircle2 className="w-3 h-3" />
                          {fireSummary.accepted} accepted
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {fireSummary.liveCount} production &middot; {fireSummary.testCount} test &middot; {fireSummary.totalRecords} total records
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className={`text-xs flex-shrink-0 ${
                      fireSummary.rejected > 0
                        ? "border-red-300 text-red-800 hover:bg-red-100 dark:border-red-700 dark:text-red-300"
                        : "border-amber-300 text-amber-800 hover:bg-amber-100 dark:border-amber-700 dark:text-amber-300"
                    }`}
                    onClick={() => navigate("/tax-forms?tab=fire-submissions")}
                  >
                    Review
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
          {/* Delinquency Alert */}
          {!isLoading && delinquentCount > 0 && (
            <Card className="border border-red-200 shadow-sm bg-red-50">
              <CardContent className="p-4 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-red-800">
                    {delinquentCount} Delinquent Loan{delinquentCount > 1 ? "s" : ""}
                  </p>
                  <p className="text-xs text-red-700 mt-0.5">Immediate attention required</p>
                </div>
                <Button size="sm" variant="outline" className="text-xs border-red-300 text-red-700 hover:bg-red-100"
                  onClick={() => navigate("/loans/delinquent")}>
                  View
                </Button>
              </CardContent>
            </Card>
          )}
          {/* Pending Capital Calls Alert */}
          {pendingCCCount > 0 && (
            <Card className="border border-purple-200 shadow-sm bg-purple-50">
              <CardContent className="p-4 flex items-start gap-3">
                <PhoneCall className="w-5 h-5 text-purple-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-purple-800">
                    {pendingCCCount} Pending Capital Call{pendingCCCount > 1 ? "s" : ""}
                  </p>
                  <p className="text-xs text-purple-700 mt-0.5">
                    {formatCurrency(pendingCCTotal)} outstanding across{" "}
                    {pendingCCSummary?.fundBreakdown.length ?? 0} fund{(pendingCCSummary?.fundBreakdown.length ?? 0) !== 1 ? "s" : ""}
                  </p>
                </div>
                <Button size="sm" variant="outline" className="text-xs border-purple-300 text-purple-700 hover:bg-purple-100"
                  onClick={() => navigate("/funds")}>
                  View Funds
                </Button>
              </CardContent>
            </Card>
          )}
        {/* ── Native E-Sign Activity Widget ──────────────────────────── */}
          {(esignActivityLoading || (esignActivity && esignActivity.length > 0)) && (
            <Card className="border shadow-sm">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-base flex items-center gap-1.5">
                      <PenLine className="w-4 h-4 text-violet-500" />
                      E-Sign Activity
                    </CardTitle>
                    <CardDescription className="text-xs mt-0.5">Recent native envelope events</CardDescription>
                  </div>
                  <Button variant="ghost" size="sm" className="text-xs h-7" onClick={() => navigate("/native-esign")}>
                    View All
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {esignActivityLoading ? (
                  <div className="px-4 py-3 space-y-2">
                    {[1, 2, 3].map(i => <Skeleton key={i} className="h-10 w-full rounded" />)}
                  </div>
                ) : !esignActivity || esignActivity.length === 0 ? (
                  <div className="px-4 py-6 text-center text-muted-foreground text-sm">No recent e-sign activity.</div>
                ) : (
                  <div className="divide-y">
                    {esignActivity.map((event) => (
                      <div
                        key={event.id}
                        className="flex items-start gap-3 px-4 py-3 hover:bg-muted/40 cursor-pointer transition-colors"
                        onClick={() => navigate(`/native-esign/${event.envelopeId}`)}
                      >
                        <div className="w-7 h-7 rounded-full bg-violet-100 flex items-center justify-center shrink-0 mt-0.5">
                          <PenLine className="w-3.5 h-3.5 text-violet-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{event.envelopeTitle}</p>
                          <p className="text-xs text-muted-foreground truncate">{event.description}</p>
                        </div>
                        <div className="text-xs text-muted-foreground shrink-0 pt-0.5">
                          {new Date(event.createdAt as string | number).toLocaleDateString()}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
