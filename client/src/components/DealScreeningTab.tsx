/**
 * DealScreeningTab — CRE Underwriting Copilot
 * Shows extracted financials, AI credit memo, risk flags, and Re-screen button.
 */
import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Brain, RefreshCw, Loader2, AlertTriangle, AlertCircle,
  Info, CheckCircle2, TrendingUp, DollarSign, Percent,
  BarChart3, Building2, Users, Clock, FileText,
} from "lucide-react";
import { Streamdown } from "streamdown";

// ─── Types ────────────────────────────────────────────────────────────────────

interface ExtractedData {
  noi?: number | null;
  capRate?: number | null;
  dscr?: number | null;
  occupancyRate?: number | null;
  grossRentalIncome?: number | null;
  operatingExpenses?: number | null;
  propertyValue?: number | null;
  loanAmount?: number | null;
  ltv?: number | null;
  debtService?: number | null;
  rentRollSummary?: string | null;
  borrowerTrackRecord?: string | null;
  propertyType?: string | null;
  propertyAddress?: string | null;
  numberOfUnits?: number | null;
  marketCapRate?: number | null;
  vacancyRate?: number | null;
  expenseRatio?: number | null;
}

interface RiskFlag {
  severity: "critical" | "high" | "medium" | "low";
  category: string;
  description: string;
  recommendation?: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmt(val: number | null | undefined, prefix = "", suffix = "", decimals = 2): string {
  if (val === null || val === undefined) return "—";
  return `${prefix}${val.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${suffix}`;
}

function fmtPct(val: number | null | undefined): string {
  if (val === null || val === undefined) return "—";
  // val might be 0-1 or 0-100 depending on LLM output
  const pct = val <= 1 ? val * 100 : val;
  return `${pct.toFixed(1)}%`;
}

function fmtMoney(val: number | null | undefined): string {
  if (val === null || val === undefined) return "—";
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `$${(val / 1_000).toFixed(0)}K`;
  return `$${val.toLocaleString()}`;
}

const SEVERITY_CONFIG: Record<string, { color: string; icon: React.ReactNode; label: string }> = {
  critical: {
    color: "bg-red-50 border-red-200 text-red-800",
    icon: <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />,
    label: "Critical",
  },
  high: {
    color: "bg-orange-50 border-orange-200 text-orange-800",
    icon: <AlertTriangle className="w-4 h-4 text-orange-500 flex-shrink-0" />,
    label: "High",
  },
  medium: {
    color: "bg-yellow-50 border-yellow-200 text-yellow-800",
    icon: <AlertTriangle className="w-4 h-4 text-yellow-500 flex-shrink-0" />,
    label: "Medium",
  },
  low: {
    color: "bg-blue-50 border-blue-200 text-blue-800",
    icon: <Info className="w-4 h-4 text-blue-500 flex-shrink-0" />,
    label: "Low",
  },
};

function DscrBadge({ dscr }: { dscr: number | null | undefined }) {
  if (!dscr) return <span className="text-muted-foreground">—</span>;
  const color =
    dscr < 1.0 ? "bg-red-100 text-red-700" :
    dscr < 1.2 ? "bg-orange-100 text-orange-700" :
    dscr < 1.5 ? "bg-yellow-100 text-yellow-700" :
    "bg-green-100 text-green-700";
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-sm font-semibold ${color}`}>
      {dscr.toFixed(2)}x
    </span>
  );
}

function LtvBadge({ ltv }: { ltv: number | null | undefined }) {
  if (!ltv) return <span className="text-muted-foreground">—</span>;
  const pct = ltv <= 1 ? ltv * 100 : ltv;
  const color =
    pct > 80 ? "bg-red-100 text-red-700" :
    pct > 75 ? "bg-orange-100 text-orange-700" :
    pct > 65 ? "bg-yellow-100 text-yellow-700" :
    "bg-green-100 text-green-700";
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-sm font-semibold ${color}`}>
      {pct.toFixed(1)}%
    </span>
  );
}

// ─── Confidence Progress Ring ─────────────────────────────────────────────────
function ConfidenceRing({ score }: { score: number | null | undefined }) {
  if (score === null || score === undefined) return null;
  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const filled = (score / 100) * circumference;
  const color =
    score >= 80 ? "#16a34a" :
    score >= 60 ? "#ca8a04" :
    score >= 40 ? "#ea580c" :
    "#dc2626";
  const label =
    score >= 80 ? "High confidence" :
    score >= 60 ? "Moderate confidence" :
    score >= 40 ? "Low confidence" :
    "Very low — verify manually";
  return (
    <div className="flex items-center gap-2" title={`Extraction confidence: ${score}% — ${label}`}>
      <svg width="52" height="52" viewBox="0 0 52 52" className="-rotate-90">
        <circle cx="26" cy="26" r={radius} fill="none" stroke="#e5e7eb" strokeWidth="5" />
        <circle
          cx="26" cy="26" r={radius}
          fill="none"
          stroke={color}
          strokeWidth="5"
          strokeDasharray={`${filled} ${circumference - filled}`}
          strokeLinecap="round"
        />
      </svg>
      <div className="flex flex-col">
        <span className="text-sm font-bold leading-none" style={{ color }}>{score}%</span>
        <span className="text-[10px] text-muted-foreground leading-tight mt-0.5">Confidence</span>
      </div>
    </div>
  );
}

// ─── Document Viewer ─────────────────────────────────────────────────────────
interface DocItem {
  id: number;
  fileName: string | null;
  fileUrl: string | null;
  mimeType: string | null;
  documentType: string;
}

function DocViewer({ documents }: { documents: DocItem[] }) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const viewable = documents.filter((d) => d.fileUrl);
  if (viewable.length === 0) return null;
  const doc = viewable[selectedIdx] ?? viewable[0];
  const isPdf = doc.mimeType === "application/pdf" || doc.fileUrl?.toLowerCase().endsWith(".pdf");
  const isImage = doc.mimeType?.startsWith("image/") || /\.(png|jpe?g|gif|webp|svg)$/i.test(doc.fileUrl ?? "");

  return (
    <div className="flex flex-col gap-2">
      {/* File switcher */}
      {viewable.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {viewable.map((d, i) => (
            <button
              key={d.id}
              onClick={() => setSelectedIdx(i)}
              className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                i === selectedIdx
                  ? "bg-violet-600 text-white border-violet-600"
                  : "bg-background border-border text-muted-foreground hover:border-violet-400"
              }`}
            >
              <FileText className="w-3 h-3 inline mr-1" />
              {d.fileName ?? d.documentType}
            </button>
          ))}
        </div>
      )}
      {/* Viewer */}
      <div className="rounded-lg border bg-muted/20 overflow-hidden" style={{ minHeight: 480 }}>
        {isPdf ? (
          <iframe
            key={doc.fileUrl}
            src={doc.fileUrl!}
            title={doc.fileName ?? "Document"}
            className="w-full"
            style={{ height: 520, border: "none" }}
          />
        ) : isImage ? (
          <div className="flex items-center justify-center p-4">
            <img
              key={doc.fileUrl}
              src={doc.fileUrl!}
              alt={doc.fileName ?? "Document"}
              className="max-w-full max-h-[500px] object-contain rounded"
            />
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <FileText className="w-10 h-10 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Preview not available for this file type.</p>
            <a
              href={doc.fileUrl!}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-violet-600 hover:underline"
            >
              Open in new tab
            </a>
          </div>
        )}
      </div>
      {/* File name + open link */}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{doc.fileName ?? doc.documentType}</span>
        <a href={doc.fileUrl!} target="_blank" rel="noopener noreferrer" className="text-violet-600 hover:underline">
          Open in new tab ↗
        </a>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function DealScreeningTab({ dealId, documents = [] }: { dealId: number; documents?: DocItem[] }) {
  const utils = trpc.useUtils();
  const [showFullMemo, setShowFullMemo] = useState(false);
  const [showDocViewer, setShowDocViewer] = useState(false);

  const { data: screening, isLoading: screeningLoading } = trpc.screening.getScreening.useQuery(
    { dealId },
    { enabled: !!dealId }
  );

  const { data: history = [] } = trpc.screening.getScreeningHistory.useQuery(
    { dealId },
    { enabled: !!dealId }
  );

  const screenMutation = trpc.screening.screenDeal.useMutation({
    onSuccess: () => {
      toast.success("AI screening complete", {
        description: "Financials extracted and credit memo generated.",
      });
      utils.screening.getScreening.invalidate({ dealId });
      utils.screening.getScreeningHistory.invalidate({ dealId });
    },
    onError: (e) => toast.error(`Screening failed: ${e.message}`),
  });

  const extractedData = screening?.extractedData as ExtractedData | null | undefined;
  const riskFlags = (screening?.riskFlags ?? []) as RiskFlag[];
  const criticalCount = riskFlags.filter((f) => f.severity === "critical").length;
  const highCount = riskFlags.filter((f) => f.severity === "high").length;

  // ── Empty State ──────────────────────────────────────────────────────────────
  if (screeningLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-violet-500 mr-2" />
        <span className="text-muted-foreground">Loading screening data…</span>
      </div>
    );
  }

  if (!screening) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <div className="w-16 h-16 rounded-full bg-violet-50 flex items-center justify-center">
          <Brain className="w-8 h-8 text-violet-400" />
        </div>
        <div className="text-center">
          <h3 className="text-lg font-semibold mb-1">No AI Screening Yet</h3>
          <p className="text-sm text-muted-foreground max-w-md">
            Run the AI Underwriting Copilot to automatically extract NOI, DSCR, LTV, cap rate,
            and rent roll data from uploaded documents, and generate a preliminary credit memo.
          </p>
        </div>
        <Button
          onClick={() => screenMutation.mutate({ dealId })}
          disabled={screenMutation.isPending}
          className="bg-violet-600 hover:bg-violet-700 text-white"
        >
          {screenMutation.isPending ? (
            <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Analysing Documents…</>
          ) : (
            <><Brain className="w-4 h-4 mr-2" /> Run AI Screening</>
          )}
        </Button>
      </div>
    );
  }

  // ── Processing State ─────────────────────────────────────────────────────────
  if (screening.status === "processing") {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-violet-500" />
        <p className="text-muted-foreground">AI is analysing documents and extracting financial data…</p>
        <p className="text-xs text-muted-foreground">This typically takes 15–30 seconds.</p>
      </div>
    );
  }

  // ── Failed State ─────────────────────────────────────────────────────────────
  if (screening.status === "failed") {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <AlertCircle className="w-10 h-10 text-red-400" />
        <div className="text-center">
          <h3 className="font-semibold text-red-700">Screening Failed</h3>
          <p className="text-sm text-muted-foreground mt-1">{screening.errorMessage ?? "Unknown error"}</p>
        </div>
        <Button
          variant="outline"
          onClick={() => screenMutation.mutate({ dealId })}
          disabled={screenMutation.isPending}
        >
          {screenMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <RefreshCw className="w-4 h-4 mr-2" />}
          Retry Screening
        </Button>
      </div>
    );
  }

  // ── Completed State ──────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-violet-100 flex items-center justify-center">
            <Brain className="w-5 h-5 text-violet-600" />
          </div>
          <div>
            <h2 className="font-semibold text-base">AI Underwriting Copilot</h2>
            <p className="text-xs text-muted-foreground">
              {screening.documentsAnalysed ?? 0} document{(screening.documentsAnalysed ?? 0) !== 1 ? "s" : ""} analysed
              {screening.processingTimeMs ? ` · ${(screening.processingTimeMs / 1000).toFixed(1)}s` : ""}
              {" · "}
              {screening.createdAt
                ? new Date(screening.createdAt).toLocaleString()
                : ""}
            </p>
          </div>
          {criticalCount > 0 && (
            <Badge variant="destructive" className="text-xs">
              {criticalCount} Critical Risk{criticalCount !== 1 ? "s" : ""}
            </Badge>
          )}
          {criticalCount === 0 && highCount > 0 && (
            <Badge className="bg-orange-100 text-orange-700 border-orange-200 text-xs">
              {highCount} High Risk{highCount !== 1 ? "s" : ""}
            </Badge>
          )}
          {criticalCount === 0 && highCount === 0 && riskFlags.length > 0 && (
            <Badge className="bg-green-100 text-green-700 border-green-200 text-xs">
              <CheckCircle2 className="w-3 h-3 mr-1" /> No Critical Risks
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-3">
          <ConfidenceRing score={(screening as any).confidenceScore} />
          <Button
            variant="outline"
            size="sm"
            onClick={() => screenMutation.mutate({ dealId })}
            disabled={screenMutation.isPending}
          >
            {screenMutation.isPending ? (
              <><Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> Re-screening…</>
            ) : (
              <><RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Re-screen</>
            )}
          </Button>
        </div>
      </div>

      {/* Document Viewer Toggle */}
      {documents.filter((d) => d.fileUrl).length > 0 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            {documents.filter((d) => d.fileUrl).length} document{documents.filter((d) => d.fileUrl).length !== 1 ? "s" : ""} available for review
          </p>
          <Button
            variant="outline"
            size="sm"
            className="text-xs"
            onClick={() => setShowDocViewer((v) => !v)}
          >
            <FileText className="w-3.5 h-3.5 mr-1.5" />
            {showDocViewer ? "Hide Document Viewer" : "Show Document Viewer"}
          </Button>
        </div>
      )}

      {/* Side-by-side layout when doc viewer is open */}
      {showDocViewer && documents.filter((d) => d.fileUrl).length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 border rounded-xl p-4 bg-muted/10">
          <div>
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Source Documents</h3>
            <DocViewer documents={documents} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">AI Extraction Preview</h3>
            {extractedData ? (
              <div className="space-y-2">
                {[
                  { label: "DSCR", value: extractedData.dscr ? `${extractedData.dscr.toFixed(2)}x` : "—" },
                  { label: "LTV", value: extractedData.ltv ? `${(extractedData.ltv <= 1 ? extractedData.ltv * 100 : extractedData.ltv).toFixed(1)}%` : "—" },
                  { label: "NOI", value: fmtMoney(extractedData.noi) },
                  { label: "Cap Rate", value: fmtPct(extractedData.capRate) },
                  { label: "Occupancy", value: fmtPct(extractedData.occupancyRate) },
                  { label: "Gross Rental Income", value: fmtMoney(extractedData.grossRentalIncome) },
                  { label: "Operating Expenses", value: fmtMoney(extractedData.operatingExpenses) },
                  { label: "Property Value", value: fmtMoney(extractedData.propertyValue) },
                ].map(({ label, value }) => (
                  <div key={label} className="flex justify-between text-sm py-1.5 border-b border-border/40 last:border-0">
                    <span className="text-muted-foreground">{label}</span>
                    <span className="font-medium">{value}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Run AI screening to see extracted data here.</p>
            )}
          </div>
        </div>
      )}

      {/* Field Confidence Drill-Down Callout — shown when overall confidence < 70 */}
      {(screening as any)?.confidenceScore !== null &&
       (screening as any)?.confidenceScore !== undefined &&
       (screening as any)?.confidenceScore < 70 &&
       (screening as any)?.fieldConfidenceScores && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800 p-4">
          <div className="flex items-start gap-2 mb-3">
            <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                Low Extraction Confidence — Manual Verification Required
              </p>
              <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
                The following fields have low confidence scores. Upload the missing source documents and re-screen to improve accuracy.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {Object.entries((screening as any).fieldConfidenceScores as Record<string, number | null>)
              .filter(([, v]) => v !== null && (v as number) < 70)
              .sort(([, a], [, b]) => ((a as number) ?? 100) - ((b as number) ?? 100))
              .map(([field, score]) => {
                const FIELD_LABELS: Record<string, string> = {
                  noi: "NOI", capRate: "Cap Rate", dscr: "DSCR",
                  occupancyRate: "Occupancy Rate", grossRentalIncome: "Gross Rental Income",
                  operatingExpenses: "Operating Expenses", propertyValue: "Property Value",
                  loanAmount: "Loan Amount", ltv: "LTV", debtService: "Debt Service",
                  rentRollSummary: "Rent Roll Summary", borrowerTrackRecord: "Borrower Track Record",
                };
                const s = (score as number) ?? 0;
                const cls = s < 40
                  ? "bg-red-100 text-red-700 border-red-200"
                  : "bg-amber-100 text-amber-700 border-amber-200";
                return (
                  <div key={field} className={`rounded-md border px-3 py-2 text-xs flex justify-between items-center ${cls}`}>
                    <span className="font-medium">{FIELD_LABELS[field] ?? field}</span>
                    <span className="font-bold">{s}%</span>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Extracted Financials Grid */}
      {extractedData && (
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
            Extracted Financials
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {/* DSCR */}
            <Card className="border-0 bg-muted/40">
              <CardContent className="pt-4 pb-3 px-4">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
                  <TrendingUp className="w-3.5 h-3.5" /> DSCR
                </div>
                <DscrBadge dscr={extractedData.dscr} />
                <p className="text-xs text-muted-foreground mt-1">Debt Service Coverage</p>
              </CardContent>
            </Card>

            {/* LTV */}
            <Card className="border-0 bg-muted/40">
              <CardContent className="pt-4 pb-3 px-4">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
                  <Percent className="w-3.5 h-3.5" /> LTV
                </div>
                <LtvBadge ltv={extractedData.ltv} />
                <p className="text-xs text-muted-foreground mt-1">Loan-to-Value</p>
              </CardContent>
            </Card>

            {/* NOI */}
            <Card className="border-0 bg-muted/40">
              <CardContent className="pt-4 pb-3 px-4">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
                  <DollarSign className="w-3.5 h-3.5" /> NOI
                </div>
                <p className="text-lg font-bold">{fmtMoney(extractedData.noi)}</p>
                <p className="text-xs text-muted-foreground mt-0.5">Net Operating Income</p>
              </CardContent>
            </Card>

            {/* Cap Rate */}
            <Card className="border-0 bg-muted/40">
              <CardContent className="pt-4 pb-3 px-4">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
                  <BarChart3 className="w-3.5 h-3.5" /> Cap Rate
                </div>
                <p className="text-lg font-bold">{fmtPct(extractedData.capRate)}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Market: {fmtPct(extractedData.marketCapRate)}
                </p>
              </CardContent>
            </Card>

            {/* Occupancy */}
            <Card className="border-0 bg-muted/40">
              <CardContent className="pt-4 pb-3 px-4">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
                  <Building2 className="w-3.5 h-3.5" /> Occupancy
                </div>
                <p className="text-lg font-bold">{fmtPct(extractedData.occupancyRate)}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Vacancy: {fmtPct(extractedData.vacancyRate)}
                </p>
              </CardContent>
            </Card>

            {/* Gross Rental Income */}
            <Card className="border-0 bg-muted/40">
              <CardContent className="pt-4 pb-3 px-4">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
                  <DollarSign className="w-3.5 h-3.5" /> Gross Income
                </div>
                <p className="text-lg font-bold">{fmtMoney(extractedData.grossRentalIncome)}</p>
                <p className="text-xs text-muted-foreground mt-0.5">Annual gross rental</p>
              </CardContent>
            </Card>

            {/* Operating Expenses */}
            <Card className="border-0 bg-muted/40">
              <CardContent className="pt-4 pb-3 px-4">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
                  <DollarSign className="w-3.5 h-3.5" /> Op. Expenses
                </div>
                <p className="text-lg font-bold">{fmtMoney(extractedData.operatingExpenses)}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Ratio: {fmtPct(extractedData.expenseRatio)}
                </p>
              </CardContent>
            </Card>

            {/* Units */}
            <Card className="border-0 bg-muted/40">
              <CardContent className="pt-4 pb-3 px-4">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
                  <Users className="w-3.5 h-3.5" /> Units
                </div>
                <p className="text-lg font-bold">
                  {extractedData.numberOfUnits != null ? extractedData.numberOfUnits : "—"}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {extractedData.propertyType ?? "—"}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Rent Roll & Borrower Track Record */}
          {(extractedData.rentRollSummary || extractedData.borrowerTrackRecord) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              {extractedData.rentRollSummary && (
                <Card className="border-0 bg-muted/40">
                  <CardHeader className="pb-2 pt-4 px-4">
                    <CardTitle className="text-sm flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-muted-foreground" /> Rent Roll Summary
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="px-4 pb-4">
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {extractedData.rentRollSummary}
                    </p>
                  </CardContent>
                </Card>
              )}
              {extractedData.borrowerTrackRecord && (
                <Card className="border-0 bg-muted/40">
                  <CardHeader className="pb-2 pt-4 px-4">
                    <CardTitle className="text-sm flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-muted-foreground" /> Borrower Track Record
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="px-4 pb-4">
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {extractedData.borrowerTrackRecord}
                    </p>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </div>
      )}

      <Separator />

      {/* Risk Flags */}
      {riskFlags.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
            Risk Flags ({riskFlags.length})
          </h3>
          <div className="space-y-2">
            {riskFlags
              .sort((a, b) => {
                const order = { critical: 0, high: 1, medium: 2, low: 3 };
                return (order[a.severity] ?? 4) - (order[b.severity] ?? 4);
              })
              .map((flag, i) => {
                const cfg = SEVERITY_CONFIG[flag.severity] ?? SEVERITY_CONFIG.low;
                return (
                  <div
                    key={i}
                    className={`flex gap-3 p-3 rounded-lg border ${cfg.color}`}
                  >
                    {cfg.icon}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-xs font-semibold uppercase tracking-wide">
                          {cfg.label}
                        </span>
                        <span className="text-xs opacity-70">· {flag.category}</span>
                      </div>
                      <p className="text-sm">{flag.description}</p>
                      {flag.recommendation && (
                        <p className="text-xs mt-1 opacity-75 italic">
                          → {flag.recommendation}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {riskFlags.length > 0 && <Separator />}

      {/* AI Credit Memo */}
      {screening.aiMemo && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Preliminary Credit Memo
            </h3>
            <Button
              variant="ghost"
              size="sm"
              className="text-xs"
              onClick={() => setShowFullMemo((v) => !v)}
            >
              {showFullMemo ? "Collapse" : "Expand"}
            </Button>
          </div>
          <Card className="border-0 bg-muted/30">
            <CardContent className={`pt-4 px-5 pb-4 prose prose-sm max-w-none dark:prose-invert ${!showFullMemo ? "max-h-64 overflow-hidden relative" : ""}`}>
              <Streamdown>{screening.aiMemo}</Streamdown>
              {!showFullMemo && (
                <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-muted/60 to-transparent pointer-events-none" />
              )}
            </CardContent>
            {!showFullMemo && (
              <div className="px-5 pb-4">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs text-violet-600 hover:text-violet-700"
                  onClick={() => setShowFullMemo(true)}
                >
                  Read full memo ↓
                </Button>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Screening History + Compare Mode */}
      {history.length > 1 && (
        <ScreeningHistoryPanel history={history} />
      )}
    </div>
  );
}

// ─── Screening History Panel with Compare Mode ───────────────────────────────

const COMPARE_FIELDS: Array<{ key: keyof ExtractedData; label: string; fmt: (v: number | string | null | undefined) => string }> = [
  { key: "dscr", label: "DSCR", fmt: (v) => (typeof v === "number" ? `${v.toFixed(2)}x` : "—") },
  { key: "ltv", label: "LTV", fmt: (v) => (typeof v === "number" ? `${(v <= 1 ? v * 100 : v).toFixed(1)}%` : "—") },
  { key: "noi", label: "NOI", fmt: (v) => (typeof v === "number" ? fmtMoney(v) : "—") },
  { key: "capRate", label: "Cap Rate", fmt: (v) => (typeof v === "number" ? fmtPct(v) : "—") },
  { key: "occupancyRate", label: "Occupancy", fmt: (v) => (typeof v === "number" ? fmtPct(v) : "—") },
  { key: "grossRentalIncome", label: "Gross Rental Income", fmt: (v) => (typeof v === "number" ? fmtMoney(v) : "—") },
  { key: "operatingExpenses", label: "Operating Expenses", fmt: (v) => (typeof v === "number" ? fmtMoney(v) : "—") },
  { key: "propertyValue", label: "Property Value", fmt: (v) => (typeof v === "number" ? fmtMoney(v) : "—") },
  { key: "debtService", label: "Debt Service", fmt: (v) => (typeof v === "number" ? fmtMoney(v) : "—") },
  { key: "numberOfUnits", label: "Units", fmt: (v) => (typeof v === "number" ? String(v) : "—") },
];

function diffClass(a: string, b: string): string {
  if (a === "—" || b === "—" || a === b) return "";
  return "bg-violet-50 dark:bg-violet-950/30";
}

function ScreeningHistoryPanel({ history }: { history: any[] }) {
  const [compareMode, setCompareMode] = useState(false);
  const [selA, setSelA] = useState<number>(0);
  const [selB, setSelB] = useState<number>(1);

  const completed = history.filter((h) => h.status === "completed");
  const hA = completed[selA];
  const hB = completed[selB];
  const dataA = hA?.extractedData as ExtractedData | null | undefined;
  const dataB = hB?.extractedData as ExtractedData | null | undefined;

  return (
    <div>
      <Separator className="mb-4" />
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
          Screening History
        </h3>
        {completed.length >= 2 && (
          <Button
            variant="outline"
            size="sm"
            className="text-xs"
            onClick={() => setCompareMode((v) => !v)}
          >
            {compareMode ? "Hide Comparison" : "Compare Screenings"}
          </Button>
        )}
      </div>

      {/* History list */}
      <div className="space-y-1.5 mb-4">
        {history.map((h, i) => (
          <div
            key={h.id}
            className="flex items-center justify-between text-sm px-3 py-2 rounded-md bg-muted/30"
          >
            <div className="flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-muted-foreground text-xs">
                {new Date(h.createdAt).toLocaleString()}
              </span>
              {i === 0 && (
                <Badge variant="secondary" className="text-xs py-0">Latest</Badge>
              )}
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span>{h.documentsAnalysed ?? 0} docs</span>
              {h.processingTimeMs && <span>{(h.processingTimeMs / 1000).toFixed(1)}s</span>}
              {(h as any).confidenceScore !== null && (h as any).confidenceScore !== undefined && (
                <span className="font-medium">{(h as any).confidenceScore}% conf.</span>
              )}
              <Badge
                variant={h.status === "completed" ? "secondary" : h.status === "failed" ? "destructive" : "outline"}
                className="text-xs py-0"
              >
                {h.status}
              </Badge>
            </div>
          </div>
        ))}
      </div>

      {/* Compare mode */}
      {compareMode && completed.length >= 2 && (
        <div className="rounded-xl border bg-card p-4 space-y-4">
          {/* Selectors */}
          <div className="grid grid-cols-2 gap-4">
            {[{ label: "Screening A", sel: selA, setSel: setSelA, other: selB }, { label: "Screening B", sel: selB, setSel: setSelB, other: selA }].map(({ label, sel, setSel, other }) => (
              <div key={label}>
                <p className="text-xs font-semibold text-muted-foreground mb-1.5">{label}</p>
                <select
                  value={sel}
                  onChange={(e) => setSel(Number(e.target.value))}
                  className="w-full text-xs rounded-md border border-border bg-background px-2 py-1.5"
                >
                  {completed.map((h, i) => (
                    <option key={h.id} value={i} disabled={i === other}>
                      {new Date(h.createdAt).toLocaleString()} {i === 0 ? "(Latest)" : ""}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          {/* Diff table */}
          {dataA && dataB ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2 pr-4 text-xs font-semibold text-muted-foreground w-1/3">Field</th>
                    <th className="text-right py-2 px-4 text-xs font-semibold text-violet-600 w-1/3">
                      A — {new Date(hA.createdAt).toLocaleDateString()}
                    </th>
                    <th className="text-right py-2 pl-4 text-xs font-semibold text-indigo-600 w-1/3">
                      B — {new Date(hB.createdAt).toLocaleDateString()}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARE_FIELDS.map(({ key, label, fmt }) => {
                    const vA = fmt(dataA[key] as any);
                    const vB = fmt(dataB[key] as any);
                    const changed = vA !== "—" && vB !== "—" && vA !== vB;
                    return (
                      <tr key={key} className={`border-b border-border/40 last:border-0 ${changed ? "bg-violet-50 dark:bg-violet-950/20" : ""}`}>
                        <td className="py-2 pr-4 text-xs text-muted-foreground">{label}</td>
                        <td className="py-2 px-4 text-right text-xs font-medium text-violet-700 dark:text-violet-300">{vA}</td>
                        <td className={`py-2 pl-4 text-right text-xs font-medium ${changed ? "text-indigo-700 dark:text-indigo-300 font-semibold" : "text-muted-foreground"}`}>{vB}</td>
                      </tr>
                    );
                  })}
                  {/* Risk flag count row */}
                  <tr className="border-b border-border/40">
                    <td className="py-2 pr-4 text-xs text-muted-foreground">Critical Flags</td>
                    <td className="py-2 px-4 text-right text-xs font-medium text-violet-700 dark:text-violet-300">
                      {(hA.riskFlags as RiskFlag[] ?? []).filter((f) => f.severity === "critical").length}
                    </td>
                    <td className="py-2 pl-4 text-right text-xs font-medium text-indigo-700 dark:text-indigo-300">
                      {(hB.riskFlags as RiskFlag[] ?? []).filter((f) => f.severity === "critical").length}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-4 text-xs text-muted-foreground">Confidence Score</td>
                    <td className="py-2 px-4 text-right text-xs font-medium text-violet-700 dark:text-violet-300">
                      {(hA as any).confidenceScore !== null ? `${(hA as any).confidenceScore}%` : "—"}
                    </td>
                    <td className="py-2 pl-4 text-right text-xs font-medium text-indigo-700 dark:text-indigo-300">
                      {(hB as any).confidenceScore !== null ? `${(hB as any).confidenceScore}%` : "—"}
                    </td>
                  </tr>
                </tbody>
              </table>
              <p className="text-xs text-muted-foreground mt-2">
                <span className="inline-block w-3 h-3 rounded bg-violet-100 dark:bg-violet-950/30 mr-1 align-middle" />
                Highlighted rows indicate changed values between the two screenings.
              </p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              Select two completed screenings to compare extracted financials.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
