import { useState, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, CreditCard, ChevronDown, ChevronUp, AlertTriangle, CheckCircle2, RefreshCw, FileText, Download, TrendingUp, Flag, ExternalLink } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

// ─── Types ────────────────────────────────────────────────────────────────────
interface CreditBureauTabProps {
  dealId: number;
  borrowerName?: string;
  borrowerAddress?: string;
}

// ─── Score colour helpers ─────────────────────────────────────────────────────
function scoreColor(score: number | null | undefined): string {
  if (!score) return "text-muted-foreground";
  if (score >= 740) return "text-emerald-600";
  if (score >= 670) return "text-blue-600";
  if (score >= 580) return "text-amber-600";
  return "text-red-600";
}

function scoreLabel(score: number | null | undefined): string {
  if (!score) return "N/A";
  if (score >= 740) return "Excellent";
  if (score >= 670) return "Good";
  if (score >= 580) return "Fair";
  return "Poor";
}

function scoreBg(score: number | null | undefined): string {
  if (!score) return "bg-muted";
  if (score >= 740) return "bg-emerald-500/10 border-emerald-500/20";
  if (score >= 670) return "bg-blue-500/10 border-blue-500/20";
  if (score >= 580) return "bg-amber-500/10 border-amber-500/20";
  return "bg-red-500/10 border-red-500/20";
}

// ─── Score Gauge ──────────────────────────────────────────────────────────────
function ScoreGauge({ score, bureau }: { score: number | null | undefined; bureau: string }) {
  const pct = score ? Math.min(100, Math.max(0, ((score - 300) / (850 - 300)) * 100)) : 0;
  return (
    <div className={`flex flex-col items-center gap-1 rounded-xl border p-4 ${scoreBg(score)}`}>
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{bureau}</p>
      <p className={`text-3xl font-bold tabular-nums ${scoreColor(score)}`}>{score ?? "—"}</p>
      <p className={`text-xs font-medium ${scoreColor(score)}`}>{scoreLabel(score)}</p>
      <div className="w-full h-1.5 rounded-full bg-muted mt-1">
        <div
          className={`h-1.5 rounded-full transition-all ${score && score >= 740 ? "bg-emerald-500" : score && score >= 670 ? "bg-blue-500" : score && score >= 580 ? "bg-amber-500" : "bg-red-500"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-[10px] text-muted-foreground">300 – 850</p>
    </div>
  );
}

// ─── Score Trend Chart ────────────────────────────────────────────────────────
function ScoreTrendChart({ reports }: { reports: any[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<any>(null);

  // Only completed reports with a recommendedScore, oldest first
  const dataPoints = reports
    .filter((r) => r.status === "completed" && r.recommendedScore != null)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  useEffect(() => {
    if (!canvasRef.current || dataPoints.length < 2) return;

    // Lazy-load Chart.js from CDN if not already loaded
    const loadChart = async () => {
      if (!(window as any).Chart) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://cdn.jsdelivr.net/npm/chart.js@4/dist/chart.umd.min.js";
          script.onload = () => resolve();
          script.onerror = reject;
          document.head.appendChild(script);
        });
      }
      const Chart = (window as any).Chart;

      if (chartRef.current) {
        chartRef.current.destroy();
      }

      const labels = dataPoints.map((r) =>
        new Date(r.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })
      );
      const scores = dataPoints.map((r) => r.recommendedScore);

      chartRef.current = new Chart(canvasRef.current, {
        type: "line",
        data: {
          labels,
          datasets: [{
            label: "Recommended Score",
            data: scores,
            borderColor: "#0d9488",
            backgroundColor: "rgba(13,148,136,0.1)",
            borderWidth: 2,
            pointBackgroundColor: "#0d9488",
            pointRadius: 4,
            fill: true,
            tension: 0.3,
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx: any) => ` Score: ${ctx.parsed.y}`,
              },
            },
          },
          scales: {
            y: {
              min: 300,
              max: 850,
              ticks: { stepSize: 100, font: { size: 10 } },
              grid: { color: "rgba(0,0,0,0.05)" },
            },
            x: {
              ticks: { font: { size: 10 } },
              grid: { display: false },
            },
          },
        },
      });
    };

    loadChart().catch(console.error);

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [dataPoints.length]);

  if (dataPoints.length < 2) return null;

  const first = dataPoints[0].recommendedScore;
  const last = dataPoints[dataPoints.length - 1].recommendedScore;
  const delta = last - first;

  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-teal-600" />
          <p className="text-sm font-semibold">Score Trend</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">{dataPoints.length} pulls</span>
          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${delta > 0 ? "bg-emerald-500/10 text-emerald-700" : delta < 0 ? "bg-red-500/10 text-red-700" : "bg-muted text-muted-foreground"}`}>
            {delta > 0 ? `+${delta}` : delta < 0 ? `${delta}` : "No change"}
          </span>
        </div>
      </div>
      <div style={{ height: "140px" }}>
        <canvas ref={canvasRef} />
      </div>
    </div>
  );
}

// ─── Pull Dialog ──────────────────────────────────────────────────────────────
interface PullDialogProps {
  open: boolean;
  onClose: () => void;
  dealId: number;
  defaultBorrowerName: string;
  defaultAddress: string;
  onSuccess: () => void;
}

function PullDialog({ open, onClose, dealId, defaultBorrowerName, defaultAddress, onSuccess }: PullDialogProps) {
  const [borrowerName, setBorrowerName] = useState(defaultBorrowerName);
  const [ssn, setSsn] = useState("");
  const [dob, setDob] = useState("");
  const [address, setAddress] = useState(defaultAddress);
  const [provider, setProvider] = useState<"simulation" | "soft_pull_solutions" | "experian">("simulation");
  const [pullType, setPullType] = useState<"soft" | "hard">("soft");
  const [bureaus, setBureaus] = useState<("experian" | "equifax" | "transunion")[]>(["experian", "equifax", "transunion"]);
  // Hard-pull consent gate
  const [showConsentGate, setShowConsentGate] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);

  const pullMutation = trpc.creditBureau.pullReport.useMutation({
    onSuccess: () => {
      toast.success("Credit report pulled successfully");
      onSuccess();
      onClose();
    },
    onError: (err) => toast.error(err.message),
  });

  function toggleBureau(b: "experian" | "equifax" | "transunion") {
    setBureaus((prev) =>
      prev.includes(b) ? prev.filter((x) => x !== b) : [...prev, b]
    );
  }

  return (
    <>
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-primary" />
            Pull Credit Report
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1">
            <Label>Borrower Full Name <span className="text-red-500">*</span></Label>
            <Input value={borrowerName} onChange={(e) => setBorrowerName(e.target.value)} placeholder="John Smith" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>SSN (last 4 only stored)</Label>
              <Input value={ssn} onChange={(e) => setSsn(e.target.value)} placeholder="XXX-XX-1234" maxLength={11} />
            </div>
            <div className="space-y-1">
              <Label>Date of Birth</Label>
              <Input type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
            </div>
          </div>

          <div className="space-y-1">
            <Label>Current Address</Label>
            <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="123 Main St, City, ST 12345" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Bureau Provider</Label>
              <Select value={provider} onValueChange={(v) => setProvider(v as any)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="simulation">Simulation (Demo)</SelectItem>
                  <SelectItem value="soft_pull_solutions">Soft Pull Solutions</SelectItem>
                  <SelectItem value="experian">Experian Connect</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Pull Type</Label>
              <Select value={pullType} onValueChange={(v) => setPullType(v as any)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="soft">Soft Pull (no inquiry)</SelectItem>
                  <SelectItem value="hard">Hard Pull (inquiry)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Bureaus to Pull</Label>
            <div className="flex gap-4">
              {(["experian", "equifax", "transunion"] as const).map((b) => (
                <label key={b} className="flex items-center gap-2 cursor-pointer select-none">
                  <Checkbox checked={bureaus.includes(b)} onCheckedChange={() => toggleBureau(b)} />
                  <span className="text-sm capitalize">{b}</span>
                </label>
              ))}
            </div>
          </div>

          {provider === "soft_pull_solutions" && (
            <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
              <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-amber-700 dark:text-amber-300">
                Requires a configured Soft Pull Solutions API key. Go to <strong>Admin → Integrations</strong> to add it.
              </p>
            </div>
          )}

          {provider === "experian" && (
            <div className="flex items-start gap-2 bg-blue-500/10 border border-blue-500/20 rounded-lg px-3 py-2">
              <AlertTriangle className="w-4 h-4 text-blue-500 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-blue-700 dark:text-blue-300">
                Requires Experian Client ID, Client Secret, and Subscriber Code. Go to <strong>Admin → Integrations → Experian Credit API</strong> to configure.
              </p>
            </div>
          )}

          {pullType === "hard" && (
            <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
              <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-red-700 dark:text-red-300">
                <strong>Hard pull</strong> will appear as an inquiry on the borrower's credit report and may temporarily lower their score. You will be asked to confirm written borrower consent before proceeding.
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pullMutation.isPending}>Cancel</Button>
          <Button
            onClick={() => {
              if (pullType === "hard") {
                setConsentChecked(false);
                setShowConsentGate(true);
              } else {
                pullMutation.mutate({
                  dealId,
                  borrowerName,
                  borrowerSsn: ssn || undefined,
                  borrowerDob: dob || undefined,
                  borrowerAddress: address || undefined,
                  bureauProvider: provider,
                  pullType,
                  bureaus,
                  hardPullConsentConfirmed: false,
                });
              }
            }}
            disabled={pullMutation.isPending || !borrowerName || bureaus.length === 0}
          >
            {pullMutation.isPending ? (
              <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Pulling…</>
            ) : (
              <><CreditCard className="w-4 h-4 mr-2" />Pull Report</>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {/* ── Hard-Pull Consent Gate Modal ──────────────────────────────────────────────────── */}
    <Dialog open={showConsentGate} onOpenChange={(v) => !v && setShowConsentGate(false)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-red-600">
            <AlertTriangle className="w-5 h-5" />
            Hard Pull Consent Required
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <p className="text-sm text-muted-foreground">
            A <strong>hard credit pull</strong> will be submitted to the credit bureaus and will appear as an inquiry on <strong>{borrowerName}'s</strong> credit report, potentially lowering their score temporarily.
          </p>
          <div className="rounded-lg border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-900 p-4 space-y-3">
            <p className="text-sm font-semibold text-red-700 dark:text-red-400">Before proceeding, confirm:</p>
            <label className="flex items-start gap-3 cursor-pointer">
              <Checkbox
                checked={consentChecked}
                onCheckedChange={(v) => setConsentChecked(v === true)}
                className="mt-0.5 border-red-400"
              />
              <span className="text-sm text-red-700 dark:text-red-300">
                I confirm that <strong>{borrowerName}</strong> has provided written consent for a hard credit inquiry in compliance with the Fair Credit Reporting Act (FCRA) and applicable state laws. A record of this consent is on file.
              </span>
            </label>
          </div>
          <p className="text-xs text-muted-foreground">
            The timestamp and your IP address will be recorded in the audit trail for compliance purposes.
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setShowConsentGate(false)} disabled={pullMutation.isPending}>Cancel</Button>
          <Button
            variant="destructive"
            disabled={!consentChecked || pullMutation.isPending}
            onClick={() => {
              setShowConsentGate(false);
              pullMutation.mutate({
                dealId,
                borrowerName,
                borrowerSsn: ssn || undefined,
                borrowerDob: dob || undefined,
                borrowerAddress: address || undefined,
                bureauProvider: provider,
                pullType: "hard",
                bureaus,
                hardPullConsentConfirmed: true,
              });
            }}
          >
            {pullMutation.isPending ? (
              <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Submitting…</>
            ) : (
              <><CreditCard className="w-4 h-4 mr-2" />Confirm & Submit Hard Pull</>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}
// ─── Report Row ────────────────────────────────────────────────────────────────
function ReportRow({ report }: { report: any }) {
  const [expanded, setExpanded] = useState(false);
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [disputeTradeline, setDisputeTradeline] = useState<any>(null);
  const [disputeReason, setDisputeReason] = useState("");
  const [disputeLetterUrl, setDisputeLetterUrl] = useState<string | null>(null);

  const tradelines: any[] = (report.reportJson as any)?.tradelines ?? [];
  const inquiries: any[] = (report.reportJson as any)?.inquiries ?? [];
  const isSimulation = (report.reportJson as any)?.simulation === true;

  const flagMutation = trpc.creditBureau.flagTradeline.useMutation({
    onSuccess: (res) => {
      setDisputeLetterUrl(res.disputeLetterUrl ?? null);
      toast.success("Tradeline flagged — dispute note added to deal activity");
    },
    onError: (err) => toast.error(err.message),
  });

  const pdfMutation = trpc.creditBureau.generatePdf.useMutation({
    onSuccess: ({ url }) => {
      window.open(url, "_blank");
      toast.success("PDF generated — opening in new tab");
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <div className="border rounded-xl overflow-hidden">
      {/* Summary row */}
      <button
        className="w-full flex items-center gap-4 px-4 py-3 hover:bg-muted/40 transition-colors text-left"
        onClick={() => setExpanded((v) => !v)}
      >
        <div className="flex-shrink-0">
          {report.status === "completed" ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
          ) : report.status === "pending" ? (
            <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-red-500" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">{report.borrowerName}</p>
          <p className="text-xs text-muted-foreground">
            {new Date(report.createdAt).toLocaleString()} · {report.bureauProvider.replace(/_/g, " ")} · {report.pullType} pull
            {isSimulation && <span className="ml-1 text-amber-600">(simulation)</span>}
          </p>
        </div>

        {report.status === "completed" && (
          <div className="flex gap-3 text-right flex-shrink-0">
            {report.recommendedScore && (
              <div>
                <p className={`text-lg font-bold tabular-nums ${scoreColor(report.recommendedScore)}`}>{report.recommendedScore}</p>
                <p className="text-[10px] text-muted-foreground">Recommended</p>
              </div>
            )}
          </div>
        )}

        {report.status === "error" && (
          <p className="text-xs text-red-500 max-w-48 truncate">{report.errorMessage}</p>
        )}

        {expanded ? <ChevronUp className="w-4 h-4 text-muted-foreground flex-shrink-0" /> : <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />}
      </button>

      {/* Expanded detail */}
      {expanded && report.status === "completed" && (
        <div className="border-t px-4 py-4 space-y-5 bg-muted/20">
          {/* Hard-pull consent audit record */}
          {report.pullType === "hard" && report.hardPullConsentAt && (
            <div className="flex items-start gap-2 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-3 py-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
              <div className="text-xs text-emerald-700 dark:text-emerald-300">
                <strong>Borrower consent recorded</strong> — underwriter confirmed written consent on{" "}
                {new Date(report.hardPullConsentAt).toLocaleString()}
                {report.hardPullConsentIp && (
                  <span className="text-emerald-600/70"> from {report.hardPullConsentIp}</span>
                )}
              </div>
            </div>
          )}
          {/* Download button */}
          <div className="flex justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                pdfMutation.mutate({ reportId: report.id });
              }}
              disabled={pdfMutation.isPending}
            >
              {pdfMutation.isPending ? (
                <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" />Generating PDF…</>
              ) : (
                <><Download className="w-4 h-4 mr-1.5" />Download Report (PDF)</>
              )}
            </Button>
          </div>

          {/* Score gauges */}
          <div className="grid grid-cols-3 gap-3">
            <ScoreGauge score={report.experianScore} bureau="Experian" />
            <ScoreGauge score={report.equifaxScore} bureau="Equifax" />
            <ScoreGauge score={report.transunionScore} bureau="TransUnion" />
          </div>

          {/* Summary stats */}
          <div className="grid grid-cols-4 gap-3">
            {[
              { label: "Total Accounts", value: report.totalAccounts },
              { label: "Open Accounts", value: report.openAccounts },
              { label: "Derogatory", value: report.derogAccounts, warn: report.derogAccounts > 0 },
              { label: "Public Records", value: report.publicRecords, warn: report.publicRecords > 0 },
              { label: "Inquiries", value: report.inquiries },
              { label: "Total Debt", value: report.totalDebt ? `$${(report.totalDebt / 100).toLocaleString()}` : "—" },
              { label: "Monthly Obligations", value: report.monthlyObligations ? `$${(report.monthlyObligations / 100).toLocaleString()}` : "—" },
            ].map((s) => (
              <div key={s.label} className="bg-background rounded-lg border px-3 py-2">
                <p className="text-xs text-muted-foreground">{s.label}</p>
                <p className={`text-base font-semibold ${s.warn ? "text-red-600" : ""}`}>{s.value ?? "—"}</p>
              </div>
            ))}
          </div>

          {/* Tradelines */}
          {tradelines.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Tradelines ({tradelines.length})</p>
              <div className="rounded-lg border overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">Creditor</th>
                      <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">Type</th>
                      <th className="text-right px-3 py-2 text-xs font-medium text-muted-foreground">Balance</th>
                      <th className="text-right px-3 py-2 text-xs font-medium text-muted-foreground">Limit</th>
                      <th className="text-center px-3 py-2 text-xs font-medium text-muted-foreground">Status</th>
                      <th className="text-right px-3 py-2 text-xs font-medium text-muted-foreground">Opened</th>
                      <th className="px-3 py-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {tradelines.map((t: any, i: number) => (
                      <tr key={i} className="border-t hover:bg-muted/30">
                        <td className="px-3 py-2 font-medium">{t.creditor}</td>
                        <td className="px-3 py-2 text-muted-foreground">{t.type}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{t.balance ? `$${t.balance.toLocaleString()}` : "—"}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{t.limit ? `$${t.limit.toLocaleString()}` : "—"}</td>
                        <td className="px-3 py-2 text-center">
                          <Badge variant={t.status === "Current" ? "default" : "destructive"} className="text-[10px]">
                            {t.status}
                          </Badge>
                        </td>
                        <td className="px-3 py-2 text-right text-muted-foreground">{t.opened}</td>
                        <td className="px-3 py-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 px-2 text-xs text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                            onClick={(e) => { e.stopPropagation(); setDisputeTradeline(t); setDisputeReason(""); setDisputeLetterUrl(null); setDisputeOpen(true); }}
                          >
                            <Flag className="w-3 h-3 mr-1" /> Dispute
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Inquiries */}
          {inquiries.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Recent Inquiries ({inquiries.length})</p>
              <div className="flex flex-wrap gap-2">
                {inquiries.map((q: any, i: number) => (
                  <div key={i} className="flex items-center gap-1.5 bg-muted rounded-lg px-3 py-1.5 text-xs">
                    <span className="font-medium">{q.creditor}</span>
                    <span className="text-muted-foreground">·</span>
                    <span className="text-muted-foreground">{q.date}</span>
                    <Badge variant="outline" className="text-[10px] ml-1">{q.type}</Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      {/* Tradeline Dispute Dialog */}
      <Dialog open={disputeOpen} onOpenChange={(o) => { setDisputeOpen(o); if (!o) setDisputeLetterUrl(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Flag className="w-5 h-5 text-amber-500" /> Flag Tradeline for Dispute
            </DialogTitle>
          </DialogHeader>
          {disputeLetterUrl ? (
            <div className="py-4 text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
              <p className="font-semibold">Dispute Flagged Successfully</p>
              <p className="text-sm text-muted-foreground">A dispute note has been added to the deal activity log.</p>
              <Button variant="outline" className="gap-2" onClick={() => window.open(disputeLetterUrl!, "_blank")}>
                <ExternalLink className="w-4 h-4" /> Download Dispute Letter PDF
              </Button>
              <div><Button onClick={() => setDisputeOpen(false)}>Close</Button></div>
            </div>
          ) : (
            <>
              {disputeTradeline && (
                <div className="bg-muted rounded-lg px-3 py-2 text-sm space-y-1">
                  <p className="font-medium">{disputeTradeline.creditor}</p>
                  <p className="text-muted-foreground text-xs">{disputeTradeline.type} · Balance: {disputeTradeline.balance ? `$${disputeTradeline.balance.toLocaleString()}` : "—"} · Status: {disputeTradeline.status}</p>
                </div>
              )}
              <div className="space-y-1">
                <Label className="text-sm font-medium">Dispute Reason <span className="text-red-500">*</span></Label>
                <Textarea
                  value={disputeReason}
                  onChange={(e) => setDisputeReason(e.target.value)}
                  placeholder="Describe the inaccuracy or reason for dispute (e.g., account not recognized, balance incorrect, account closed but showing open)..."
                  rows={4}
                />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDisputeOpen(false)}>Cancel</Button>
                <Button
                  disabled={!disputeReason.trim() || flagMutation.isPending}
                  onClick={() => flagMutation.mutate({
                    reportId: report.id,
                    dealId: report.dealId,
                    tradelineIndex: tradelines.indexOf(disputeTradeline),
                    tradelineCreditor: disputeTradeline?.creditor ?? "",
                    disputeReason,
                  })}
                >
                  {flagMutation.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Flagging...</> : "Flag & Generate Letter"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Main Tab Component ───────────────────────────────────────────────────────
export function CreditBureauTab({ dealId, borrowerName = "", borrowerAddress = "" }: CreditBureauTabProps) {
  const [pullOpen, setPullOpen] = useState(false);

  const { data: reports = [], isLoading, refetch } = trpc.creditBureau.listReports.useQuery(
    { dealId },
    { enabled: !!dealId }
  );

  const latestCompleted = reports.find((r: any) => r.status === "completed");

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold">Credit Bureau Reports</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Pull soft or hard credit reports from Experian, Equifax, and TransUnion.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isLoading}>
            <RefreshCw className={`w-4 h-4 mr-1.5 ${isLoading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button size="sm" onClick={() => setPullOpen(true)}>
            <CreditCard className="w-4 h-4 mr-1.5" />
            Pull Report
          </Button>
        </div>
      </div>

      {/* Latest score summary */}
      {latestCompleted && (
        <div className="rounded-xl border bg-gradient-to-br from-primary/5 to-primary/10 p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-semibold">Latest Credit Scores</p>
            <p className="text-xs text-muted-foreground">{new Date(latestCompleted.createdAt).toLocaleDateString()}</p>
          </div>
          <div className="grid grid-cols-4 gap-3">
            <ScoreGauge score={latestCompleted.experianScore} bureau="Experian" />
            <ScoreGauge score={latestCompleted.equifaxScore} bureau="Equifax" />
            <ScoreGauge score={latestCompleted.transunionScore} bureau="TransUnion" />
            <div className={`flex flex-col items-center gap-1 rounded-xl border p-4 ${scoreBg(latestCompleted.recommendedScore)}`}>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Recommended</p>
              <p className={`text-3xl font-bold tabular-nums ${scoreColor(latestCompleted.recommendedScore)}`}>
                {latestCompleted.recommendedScore ?? "—"}
              </p>
              <p className={`text-xs font-medium ${scoreColor(latestCompleted.recommendedScore)}`}>
                {scoreLabel(latestCompleted.recommendedScore)}
              </p>
              <div className="w-full h-1.5 rounded-full bg-muted mt-1">
                <div
                  className={`h-1.5 rounded-full ${latestCompleted.recommendedScore && latestCompleted.recommendedScore >= 740 ? "bg-emerald-500" : latestCompleted.recommendedScore && latestCompleted.recommendedScore >= 670 ? "bg-blue-500" : latestCompleted.recommendedScore && latestCompleted.recommendedScore >= 580 ? "bg-amber-500" : "bg-red-500"}`}
                  style={{ width: `${latestCompleted.recommendedScore ? Math.min(100, ((latestCompleted.recommendedScore - 300) / 550) * 100) : 0}%` }}
                />
              </div>
              <p className="text-[10px] text-muted-foreground">Composite</p>
            </div>
          </div>
        </div>
      )}

      {/* Score trend chart — only shown when 2+ completed pulls exist */}
      <ScoreTrendChart reports={reports} />

      {/* Report history */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : reports.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center border rounded-xl bg-muted/20">
          <FileText className="w-10 h-10 text-muted-foreground mb-3" />
          <p className="text-sm font-medium">No credit reports yet</p>
          <p className="text-xs text-muted-foreground mt-1 max-w-xs">
            Pull a credit report to assess this borrower's creditworthiness before underwriting.
          </p>
          <Button size="sm" className="mt-4" onClick={() => setPullOpen(true)}>
            <CreditCard className="w-4 h-4 mr-1.5" />
            Pull First Report
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Report History ({reports.length})
          </p>
          {reports.map((r: any) => (
            <ReportRow key={r.id} report={r} />
          ))}
        </div>
      )}

      {/* Pull dialog */}
      <PullDialog
        open={pullOpen}
        onClose={() => setPullOpen(false)}
        dealId={dealId}
        defaultBorrowerName={borrowerName}
        defaultAddress={borrowerAddress}
        onSuccess={refetch}
      />
    </div>
  );
}
