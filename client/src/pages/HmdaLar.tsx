/**
 * HmdaLar.tsx — HMDA / LAR Data Collection Module
 *
 * Provides:
 *  - Dashboard with stats (total, by status, avg completeness, ready to export)
 *  - Paginated list of LAR records with filters
 *  - Multi-step data entry form (6 sections)
 *  - LAR export (FFIEC pipe-delimited CSV)
 */
import { useState, useCallback, useRef, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Card, CardContent, CardHeader, CardTitle, CardDescription,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/ui/tabs";
import {
  ClipboardList, Download, Plus, Search, RefreshCw, CheckCircle2,
  AlertCircle, AlertTriangle, FileText, TrendingUp, ChevronLeft, ChevronRight, Trash2,
  Send, Eye, RotateCcw, Lock, Upload, ShieldCheck, Wand2, Pencil, XCircle, Mail, PartyPopper,
  History, User, X, Copy, Link2,
} from "lucide-react";

// ─── Chart.js (12-week completeness trend) ───────────────────────────────────
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, PointElement, LineElement,
  Tooltip as ChartTooltip, Filler,
} from "chart.js";
import { Line } from "react-chartjs-2";
ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, ChartTooltip, Filler);

// ─── Types ────────────────────────────────────────────────────────────────────

type HmdaRecord = {
  id: number;
  uli?: string | null;
  filingYear: number;
  status: "draft" | "submitted" | "exported";
  actionTaken?: string | null;
  loanAmount?: string | null;
  propertyState?: string | null;
  loanPurpose?: string | null;
  completeness: number;
  updatedAt: Date;
};

// ─── Constants ────────────────────────────────────────────────────────────────

const ACTION_TAKEN_LABELS: Record<string, string> = {
  originated: "Originated",
  approved_not_accepted: "Approved, Not Accepted",
  denied: "Denied",
  withdrawn: "Withdrawn",
  closed_for_incompleteness: "Closed for Incompleteness",
  purchased_loan: "Purchased Loan",
  preapproval_denied: "Preapproval Denied",
  preapproval_approved_not_accepted: "Preapproval Approved, Not Accepted",
};

const LOAN_PURPOSE_LABELS: Record<string, string> = {
  home_purchase: "Home Purchase",
  home_improvement: "Home Improvement",
  refinancing: "Refinancing",
  cash_out_refinancing: "Cash-Out Refinancing",
  other: "Other",
};

const CURRENT_YEAR = new Date().getFullYear();

// ─── Completeness Badge ───────────────────────────────────────────────────────

function CompletenessBadge({ pct }: { pct: number }) {
  const color = pct >= 90 ? "bg-emerald-100 text-emerald-800" : pct >= 60 ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-800";
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${color}`}>
      {pct}%
    </span>
  );
}

// ─── Status Badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    draft: "bg-slate-100 text-slate-700",
    submitted: "bg-blue-100 text-blue-800",
    exported: "bg-emerald-100 text-emerald-800",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${map[status] ?? "bg-slate-100"}`}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}

// ─── Stats Row ────────────────────────────────────────────────────────────────

function StatsRow({ filingYear }: { filingYear: number | undefined }) {
  const { data: stats, isLoading } = trpc.hmda.getStats.useQuery({ filingYear });

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[...Array(4)].map((_, i) => (
          <Card key={i} className="animate-pulse">
            <CardContent className="pt-6">
              <div className="h-8 bg-muted rounded w-1/2 mb-2" />
              <div className="h-4 bg-muted rounded w-3/4" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const s = stats ?? { total: 0, byStatus: {}, byAction: {}, avgCompleteness: 0, readyToExport: 0 };

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-muted-foreground" />
            <div>
              <p className="text-2xl font-bold">{s.total}</p>
              <p className="text-xs text-muted-foreground">Total Records</p>
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-2">
            <Send className="h-5 w-5 text-blue-500" />
            <div>
              <p className="text-2xl font-bold">{s.readyToExport}</p>
              <p className="text-xs text-muted-foreground">Ready to Export</p>
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-emerald-500" />
            <div>
              <p className="text-2xl font-bold">{s.avgCompleteness}%</p>
              <p className="text-xs text-muted-foreground">Avg Completeness</p>
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
            <div>
              <p className="text-2xl font-bold">{s.byStatus?.exported ?? 0}</p>
              <p className="text-xs text-muted-foreground">Exported</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
// ─── Census Tract Auto-Lookup ───────────────────────────────────────────────

type CensusTractResult = {
  tract: string;
  county: string;
  state: string;
  matchedAddress: string;
};

function CensusTractLookup({
  street, city, state, zip, onResult,
}: {
  street: string;
  city: string;
  state: string;
  zip: string;
  onResult: (tract: string, county: string, state: string) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CensusTractResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const lookup = useCallback(async () => {
    if (!street) { setError("Enter a street address first."); return; }
    setLoading(true);
    setError(null);
    setResult(null);
    if (abortRef.current) abortRef.current.abort();
    abortRef.current = new AbortController();
    try {
      const params = new URLSearchParams({
        street,
        ...(city ? { city } : {}),
        ...(state ? { state } : {}),
        ...(zip ? { zip } : {}),
        benchmark: "Public_AR_Current",
        vintage: "Current_Current",
        format: "json",
      });
      const res = await fetch(
        `https://geocoding.geo.census.gov/geocoder/geographies/address?${params.toString()}`,
        { signal: abortRef.current.signal }
      );
      if (!res.ok) throw new Error(`Census API error: ${res.status}`);
      const data = await res.json();
      const match = data?.result?.addressMatches?.[0];
      if (!match) { setError("No matching address found. Try adding more address details."); setLoading(false); return; }
      const tractGeo = match.geographies?.["Census Tracts"]?.[0];
      const countyGeo = match.geographies?.["Counties"]?.[0];
      const stateGeo = match.geographies?.["States"]?.[0];
      if (!tractGeo) { setError("Census tract not found for this address."); setLoading(false); return; }
      const tractResult: CensusTractResult = {
        tract: tractGeo.GEOID ?? "",
        county: countyGeo?.NAME ?? "",
        state: stateGeo?.STUSAB ?? "",
        matchedAddress: match.matchedAddress ?? "",
      };
      setResult(tractResult);
    } catch (e: unknown) {
      if ((e as Error).name !== "AbortError") {
        setError("Lookup failed. Check your internet connection or try again.");
      }
    } finally {
      setLoading(false);
    }
  }, [street, city, state, zip]);

  const apply = () => {
    if (!result) return;
    onResult(result.tract, result.county, result.state);
    toast.success(`Census tract ${result.tract} applied`);
    setResult(null);
  };

  return (
    <div className="rounded-md border border-dashed border-primary/30 bg-primary/5 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-sm font-medium text-primary">
          <Search className="h-4 w-4" />
          Census Tract Auto-Lookup
        </div>
        <Button size="sm" variant="outline" onClick={lookup} disabled={loading}>
          {loading ? <><RefreshCw className="h-3.5 w-3.5 mr-1 animate-spin" /> Looking up...</> : <><Search className="h-3.5 w-3.5 mr-1" /> Look Up Tract</>}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Fill in the address fields below, then click "Look Up Tract" to auto-populate Census Tract, County, and State from the CFPB FFIEC geocoding service.
      </p>
      {error && (
        <div className="flex items-center gap-1.5 text-xs text-destructive">
          <AlertCircle className="h-3.5 w-3.5" />{error}
        </div>
      )}
      {result && (
        <div className="rounded bg-green-50 border border-green-200 p-2 space-y-1">
          <p className="text-xs font-medium text-green-800">Match found: {result.matchedAddress}</p>
          <div className="flex flex-wrap gap-2 text-xs text-green-700">
            <span>Tract: <strong>{result.tract}</strong></span>
            <span>County: <strong>{result.county}</strong></span>
            <span>State: <strong>{result.state}</strong></span>
          </div>
          <Button size="sm" className="h-6 text-xs mt-1" onClick={apply}>
            <CheckCircle2 className="h-3 w-3 mr-1" /> Apply to Record
          </Button>
        </div>
      )}
    </div>
  );
}

// ─── LAR Form (multi-section) ─────────────────────────────────────────────────

// Map validation field labels to their form tab IDs
const FIELD_LABEL_TO_TAB: Record<string, string> = {
  "LEI": "loan", "ULI": "loan", "Application Date": "loan", "Loan Type": "loan",
  "Loan Purpose": "loan", "Occupancy Type": "loan", "Loan Amount": "loan",
  "Action Taken": "loan", "Action Taken Date": "loan", "Lien Status": "features",
  "Property State": "property", "County": "property", "Census Tract": "property",
  "Construction Method": "loan", "Property Value": "property", "Total Units": "property",
  "HOEPA Status": "features",
  "Applicant Ethnicity": "applicant", "Applicant Race": "applicant", "Applicant Sex": "applicant",
};

function LarForm({
  initialData,
  onSave,
  onClose,
  readOnly,
  highlightFields = [],
}: {
  initialData?: FormData;
  onSave: (data: FormData) => void;
  onClose: () => void;
  readOnly?: boolean;
  highlightFields?: string[];
}) {
  // Auto-navigate to the tab containing the first missing field
  const defaultTab = highlightFields.length > 0
    ? (FIELD_LABEL_TO_TAB[highlightFields[0]] ?? "loan")
    : "loan";
  const [tab, setTab] = useState(defaultTab);
  // Helper: returns amber ring class if this label is in highlightFields
  const hl = (label: string) =>
    highlightFields.includes(label)
      ? "ring-2 ring-amber-400 ring-offset-1 rounded"
      : "";
  const [form, setForm] = useState<FormData>({
    filingYear: CURRENT_YEAR,
    status: "draft",
    lienStatus: "first_lien",
    constructionMethod: "site_built",
    hoepaStatus: "not_high_cost",
    ...initialData,
  });

  const set = (key: string, value: unknown) => setForm(prev => ({ ...prev, [key]: value }));
  const generateUliMut = trpc.hmda.generateUli.useMutation({
    onSuccess: (data) => {
      set("uli", data.uli);
      toast.success(`ULI generated: ${data.uli} (${data.length} chars, check digits: ${data.checkDigits})`);
    },
    onError: (err) => toast.error(err.message),
  });

  const TABS = [
    { id: "loan", label: "Loan Info" },
    { id: "property", label: "Property" },
    { id: "applicant", label: "Applicant" },
    { id: "pricing", label: "Pricing" },
    { id: "features", label: "Features" },
    { id: "origination", label: "Origination" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex flex-wrap h-auto gap-1">
          {TABS.map(t => (
            <TabsTrigger key={t.id} value={t.id} className="text-xs">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* ── Loan Info ── */}
        <TabsContent value="loan" className="space-y-4 pt-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Filing Year *</Label>
              <Input type="number" value={String(form.filingYear ?? CURRENT_YEAR)}
                onChange={e => set("filingYear", parseInt(e.target.value))} />
            </div>
            <div className={hl("ULI")}>
              <Label>ULI / Loan Identifier</Label>
              <div className="flex gap-2">
                <Input
                  value={String(form.uli ?? "")}
                  onChange={e => set("uli", e.target.value)}
                  placeholder="e.g. 10BX939C5543TQA1144M"
                  className="flex-1"
                  disabled={readOnly}
                />
                {!readOnly && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    title="Auto-generate FFIEC ULI from LEI + Loan ID"
                    disabled={!form.lei || form.lei.length !== 20 || generateUliMut.isPending}
                    onClick={() => {
                      const loanSegment = form.loanId
                        ? String(form.loanId)
                        : form.id
                        ? String(form.id)
                        : Date.now().toString(36).toUpperCase();
                      generateUliMut.mutate({ lei: String(form.lei), loanId: loanSegment });
                    }}
                  >
                    {generateUliMut.isPending
                      ? <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      : <><Wand2 className="h-3.5 w-3.5 mr-1" />Generate</>}
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Requires a valid 20-char LEI. Click Generate to auto-compute the FFIEC check digits.</p>
            </div>
            <div className={hl("LEI")}>
              <Label>LEI</Label>
              <Input value={String(form.lei ?? "")} onChange={e => set("lei", e.target.value)}
                placeholder="Legal Entity Identifier" />
            </div>
            <div className={hl("Application Date")}>
              <Label>Application Date</Label>
              <Input type="date" value={String(form.applicationDate ?? "")}
                onChange={e => set("applicationDate", e.target.value)} />
            </div>
            <div className={hl("Loan Type")}>
              <Label>Loan Type</Label>
              <Select value={String(form.loanType ?? "")} onValueChange={v => set("loanType", v)}>
                <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="conventional">Conventional</SelectItem>
                  <SelectItem value="fha">FHA</SelectItem>
                  <SelectItem value="va">VA</SelectItem>
                  <SelectItem value="usda_rhs">USDA/RHS</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className={hl("Loan Purpose")}>
              <Label>Loan Purpose</Label>
              <Select value={String(form.loanPurpose ?? "")} onValueChange={v => set("loanPurpose", v)}>
                <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                <SelectContent>
                  {Object.entries(LOAN_PURPOSE_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className={hl("Loan Amount")}>
              <Label>Loan Amount ($)</Label>
              <Input type="number" value={String(form.loanAmount ?? "")}
                onChange={e => set("loanAmount", e.target.value)} placeholder="e.g. 250000" />
            </div>
            <div className={hl("Occupancy Type")}>
              <Label>Occupancy Type</Label>
              <Select value={String(form.occupancyType ?? "")} onValueChange={v => set("occupancyType", v)}>
                <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="principal_residence">Principal Residence</SelectItem>
                  <SelectItem value="second_residence">Second Residence</SelectItem>
                  <SelectItem value="investment_property">Investment Property</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className={hl("Action Taken")}>
              <Label>Action Taken *</Label>
              <Select value={String(form.actionTaken ?? "")} onValueChange={v => set("actionTaken", v)}>
                <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                <SelectContent>
                  {Object.entries(ACTION_TAKEN_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className={hl("Action Taken Date")}>
              <Label>Action Taken Date *</Label>
              <Input type="date" value={String(form.actionTakenDate ?? "")}
                onChange={e => set("actionTakenDate", e.target.value)} />
            </div>
            <div>
              <Label>Preapproval</Label>
              <Select value={String(form.preapproval ?? "")} onValueChange={v => set("preapproval", v)}>
                <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="requested">Requested</SelectItem>
                  <SelectItem value="not_requested">Not Requested</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className={hl("Construction Method")}>
              <Label>Construction Method</Label>
              <Select value={String(form.constructionMethod ?? "site_built")} onValueChange={v => set("constructionMethod", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="site_built">Site-Built</SelectItem>
                  <SelectItem value="manufactured_home">Manufactured Home</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </TabsContent>

        {/* ── Property ── */}
        <TabsContent value="property" className="space-y-4 pt-4">
          {/* Census Tract Auto-Lookup */}
          <CensusTractLookup
            street={String(form.propertyStreet ?? "")}
            city={String(form.propertyCity ?? "")}
            state={String(form.propertyState ?? "")}
            zip={String(form.propertyZip ?? "")}
            onResult={(tract, county, state) => {
              set("censusTract", tract);
              if (county) set("propertyCounty", county);
              if (state) set("propertyState", state);
            }}
          />
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <Label>Street Address</Label>
              <Input value={String(form.propertyStreet ?? "")} onChange={e => set("propertyStreet", e.target.value)} />
            </div>
            <div>
              <Label>City</Label>
              <Input value={String(form.propertyCity ?? "")} onChange={e => set("propertyCity", e.target.value)} />
            </div>
            <div className={hl("Property State")}>
              <Label>State (2-letter) *</Label>
              <Input value={String(form.propertyState ?? "")} onChange={e => set("propertyState", e.target.value.toUpperCase().slice(0, 2))}
                placeholder="CA" maxLength={2} />
            </div>
            <div>
              <Label>ZIP Code</Label>
              <Input value={String(form.propertyZip ?? "")} onChange={e => set("propertyZip", e.target.value)} />
            </div>
            <div className={hl("County")}>
              <Label>County *</Label>
              <Input value={String(form.propertyCounty ?? "")} onChange={e => set("propertyCounty", e.target.value)} />
            </div>
            <div className={hl("Census Tract")}>
              <Label>Census Tract *</Label>
              <Input value={String(form.censusTract ?? "")} onChange={e => set("censusTract", e.target.value)}
                placeholder="e.g. 06037264000" />
            </div>
            <div className={hl("Property Value")}>
              <Label>Property Value ($)</Label>
              <Input type="number" value={String(form.propertyValue ?? "")} onChange={e => set("propertyValue", e.target.value)} />
            </div>
            <div className={hl("Total Units")}>
              <Label>Total Units</Label>
              <Input type="number" value={String(form.totalUnits ?? "")} onChange={e => set("totalUnits", parseInt(e.target.value) || null)} />
            </div>
            <div>
              <Label>Multifamily Affordable Units</Label>
              <Input type="number" value={String(form.multifamilyAffordableUnits ?? "")}
                onChange={e => set("multifamilyAffordableUnits", parseInt(e.target.value) || null)} />
            </div>
          </div>
        </TabsContent>

        {/* ── Applicant ── */}
        <TabsContent value="applicant" className="space-y-4 pt-4">
          <div className="grid grid-cols-2 gap-4">
            <div className={hl("Applicant Sex")}>
              <Label>Applicant Sex *</Label>
              <Select value={String(form.applicantSex ?? "")} onValueChange={v => set("applicantSex", v)}>
                <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="not_provided">Not Provided</SelectItem>
                  <SelectItem value="not_applicable">Not Applicable</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Co-Applicant Sex</Label>
              <Select value={String(form.coapplicantSex ?? "")} onValueChange={v => set("coapplicantSex", v)}>
                <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="not_provided">Not Provided</SelectItem>
                  <SelectItem value="not_applicable">Not Applicable</SelectItem>
                  <SelectItem value="no_coapplicant">No Co-Applicant</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Applicant Age</Label>
              <Input type="number" value={String(form.applicantAge ?? "")}
                onChange={e => set("applicantAge", parseInt(e.target.value) || null)} />
            </div>
            <div>
              <Label>Co-Applicant Age</Label>
              <Input type="number" value={String(form.coapplicantAge ?? "")}
                onChange={e => set("coapplicantAge", parseInt(e.target.value) || null)} />
            </div>
            <div>
              <Label>Annual Income ($000s)</Label>
              <Input type="number" value={String(form.applicantIncome ?? "")}
                onChange={e => set("applicantIncome", parseInt(e.target.value) || null)}
                placeholder="e.g. 85 for $85,000" />
            </div>
            <div>
              <Label>Credit Score (Applicant)</Label>
              <Input type="number" value={String(form.creditScoreApplicant ?? "")}
                onChange={e => set("creditScoreApplicant", parseInt(e.target.value) || null)} />
            </div>
            <div>
              <Label>Credit Score (Co-Applicant)</Label>
              <Input type="number" value={String(form.creditScoreCoapplicant ?? "")}
                onChange={e => set("creditScoreCoapplicant", parseInt(e.target.value) || null)} />
            </div>
            <div>
              <Label>Credit Score Model</Label>
              <Select value={String(form.creditScoreModel ?? "")} onValueChange={v => set("creditScoreModel", v)}>
                <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="equifax_beacon_5">Equifax Beacon 5.0</SelectItem>
                  <SelectItem value="experian_fair_isaac">Experian Fair Isaac</SelectItem>
                  <SelectItem value="fico_classic_04">FICO Classic 04</SelectItem>
                  <SelectItem value="fico_classic_98">FICO Classic 98</SelectItem>
                  <SelectItem value="vantagescore_2">VantageScore 2.0</SelectItem>
                  <SelectItem value="vantagescore_3">VantageScore 3.0</SelectItem>
                  <SelectItem value="more_than_one_model">More Than One Model</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                  <SelectItem value="not_applicable">Not Applicable</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className={hl("Applicant Ethnicity")}>
            <Label className="mb-2 block">Applicant Ethnicity (select all that apply)</Label>
            <div className="grid grid-cols-2 gap-2">
              {[
                ["hispanic_or_latino", "Hispanic or Latino"],
                ["not_hispanic_or_latino", "Not Hispanic or Latino"],
                ["info_not_provided", "Info Not Provided"],
                ["not_applicable", "Not Applicable"],
              ].map(([val, label]) => (
                <label key={val} className="flex items-center gap-2 text-sm cursor-pointer">
                  <Checkbox
                    checked={Array.isArray(form.applicantEthnicity) && (form.applicantEthnicity as string[]).includes(val)}
                    onCheckedChange={(checked) => {
                      const cur = (form.applicantEthnicity as string[]) ?? [];
                      set("applicantEthnicity", checked ? [...cur, val] : cur.filter(v => v !== val));
                    }}
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>
          <div className={hl("Applicant Race")}>
            <Label className="mb-2 block">Applicant Race (select all that apply)</Label>
            <div className="grid grid-cols-2 gap-2">
              {[
                ["american_indian_alaska_native", "American Indian / Alaska Native"],
                ["asian", "Asian"],
                ["black_african_american", "Black / African American"],
                ["native_hawaiian_pacific_islander", "Native Hawaiian / Pacific Islander"],
                ["white", "White"],
                ["info_not_provided", "Info Not Provided"],
                ["not_applicable", "Not Applicable"],
              ].map(([val, label]) => (
                <label key={val} className="flex items-center gap-2 text-sm cursor-pointer">
                  <Checkbox
                    checked={Array.isArray(form.applicantRace) && (form.applicantRace as string[]).includes(val)}
                    onCheckedChange={(checked) => {
                      const cur = (form.applicantRace as string[]) ?? [];
                      set("applicantRace", checked ? [...cur, val] : cur.filter(v => v !== val));
                    }}
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>
        </TabsContent>

        {/* ── Pricing ── */}
        <TabsContent value="pricing" className="space-y-4 pt-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Interest Rate (%)</Label>
              <Input type="number" step="0.0001" value={String(form.interestRate ?? "")}
                onChange={e => set("interestRate", e.target.value)} placeholder="e.g. 7.2500" />
            </div>
            <div>
              <Label>Rate Spread</Label>
              <Input type="number" step="0.001" value={String(form.rateSpread ?? "")}
                onChange={e => set("rateSpread", e.target.value)} />
            </div>
            <div>
              <Label>Total Loan Costs ($)</Label>
              <Input type="number" value={String(form.totalLoanCosts ?? "")}
                onChange={e => set("totalLoanCosts", e.target.value)} />
            </div>
            <div>
              <Label>Origination Charges ($)</Label>
              <Input type="number" value={String(form.originationCharges ?? "")}
                onChange={e => set("originationCharges", e.target.value)} />
            </div>
            <div>
              <Label>Discount Points (%)</Label>
              <Input type="number" step="0.001" value={String(form.discountPoints ?? "")}
                onChange={e => set("discountPoints", e.target.value)} />
            </div>
            <div>
              <Label>Lender Credits ($)</Label>
              <Input type="number" value={String(form.lenderCredits ?? "")}
                onChange={e => set("lenderCredits", e.target.value)} />
            </div>
            <div>
              <Label>DTI Ratio (%)</Label>
              <Input type="number" step="0.01" value={String(form.dtiRatio ?? "")}
                onChange={e => set("dtiRatio", e.target.value)} />
            </div>
            <div>
              <Label>CLTV Ratio (%)</Label>
              <Input type="number" step="0.01" value={String(form.cltvRatio ?? "")}
                onChange={e => set("cltvRatio", e.target.value)} />
            </div>
            <div className={hl("HOEPA Status")}>
              <Label>HOEPA Status</Label>
              <Select value={String(form.hoepaStatus ?? "not_high_cost")} onValueChange={v => set("hoepaStatus", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="high_cost">High-Cost Mortgage</SelectItem>
                  <SelectItem value="not_high_cost">Not a High-Cost Mortgage</SelectItem>
                  <SelectItem value="not_applicable">Not Applicable</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className={hl("Lien Status")}>
              <Label>Lien Status *</Label>
              <Select value={String(form.lienStatus ?? "first_lien")} onValueChange={v => set("lienStatus", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="first_lien">First Lien</SelectItem>
                  <SelectItem value="second_lien">Second Lien</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Type of Purchaser</Label>
              <Select value={String(form.purchaserType ?? "")} onValueChange={v => set("purchaserType", v)}>
                <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="not_sold">Not Sold</SelectItem>
                  <SelectItem value="fannie_mae">Fannie Mae</SelectItem>
                  <SelectItem value="ginnie_mae">Ginnie Mae</SelectItem>
                  <SelectItem value="freddie_mac">Freddie Mac</SelectItem>
                  <SelectItem value="farmer_mac">Farmer Mac</SelectItem>
                  <SelectItem value="private_securitization">Private Securitization</SelectItem>
                  <SelectItem value="commercial_bank">Commercial Bank / Savings Institution</SelectItem>
                  <SelectItem value="life_insurance">Life Insurance Company</SelectItem>
                  <SelectItem value="affiliate">Affiliate Institution</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </TabsContent>

        {/* ── Features ── */}
        <TabsContent value="features" className="space-y-4 pt-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Loan Term (months)</Label>
              <Input type="number" value={String(form.loanTerm ?? "")}
                onChange={e => set("loanTerm", parseInt(e.target.value) || null)} />
            </div>
            <div>
              <Label>Introductory Rate Period (months)</Label>
              <Input type="number" value={String(form.introductoryRatePeriod ?? "")}
                onChange={e => set("introductoryRatePeriod", parseInt(e.target.value) || null)} />
            </div>
            <div>
              <Label>Prepayment Penalty Term (months)</Label>
              <Input type="number" value={String(form.prepaymentPenaltyTerm ?? "")}
                onChange={e => set("prepaymentPenaltyTerm", parseInt(e.target.value) || null)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              ["balloonPayment", "Balloon Payment"],
              ["interestOnly", "Interest-Only Payments"],
              ["negativeAmortization", "Negative Amortization"],
              ["otherNonAmortizing", "Other Non-Amortizing Features"],
              ["reverseMortgage", "Reverse Mortgage"],
              ["openEndLoc", "Open-End Line of Credit"],
              ["businessOrCommercialPurpose", "Business or Commercial Purpose"],
            ].map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 text-sm cursor-pointer">
                <Checkbox
                  checked={Boolean(form[key])}
                  onCheckedChange={(checked) => set(key, checked)}
                />
                {label}
              </label>
            ))}
          </div>
          <div>
            <Label className="mb-2 block">Denial Reasons (up to 4)</Label>
            <div className="grid grid-cols-2 gap-2">
              {[
                ["dti", "Debt-to-Income Ratio"],
                ["employment_history", "Employment History"],
                ["credit_history", "Credit History"],
                ["collateral", "Collateral"],
                ["insufficient_cash", "Insufficient Cash"],
                ["unverifiable_info", "Unverifiable Information"],
                ["credit_app_incomplete", "Credit Application Incomplete"],
                ["mortgage_insurance_denied", "Mortgage Insurance Denied"],
                ["other", "Other"],
              ].map(([val, label]) => (
                <label key={val} className="flex items-center gap-2 text-sm cursor-pointer">
                  <Checkbox
                    checked={Array.isArray(form.denialReasons) && (form.denialReasons as string[]).includes(val)}
                    onCheckedChange={(checked) => {
                      const cur = (form.denialReasons as string[]) ?? [];
                      if (checked && cur.length >= 4) { toast.warning("Maximum 4 denial reasons"); return; }
                      set("denialReasons", checked ? [...cur, val] : cur.filter(v => v !== val));
                    }}
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>
        </TabsContent>

        {/* ── Origination ── */}
        <TabsContent value="origination" className="space-y-4 pt-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>NMLS ID</Label>
              <Input value={String(form.nmlsId ?? "")} onChange={e => set("nmlsId", e.target.value)} />
            </div>
            <div>
              <Label>Submission of Application</Label>
              <Select value={String(form.submissionOfApplication ?? "")} onValueChange={v => set("submissionOfApplication", v)}>
                <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="directly_to_institution">Directly to Institution</SelectItem>
                  <SelectItem value="not_directly">Not Directly</SelectItem>
                  <SelectItem value="not_applicable">Not Applicable</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label className="mb-2 block">AUS System (select all that apply)</Label>
            <div className="grid grid-cols-2 gap-2">
              {[
                ["desktop_underwriter", "Desktop Underwriter (DU)"],
                ["loan_prospector", "Loan Prospector (LP)"],
                ["total_scorecard", "Total Scorecard"],
                ["guaranteed_underwriting_system", "Guaranteed Underwriting System (GUS)"],
                ["other", "Other"],
              ].map(([val, label]) => (
                <label key={val} className="flex items-center gap-2 text-sm cursor-pointer">
                  <Checkbox
                    checked={Array.isArray(form.ausSystem) && (form.ausSystem as string[]).includes(val)}
                    onCheckedChange={(checked) => {
                      const cur = (form.ausSystem as string[]) ?? [];
                      set("ausSystem", checked ? [...cur, val] : cur.filter(v => v !== val));
                    }}
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>
          <div>
            <Label>Internal Notes</Label>
            <Textarea value={String(form.internalNotes ?? "")} onChange={e => set("internalNotes", e.target.value)}
              rows={3} placeholder="For internal use only — not included in FFIEC export" />
          </div>
        </TabsContent>
      </Tabs>

      {readOnly && (
        <div className="flex items-center gap-2 px-1 py-2 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-sm">
          <Lock className="h-4 w-4 shrink-0" />
          <span><strong>Submitted — read only.</strong> Revert to Draft to make changes.</span>
        </div>
      )}
      <DialogFooter className="gap-2 pt-2">
        <Button variant="outline" onClick={onClose}>{readOnly ? "Close" : "Cancel"}</Button>
        {!readOnly && (
          <Button onClick={() => onSave(form)}>
            Save Record
          </Button>
        )}
      </DialogFooter>
    </div>
  );
}

// ─── Batch Pre-fill Panel ────────────────────────────────────────────────────
type BatchDryRunResult = { wouldCreate: number; skipped: number; deals: { id: number; loanNumber: string | null; propertyState: string | null; loanAmount: string | null }[] };

function BatchPrefillPanel({
  filingYear: initialYear,
  batchDryRun,
  setBatchDryRun,
  batchPrefillMutation,
  onClose,
}: {
  filingYear: number;
  batchDryRun: BatchDryRunResult | null;
  setBatchDryRun: (v: BatchDryRunResult | null) => void;
  batchPrefillMutation: ReturnType<typeof trpc.hmda.batchPrefillFromDeals.useMutation>;
  onClose: () => void;
}) {
  const [year, setYear] = useState(initialYear);
  const previewMutation = trpc.hmda.batchPrefillFromDeals.useMutation({
    onSuccess: (data) => setBatchDryRun(data as BatchDryRunResult),
    onError: (err) => toast.error(err.message),
  });

  return (
    <div className="space-y-4 pt-2">
      <div className="flex items-center gap-3">
        <Label className="w-24 shrink-0">Filing Year</Label>
        <Input
          type="number"
          value={year}
          min={2018}
          max={2030}
          onChange={e => setYear(Number(e.target.value))}
          className="w-28"
        />
      </div>

      {!batchDryRun ? (
        <div className="rounded-md border border-dashed border-muted-foreground/40 p-4 text-sm text-muted-foreground">
          Click <strong>Preview</strong> to see how many deals would be imported before committing.
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex gap-4 text-sm">
            <span className="font-medium text-green-600">{batchDryRun.wouldCreate} would be created</span>
            <span className="text-muted-foreground">{batchDryRun.skipped} already have LAR records</span>
          </div>
          {batchDryRun.deals.length > 0 && (
            <div className="max-h-48 overflow-y-auto rounded border text-xs">
              <table className="w-full">
                <thead className="bg-muted/50 sticky top-0">
                  <tr>
                    <th className="text-left p-2">Loan #</th>
                    <th className="text-left p-2">State</th>
                    <th className="text-right p-2">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {batchDryRun.deals.map(d => (
                    <tr key={d.id} className="border-t">
                      <td className="p-2">{d.loanNumber ?? `Deal #${d.id}`}</td>
                      <td className="p-2">{d.propertyState ?? '—'}</td>
                      <td className="p-2 text-right">{d.loanAmount ? `$${Number(d.loanAmount).toLocaleString()}` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <DialogFooter className="gap-2">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        {!batchDryRun ? (
          <Button
            variant="outline"
            onClick={() => previewMutation.mutate({ filingYear: year, dryRun: true })}
            disabled={previewMutation.isPending}
          >
            {previewMutation.isPending ? "Scanning..." : "Preview"}
          </Button>
        ) : (
          <>
            <Button variant="outline" onClick={() => setBatchDryRun(null)}>Back</Button>
            <Button
              onClick={() => batchPrefillMutation.mutate({ filingYear: year, dryRun: false })}
              disabled={batchPrefillMutation.isPending || batchDryRun.wouldCreate === 0}
            >
              {batchPrefillMutation.isPending ? "Creating..." : `Create ${batchDryRun.wouldCreate} Records`}
            </Button>
          </>
        )}
      </DialogFooter>
    </div>
  );
}

// ─── Export Dialog ────────────────────────────────────────────────────────────
function ExportDialogg({ onClose }: { onClose: () => void }) {
  const [filingYear, setFilingYear] = useState(CURRENT_YEAR);
  const [statusFilter, setStatusFilter] = useState<"submitted" | "all">("submitted");
  const exportMutation = trpc.hmda.exportLar.useMutation({
    onSuccess: (data) => {
      const blob = new Blob([data.csv], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `HMDA_LAR_${data.filingYear}.txt`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${data.recordCount} LAR records`);
      onClose();
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Generates an FFIEC pipe-delimited LAR file compatible with the HMDA Filing Platform.
        Submitted records will be marked as "Exported" after download.
      </p>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label>Filing Year</Label>
          <Input type="number" value={filingYear} onChange={e => setFilingYear(parseInt(e.target.value))} />
        </div>
        <div>
          <Label>Include Records</Label>
          <Select value={statusFilter} onValueChange={v => setStatusFilter(v as "submitted" | "all")}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="submitted">Submitted Only</SelectItem>
              <SelectItem value="all">All Records</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button onClick={() => exportMutation.mutate({ filingYear, statusFilter })}
          disabled={exportMutation.isPending}>
          <Download className="h-4 w-4 mr-2" />
          {exportMutation.isPending ? "Generating..." : "Export LAR File"}
        </Button>
      </DialogFooter>
    </div>
  )
}

// ─── Main Page ──────────────────────────────────────────────────────────────────────────────────
export default function HmdaLar() {
  const { user } = useAuth();
  const [pageTab, setPageTab] = useState<"records" | "validation">("records");
  const [page, setPage] = useState(1);
  const [filingYear, setFilingYear] = useState<number | undefined>(CURRENT_YEAR);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editRecord, setEditRecord] = useState<FormData | undefined>(undefined);
   const [showExport, setShowExport] = useState(false);
  const [showBatchPrefill, setShowBatchPrefill] = useState(false);
  const [batchDryRun, setBatchDryRun] = useState<{ wouldCreate: number; skipped: number; deals: { id: number; loanNumber: string | null; propertyState: string | null; loanAmount: string | null }[] } | null>(null);
  const utils = trpc.useUtils();

  const [valStatusFilter, setValStatusFilter] = useState<"all" | "draft" | "submitted">("all");
  const [valCategoryFilter, setValCategoryFilter] = useState<string | null>(() => {
    try { return localStorage.getItem("hmda_val_cat_filter") ?? null; } catch { return null; }
  });
  const setCategoryFilter = (cat: string | null) => {
    setValCategoryFilter(cat);
    try {
      if (cat) localStorage.setItem("hmda_val_cat_filter", cat);
      else localStorage.removeItem("hmda_val_cat_filter");
    } catch { /* ignore */ }
  };
  const { data: validationReport, isLoading: validationLoading, refetch: refetchValidation } =
    trpc.hmda.larValidationReport.useQuery(
      { filingYear: filingYear ?? CURRENT_YEAR, statusFilter: valStatusFilter },
      { enabled: pageTab === "validation" }
    );

  // ── Tenant settings (completeness goal) ───────────────────────────────────
  const { data: tenantSettings } = trpc.getSettings.useQuery(
    { tenantId: user?.tenantId ?? 0 },
    { enabled: !!user?.tenantId }
  );
  const goalPct: number = ((tenantSettings as Record<string, unknown> | null | undefined)?.hmdaCompletenessGoal as number) ?? 95;
  const filingDeadlineStr: string = ((tenantSettings as Record<string, unknown> | null | undefined)?.hmdaFilingDeadline as string) ?? "";
  const filingDeadlineDays: number | null = (() => {
    if (!filingDeadlineStr) return null;
    const diff = Math.ceil((new Date(filingDeadlineStr).getTime() - Date.now()) / 86400000);
    return diff;
  })();
  const backfillMutation = trpc.hmda.backfillSnapshots.useMutation({
    onSuccess: (res) => { toast.success(`Snapshot saved — avg completeness ${res.avgCompleteness}%`); },
    onError: (e) => toast.error(`Backfill failed: ${e.message}`),
  });

  // ── Email validation report mutation ───────────────────────────────────────────
  const emailReportMutation = trpc.hmda.emailValidationReport.useMutation({
    onSuccess: (res) => toast.success(`Report emailed to ${res.sentTo}`),
    onError: (e) => toast.error(`Email failed: ${e.message}`),
  });

  // ── Sparkline: validation completeness snapshots ──────────────────────────
  const { data: snapshotData } = trpc.hmda.getValidationSnapshots.useQuery(
    { filingYear: filingYear ?? CURRENT_YEAR, limitWeeks: 8 },
    { enabled: pageTab === "validation" }
  );
  const saveSnapshotMutation = trpc.hmda.saveValidationSnapshot.useMutation();
  // ── Multi-year chart state (Batch 60) ─────────────────────────────────────
  const [chartYear, setChartYear] = useState<number>(CURRENT_YEAR);
  const { data: chartSnapshotData } = trpc.hmda.getValidationSnapshots.useQuery(
    { filingYear: chartYear, limitWeeks: 12 },
    { staleTime: 5 * 60_000 }
  );
  const chartRef = useRef<import("chart.js").Chart<"line"> | null>(null);
  const downloadChartPng = () => {
    if (!chartRef.current) return;
    const url = chartRef.current.toBase64Image();
    const a = document.createElement("a");
    a.href = url;
    a.download = `hmda-completeness-trend-${chartYear}.png`;
    a.click();
  };
  // Persist a snapshot whenever the validation report loads fresh data
  const lastSnapshotRef = useRef<number>(0);
  if (validationReport && Date.now() - lastSnapshotRef.current > 60_000) {
    lastSnapshotRef.current = Date.now();
    saveSnapshotMutation.mutate({
      filingYear: validationReport.filingYear,
      totalRecords: validationReport.totalRecords,
      validRecords: validationReport.validRecords,
      invalidRecords: validationReport.invalidRecords,
      avgCompleteness: validationReport.records.length
        ? Math.round(validationReport.records.reduce((s, r) => s + r.completeness, 0) / validationReport.records.length)
        : 0,
    });
  }

  // ── CSV export helper (client-side, no extra round-trip) ──────────────────
  const downloadValidationCsv = () => {
    if (!validationReport) return;
    const header = ["Record ID", "ULI", "Status", "Completeness %", "Error Count", "Warning Count", "Missing Fields (Errors)", "Missing Fields (Warnings)"];
    const rows = validationReport.records.map(r => [
      r.id,
      r.uli ?? "",
      r.status,
      r.completeness,
      r.errorCount,
      r.warningCount,
      r.errors.join(" | "),
      r.warnings.join(" | "),
    ]);
    const csv = [header, ...rows].map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hmda-validation-${filingYear ?? CURRENT_YEAR}-${valStatusFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ── PDF export helper (client-side jsPDF) ──────────────────────────────────
  const downloadValidationPdf = async () => {
    if (!validationReport) return;
    const { default: jsPDF } = await import("jspdf");
    const { default: autoTable } = await import("jspdf-autotable");
    const doc = new jsPDF({ orientation: "landscape" });
    const yr = filingYear ?? CURRENT_YEAR;
    const tenantName = (tenantSettings as Record<string, unknown> | null | undefined)?.name as string ?? "Your Organization";
    const snapshotDate = new Date().toLocaleDateString();
    const overallCompleteness = validationReport.totalRecords > 0
      ? Math.round(validationReport.records.reduce((s, r) => s + r.completeness, 0) / validationReport.totalRecords)
      : 0;

    // ── Cover page ──────────────────────────────────────────────────────────
    doc.setFillColor(30, 64, 175);
    doc.rect(0, 0, 297, 210, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(28);
    doc.text("HMDA LAR Validation Report", 148.5, 70, { align: "center" });
    doc.setFontSize(16);
    doc.text(tenantName, 148.5, 90, { align: "center" });
    doc.setFontSize(13);
    doc.text(`Filing Year: ${yr}`, 148.5, 110, { align: "center" });
    doc.text(`Report Date: ${snapshotDate}`, 148.5, 122, { align: "center" });
    doc.text(`Overall Completeness: ${overallCompleteness}%`, 148.5, 134, { align: "center" });
    doc.text(`Total Records: ${validationReport.totalRecords}  |  Invalid: ${validationReport.invalidRecords}  |  Valid: ${validationReport.validRecords}`, 148.5, 146, { align: "center" });
    doc.setFontSize(9);
    doc.setTextColor(200, 210, 255);
    doc.text("Confidential — For Internal Compliance Use Only", 148.5, 195, { align: "center" });
    doc.setTextColor(0, 0, 0);

    // ── Page 2: Summary ─────────────────────────────────────────────────────
    doc.addPage();
    doc.setFontSize(16);
    doc.text(`HMDA LAR Validation Report — ${yr}`, 14, 16);
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toLocaleString()}  |  Filter: ${valStatusFilter}`, 14, 23);
    // Summary stats
    doc.setFontSize(12);
    doc.text("Summary", 14, 32);
    autoTable(doc, {
      startY: 35,
      head: [["Total Records", "Valid", "With Errors", "Total Field Gaps"]],
      body: [[
        validationReport.totalRecords,
        validationReport.validRecords,
        validationReport.invalidRecords,
        validationReport.totalErrors + validationReport.totalWarnings,
      ]],
      theme: "grid",
      headStyles: { fillColor: [30, 64, 175] },
    });
    // Top missing fields
    if (validationReport.topMissingFields.length > 0) {
      const afterSummary = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
      doc.setFontSize(12);
      doc.text("Most Common Missing Fields", 14, afterSummary);
      autoTable(doc, {
        startY: afterSummary + 3,
        head: [["Field", "Count"]],
        body: validationReport.topMissingFields.map(f => [f.field, f.count]),
        theme: "striped",
        headStyles: { fillColor: [30, 64, 175] },
      });
    }
    // Per-record table
    const afterFields = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
    doc.setFontSize(12);
    doc.text("Per-Record Validation Details", 14, afterFields);
    autoTable(doc, {
      startY: afterFields + 3,
      head: [["ID", "ULI", "Status", "Completeness", "Errors", "Warnings", "Missing Fields"]],
      body: validationReport.records.map(r => [
        r.id,
        r.uli ?? "—",
        r.status,
        `${r.completeness}%`,
        r.errorCount,
        r.warningCount,
        [...r.errors, ...r.warnings].join(", ") || "—",
      ]),
      theme: "striped",
      headStyles: { fillColor: [30, 64, 175] },
      styles: { fontSize: 8 },
      didParseCell: (data) => {
        if (data.column.index === 4 && data.section === "body" && Number(data.cell.raw) > 0) {
          data.cell.styles.textColor = [185, 28, 28];
          data.cell.styles.fontStyle = "bold";
        }
      },
    });
    doc.save(`hmda-validation-${yr}-${valStatusFilter}.pdf`);
  };

  // ── Fix deep-link + Bulk-fix queue ──────────────────────────────────────────
  const utils2 = trpc.useUtils();
  // fixQueue: ordered list of {id, missingFields} for bulk-fix mode
  const [fixQueue, setFixQueue] = useState<{ id: number; missingFields: string[] }[]>([]);
  const [fixIndex, setFixIndex] = useState(0);
  // fixMissingFields: fields to highlight amber in the form (set when opened via Fix)
  const [fixMissingFields, setFixMissingFields] = useState<string[]>([]);

  const openFixForm = async (recordId: number, missingFields: string[] = []) => {
    try {
      const full = await utils2.hmda.getById.fetch({ id: recordId });
      setEditRecord(full as unknown as FormData);
      setFixMissingFields(missingFields);
      setShowForm(true);
    } catch {
      toast.error("Could not load record for editing");
    }
  };

  const startBulkFix = async () => {
    if (!validationReport) return;
    const errored = validationReport.records
      .filter(r => r.errorCount > 0 && r.status !== "exported")
      .map(r => ({ id: r.id, missingFields: [...r.errors, ...r.warnings] }));
    if (errored.length === 0) {
      toast.info("No records with errors to fix.");
      return;
    }
    setFixQueue(errored);
    setFixIndex(0);
    await openFixForm(errored[0].id, errored[0].missingFields);
  };

  const advanceBulkFix = async () => {
    const nextIndex = fixIndex + 1;
    if (nextIndex >= fixQueue.length) {
      // Queue exhausted
      setFixQueue([]);
      setFixIndex(0);
      setFixMissingFields([]);
      toast.success("All records reviewed! Refreshing validation report…");
      void refetchValidation();
      return;
    }
    setFixIndex(nextIndex);
    await openFixForm(fixQueue[nextIndex].id, fixQueue[nextIndex].missingFields);
  };

  const { data, isLoading, refetch } = trpc.hmda.list.useQuery({
    page,
    pageSize: 20,
    filingYear,
    status: statusFilter as "draft" | "submitted" | "exported" | undefined || undefined,
    search: search || undefined,
  });

  const upsertMutation = trpc.hmda.upsert.useMutation({
    onSuccess: () => {
      toast.success("LAR record saved");
      setShowForm(false);
      setEditRecord(undefined);
      utils.hmda.list.invalidate();
      utils.hmda.getStats.invalidate();
      // Re-validate on save: refresh the Validation Report table in real time
      utils.hmda.larValidationReport.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const submitMutation = trpc.hmda.submit.useMutation({
    onSuccess: () => {
      toast.success("Record marked as submitted");
      utils.hmda.list.invalidate();
      utils.hmda.getStats.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const revertToDraftMutation = trpc.hmda.revertToDraft.useMutation({
    onSuccess: () => {
      toast.success("Record reverted to draft");
      utils.hmda.list.invalidate();
      utils.hmda.getStats.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });
  const [showAnnualFiling, setShowAnnualFiling] = useState(false);
  const [annualFilingStep, setAnnualFilingStep] = useState<"checklist" | "validate" | "export">("checklist");
  const { data: checklistData, isLoading: checklistLoading, refetch: refetchChecklist } = trpc.hmda.preSubmissionChecklist.useQuery(
    { filingYear: filingYear ?? CURRENT_YEAR },
    { enabled: showAnnualFiling && annualFilingStep === "checklist" }
  );
  const [annualFilingDryRun, setAnnualFilingDryRun] = useState<{
    totalRecords: number; validCount: number; invalidCount: number;
    validationErrors: { id: number; missingFields: string[] }[];
  } | null>(null);
  const annualFilingMutation = trpc.hmda.annualFilingExport.useMutation({
    onSuccess: (data) => {
      if (data.dryRun) {
        setAnnualFilingDryRun(data);
      } else {
        if (data.csv) {
          const blob = new Blob([data.csv], { type: "text/plain" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `HMDA_LAR_${data.filingYear}_FINAL.txt`;
          a.click();
          URL.revokeObjectURL(url);
        }
        toast.success(`Annual filing exported: ${data.totalRecords} records marked as exported`);
        setShowAnnualFiling(false);
        setAnnualFilingDryRun(null);
        utils.hmda.list.invalidate();
        utils.hmda.getStats.invalidate();
      }
    },
    onError: (err) => toast.error(err.message),
  });
  // ── Batch 64: Bulk review status ──────────────────────────────────────────
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkStatusTarget, setBulkStatusTarget] = useState<"pending" | "reviewed" | "needs_correction" | "approved">("reviewed");
  const [showBulkConfirm, setShowBulkConfirm] = useState(false);
  const { data: reviewStatuses, refetch: refetchReviewStatuses } = trpc.hmda.listReviewStatuses.useQuery(
    { filingYear: filingYear ?? CURRENT_YEAR },
    { enabled: pageTab === "validation" }
  );
  const reviewStatusMap = Object.fromEntries((reviewStatuses ?? []).map(r => [r.hmdaDataId, r.reviewStatus]));
  const bulkUpdateReviewMutation = trpc.hmda.bulkUpdateReviewStatus.useMutation({
    onSuccess: (data) => {
      toast.success(`Updated ${data.updated} record${data.updated !== 1 ? "s" : ""} to "${data.reviewStatus}"`);
      setSelectedIds(new Set());
      setShowBulkConfirm(false);
      void refetchReviewStatuses();
    },
    onError: (err) => toast.error(err.message),
  });

  //   // ── Batch 65: Review status filter ───────────────────────────────────
  const [valReviewFilter, setValReviewFilter] = useState<"all" | "pending" | "reviewed" | "needs_correction" | "approved">("all");

  // ── Batch 64: Export audit log ──────────────────────────────────────
  const { data: exportLog, refetch: refetchExportLog } = trpc.hmda.listExportLog.useQuery(
    { filingYear: filingYear ?? CURRENT_YEAR, limit: 10 },
    { enabled: showAnnualFiling }
  );

  // Batch 72: Triage History panel
  const [showTriageHistory, setShowTriageHistory] = useState(false);
  const [triageFilterMe, setTriageFilterMe] = useState(false);
  // Batch 74: Date-range filter — 0 = All, 7/30/90 = last N days
  const [triageDateRange, setTriageDateRange] = useState<0 | 7 | 30 | 90>(0);
  const { data: triageHistoryData, isLoading: triageHistoryLoading } = trpc.hmda.listTriageHistoryByYear.useQuery(
    { filingYear: year },
    { enabled: showTriageHistory },
  );
  // Batch 73/75: Triage CSV export — passes sinceDate when a date-range filter is active
  const triageCsvSinceDate = triageDateRange > 0
    ? new Date(Date.now() - triageDateRange * 24 * 60 * 60 * 1000).toISOString()
    : undefined;
  const { refetch: refetchTriageCsv, isFetching: triageCsvFetching } =
    trpc.hmda.triageHistoryCsv.useQuery(
      { filingYear: year, sinceDate: triageCsvSinceDate },
      { enabled: false },
    );
  // Batch 73/74: Pending review count for dismissible banner
  // Batch 74: Persist dismissal to localStorage keyed by filing year
  const BANNER_DISMISS_KEY = `hmda-pending-banner-dismissed-${year}`;
  const [pendingBannerDismissed, setPendingBannerDismissed] = useState(
    () => localStorage.getItem(BANNER_DISMISS_KEY) === "1"
  );
  const dismissBanner = () => {
    localStorage.setItem(BANNER_DISMISS_KEY, "1");
    setPendingBannerDismissed(true);
  };
  const { data: pendingReviewData } = trpc.hmda.pendingReviewCount.useQuery(
    { filingYear: year },
    { staleTime: 60_000 },
  );

  // Batch 77: "Copied!" tooltip state — tracks which row's copy button was last clicked
  const [copiedRowId, setCopiedRowId] = useState<number | null>(null);

  // Batch 77: Deep-link on mount — read ?record= and auto-open the edit dialog
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const recordId = params.get("record");
    if (recordId) {
      const id = parseInt(recordId, 10);
      if (!isNaN(id)) {
        void openFixForm(id);
        // Clean up the URL so refreshing doesn't re-open the dialog
        const url = new URL(window.location.href);
        url.searchParams.delete("record");
        window.history.replaceState({}, "", url.toString());
      }
    }
  // openFixForm is stable (defined above), year is stable for the page lifetime
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const batchPrefillMutation = trpc.hmda.batchPrefillFromDeals.useMutation({
    onSuccess: (data) => {
      if (data.created > 0) {
        toast.success(`Created ${data.created} draft LAR records (${data.skipped} already existed)`);
        utils.hmda.list.invalidate();
        utils.hmda.getStats.invalidate();
        setShowBatchPrefill(false);
        setBatchDryRun(null);
      }
    },
    onError: (err) => toast.error(err.message),
  });
  const deleteMutation = trpc.hmda.delete.useMutation({
    onSuccess: () => {
      toast.success("Record deleted");
      utils.hmda.list.invalidate();
      utils.hmda.getStats.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const handleSave = useCallback((formData: FormData) => {
    upsertMutation.mutate(formData as Parameters<typeof upsertMutation.mutate>[0], {
      onSuccess: () => {
        // Re-validate after each save so the Validation Report stays current
        void refetchValidation();
        // If in bulk-fix mode, auto-advance to the next record
        if (fixQueue.length > 0) {
          void advanceBulkFix();
        }
      },
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [upsertMutation, fixQueue, fixIndex, refetchValidation]);

  const totalPages = data ? Math.ceil(data.total / 20) : 1;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ClipboardList className="h-7 w-7 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">HMDA / LAR Data Collection</h1>
            <p className="text-sm text-muted-foreground">
              Regulation C — Loan Application Register (2024 CFPB Requirements)
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4 mr-1" /> Refresh
          </Button>
          <Button variant="outline" size="sm" onClick={() => { setBatchDryRun(null); setShowBatchPrefill(true); }}>
            <RefreshCw className="h-4 w-4 mr-1" /> Pre-fill from Deals
          </Button>
          <Button variant="outline" size="sm" onClick={() => setShowExport(true)}>
            <Download className="h-4 w-4 mr-1" /> Export LAR
          </Button>
          <Button variant="default" size="sm" onClick={() => { setAnnualFilingDryRun(null); setShowAnnualFiling(true); }}>
            <Upload className="h-4 w-4 mr-1" /> Submit to FFIEC
          </Button>
          <Button size="sm" onClick={() => { setEditRecord(undefined); setShowForm(true); }}>
            <Plus className="h-4 w-4 mr-1" /> New Record
          </Button>
        </div>
      </div>

      {/* Filing deadline countdown banner */}
      {filingDeadlineDays !== null && filingDeadlineDays >= 0 && filingDeadlineDays <= 30 && (
        <div className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-sm font-medium ${filingDeadlineDays <= 7 ? "border-destructive bg-destructive/10 text-destructive" : "border-amber-400 bg-amber-50 text-amber-800 dark:bg-amber-950/30 dark:text-amber-300"}`}>
          <span className="text-lg">{filingDeadlineDays <= 7 ? "\u{1F6A8}" : "\u23F0"}</span>
          <span>
            HMDA filing deadline is <strong>{filingDeadlineDays === 0 ? "today" : `in ${filingDeadlineDays} day${filingDeadlineDays === 1 ? "" : "s"}`}</strong>
            {" "}({filingDeadlineStr}).
            {filingDeadlineDays <= 7 && " Ensure all records are submitted before the deadline."}
          </span>
        </div>
      )}
      {/* Stats */}
      <StatsRow filingYear={filingYear} />

      {/* Batch 73: Dismissible pending review banner */}
      {!pendingBannerDismissed && pendingReviewData && (pendingReviewData.pendingCount + pendingReviewData.needsCorrectionCount) > 0 && (
        <div className="flex items-center justify-between rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-700 px-4 py-3">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <div className="text-sm">
              <span className="font-semibold text-amber-800 dark:text-amber-300">
                {pendingReviewData.pendingCount + pendingReviewData.needsCorrectionCount} records need review
              </span>
              <span className="text-amber-700 dark:text-amber-400 ml-2">
                {pendingReviewData.pendingCount > 0 && `${pendingReviewData.pendingCount} pending`}
                {pendingReviewData.pendingCount > 0 && pendingReviewData.needsCorrectionCount > 0 && " · "}
                {pendingReviewData.needsCorrectionCount > 0 && `${pendingReviewData.needsCorrectionCount} needs correction`}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs border-amber-400 text-amber-800 hover:bg-amber-100 dark:text-amber-300 dark:border-amber-600"
              onClick={() => {
                // Switch to validation tab and set the needs correction filter
                setValReviewFilter("needs_correction");
              }}
            >
              Review now
            </Button>
            <button
              className="text-amber-500 hover:text-amber-700 dark:text-amber-400 dark:hover:text-amber-200 p-1 rounded"
              onClick={() => dismissBanner()}
              aria-label="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Page-level tabs: Records | Validation Report */}
      <Tabs value={pageTab} onValueChange={v => setPageTab(v as "records" | "validation")}>
        <div className="flex items-center justify-between">
          <TabsList>
            <TabsTrigger value="records">Records</TabsTrigger>
            <TabsTrigger value="validation" className="flex items-center gap-1">
              Validation Report
              {validationReport && validationReport.invalidRecords > 0 && (
                <span className="ml-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold px-1.5 py-0.5">
                  {validationReport.invalidRecords}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          {/* Year filter — shared across both tabs */}
          <Select value={filingYear ? String(filingYear) : "all"}
            onValueChange={v => { setFilingYear(v === "all" ? undefined : parseInt(v)); setPage(1); }}>
            <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Years</SelectItem>
              {[CURRENT_YEAR, CURRENT_YEAR - 1, CURRENT_YEAR - 2].map(y => (
                <SelectItem key={y} value={String(y)}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* ── Records tab ─────────────────────────────────────────────── */}
        <TabsContent value="records" className="space-y-4 pt-2">
          {/* Filters */}
          <div className="flex flex-wrap gap-3 items-center">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input className="pl-8 w-48" placeholder="Search ULI..."
                value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
            </div>
            <Select value={statusFilter || "all"}
              onValueChange={v => { setStatusFilter(v === "all" ? "" : v); setPage(1); }}>
              <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="submitted">Submitted</SelectItem>
                <SelectItem value="exported">Exported</SelectItem>
              </SelectContent>
            </Select>
          </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ULI</TableHead>
                <TableHead>Year</TableHead>
                <TableHead>Action Taken</TableHead>
                <TableHead>Purpose</TableHead>
                <TableHead>State</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Completeness</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                    Loading records...
                  </TableCell>
                </TableRow>
              ) : !data?.records.length ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-12">
                    <div className="flex flex-col items-center gap-3">
                      <ClipboardList className="h-10 w-10 text-muted-foreground/40" />
                      <p className="text-muted-foreground">No LAR records found.</p>
                      <Button size="sm" onClick={() => setShowForm(true)}>
                        <Plus className="h-4 w-4 mr-1" /> Create First Record
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                data.records.map((r: HmdaRecord) => (
                  <TableRow key={r.id} className="hover:bg-muted/30">
                    <TableCell className="font-mono text-xs max-w-[140px] truncate">
                      {r.uli ?? <span className="text-muted-foreground italic">—</span>}
                    </TableCell>
                    <TableCell>{r.filingYear}</TableCell>
                    <TableCell className="text-xs">
                      {r.actionTaken ? ACTION_TAKEN_LABELS[r.actionTaken] ?? r.actionTaken : "—"}
                    </TableCell>
                    <TableCell className="text-xs">
                      {r.loanPurpose ? LOAN_PURPOSE_LABELS[r.loanPurpose] ?? r.loanPurpose : "—"}
                    </TableCell>
                    <TableCell>{r.propertyState ?? "—"}</TableCell>
                    <TableCell className="text-xs">
                      {r.loanAmount ? `$${Number(r.loanAmount).toLocaleString()}` : "—"}
                    </TableCell>
                    <TableCell><CompletenessBadge pct={r.completeness} /></TableCell>
                    <TableCell><StatusBadge status={r.status} /></TableCell>
                    <TableCell>
                      <div className="flex gap-1 justify-end">
                        <Button variant="ghost" size="icon" className="h-7 w-7"
                          onClick={() => { setEditRecord(r as unknown as FormData); setShowForm(true); }}>
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        {r.status === "draft" && (
                          <>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-blue-600"
                              title="Submit record"
                              onClick={() => submitMutation.mutate({ id: r.id })}>
                              <Send className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive"
                              title="Delete draft"
                              onClick={() => {
                                if (confirm("Delete this draft record?")) deleteMutation.mutate({ id: r.id });
                              }}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        )}
                        {(r.status === "submitted" || r.status === "exported") && (
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-amber-600"
                            title="Revert to Draft"
                            onClick={() => {
                              if (confirm(`Revert this ${r.status} record back to Draft? This will allow editing but remove it from the next export.`)) {
                                revertToDraftMutation.mutate({ id: r.id });
                              }
                            }}>
                            <RotateCcw className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {data?.total ?? 0} records — Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

        </TabsContent>

        {/* ── Validation Report tab ───────────────────────────────────────── */}
        <TabsContent value="validation" className="space-y-4 pt-2">
          {/* Filter bar */}
          <div className="flex items-center gap-3">
            <Select value={valStatusFilter} onValueChange={v => setValStatusFilter(v as "all" | "draft" | "submitted")}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Draft + Submitted</SelectItem>
                <SelectItem value="draft">Draft only</SelectItem>
                <SelectItem value="submitted">Submitted only</SelectItem>
              </SelectContent>
            </Select>
            {/* Review status filter (Batch 65) */}
            <Select value={valReviewFilter} onValueChange={v => setValReviewFilter(v as typeof valReviewFilter)}>
              <SelectTrigger className="w-44"><SelectValue placeholder="Review Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Review Statuses</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="reviewed">Reviewed</SelectItem>
                <SelectItem value="needs_correction">Needs Correction</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
              </SelectContent>
            </Select>
            {/* Batch 66: Needs Correction quick-filter shortcut */}
            <Button
              variant={valReviewFilter === "needs_correction" ? "default" : "outline"}
              size="sm"
              onClick={() => setValReviewFilter(valReviewFilter === "needs_correction" ? "all" : "needs_correction")}
              className={valReviewFilter === "needs_correction"
                ? "bg-red-600 hover:bg-red-700 text-white border-red-600"
                : "border-red-300 text-red-600 hover:bg-red-50 dark:border-red-700 dark:text-red-400 dark:hover:bg-red-950"}
            >
              <AlertTriangle className="h-3.5 w-3.5 mr-1" />
              Needs Correction
            </Button>
            <Button variant="outline" size="sm" onClick={() => refetchValidation()} disabled={validationLoading}>
              <RefreshCw className={`h-3.5 w-3.5 mr-1 ${validationLoading ? "animate-spin" : ""}`} /> Refresh
            </Button>
            <Button variant="outline" size="sm" onClick={downloadValidationCsv} disabled={!validationReport || validationReport.totalRecords === 0}>
              <Download className="h-3.5 w-3.5 mr-1" /> Download CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => void downloadValidationPdf()} disabled={!validationReport || validationReport.totalRecords === 0}>
              <FileText className="h-3.5 w-3.5 mr-1" /> Download PDF
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                if (!validationReport) return;
                const yr = filingYear ?? CURRENT_YEAR;
                const pdfBase64 = await (async () => {
                  const { default: jsPDF } = await import("jspdf");
                  const { default: autoTable } = await import("jspdf-autotable");
                  const doc = new jsPDF({ orientation: "landscape" });
                  const tn = (tenantSettings as Record<string, unknown> | null | undefined)?.name as string ?? "Your Organization";
                  doc.setFillColor(30, 64, 175); doc.rect(0, 0, 297, 210, "F");
                  doc.setTextColor(255, 255, 255); doc.setFontSize(28);
                  doc.text("HMDA LAR Validation Report", 148.5, 70, { align: "center" });
                  doc.setFontSize(16); doc.text(tn, 148.5, 90, { align: "center" });
                  doc.setFontSize(13);
                  doc.text(`Filing Year: ${yr}`, 148.5, 110, { align: "center" });
                  doc.text(`Report Date: ${new Date().toLocaleDateString()}`, 148.5, 122, { align: "center" });
                  const oc = validationReport.totalRecords > 0 ? Math.round(validationReport.records.reduce((s, r) => s + r.completeness, 0) / validationReport.totalRecords) : 0;
                  doc.text(`Overall Completeness: ${oc}%`, 148.5, 134, { align: "center" });
                  doc.text(`Total: ${validationReport.totalRecords}  |  Invalid: ${validationReport.invalidRecords}  |  Valid: ${validationReport.validRecords}`, 148.5, 146, { align: "center" });
                  doc.setFontSize(9); doc.setTextColor(200, 210, 255);
                  doc.text("Confidential — For Internal Compliance Use Only", 148.5, 195, { align: "center" });
                  doc.addPage(); doc.setTextColor(0, 0, 0); doc.setFontSize(14);
                  doc.text(`HMDA Validation — ${yr}`, 14, 16);
                  autoTable(doc, { startY: 20, head: [["Total","Valid","Errors","Gaps"]], body: [[validationReport.totalRecords, validationReport.validRecords, validationReport.invalidRecords, validationReport.totalErrors + validationReport.totalWarnings]], headStyles: { fillColor: [30, 64, 175] } });
                  const y2 = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
                  autoTable(doc, { startY: y2, head: [["ID","ULI","Status","Completeness","Errors","Warnings","Missing Fields"]], body: validationReport.records.map(r => [r.id, r.uli ?? "—", r.status, `${r.completeness}%`, r.errorCount, r.warningCount, [...r.errors, ...r.warnings].join(", ") || "—"]), headStyles: { fillColor: [30, 64, 175] }, styles: { fontSize: 7 } });
                  return doc.output("datauristring").split(",")[1];
                })();
                emailReportMutation.mutate({ filingYear: yr, pdfBase64 });
              }}
              disabled={!validationReport || validationReport.totalRecords === 0 || emailReportMutation.isPending}
            >
              <Mail className="h-3.5 w-3.5 mr-1" /> {emailReportMutation.isPending ? "Sending…" : "Email Report"}
            </Button>
            <Button
              variant="default"
              size="sm"
              onClick={() => void startBulkFix()}
              disabled={!validationReport || validationReport.invalidRecords === 0}
              title={`Open all ${validationReport?.invalidRecords ?? 0} records with errors one-by-one`}
            >
              <Pencil className="h-3.5 w-3.5 mr-1" /> Fix All Errors ({validationReport?.invalidRecords ?? 0})
            </Button>
            {validationReport && (
              <span className="text-sm text-muted-foreground ml-auto">
                {validationReport.totalRecords} records &mdash; {validationReport.validRecords} valid, {validationReport.invalidRecords} with errors
              </span>
            )}
          </div>

          {/* Summary stat cards + sparkline */}
          {validationReport && (() => {
            // Build inline SVG sparkline from snapshot data
            const pts = snapshotData ?? [];
            const SparkLine = () => {
              if (pts.length < 2) return <span className="text-xs text-muted-foreground">Not enough data yet</span>;
              const vals = pts.map(p => parseFloat(String(p.avgCompleteness)));
              const W = 80, H = 28;
              const minV = Math.min(...vals, goalPct) - 2;
              const maxV = Math.max(...vals, goalPct) + 2;
              const toY = (v: number) => H - ((v - minV) / (maxV - minV || 1)) * H;
              const points = vals.map((v, i) => {
                const x = (i / (vals.length - 1)) * W;
                return `${x},${toY(v)}`;
              }).join(" ");
              const last = vals[vals.length - 1];
              const prev = vals[vals.length - 2];
              const trend = last > prev ? "↑" : last < prev ? "↓" : "→";
              const trendColor = last > prev ? "text-green-600" : last < prev ? "text-destructive" : "text-muted-foreground";
              const goalY = toY(goalPct);
              return (
                <div className="flex items-center gap-1.5">
                  <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="overflow-visible">
                    <line x1="0" y1={goalY} x2={W} y2={goalY} stroke="#f59e0b" strokeWidth="1" strokeDasharray="3,2" />
                    <polyline fill="none" stroke="currentColor" strokeWidth="1.5" className="text-primary" points={points} />
                    {vals.map((v, i) => {
                      const x = (i / (vals.length - 1)) * W;
                      return <circle key={i} cx={x} cy={toY(v)} r="2" className="fill-primary" />;
                    })}
                  </svg>
                  <span className={`text-xs font-semibold ${trendColor}`}>{trend} {last.toFixed(0)}%</span>
                </div>
              );
            };
            return (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="border rounded-lg p-3 space-y-1">
                  <p className="text-xs text-muted-foreground">Total Records</p>
                  <p className="text-2xl font-bold">{validationReport.totalRecords}</p>
                </div>
                <div className="border rounded-lg p-3 space-y-1">
                  <p className="text-xs text-muted-foreground">Valid</p>
                  <p className="text-2xl font-bold text-green-600">{validationReport.validRecords}</p>
                </div>
                <div className="border rounded-lg p-3 space-y-1">
                  <p className="text-xs text-muted-foreground">With Errors</p>
                  <p className={`text-2xl font-bold ${validationReport.invalidRecords > 0 ? "text-destructive" : "text-green-600"}`}>{validationReport.invalidRecords}</p>
                </div>
                <div className="border rounded-lg p-3 space-y-1">
                  <p className="text-xs text-muted-foreground">Completeness Trend (8wk)</p>
                  <SparkLine />
                </div>
              </div>
            );
          })()}

          {/* Top missing fields */}
          {validationReport && validationReport.topMissingFields.length > 0 && (
            <Card>
              <CardHeader className="pb-2 pt-4 px-4">
                <CardTitle className="text-sm">Most Common Missing Fields</CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4">
                <div className="flex flex-wrap gap-2">
                  {validationReport.topMissingFields.map(f => (
                    <span key={f.field} className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium">
                      {f.field} <span className="text-muted-foreground">({f.count})</span>
                    </span>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Stacked bar chart: missing fields by category */}
          {validationReport && validationReport.totalRecords > 0 && (() => {
            const CATEGORIES: Record<string, string[]> = {
              "Loan Info": ["loanType", "loanPurpose", "occupancyType", "loanAmount", "lienStatus", "hoepaStatus"],
              "Property": ["propertyState", "propertyCounty", "censusTract"],
              "Applicant": ["applicantEthnicity", "applicantRace", "applicantSex"],
              "Action": ["actionTaken", "actionTakenDate"],
              "Identity": ["lei", "uli", "applicationDate"],
            };
            const catCounts = Object.entries(CATEGORIES).map(([cat, fields]) => ({
              cat,
              count: validationReport.topMissingFields.filter(f => fields.includes(f.field)).reduce((s, f) => s + f.count, 0),
            })).filter(c => c.count > 0);
            if (catCounts.length === 0) return null;
            const maxCount = Math.max(...catCounts.map(c => c.count));
            const COLORS = ["bg-red-400", "bg-orange-400", "bg-amber-400", "bg-blue-400", "bg-violet-400"];
            return (
              <Card>
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardTitle className="text-sm">Missing Fields by Category</CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 space-y-2">
                  {catCounts.map((c, i) => (
                    <div key={c.cat}
                      className={`flex items-center gap-3 rounded cursor-pointer px-1 py-0.5 transition-colors ${valCategoryFilter === c.cat ? "bg-muted/60 ring-1 ring-primary/30" : "hover:bg-muted/40"}`}
                      onClick={() => setCategoryFilter(prev => prev === c.cat ? null : c.cat)}
                      title={valCategoryFilter === c.cat ? "Click to clear filter" : `Filter table by ${c.cat}`}
                    >
                      <span className="w-20 text-xs text-muted-foreground shrink-0">{c.cat}</span>
                      <div className="flex-1 h-4 rounded bg-muted overflow-hidden">
                        <div
                          className={`h-full rounded ${COLORS[i % COLORS.length]} transition-all`}
                          style={{ width: `${Math.round((c.count / maxCount) * 100)}%` }}
                        />
                      </div>
                      <span className="w-8 text-xs font-medium text-right">{c.count}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            );
          })()}
          {/* Per-record table */}
          {valCategoryFilter && (
            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">Filtered by category:</span>
              <span className="rounded-full bg-primary/10 text-primary px-2 py-0.5 font-medium">{valCategoryFilter}</span>
              <button className="text-muted-foreground hover:text-foreground text-xs underline" onClick={() => setCategoryFilter(null)}>Clear</button>
            </div>
          )}
          {/* Review filter active badge (Batch 65) */}
          {valReviewFilter !== "all" && (
            <div className="flex items-center gap-2 text-sm flex-wrap">
              <span className="text-muted-foreground">Review filter:</span>
              <span className="rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 px-2 py-0.5 font-medium">
                {valReviewFilter === "needs_correction" ? "Needs Correction" : valReviewFilter.charAt(0).toUpperCase() + valReviewFilter.slice(1)}
              </span>
              {/* Batch 68: Select-all shortcut — only shown when filter is needs_correction */}
              {valReviewFilter === "needs_correction" && (() => {
                const needsCorrectionIds = filteredRecs
                  .filter(r => r.reviewStatus === "needs_correction")
                  .map(r => r.id);
                const allSelected = needsCorrectionIds.length > 0 &&
                  needsCorrectionIds.every(id => selectedIds.has(id));
                return needsCorrectionIds.length > 0 ? (
                  <button
                    className="text-amber-700 dark:text-amber-400 hover:text-amber-900 dark:hover:text-amber-200 text-xs underline font-medium"
                    onClick={() => {
                      if (allSelected) {
                        setSelectedIds(new Set());
                      } else {
                        setSelectedIds(new Set(needsCorrectionIds));
                      }
                    }}
                  >
                    {allSelected
                      ? `Deselect all (${needsCorrectionIds.length})`
                      : `Select all ${needsCorrectionIds.length} Needs Correction`}
                  </button>
                ) : null;
              })()}
              <button className="text-muted-foreground hover:text-foreground text-xs underline" onClick={() => setValReviewFilter("all")}>Clear</button>
            </div>
          )}
          {/* Batch 69: Review Complete banner — shown when all visible records are Reviewed or Approved */}
          {(() => {
            if (!validationReport?.records.length) return null;
            const allRecs = valCategoryFilter
              ? validationReport.records.filter(r =>
                  [...r.errors, ...r.warnings].some(f =>
                    ["loanType","loanPurpose","occupancyType","loanAmount","lienStatus","hoepaStatus",
                     "propertyState","propertyCounty","censusTract",
                     "applicantEthnicity","applicantRace","applicantSex",
                     "actionTaken","actionTakenDate",
                     "lei","uli","applicationDate"].some(cf => f.toLowerCase().includes(cf.toLowerCase()))
                  )
                )
              : validationReport.records;
            const visibleRecs = valReviewFilter === "all"
              ? allRecs
              : allRecs.filter(r => {
                  const rs = reviewStatusMap[r.id];
                  if (valReviewFilter === "pending") return !rs || rs === "pending";
                  return rs === valReviewFilter;
                });
            if (visibleRecs.length === 0) return null;
            const allDone = visibleRecs.every(r => {
              const rs = reviewStatusMap[r.id];
              return rs === "reviewed" || rs === "approved";
            });
            if (!allDone) return null;
            // Batch 70: IDs of all visible records not yet reviewed/approved (for Mark all as Reviewed)
            const unreviewedVisibleIds = visibleRecs
              .filter(r => {
                const rs = reviewStatusMap[r.id];
                return rs !== "reviewed" && rs !== "approved";
              })
              .map(r => r.id);
            return (
              <div className="flex items-start gap-3 rounded-lg border border-green-300 dark:border-green-700 bg-green-50 dark:bg-green-950/30 px-4 py-3">
                <PartyPopper className="h-5 w-5 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-green-800 dark:text-green-300">
                    Review complete — all {visibleRecs.length} visible record{visibleRecs.length !== 1 ? "s" : ""} marked Reviewed or Approved
                  </p>
                  <p className="text-xs text-green-700 dark:text-green-400 mt-0.5">
                    You’re ready to proceed to Annual Filing export.
                  </p>
                  <div className="flex items-center gap-2 mt-2 flex-wrap">
                    {/* Batch 70: Jump to Annual Filing */}
                    <button
                      className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md bg-green-700 dark:bg-green-600 text-white hover:bg-green-800 dark:hover:bg-green-700"
                      onClick={() => { setAnnualFilingDryRun(null); setShowAnnualFiling(true); }}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Jump to Annual Filing
                    </button>
                    {/* Batch 70: Mark all as Reviewed — only shown when some visible records are not yet reviewed */}
                    {unreviewedVisibleIds.length > 0 && (
                      <button
                        className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md border border-green-600 dark:border-green-500 text-green-800 dark:text-green-300 hover:bg-green-100 dark:hover:bg-green-900/30 disabled:opacity-50"
                        disabled={bulkUpdateReviewMutation.isPending}
                        onClick={() => bulkUpdateReviewMutation.mutate({ ids: unreviewedVisibleIds, reviewStatus: "reviewed" })}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {bulkUpdateReviewMutation.isPending ? "Marking…" : `Mark all ${unreviewedVisibleIds.length} as Reviewed`}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
          {/* Bulk action bar (Batch 64) */}
          {selectedIds.size > 0 && (
            <div className="flex items-center gap-3 flex-wrap rounded-md border border-primary/30 bg-primary/5 px-3 py-2">
              <span className="text-sm font-medium">{selectedIds.size} record{selectedIds.size !== 1 ? "s" : ""} selected</span>
              {/* Batch 67: Resolved shortcut — marks all selected Needs-Correction records as Reviewed in one click */}
              {Array.from(selectedIds).some(id => {
                const rec = filteredRecs.find(r => r.id === id);
                return rec?.reviewStatus === "needs_correction";
              }) && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 border-green-500 text-green-700 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/20"
                  disabled={bulkUpdateReviewMutation.isPending}
                  onClick={() => {
                    setBulkStatusTarget("reviewed");
                    setShowBulkConfirm(true);
                  }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                  Resolve Selected
                </Button>
              )}
              <Select value={bulkStatusTarget} onValueChange={v => setBulkStatusTarget(v as typeof bulkStatusTarget)}>
                <SelectTrigger className="w-44 h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="reviewed">Mark as Reviewed</SelectItem>
                  <SelectItem value="approved">Mark as Approved</SelectItem>
                  <SelectItem value="needs_correction">Needs Correction</SelectItem>
                  <SelectItem value="pending">Reset to Pending</SelectItem>
                </SelectContent>
              </Select>
              <Button size="sm" className="h-8" onClick={() => setShowBulkConfirm(true)} disabled={bulkUpdateReviewMutation.isPending}>
                Apply to {selectedIds.size} record{selectedIds.size !== 1 ? "s" : ""}
              </Button>
              <Button size="sm" variant="ghost" className="h-8" onClick={() => setSelectedIds(new Set())}>
                Clear
              </Button>
            </div>
          )}
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8 px-2">
                      <Checkbox
                        checked={validationReport?.records && validationReport.records.length > 0 && validationReport.records.every(r => selectedIds.has(r.id))}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setSelectedIds(new Set(validationReport?.records.map(r => r.id) ?? []));
                          } else {
                            setSelectedIds(new Set());
                          }
                        }}
                        aria-label="Select all"
                      />
                    </TableHead>
                    <TableHead className="w-12">#</TableHead>
                    <TableHead>ULI</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Review</TableHead>
                    <TableHead>Completeness</TableHead>
                    <TableHead>Errors</TableHead>
                    <TableHead>Warnings</TableHead>
                    <TableHead>Missing Fields</TableHead>
                    <TableHead className="w-16 text-right">Fix</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {validationLoading ? (
                    <TableRow><TableCell colSpan={10} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
                  ) : !validationReport?.records.length ? (
                    <TableRow><TableCell colSpan={10} className="text-center py-8 text-muted-foreground">No draft or submitted records for {filingYear ?? CURRENT_YEAR}.</TableCell></TableRow>
                  ) : (
                    (() => {
                      const CAT_FIELDS: Record<string, string[]> = {
                        "Loan Info": ["loanType", "loanPurpose", "occupancyType", "loanAmount", "lienStatus", "hoepaStatus"],
                        "Property": ["propertyState", "propertyCounty", "censusTract"],
                        "Applicant": ["applicantEthnicity", "applicantRace", "applicantSex"],
                        "Action": ["actionTaken", "actionTakenDate"],
                        "Identity": ["lei", "uli", "applicationDate"],
                      };
                      const catFiltered = valCategoryFilter
                        ? validationReport.records.filter(r =>
                            [...r.errors, ...r.warnings].some(f =>
                              (CAT_FIELDS[valCategoryFilter] ?? []).some(cf => f.toLowerCase().includes(cf.toLowerCase()))
                            )
                          )
                        : validationReport.records;
                      // Batch 65: review status filter
                      const filteredRecs = valReviewFilter === "all"
                        ? catFiltered
                        : catFiltered.filter(r => {
                            const rs = reviewStatusMap[r.id];
                            if (valReviewFilter === "pending") return !rs || rs === "pending";
                            return rs === valReviewFilter;
                          });
                      return filteredRecs.map(rec => (
                      <TableRow key={rec.id} className={rec.isValid ? "" : "bg-red-50/40 dark:bg-red-950/20"}>
                        <TableCell className="px-2">
                          <Checkbox
                            checked={selectedIds.has(rec.id)}
                            onCheckedChange={(checked) => {
                              const next = new Set(selectedIds);
                              if (checked) next.add(rec.id); else next.delete(rec.id);
                              setSelectedIds(next);
                            }}
                            aria-label={`Select record ${rec.id}`}
                          />
                        </TableCell>
                        <TableCell className="font-mono text-xs">{rec.id}</TableCell>
                        <TableCell className="font-mono text-xs max-w-[140px] truncate">
                          {rec.uli ?? <span className="text-muted-foreground italic">no ULI</span>}
                        </TableCell>
                        <TableCell><StatusBadge status={rec.status as "draft" | "submitted" | "exported"} /></TableCell>
                        <TableCell>
                          {(() => {
                            const rs = reviewStatusMap[rec.id];
                            if (!rs || rs === "pending") return <span className="text-xs text-muted-foreground">Pending</span>;
                            if (rs === "reviewed") return <span className="text-xs rounded px-1.5 py-0.5 bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300">Reviewed</span>;
                            if (rs === "approved") return <span className="text-xs rounded px-1.5 py-0.5 bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300">Approved</span>;
                            if (rs === "needs_correction") return <span className="text-xs rounded px-1.5 py-0.5 bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300">Needs Fix</span>;
                            return <span className="text-xs text-muted-foreground">{rs}</span>;
                          })()}
                        </TableCell>
                        <TableCell><CompletenessBadge pct={rec.completeness} /></TableCell>
                        <TableCell>
                          {rec.errorCount > 0
                            ? <span className="font-semibold text-destructive">{rec.errorCount}</span>
                            : <span className="text-green-600">0</span>}
                        </TableCell>
                        <TableCell>
                          {rec.warningCount > 0
                            ? <span className="font-semibold text-amber-600">{rec.warningCount}</span>
                            : <span className="text-muted-foreground">0</span>}
                        </TableCell>
                        <TableCell className="max-w-xs">
                          {rec.errors.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {rec.errors.map(e => (
                                <span key={e} className="rounded bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300 text-[10px] px-1.5 py-0.5">{e}</span>
                              ))}
                              {rec.warnings.map(w => (
                                <span key={w} className="rounded bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 text-[10px] px-1.5 py-0.5">{w}</span>
                              ))}
                            </div>
                          )}
                          {rec.errors.length === 0 && rec.warnings.length === 0 && (
                            <span className="text-xs text-green-600 flex items-center gap-1"><CheckCircle2 className="h-3 w-3" /> Complete</span>
                          )}
                          {rec.errors.length === 0 && rec.warnings.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {rec.warnings.map(w => (
                                <span key={w} className="rounded bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 text-[10px] px-1.5 py-0.5">{w}</span>
                              ))}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {rec.status !== "exported" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-primary"
                              title="Open in editor"
                              onClick={() => void openFixForm(rec.id, [...rec.errors, ...rec.warnings])}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  })()
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Batch 72/73: Triage History Panel */}
      <Card className="border-slate-200 dark:border-slate-700">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-muted-foreground" />
              <CardTitle className="text-sm font-semibold">Triage History</CardTitle>
              <span className="text-xs text-muted-foreground">— review status changes for {year}</span>
              {/* Batch 75: Row-count badge — rendered after displayEntries is computed below */}
            </div>
            <div className="flex items-center gap-2">
              {/* Batch 74: Date-range filter pill group */}
              <div className="flex items-center gap-0.5 rounded-md border border-input bg-background px-1 h-7">
                {([0, 7, 30, 90] as const).map(d => (
                  <button
                    key={d}
                    className={`h-5 px-2 text-xs rounded transition-colors ${
                      triageDateRange === d
                        ? "bg-primary text-primary-foreground font-medium"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                    onClick={() => setTriageDateRange(d)}
                  >
                    {d === 0 ? "All" : `${d}d`}
                  </button>
                ))}
              </div>
              {/* Batch 73: Reviewed-by-me filter */}
              <Button
                variant={triageFilterMe ? "default" : "outline"}
                size="sm"
                className="h-7 text-xs"
                onClick={() => setTriageFilterMe(v => !v)}
              >
                <User className="h-3 w-3 mr-1" />
                {triageFilterMe ? "My reviews ✓" : "Reviewed by me"}
              </Button>
              {/* Batch 76: Reset filters — only visible when any filter is active */}
              {(triageDateRange !== 0 || triageFilterMe) && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs text-muted-foreground hover:text-foreground"
                  onClick={() => { setTriageDateRange(0); setTriageFilterMe(false); }}
                  title="Clear all filters"
                >
                  <X className="h-3 w-3 mr-1" />
                  Reset filters
                </Button>
              )}
              {/* Batch 77: Copy all visible deep-links as newline-separated list */}
              {showTriageHistory && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs text-muted-foreground hover:text-foreground"
                  title="Copy all visible record links"
                  onClick={() => {
                    const entries = triageHistoryData?.entries ?? [];
                    const cutoff = triageDateRange > 0
                      ? Date.now() - triageDateRange * 24 * 60 * 60 * 1000
                      : null;
                    const visible = entries.filter(e => {
                      if (triageFilterMe && e.reviewerEmail !== user?.email && e.reviewerName !== user?.name) return false;
                      if (cutoff && e.updatedAt && new Date(e.updatedAt).getTime() < cutoff) return false;
                      return true;
                    });
                    if (visible.length === 0) { toast.info("No visible entries to copy."); return; }
                    const links = visible
                      .map(e => `${window.location.origin}/hmda?year=${year}&record=${e.hmdaDataId}`)
                      .join("\n");
                    navigator.clipboard.writeText(links)
                      .then(() => toast.success(`Copied ${visible.length} link${visible.length !== 1 ? "s" : ""} to clipboard.`))
                      .catch(() => toast.error("Could not copy links."));
                  }}
                >
                  <Copy className="h-3 w-3 mr-1" />
                  Copy all links
                </Button>
              )}
              {/* Batch 73/76: CSV export — filename includes active filter summary */}
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                disabled={triageCsvFetching}
                onClick={async () => {
                  const result = await refetchTriageCsv();
                  const csv = result.data?.csv;
                  if (!csv) { toast.error("No triage history to export."); return; }
                  const blob = new Blob([csv], { type: "text/csv" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  // Batch 76: build a self-describing filename from active filters
                  const rangeSuffix = triageDateRange > 0 ? `-last${triageDateRange}d` : "";
                  const meSuffix = triageFilterMe ? "-mine" : "";
                  a.download = `hmda-triage-history-${year}${rangeSuffix}${meSuffix}.csv`;
                  a.href = url;
                  a.click();
                  URL.revokeObjectURL(url);
                  toast.success("Triage history CSV downloaded.");
                }}
              >
                <Download className="h-3 w-3 mr-1" />
                {triageCsvFetching ? "Exporting…" : "Export CSV"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs"
                onClick={() => setShowTriageHistory(v => !v)}
              >
                {showTriageHistory ? "Hide" : "Show"}
              </Button>
            </div>
          </div>
        </CardHeader>
        {showTriageHistory && (
          <CardContent className="pt-0">
            {triageHistoryLoading ? (
              <p className="text-xs text-muted-foreground py-4 text-center">Loading history…</p>
            ) : !triageHistoryData?.entries.length ? (
              <p className="text-xs text-muted-foreground py-4 text-center">No triage activity recorded yet for {year}.</p>
            ) : (() => {
              // Batch 74: apply date-range + reviewed-by-me filters
              const cutoff = triageDateRange > 0
                ? Date.now() - triageDateRange * 24 * 60 * 60 * 1000
                : null;
              const displayEntries = (triageHistoryData?.entries ?? []).filter(e => {
                if (triageFilterMe && e.reviewerEmail !== user?.email && e.reviewerName !== user?.name) return false;
                if (cutoff && e.updatedAt && new Date(e.updatedAt).getTime() < cutoff) return false;
                return true;
              });
              // Batch 75: Row-count badge shown inline before the table
              const totalEntries = triageHistoryData?.entries.length ?? 0;
              const rowCountBadge = (
                <span className="text-xs text-muted-foreground">
                  {displayEntries.length === totalEntries
                    ? `${totalEntries} ${totalEntries === 1 ? 'entry' : 'entries'}`
                    : `${displayEntries.length} of ${totalEntries} entries`}
                </span>
              );
              const emptyMsg = triageFilterMe && triageDateRange > 0
                ? `No triage activity by you in the last ${triageDateRange} days for ${year}.`
                : triageFilterMe
                ? `No triage activity by you for ${year}.`
                : triageDateRange > 0
                ? `No triage activity in the last ${triageDateRange} days for ${year}.`
                : `No triage activity recorded yet for ${year}.`;
              return displayEntries.length === 0 ? (
                <div>
                  <div className="flex justify-end pb-1">{rowCountBadge}</div>
                  <p className="text-xs text-muted-foreground py-4 text-center">{emptyMsg}</p>
                </div>
              ) : (
              <div>
                <div className="flex justify-end pb-1">{rowCountBadge}</div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs w-32">Application #</TableHead>
                    <TableHead className="text-xs w-36">Status Set</TableHead>
                    <TableHead className="text-xs">Reviewer</TableHead>
                    <TableHead className="text-xs w-44">Changed At</TableHead>
                    <TableHead className="text-xs">Notes</TableHead>
                    {/* Batch 76: Copy link column */}
                    <TableHead className="text-xs w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayEntries.map(entry => (
                    <TableRow key={entry.id} className="text-xs">
                      {/* Batch 74: Jump-to-record — opens the edit dialog */}
                      <TableCell className="font-mono">
                        <button
                          className="text-primary underline underline-offset-2 hover:text-primary/80 text-left"
                          onClick={() => openFixForm(entry.hmdaDataId)}
                          title="Open record for editing"
                        >
                          {entry.applicationNumber ?? `ID ${entry.hmdaDataId}`}
                        </button>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={{
                            reviewed: "border-green-500 text-green-700 dark:text-green-400",
                            approved: "border-blue-500 text-blue-700 dark:text-blue-400",
                            needs_correction: "border-red-500 text-red-700 dark:text-red-400",
                            pending: "border-amber-500 text-amber-700 dark:text-amber-400",
                          }[entry.reviewStatus] ?? ""}
                        >
                          {entry.reviewStatus.replace("_", " ")}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <User className="h-3 w-3 text-muted-foreground" />
                          <span>{entry.reviewerName ?? entry.reviewerEmail ?? "Unknown"}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {entry.updatedAt ? new Date(entry.updatedAt).toLocaleString() : "—"}
                      </TableCell>
                      <TableCell className="text-muted-foreground max-w-xs truncate">
                        {entry.notes ?? "—"}
                      </TableCell>
                      {/* Batch 76/77: Copy deep-link with "Copied!" tooltip */}
                      <TableCell>
                        <div className="relative inline-flex items-center">
                          <button
                            className="text-muted-foreground hover:text-foreground transition-colors"
                            title="Copy link to this record"
                            onClick={() => {
                              const url = `${window.location.origin}/hmda?year=${year}&record=${entry.hmdaDataId}`;
                              navigator.clipboard.writeText(url).then(() => {
                                setCopiedRowId(entry.hmdaDataId);
                                setTimeout(() => setCopiedRowId(null), 1500);
                                toast.success("Link copied to clipboard.");
                              }).catch(() => {
                                toast.error("Could not copy link.");
                              });
                            }}
                          >
                            <Link2 className="h-3 w-3" />
                          </button>
                          {copiedRowId === entry.hmdaDataId && (
                            <span className="absolute -top-6 left-1/2 -translate-x-1/2 bg-foreground text-background text-[10px] px-1.5 py-0.5 rounded whitespace-nowrap pointer-events-none z-10">
                              Copied!
                            </span>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </div>
              );
            })()}
          </CardContent>
        )}
      </Card>

      {/* HMDA Compliance Note */}
      <Card className="border-amber-200 bg-amber-50 dark:bg-amber-950/20">
        <CardContent className="pt-4 pb-4">
          <div className="flex gap-3">
            <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm flex-1">
              <p className="font-medium text-amber-800 dark:text-amber-400">HMDA Filing Reminder</p>
              <p className="text-amber-700 dark:text-amber-500 mt-1">
                Annual LAR submissions are due to the CFPB by March 1 of the year following the collection year.
                Ensure all records are marked "Submitted" before exporting the FFIEC pipe-delimited file for upload
                to the <a href="https://ffiec.cfpb.gov" target="_blank" rel="noopener noreferrer" className="underline">HMDA Filing Platform</a>.
              </p>
              {/* Batch 75: Clear banner dismissal link */}
              {pendingBannerDismissed && (
                <p className="mt-2">
                  <button
                    className="text-xs text-amber-600 dark:text-amber-400 underline underline-offset-2 hover:text-amber-800 dark:hover:text-amber-200"
                    onClick={() => {
                      localStorage.removeItem(BANNER_DISMISS_KEY);
                      setPendingBannerDismissed(false);
                    }}
                  >
                    Re-show pending review banner for {year}
                  </button>
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Form Dialog */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {editRecord?.id
                ? (editRecord.status === "submitted" || editRecord.status === "exported")
                  ? <><Lock className="h-4 w-4 text-amber-500" /> View LAR Record (Read Only)</>
                  : "Edit LAR Record"
                : "New LAR Record"}
            </DialogTitle>
          </DialogHeader>
          {/* Bulk-fix progress banner */}
          {fixQueue.length > 0 && (
            <div className="flex items-center justify-between rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-3 py-2 text-sm">
              <span className="text-amber-800 dark:text-amber-300 font-medium">
                Bulk Fix — Record {fixIndex + 1} of {fixQueue.length}
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => { setFixQueue([]); setFixIndex(0); setFixMissingFields([]); setShowForm(false); setEditRecord(undefined); }}>
                  Stop
                </Button>
                <Button size="sm" variant="outline" onClick={() => void advanceBulkFix()}>
                  Skip →
                </Button>
              </div>
            </div>
          )}
          <LarForm
            initialData={editRecord}
            onSave={handleSave}
            highlightFields={fixMissingFields}
            readOnly={editRecord?.status === "submitted" || editRecord?.status === "exported"}
            onClose={() => { setShowForm(false); setEditRecord(undefined); setFixMissingFields([]); if (fixQueue.length > 0) { setFixQueue([]); setFixIndex(0); } }}
          />
        </DialogContent>
      </Dialog>

      {/* Export Dialog */}
      <Dialog open={showExport} onOpenChange={setShowExport}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Download className="h-5 w-5" /> Export LAR File
            </DialogTitle>
          </DialogHeader>
          <ExportDialog onClose={() => setShowExport(false)} />
        </DialogContent>
      </Dialog>

      {/* Annual Filing Export Dialog */}
      <Dialog open={showAnnualFiling} onOpenChange={(open) => { setShowAnnualFiling(open); if (!open) setAnnualFilingDryRun(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5" /> Submit to FFIEC — Annual Filing Export
            </DialogTitle>
            <DialogDescription>
              Validates all submitted records for the selected filing year, generates the final FFIEC pipe-delimited LAR file, and marks records as exported.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {annualFilingStep === "checklist" ? (
              <>
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    Pre-flight checks for <strong>{filingYear ?? CURRENT_YEAR}</strong>. All checks must pass before generating the final LAR file.
                  </p>
                  {checklistLoading ? (
                    <div className="space-y-2">
                      {[...Array(6)].map((_, i) => (
                        <div key={i} className="h-10 bg-muted rounded animate-pulse" />
                      ))}
                    </div>
                  ) : checklistData ? (
                    <div className="space-y-1.5">
                      {checklistData.checks.map(check => (
                        <div key={check.id} className={`flex items-start gap-2.5 rounded p-2.5 text-sm ${
                          check.status === "pass" ? "bg-green-50 dark:bg-green-950/30" :
                          check.status === "fail" ? "bg-red-50 dark:bg-red-950/30" :
                          "bg-amber-50 dark:bg-amber-950/30"
                        }`}>
                          {check.status === "pass" ? (
                            <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-green-600" />
                          ) : check.status === "fail" ? (
                            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-red-600" />
                          ) : (
                            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-amber-600" />
                          )}
                          <div className="min-w-0">
                            <p className={`font-medium ${
                              check.status === "pass" ? "text-green-800 dark:text-green-300" :
                              check.status === "fail" ? "text-red-800 dark:text-red-300" :
                              "text-amber-800 dark:text-amber-300"
                            }`}>{check.label}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">{check.message}</p>
                          </div>
                        </div>
                      ))}
                      <div className="flex items-center gap-3 pt-1 text-xs text-muted-foreground">
                        <span className="text-green-700 dark:text-green-400">{checklistData.passCount} passed</span>
                        {checklistData.failCount > 0 && <span className="text-red-700 dark:text-red-400">{checklistData.failCount} failed</span>}
                        {checklistData.warnCount > 0 && <span className="text-amber-700 dark:text-amber-400">{checklistData.warnCount} warnings</span>}
                      </div>
                    </div>
                  ) : null}
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => { setShowAnnualFiling(false); setAnnualFilingStep("checklist"); }}>Cancel</Button>
                  <Button variant="outline" size="sm" onClick={() => refetchChecklist()} disabled={checklistLoading}>
                    <RefreshCw className={`h-3.5 w-3.5 mr-1 ${checklistLoading ? "animate-spin" : ""}`} /> Refresh
                  </Button>
                  <Button
                    onClick={() => setAnnualFilingStep("validate")}
                    disabled={!checklistData || checklistData.failCount > 0}
                  >
                    {checklistData?.failCount === 0 ? "Continue to Validation" : `${checklistData?.failCount ?? "…"} check(s) failed`}
                  </Button>
                </DialogFooter>
              </>
            ) : !annualFilingDryRun ? (
              <>
                <p className="text-sm text-muted-foreground">
                  Step 2: Run validation to check all submitted records for missing required fields before generating the final LAR file.
                  Filing year: <strong>{filingYear ?? CURRENT_YEAR}</strong>
                </p>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setAnnualFilingStep("checklist")}>Back</Button>
                  <Button variant="outline" onClick={() => { setShowAnnualFiling(false); setAnnualFilingStep("checklist"); }}>Cancel</Button>
                  <Button
                    onClick={() => annualFilingMutation.mutate({ filingYear: filingYear ?? CURRENT_YEAR, dryRun: true })}
                    disabled={annualFilingMutation.isPending}
                  >
                    {annualFilingMutation.isPending ? "Validating..." : "Run Validation"}
                  </Button>
                </DialogFooter>
              </>
            ) : (
              <>
                <div className="rounded-md border p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-green-600" />
                    <span className="font-medium">Validation Summary — {filingYear ?? CURRENT_YEAR}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="rounded bg-muted p-2">
                      <div className="text-2xl font-bold">{annualFilingDryRun.totalRecords}</div>
                      <div className="text-xs text-muted-foreground">Total Records</div>
                    </div>
                    <div className="rounded bg-green-50 dark:bg-green-950 p-2">
                      <div className="text-2xl font-bold text-green-700 dark:text-green-400">{annualFilingDryRun.validCount}</div>
                      <div className="text-xs text-muted-foreground">Valid</div>
                    </div>
                    <div className={`rounded p-2 ${annualFilingDryRun.invalidCount > 0 ? "bg-red-50 dark:bg-red-950" : "bg-green-50 dark:bg-green-950"}`}>
                      <div className={`text-2xl font-bold ${annualFilingDryRun.invalidCount > 0 ? "text-red-700 dark:text-red-400" : "text-green-700 dark:text-green-400"}`}>{annualFilingDryRun.invalidCount}</div>
                      <div className="text-xs text-muted-foreground">Incomplete</div>
                    </div>
                  </div>
                  {annualFilingDryRun.validationErrors.length > 0 && (
                    <div className="max-h-40 overflow-y-auto space-y-1">
                      {annualFilingDryRun.validationErrors.slice(0, 10).map(e => (
                        <div key={e.id} className="text-xs text-red-600 dark:text-red-400">
                          Record #{e.id}: missing {e.missingFields.join(", ")}
                        </div>
                      ))}
                      {annualFilingDryRun.validationErrors.length > 10 && (
                        <div className="text-xs text-muted-foreground">…and {annualFilingDryRun.validationErrors.length - 10} more</div>
                      )}
                    </div>
                  )}
                  {annualFilingDryRun.invalidCount === 0 && (
                    <p className="text-sm text-green-700 dark:text-green-400 flex items-center gap-1">
                      <CheckCircle2 className="h-4 w-4" /> All records are complete and ready to export.
                    </p>
                  )}
                  {annualFilingDryRun.invalidCount > 0 && (
                    <div className="rounded-md border border-red-300 bg-red-50 dark:bg-red-950/40 p-3 flex items-start gap-2">
                      <XCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                      <div className="text-sm">
                        <p className="font-semibold text-red-700 dark:text-red-400">
                          {annualFilingDryRun.invalidCount} record{annualFilingDryRun.invalidCount !== 1 ? "s" : ""} have missing required fields.
                        </p>
                        <p className="text-red-600 dark:text-red-500 mt-0.5">
                          Uploading an incomplete LAR to the FFIEC portal may result in rejection.
                          Fix the gaps before exporting, or proceed knowing those records will be flagged.
                        </p>
                        <button
                          type="button"
                          className="mt-1 text-xs underline text-red-700 dark:text-red-400 hover:text-red-900"
                          onClick={() => {
                            setShowAnnualFiling(false);
                            setAnnualFilingDryRun(null);
                            setAnnualFilingStep("checklist");
                            setPageTab("validation");
                          }}
                        >
                          View Validation Report →
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">
                  Step 2: Generate the final LAR file. All {annualFilingDryRun.totalRecords} submitted records will be included and marked as <strong>exported</strong>.
                  {annualFilingDryRun.invalidCount > 0 && " Incomplete records will still be included — fix them before uploading to the FFIEC portal."}
                </p>
                {/* Export history panel (Batch 64) */}
                {exportLog && exportLog.length > 0 && (
                  <div className="rounded-md border bg-muted/30 p-3 space-y-1.5">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Export History — {filingYear ?? CURRENT_YEAR}</p>
                    <div className="space-y-1 max-h-36 overflow-y-auto">
                      {exportLog.map(entry => (
                        <div key={entry.id} className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">{new Date(entry.exportedAt!).toLocaleString()}</span>
                          <span className="font-medium">{entry.recordCount} records</span>
                          <span className="text-muted-foreground">{entry.userName ?? `User #${entry.userId}`}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                <DialogFooter>
                  <Button variant="outline" onClick={() => setAnnualFilingDryRun(null)}>Back</Button>
                  <Button variant="outline" onClick={() => setShowAnnualFiling(false)}>Cancel</Button>
                  <Button
                    onClick={() => annualFilingMutation.mutate({ filingYear: filingYear ?? CURRENT_YEAR, dryRun: false })}
                    disabled={annualFilingMutation.isPending}
                  >
                    <Download className="h-4 w-4 mr-1" />
                    {annualFilingMutation.isPending ? "Exporting..." : "Export Final LAR File"}
                  </Button>
                </DialogFooter>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
      {/* Bulk Review Status Confirm Dialog (Batch 64) */}
      <Dialog open={showBulkConfirm} onOpenChange={setShowBulkConfirm}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Confirm Bulk Status Update</DialogTitle>
            <DialogDescription>
              Set <strong>{selectedIds.size}</strong> record{selectedIds.size !== 1 ? "s" : ""} to
              &nbsp;<strong>{bulkStatusTarget.replace("_", " ")}</strong>?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowBulkConfirm(false)}>Cancel</Button>
            <Button
              onClick={() => bulkUpdateReviewMutation.mutate({ ids: Array.from(selectedIds), reviewStatus: bulkStatusTarget })}
              disabled={bulkUpdateReviewMutation.isPending}
            >
              {bulkUpdateReviewMutation.isPending ? "Updating…" : "Confirm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Batch Pre-fill Dialog */}
      <Dialog open={showBatchPrefill} onOpenChange={(open) => { setShowBatchPrefill(open); if (!open) setBatchDryRun(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <RefreshCw className="h-5 w-5" /> Pre-fill from Deals
            </DialogTitle>
            <DialogDescription>
              Scan all deals funded in the selected year and create draft LAR records for any that don't already have one.
            </DialogDescription>
          </DialogHeader>
          <BatchPrefillPanel
            filingYear={filingYear ?? CURRENT_YEAR}
            batchDryRun={batchDryRun}
            setBatchDryRun={setBatchDryRun}
            batchPrefillMutation={batchPrefillMutation}
            onClose={() => { setShowBatchPrefill(false); setBatchDryRun(null); }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
