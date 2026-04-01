import { useState, useEffect, useRef, useCallback } from "react";
import ReactCrop, { type Crop, type PixelCrop, centerCrop, makeAspectCrop } from "react-image-crop";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Briefcase, TrendingUp, FileText, DollarSign, Trophy, LogOut,
  Plus, Loader2, CheckCircle2, Clock, ChevronRight, Medal, Download,
  Bell, X, Paperclip, Trash2, Search, AlertTriangle, BarChart2, FileEdit, AlertCircle,
  Eye, CheckCheck, XCircle, ArrowRightLeft, Send, User, Pencil, Save
} from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { useLocation } from "wouter";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
import { toast } from "sonner";
import { PageHelpButton } from "@/components/PageHelpButton";

const STATUS_COLORS: Record<string, string> = {
  draft: "bg-slate-100 text-slate-600",
  submitted: "bg-blue-100 text-blue-700",
  under_review: "bg-amber-100 text-amber-700",
  approved: "bg-green-100 text-green-700",
  declined: "bg-red-100 text-red-700",
  converted: "bg-purple-100 text-purple-700",
};

const STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  submitted: "Submitted",
  under_review: "Under Review",
  approved: "Approved",
  declined: "Declined",
  converted: "Converted to Loan",
};

const COMMISSION_STATUS_COLORS: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-700",
  PAID: "bg-green-100 text-green-700",
  REVERSED: "bg-red-100 text-red-700",
};

function formatCurrency(val: number | string | null | undefined) {
  const n = Number(val ?? 0);
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

function formatDate(d: Date | string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

// ─── Deal Submission Form ─────────────────────────────────────────────────────
function DealSubmissionForm({ token, onSuccess, resumeDraft }: { token: string; onSuccess: () => void; resumeDraft?: { id: number; form: Record<string, string> } | null }) {
  const [form, setForm] = useState({
    borrowerFirstName: "", borrowerLastName: "", borrowerEmail: "",
    borrowerPhone: "", propertyAddress: "", propertyCity: "",
    propertyState: "", propertyZip: "", propertyType: "",
    loanAmount: "", loanPurpose: "", productType: "",
    ltv: "", creditScore: "", brokerNotes: "",
  });
  const [step, setStep] = useState(1);
  const [autoSaveStatus, setAutoSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const autoSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [attachments, setAttachments] = useState<Array<{ id?: number | null; name: string; url: string; size: number }>>([]);
  const [uploading, setUploading] = useState(false);
  const [submissionId, setSubmissionId] = useState<number | null>(resumeDraft?.id ?? null);
  useEffect(() => {
    if (resumeDraft) {
      setForm(f => ({ ...f, ...resumeDraft.form }));
      setSubmissionId(resumeDraft.id);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeDraft?.id]);

  const uploadAttachment = trpc.brokerPortal.uploadAttachment.useMutation({
    onSuccess: (res) => setAttachments(prev => [...prev, { id: res.attachmentId, name: res.fileName, url: res.url, size: 0 }]),
    onError: (err: any) => toast.error(err.message),
  });
  const deleteAttachmentMut = trpc.brokerPortal.deleteAttachment.useMutation({
    onSuccess: (_, vars) => setAttachments(prev => prev.filter(a => a.id !== vars.attachmentId)),
    onError: (err: any) => toast.error(err.message),
  });
  const submit = trpc.brokerPortal.createSubmission.useMutation({
    onSuccess: (res: any) => {
      setSubmissionId(res?.id ?? null);
      toast.success("Deal submitted successfully!");
      onSuccess();
    },
    onError: (err: any) => toast.error(err.message),
  });
  const saveDraft = trpc.brokerPortal.saveDraft.useMutation({
    onSuccess: () => { toast.success("Draft saved."); onSuccess(); },
    onError: (err: any) => toast.error(err.message),
  });
  const autoSaveMutation = trpc.brokerPortal.saveDraft.useMutation({
    onSuccess: (res: any) => {
      setAutoSaveStatus("saved");
      // Capture the draftId from the first auto-save so subsequent saves and uploads use it
      if (res?.id && !submissionId) setSubmissionId(res.id);
    },
    onError: () => setAutoSaveStatus("error"),
  });

  const buildPayloadWithOverride = useCallback((key: string, val: string) => {
    const numericKeys = ["loanAmount", "ltv", "creditScore"];
    return {
      token,
      borrowerFirstName: key === "borrowerFirstName" ? val : form.borrowerFirstName,
      borrowerLastName: key === "borrowerLastName" ? val : form.borrowerLastName,
      borrowerEmail: (key === "borrowerEmail" ? val : form.borrowerEmail) || undefined,
      borrowerPhone: (key === "borrowerPhone" ? val : form.borrowerPhone) || undefined,
      propertyAddress: (key === "propertyAddress" ? val : form.propertyAddress) || undefined,
      propertyCity: (key === "propertyCity" ? val : form.propertyCity) || undefined,
      propertyState: (key === "propertyState" ? val : form.propertyState) || undefined,
      propertyZip: (key === "propertyZip" ? val : form.propertyZip) || undefined,
      propertyType: (key === "propertyType" ? val : form.propertyType) || undefined,
      loanAmount: numericKeys.includes(key) && key === "loanAmount" ? (val ? Number(val) : undefined) : (form.loanAmount ? Number(form.loanAmount) : undefined),
      loanPurpose: (key === "loanPurpose" ? val : form.loanPurpose) || undefined,
      productType: (key === "productType" ? val : form.productType) || undefined,
      ltv: numericKeys.includes(key) && key === "ltv" ? (val ? Number(val) : undefined) : (form.ltv ? Number(form.ltv) : undefined),
      creditScore: numericKeys.includes(key) && key === "creditScore" ? (val ? Number(val) : undefined) : (form.creditScore ? Number(form.creditScore) : undefined),
      brokerNotes: (key === "brokerNotes" ? val : form.brokerNotes) || undefined,
    };
  }, [form, token]);

  const handleChange = (key: string, val: string) => {
    setForm((f) => ({ ...f, [key]: val }));
    setAutoSaveStatus("idle");
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = setTimeout(() => {
      const payload = buildPayloadWithOverride(key, val);
      if (!payload.borrowerFirstName || !payload.borrowerLastName) return;
      setAutoSaveStatus("saving");
      autoSaveMutation.mutate({ ...payload, draftId: submissionId ?? undefined });
    }, 2000);
  };

  useEffect(() => () => { if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current); }, []);

  const buildPayload = () => ({
    token,
    borrowerFirstName: form.borrowerFirstName,
    borrowerLastName: form.borrowerLastName,
    borrowerEmail: form.borrowerEmail || undefined,
    borrowerPhone: form.borrowerPhone || undefined,
    propertyAddress: form.propertyAddress || undefined,
    propertyCity: form.propertyCity || undefined,
    propertyState: form.propertyState || undefined,
    propertyZip: form.propertyZip || undefined,
    propertyType: form.propertyType || undefined,
    loanAmount: form.loanAmount ? Number(form.loanAmount) : undefined,
    loanPurpose: form.loanPurpose || undefined,
    productType: form.productType || undefined,
    ltv: form.ltv ? Number(form.ltv) : undefined,
    creditScore: form.creditScore ? Number(form.creditScore) : undefined,
    brokerNotes: form.brokerNotes || undefined,
  });

  return (
    <div className="space-y-6">{/* Step indicator */}
      <div className="flex items-center gap-2">
        {[1, 2, 3].map((s) => (
          <div key={s} className="flex items-center gap-2">
            <div className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-semibold ${s <= step ? "bg-slate-800 text-white" : "bg-slate-100 text-slate-400"}`}>{s}</div>
            {s < 3 && <div className={`h-0.5 w-8 ${s < step ? "bg-slate-800" : "bg-slate-200"}`} />}
          </div>
        ))}
        <span className="ml-2 text-sm text-slate-500">
          {step === 1 ? "Borrower Info" : step === 2 ? "Property & Loan" : "Review & Submit"}
        </span>
        {autoSaveStatus === "saving" && (
          <span className="ml-auto flex items-center gap-1 text-xs text-slate-400">
            <Loader2 className="h-3 w-3 animate-spin" /> Saving draft…
          </span>
        )}
        {autoSaveStatus === "saved" && (
          <span className="ml-auto flex items-center gap-1 text-xs text-green-600">
            <CheckCircle2 className="h-3 w-3" /> Draft saved
          </span>
        )}
        {autoSaveStatus === "error" && (
          <span className="ml-auto text-xs text-red-500">Auto-save failed</span>
        )}
      </div>

      {step === 1 && (
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>First Name *</Label>
            <Input value={form.borrowerFirstName} onChange={(e) => handleChange("borrowerFirstName", e.target.value)} placeholder="John" />
          </div>
          <div className="space-y-1.5">
            <Label>Last Name *</Label>
            <Input value={form.borrowerLastName} onChange={(e) => handleChange("borrowerLastName", e.target.value)} placeholder="Smith" />
          </div>
          <div className="space-y-1.5">
            <Label>Email</Label>
            <Input type="email" value={form.borrowerEmail} onChange={(e) => handleChange("borrowerEmail", e.target.value)} placeholder="borrower@email.com" />
          </div>
          <div className="space-y-1.5">
            <Label>Phone</Label>
            <Input value={form.borrowerPhone} onChange={(e) => handleChange("borrowerPhone", e.target.value)} placeholder="(555) 123-4567" />
          </div>
          <div className="space-y-1.5">
            <Label>Credit Score</Label>
            <Input type="number" value={form.creditScore} onChange={(e) => handleChange("creditScore", e.target.value)} placeholder="720" min={300} max={850} />
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2 space-y-1.5">
            <Label>Property Address</Label>
            <Input value={form.propertyAddress} onChange={(e) => handleChange("propertyAddress", e.target.value)} placeholder="123 Main St" />
          </div>
          <div className="space-y-1.5">
            <Label>City</Label>
            <Input value={form.propertyCity} onChange={(e) => handleChange("propertyCity", e.target.value)} placeholder="Austin" />
          </div>
          <div className="space-y-1.5">
            <Label>State</Label>
            <Input value={form.propertyState} onChange={(e) => handleChange("propertyState", e.target.value)} placeholder="TX" maxLength={2} />
          </div>
          <div className="space-y-1.5">
            <Label>Zip</Label>
            <Input value={form.propertyZip} onChange={(e) => handleChange("propertyZip", e.target.value)} placeholder="78701" />
          </div>
          <div className="space-y-1.5">
            <Label>Property Type</Label>
            <Select value={form.propertyType} onValueChange={(v) => handleChange("propertyType", v)}>
              <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
              <SelectContent>
                {["Single Family", "Multi-Family", "Commercial", "Mixed Use", "Land", "Condo", "Townhouse"].map((t) => (
                  <SelectItem key={t} value={t}>{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Loan Amount ($)</Label>
            <Input type="number" value={form.loanAmount} onChange={(e) => handleChange("loanAmount", e.target.value)} placeholder="500000" />
          </div>
          <div className="space-y-1.5">
            <Label>Loan Purpose</Label>
            <Select value={form.loanPurpose} onValueChange={(v) => handleChange("loanPurpose", v)}>
              <SelectTrigger><SelectValue placeholder="Select purpose" /></SelectTrigger>
              <SelectContent>
                {["Purchase", "Refinance", "Cash-Out Refinance", "Construction", "Rehab", "Bridge"].map((p) => (
                  <SelectItem key={p} value={p}>{p}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Product Type</Label>
            <Select value={form.productType} onValueChange={(v) => handleChange("productType", v)}>
              <SelectTrigger><SelectValue placeholder="Select product" /></SelectTrigger>
              <SelectContent>
                {["bridge", "construction", "rehab", "commercial"].map((p) => (
                  <SelectItem key={p} value={p} className="capitalize">{p.charAt(0).toUpperCase() + p.slice(1)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>LTV (%)</Label>
            <Input type="number" value={form.ltv} onChange={(e) => handleChange("ltv", e.target.value)} placeholder="65" min={0} max={100} />
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <div className="rounded-lg border bg-slate-50 p-4 space-y-2 text-sm">
            <p className="font-semibold text-slate-700 mb-3">Deal Summary</p>
            <div className="grid grid-cols-2 gap-x-6 gap-y-1.5">
              <span className="text-slate-500">Borrower</span>
              <span className="font-medium">{form.borrowerFirstName} {form.borrowerLastName}</span>
              <span className="text-slate-500">Property</span>
              <span className="font-medium">{form.propertyAddress || "—"}, {form.propertyCity || ""} {form.propertyState || ""}</span>
              <span className="text-slate-500">Loan Amount</span>
              <span className="font-medium">{form.loanAmount ? formatCurrency(Number(form.loanAmount)) : "—"}</span>
              <span className="text-slate-500">Product</span>
              <span className="font-medium capitalize">{form.productType || "—"}</span>
              <span className="text-slate-500">LTV</span>
              <span className="font-medium">{form.ltv ? `${form.ltv}%` : "—"}</span>
              <span className="text-slate-500">Credit Score</span>
              <span className="font-medium">{form.creditScore || "—"}</span>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Notes for Lender</Label>
            <Textarea
              value={form.brokerNotes}
              onChange={(e) => handleChange("brokerNotes", e.target.value)}
              placeholder="Any additional context, exceptions, or deal highlights…"
              rows={3}
            />
          </div>
          {/* File Attachments */}
          <div className="space-y-2">
            <Label>Supporting Documents (optional)</Label>
            <div className="border-2 border-dashed border-slate-200 rounded-lg p-4">
              <input
                type="file"
                id="attachment-upload"
                className="hidden"
                multiple
                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.xlsx,.xls"
                onChange={async (e) => {
                  const files = Array.from(e.target.files ?? []);
                  for (const file of files) {
                    if (file.size > 16 * 1024 * 1024) { toast.error(`${file.name} exceeds 16MB limit`); continue; }
                    setUploading(true);
                    const reader = new FileReader();
                    reader.onload = async (ev) => {
                      const base64 = (ev.target?.result as string).split(',')[1];
                      if (!submissionId) {
                        toast.error("Please fill in borrower name first to enable file uploads.");
                        setUploading(false);
                        return;
                      }
                      await uploadAttachment.mutateAsync({ token, submissionId: submissionId, fileName: file.name, fileDataBase64: base64, mimeType: file.type, fileSize: file.size });
                      setUploading(false);
                    };
                    reader.readAsDataURL(file);
                  }
                  e.target.value = '';
                }}
              />
              <label htmlFor="attachment-upload" className="flex flex-col items-center gap-2 cursor-pointer">
                {uploading ? (
                  <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
                ) : (
                  <Paperclip className="h-6 w-6 text-slate-400" />
                )}
                <span className="text-sm text-slate-500">{uploading ? 'Uploading…' : 'Click to attach files (PDF, Word, images, up to 16MB each)'}</span>
              </label>
            </div>
            {attachments.length > 0 && (
              <div className="space-y-1.5">
                {attachments.map((a, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm bg-slate-50 rounded-lg px-3 py-2">
                    <Paperclip className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <a href={a.url} target="_blank" rel="noreferrer" className="flex-1 truncate text-blue-600 hover:underline">{a.name}</a>
                    <Button
                      variant="ghost" size="icon" className="h-6 w-6 shrink-0"
                      onClick={() => {
                        if (a.id) {
                          deleteAttachmentMut.mutate({ token, attachmentId: a.id });
                        } else {
                          setAttachments(prev => prev.filter((_, j) => j !== i));
                        }
                      }}
                      disabled={deleteAttachmentMut.isPending}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-400" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between pt-2">
        <Button variant="outline" onClick={() => step > 1 ? setStep(s => s - 1) : undefined} disabled={step === 1}>
          Back
        </Button>
        <div className="flex gap-2">
          {step === 3 && (
            <Button variant="outline" onClick={() => saveDraft.mutate({ ...buildPayload(), draftId: submissionId ?? undefined })} disabled={saveDraft.isPending || !form.borrowerFirstName || !form.borrowerLastName}>
              {saveDraft.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Draft"}
            </Button>
          )}
          {step < 3 ? (
            <Button onClick={() => setStep(s => s + 1)} disabled={step === 1 && (!form.borrowerFirstName || !form.borrowerLastName)}>
              Next <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          ) : (
            <Button onClick={() => submit.mutate({ ...buildPayload(), draftId: submissionId ?? undefined })} disabled={submit.isPending || !form.borrowerFirstName || !form.borrowerLastName}>
              {submit.isPending ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Submitting…</> : "Submit Deal"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Onboarding Checklist Component ─────────────────────────────────────────
function OnboardingChecklist({
  broker,
  hasSubmissions,
  onDismiss,
}: {
  broker: any;
  hasSubmissions: boolean;
  onDismiss: () => void;
}) {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;

  const profileComplete = !!(broker?.firstName && broker?.lastName && broker?.email);
  const hasLicense = !!(broker?.licenseNumber || broker?.nmlsId);

  const steps = [
    {
      id: "profile",
      label: "Complete your broker profile",
      description: "Add your license number, NMLS ID, and contact details.",
      done: profileComplete,
    },
    {
      id: "license",
      label: "Add your license or NMLS ID",
      description: "Required for deal submissions to be processed.",
      done: hasLicense,
    },
    {
      id: "submit",
      label: "Submit your first deal",
      description: "Click \"New Deal\" above to submit your first borrower deal.",
      done: hasSubmissions,
    },
    {
      id: "track",
      label: "Track your deal status",
      description: "Visit the My Deals tab to see where your deals are in the pipeline.",
      done: hasSubmissions,
    },
  ];

  const completedCount = steps.filter(s => s.done).length;
  const allDone = completedCount === steps.length;

  return (
    <div className="mb-6 rounded-xl border border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50 p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-lg">🚀</span>
            <h3 className="font-semibold text-slate-800 text-sm">
              {allDone ? "You're all set!" : "Get started with LendAutomate"}
            </h3>
            <span className="ml-1 text-xs font-medium text-blue-600 bg-blue-100 px-2 py-0.5 rounded-full">
              {completedCount}/{steps.length} complete
            </span>
          </div>
          <p className="text-xs text-slate-500 mb-4">
            {allDone
              ? "Your profile is complete and your first deal is submitted. Keep it up!"
              : "Complete these steps to start submitting deals and earning commissions."}
          </p>
          <div className="space-y-2">
            {steps.map((step) => (
              <div key={step.id} className="flex items-start gap-3">
                <div className={`mt-0.5 h-5 w-5 rounded-full flex items-center justify-center flex-shrink-0 ${
                  step.done ? "bg-green-500" : "bg-white border-2 border-slate-300"
                }`}>
                  {step.done && (
                    <svg className="h-3 w-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </div>
                <div>
                  <p className={`text-sm font-medium ${
                    step.done ? "text-slate-400 line-through" : "text-slate-700"
                  }`}>{step.label}</p>
                  {!step.done && <p className="text-xs text-slate-500">{step.description}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
        <button
          onClick={() => { setDismissed(true); onDismiss(); }}
          className="text-slate-400 hover:text-slate-600 transition-colors flex-shrink-0"
          title="Dismiss"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

// ─── Main Portal App ──────────────────────────────────────────────────────────
export default function BrokerPortalApp() {
  const helpTemplate = useHelpTemplate('brokers');
  const [, navigate] = useLocation();
  const [token, setToken] = useState<string | null>(null);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [submissionsPage, setSubmissionsPage] = useState(1);
  const [dealsSearch, setDealsSearch] = useState("");
  const [dealsStatusFilter, setDealsStatusFilter] = useState<string>("all");
  const [commissionsPage, setCommissionsPage] = useState(1);
  const [disputeDialog, setDisputeDialog] = useState<{ open: boolean; commission: any | null }>({ open: false, commission: null });
  const [disputeReason, setDisputeReason] = useState("");
  const [stmtFromDate, setStmtFromDate] = useState("");
  const [stmtToDate, setStmtToDate] = useState("");
  const [isExporting, setIsExporting] = useState(false);
  const [leaderboardPeriod, setLeaderboardPeriod] = useState<"ytd" | "mtd" | "all">("ytd");
  const [trendMonths, setTrendMonths] = useState(6);
  const [notifOpen, setNotifOpen] = useState(false);
  const [draftToDelete, setDraftToDelete] = useState<number | null>(null);
  const [resumeDraft, setResumeDraft] = useState<{ id: number; form: Record<string, string> } | null>(null);
  const [dealDetailDialog, setDealDetailDialog] = useState<{ open: boolean; submission: any | null }>({ open: false, submission: null });
  const [profileEditMode, setProfileEditMode] = useState(false);
  const [profileForm, setProfileForm] = useState({ firstName: "", lastName: "", phone: "", stateProvince: "", country: "US", nmlsId: "", licenseNumber: "", licenseExpiryDate: "" });
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarRemoving, setAvatarRemoving] = useState(false);
  const [removeConfirmOpen, setRemoveConfirmOpen] = useState(false);
  // Crop modal state
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [cropFileName, setCropFileName] = useState("");
  const [cropMimeType, setCropMimeType] = useState("image/jpeg");
  const [crop, setCrop] = useState<Crop>();
  const [completedCrop, setCompletedCrop] = useState<PixelCrop>();
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const t = localStorage.getItem("brokerPortalToken");
    if (!t) { navigate("/broker-portal/login"); return; }
    setToken(t);
  }, [navigate]);

  const session = trpc.brokerPortal.validateToken.useQuery(
    { token: token! },
    { enabled: !!token, retry: false }
  );

  useEffect(() => {
    if (session.isError) {
      localStorage.removeItem("brokerPortalToken");
      navigate("/broker-portal/login");
    }
  }, [session.isError, navigate]);
  const dashboard = trpc.brokerPortal.getDashboard.useQuery(
    { token: token! },
    { enabled: !!token }
  );
  const submissionTrend = trpc.brokerPortal.getSubmissionTrend.useQuery(
    { token: token!, months: trendMonths },
    { enabled: !!token }
  );

  const [debouncedDealsSearch, setDebouncedDealsSearch] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebouncedDealsSearch(dealsSearch), 350);
    return () => clearTimeout(t);
  }, [dealsSearch]);
  const submissions = trpc.brokerPortal.listSubmissions.useQuery(
    {
      token: token!,
      page: submissionsPage,
      status: dealsStatusFilter !== "all" ? dealsStatusFilter : undefined,
    },
    { enabled: !!token }
  );
  const drafts = trpc.brokerPortal.listDrafts.useQuery(
    { token: token! },
    { enabled: !!token }
  );
  const deleteDraftMutation = trpc.brokerPortal.deleteDraft.useMutation({
    onSuccess: () => { toast.success("Draft deleted."); drafts.refetch(); setDraftToDelete(null); },
    onError: (err: any) => toast.error(err.message),
  });

  const flagDispute = trpc.brokerPortal.flagCommissionDispute.useMutation({
    onSuccess: () => {
      toast.success("Dispute flagged — the lender will review your commission.");
      setDisputeDialog({ open: false, commission: null });
      setDisputeReason("");
      commissions.refetch();
    },
    onError: (err: any) => toast.error(err.message),
  });
  const commissions = trpc.brokerPortal.listCommissions.useQuery(
    { token: token!, page: commissionsPage },
    { enabled: !!token }
  );

  const leaderboard = trpc.brokerPortal.getLeaderboard.useQuery(
    { token: token!, period: leaderboardPeriod },
    { enabled: !!token }
  );

  const notifications = trpc.brokerPortal.getNotifications.useQuery(
    { token: token! },
    { enabled: !!token, refetchInterval: 60_000 }
  );
  const utils = trpc.useUtils();
  const markRead = trpc.brokerPortal.markNotificationsRead.useMutation({
    onSuccess: () => utils.brokerPortal.getNotifications.invalidate(),
  });
  const logout = trpc.brokerPortal.logout.useMutation({
    onSuccess: () => { localStorage.removeItem("brokerPortalToken"); navigate("/broker-portal/login"); },
  });
  const getProfile = trpc.brokerPortal.getProfile.useQuery(
    { token: token ?? "" },
    { enabled: !!token }
  );
  const updateProfile = trpc.brokerPortal.updateProfile.useMutation({
    onSuccess: () => {
      toast.success("Profile updated successfully!");
      setProfileEditMode(false);
      utils.brokerPortal.getProfile.invalidate();
      utils.brokerPortal.validateToken.invalidate();
    },
    onError: (err: any) => toast.error(err.message ?? "Failed to update profile"),
  });
  const uploadProfilePicture = trpc.brokerPortal.uploadProfilePicture.useMutation({
    onSuccess: () => {
      toast.success("Profile picture updated!");
      setAvatarUploading(false);
      utils.brokerPortal.getProfile.invalidate();
    },
    onError: (err: any) => {
      toast.error(err.message ?? "Failed to upload picture");
      setAvatarUploading(false);
    },
  });
  const removeProfilePicture = trpc.brokerPortal.removeProfilePicture.useMutation({
    onSuccess: () => {
      toast.success("Profile picture removed.");
      setAvatarRemoving(false);
      utils.brokerPortal.getProfile.invalidate();
    },
    onError: (err: any) => {
      toast.error(err.message ?? "Failed to remove picture");
      setAvatarRemoving(false);
    },
  });
  if (!token || session.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    );
  }

  const broker = session.data?.broker;
  const tenant = session.data?.tenant;
  const stats = dashboard.data;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {tenant?.logoUrl ? (
              <img src={tenant.logoUrl} alt={tenant.name ?? ""} className="h-7 object-contain" />
            ) : (
              <div className="h-8 w-8 rounded-lg flex items-center justify-center" style={{ background: tenant?.primaryColor ?? "#1e3a5f" }}>
                <Briefcase className="h-4 w-4 text-white" />
              </div>
            )}
            <span className="font-semibold text-slate-800">{tenant?.name ?? "Broker Portal"}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-slate-600 hidden sm:block">
              {broker?.firstName} {broker?.lastName}
            </span>
            {/* Notification Bell */}
            <div className="relative">
              <Button
                variant="ghost"
                size="sm"
                className="relative"
                onClick={() => {
                  const willOpen = !notifOpen;
                  setNotifOpen(willOpen);
                  if (willOpen && (notifications.data?.unreadCount ?? 0) > 0) {
                    const unreadIds = (notifications.data?.notifications ?? []).filter((n: any) => !n.isRead).map((n: any) => n.id);
                    if (unreadIds.length > 0) markRead.mutate({ token: token!, ids: unreadIds });
                  }
                }}
              >
                <Bell className="h-4 w-4" />
                {(notifications.data?.unreadCount ?? 0) > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-4 w-4 rounded-full bg-red-500 text-white text-[10px] flex items-center justify-center font-bold">
                    {(notifications.data!.unreadCount ?? 0) > 9 ? "9+" : notifications.data!.unreadCount}
                  </span>
                )}
              </Button>
              {notifOpen && (
                <div className="absolute right-0 top-10 w-80 bg-white border rounded-xl shadow-xl z-50">
                  <div className="flex items-center justify-between px-4 py-3 border-b">
                    <span className="font-semibold text-sm text-slate-800">Notifications</span>
                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setNotifOpen(false)}>
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <div className="max-h-72 overflow-y-auto">
                    {(notifications.data?.notifications ?? []).length === 0 ? (
                      <div className="px-4 py-8 text-center text-sm text-slate-400">
                        <Bell className="h-6 w-6 mx-auto mb-2 opacity-30" />
                        <p>No notifications yet</p>
                      </div>
                    ) : (
                      (notifications.data?.notifications ?? []).map((n: any) => (
                        <div key={n.id} className={`px-4 py-3 border-b last:border-0 ${!n.isRead ? 'bg-blue-50' : ''}`}>
                          <p className="text-sm font-medium text-slate-800">{n.title}</p>
                          <p className="text-xs text-slate-500 mt-0.5">{n.body}</p>
                          <p className="text-[10px] text-slate-400 mt-1">{formatDate(n.createdAt)}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
            <Button variant="ghost" size="sm" onClick={() => logout.mutate({ token: token! })}>
              <LogOut className="h-4 w-4 mr-1.5" />
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 py-6">
        <Tabs defaultValue="dashboard">
          <div className="flex items-center justify-between mb-6">
            <TabsList>
              <TabsTrigger value="dashboard"><TrendingUp className="h-4 w-4 mr-1.5" />Dashboard</TabsTrigger>
              <TabsTrigger value="submissions"><FileText className="h-4 w-4 mr-1.5" />My Deals</TabsTrigger>
              <TabsTrigger value="commissions"><DollarSign className="h-4 w-4 mr-1.5" />Commissions</TabsTrigger>
              <TabsTrigger value="leaderboard"><Trophy className="h-4 w-4 mr-1.5" />Leaderboard</TabsTrigger>
              <TabsTrigger value="drafts" className="relative"><FileEdit className="h-4 w-4 mr-1.5" />Drafts{drafts.data && drafts.data.length > 0 && <span className="ml-1.5 bg-amber-500 text-white text-xs rounded-full px-1.5 py-0.5 leading-none">{drafts.data.length}</span>}</TabsTrigger>
              <TabsTrigger value="profile"><User className="h-4 w-4 mr-1.5" />Profile</TabsTrigger>
            </TabsList>
            <Dialog open={submitOpen} onOpenChange={setSubmitOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-1.5" />
                  Submit Deal
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Submit New Deal</DialogTitle>
                </DialogHeader>
                <DealSubmissionForm
                  token={token!}
                  resumeDraft={resumeDraft}
                  onSuccess={() => {
                    setSubmitOpen(false);
                    setResumeDraft(null);
                    utils.brokerPortal.listSubmissions.invalidate();
                    utils.brokerPortal.getDashboard.invalidate();
                    utils.brokerPortal.listDrafts.invalidate();
                  }}
                />
              </DialogContent>
            </Dialog>
          </div>

          {/* Dashboard Tab */}
          <TabsContent value="dashboard">
            {/* Onboarding checklist — shown to new brokers until dismissed */}
            {stats && stats.submissions.total === 0 && !localStorage.getItem("onboardingDismissed_" + broker?.id) && (
              <OnboardingChecklist
                broker={broker}
                hasSubmissions={(stats?.submissions.total ?? 0) > 0}
                onDismiss={() => {
                  if (broker?.id) localStorage.setItem("onboardingDismissed_" + broker.id, "1");
                  // Force re-render
                  setSubmissionsPage(p => p);
                }}
              />
            )}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              {[
                { label: "Total Submissions", value: stats?.submissions.total ?? 0, icon: FileText, color: "text-blue-600" },
                { label: "Approved", value: stats?.submissions.approved ?? 0, icon: CheckCircle2, color: "text-green-600" },
                { label: "Commissions Paid", value: formatCurrency(stats?.commissions.totalPaid ?? 0), icon: DollarSign, color: "text-emerald-600" },
                { label: "Pending Commissions", value: formatCurrency(stats?.commissions.totalPending ?? 0), icon: Clock, color: "text-amber-600" },
              ].map((s) => (
                <Card key={s.label}>
                  <CardContent className="pt-5 pb-4">
                    <div className="flex items-center gap-2 mb-1">
                      <s.icon className={`h-4 w-4 ${s.color}`} />
                      <span className="text-xs text-slate-500">{s.label}</span>
                    </div>
                    <p className="text-2xl font-bold text-slate-800">{s.value}</p>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Broker info card */}
            <div className="grid md:grid-cols-2 gap-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold text-slate-700">Your Profile</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex justify-between"><span className="text-slate-500">Name</span><span className="font-medium">{broker?.firstName} {broker?.lastName}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Email</span><span className="font-medium">{broker?.email}</span></div>
                  {broker?.nmlsId && <div className="flex justify-between"><span className="text-slate-500">NMLS ID</span><span className="font-medium">{broker.nmlsId}</span></div>}
                  {broker?.licenseNumber && <div className="flex justify-between"><span className="text-slate-500">License #</span><span className="font-medium">{broker.licenseNumber}</span></div>}
                  {broker?.stateProvince && <div className="flex justify-between"><span className="text-slate-500">State</span><span className="font-medium">{broker.stateProvince}</span></div>}
                  {(broker as any)?.brokerage && <div className="flex justify-between"><span className="text-slate-500">Brokerage</span><span className="font-medium">{(broker as any).brokerage.name}</span></div>}
                  {broker?.licenseExpiryDate && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">License Expiry</span>
                      <span className={`font-medium ${new Date(broker.licenseExpiryDate) < new Date() ? "text-red-600" : ""}`}>
                        {formatDate(broker.licenseExpiryDate)}
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold text-slate-700">Recent Submissions</CardTitle>
                </CardHeader>
                <CardContent>
                  {!stats?.recentSubmissions?.length ? (
                    <p className="text-sm text-slate-400 text-center py-4">No submissions yet</p>
                  ) : (
                    <div className="space-y-2">
                      {(stats.recentSubmissions as any[]).map((s: any) => (
                        <div key={s.id} className="flex items-center justify-between text-sm">
                          <span className="font-medium">{s.borrowerFirstName} {s.borrowerLastName}</span>
                          <div className="flex items-center gap-2">
                            {s.loanAmount && <span className="text-slate-500">{formatCurrency(s.loanAmount)}</span>}
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[s.status] ?? ""}`}>
                              {STATUS_LABELS[s.status] ?? s.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Analytics Section */}
            <div className="mt-6 space-y-4">
              <div className="flex items-center gap-2">
                <BarChart2 className="h-4 w-4 text-slate-500" />
                <h3 className="text-sm font-semibold text-slate-700">Pipeline Analytics — Last 6 Months</h3>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <Card className="col-span-1">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Conversion Funnel</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {[
                      { label: 'Total Submitted', value: stats?.submissions.total ?? 0, color: 'bg-blue-500' },
                      { label: 'Approved', value: stats?.submissions.approved ?? 0, color: 'bg-emerald-500' },
                      { label: 'Converted to Loan', value: stats?.submissions.converted ?? 0, color: 'bg-violet-500' },
                    ].map((row, i, arr) => {
                      const pct = arr[0].value > 0 ? Math.round((row.value / arr[0].value) * 100) : 0;
                      return (
                        <div key={row.label}>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-slate-600">{row.label}</span>
                            <span className="font-semibold">{row.value}{i > 0 && arr[0].value > 0 ? <span className="text-slate-400 ml-1">({pct}%)</span> : null}</span>
                          </div>
                          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div className={`h-full ${row.color} rounded-full`} style={{ width: `${arr[0].value > 0 ? Math.max(4, Math.round((row.value / arr[0].value) * 100)) : 0}%` }} />
                          </div>
                        </div>
                      );
                    })}
                    {(stats?.submissions.total ?? 0) === 0 && (
                      <p className="text-xs text-slate-400 text-center pt-2">No submissions yet</p>
                    )}
                  </CardContent>
                </Card>
                <Card className="col-span-2">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Submissions vs Conversions</CardTitle>
                      <div className="flex gap-1">
                        {([3, 6, 12] as const).map(m => (
                          <button key={m} onClick={() => setTrendMonths(m)}
                            className={`text-xs px-2 py-0.5 rounded ${trendMonths === m ? "bg-blue-100 text-blue-600 font-semibold" : "text-slate-400 hover:text-slate-600"}`}>
                            {m}mo
                          </button>
                        ))}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {submissionTrend.isLoading ? (
                      <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-slate-300" /></div>
                    ) : (
                      <div style={{ height: 160 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={submissionTrend.data ?? []} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                            <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                            <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} allowDecimals={false} />
                            <Tooltip
                              contentStyle={{ fontSize: 12, borderRadius: 6, border: '1px solid #e2e8f0' }}
                              formatter={(value: number, name: string) => [value, name === 'total' ? 'Submitted' : name === 'converted' ? 'Converted' : 'Approved']}
                            />
                            <Legend formatter={(v: string) => v === 'total' ? 'Submitted' : v === 'converted' ? 'Converted' : 'Approved'} wrapperStyle={{ fontSize: 11 }} />
                            <Bar dataKey="total" fill="#3b82f6" radius={[3, 3, 0, 0]} name="total" />
                            <Bar dataKey="approved" fill="#10b981" radius={[3, 3, 0, 0]} name="approved" />
                            <Bar dataKey="converted" fill="#8b5cf6" radius={[3, 3, 0, 0]} name="converted" />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          {/* Submissions Tab */}
          <TabsContent value="submissions">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <CardTitle className="text-base">My Deal Submissions</CardTitle>
                  <div className="flex items-center gap-2">
                    <div className="relative w-48">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                      <Input
                        placeholder="Search borrower, amount…"
                        value={dealsSearch}
                        onChange={e => setDealsSearch(e.target.value)}
                        className="pl-8 h-8 text-sm"
                      />
                    </div>
                    <Select value={dealsStatusFilter} onValueChange={v => { setDealsStatusFilter(v); setSubmissionsPage(1); }}>
                      <SelectTrigger className="h-8 w-36 text-sm">
                        <SelectValue placeholder="All statuses" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Statuses</SelectItem>
                        <SelectItem value="submitted">Submitted</SelectItem>
                        <SelectItem value="under_review">Under Review</SelectItem>
                        <SelectItem value="approved">Approved</SelectItem>
                        <SelectItem value="declined">Declined</SelectItem>
                        <SelectItem value="converted">Converted</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {/* Active filter chips */}
                {(dealsSearch || dealsStatusFilter !== "all") && (
                  <div className="flex flex-wrap items-center gap-2 mb-3 pb-3 border-b">
                    <span className="text-xs text-slate-400">Filters:</span>
                    {dealsSearch && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-0.5 text-xs font-medium">
                        Search: "{dealsSearch}"
                        <button onClick={() => setDealsSearch("")} className="ml-0.5 hover:text-blue-500 font-bold leading-none">×</button>
                      </span>
                    )}
                    {dealsStatusFilter !== "all" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-0.5 text-xs font-medium capitalize">
                        Status: {dealsStatusFilter.replace("_", " ")}
                        <button onClick={() => { setDealsStatusFilter("all"); setSubmissionsPage(1); }} className="ml-0.5 hover:text-blue-500 font-bold leading-none">×</button>
                      </span>
                    )}
                    <button
                      onClick={() => { setDealsSearch(""); setDealsStatusFilter("all"); setSubmissionsPage(1); }}
                      className="text-xs text-slate-400 hover:text-slate-600 underline ml-1"
                    >
                      Clear all
                    </button>
                  </div>
                )}
                {submissions.isLoading ? (
                  <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>
                ) : !(submissions.data as any)?.data?.length ? (
                  <div className="text-center py-12">
                    <FileText className="h-10 w-10 text-slate-200 mx-auto mb-3" />
                    <p className="text-slate-500 font-medium">No deals submitted yet</p>
                    <p className="text-slate-400 text-sm mt-1">Click "Submit Deal" to get started</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b text-left">
                          <th className="pb-2 font-medium text-slate-500">Borrower</th>
                          <th className="pb-2 font-medium text-slate-500">Property</th>
                          <th className="pb-2 font-medium text-slate-500">Loan Amount</th>
                          <th className="pb-2 font-medium text-slate-500">Product</th>
                          <th className="pb-2 font-medium text-slate-500">Status</th>
                          <th className="pb-2 font-medium text-slate-500">Submitted</th>
                          <th className="pb-2 font-medium text-slate-500"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {(() => {
                          const allRows = (submissions.data as any).data as any[];
                          const filteredRows = dealsSearch
                            ? allRows.filter((s: any) => {
                                const q = dealsSearch.toLowerCase();
                                return (
                                  `${s.borrowerFirstName} ${s.borrowerLastName}`.toLowerCase().includes(q) ||
                                  String(s.loanAmount ?? "").includes(q) ||
                                  (s.propertyCity ?? "").toLowerCase().includes(q) ||
                                  (s.productType ?? "").toLowerCase().includes(q)
                                );
                              })
                            : allRows;
                          if (filteredRows.length === 0) {
                            const statusMessages: Record<string, { icon: string; title: string; body: string; showCta?: boolean }> = {
                              submitted:    { icon: "📤", title: "No submitted deals",    body: "Deals you submit will appear here once sent for review.", showCta: true },
                              under_review: { icon: "🔍", title: "No deals under review",  body: "Deals move here once the lender starts reviewing them." },
                              approved:     { icon: "✅", title: "No approved deals yet",   body: "Approved deals will appear here. Keep submitting quality deals!", showCta: true },
                              declined:     { icon: "❌", title: "No declined deals",        body: "Declined deals will appear here if a lender passes on a submission." },
                              converted:    { icon: "🏦", title: "No converted deals",     body: "Deals that have been funded and converted to loans appear here." },
                            };
                            const msg = dealsStatusFilter !== "all" ? statusMessages[dealsStatusFilter] : null;
                            return (
                              <tr><td colSpan={7}>
                                <div className="text-center py-10">
                                  {msg ? (
                                    <>
                                      <div className="text-4xl mb-3">{msg.icon}</div>
                                      <p className="text-slate-600 font-medium">{msg.title}</p>
                                      <p className="text-slate-400 text-sm mt-1 max-w-xs mx-auto">{msg.body}</p>
                                      {msg.showCta && (
                                        <Button size="sm" className="mt-4" onClick={() => setSubmitOpen(true)}>
                                          Submit a Deal
                                        </Button>
                                      )}
                                    </>
                                  ) : (
                                    <>
                                      <FileText className="h-8 w-8 text-slate-200 mx-auto mb-2" />
                                      <p className="text-slate-500 font-medium">No deals match your search</p>
                                      <p className="text-slate-400 text-sm mt-1">Try clearing the search or changing the status filter.</p>
                                    </>
                                  )}
                                </div>
                              </td></tr>
                            );
                          }
                          return filteredRows.map((s: any) => (
                          <tr key={s.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => setDealDetailDialog({ open: true, submission: s })}>
                            <td className="py-3 font-medium">{s.borrowerFirstName} {s.borrowerLastName}</td>
                            <td className="py-3 text-slate-600">{s.propertyCity ? `${s.propertyCity}, ${s.propertyState}` : "—"}</td>
                            <td className="py-3">{s.loanAmount ? formatCurrency(s.loanAmount) : "—"}</td>
                            <td className="py-3 capitalize">{s.productType || "—"}</td>
                            <td className="py-3">
                              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[s.status] ?? ""}`}>
                                {STATUS_LABELS[s.status] ?? s.status}
                              </span>
                            </td>
                            <td className="py-3 text-slate-500">{formatDate(s.createdAt)}</td>
                            <td className="py-3 text-right">
                              <Button size="sm" variant="ghost" className="h-7 px-2 text-slate-400 hover:text-slate-700" onClick={e => { e.stopPropagation(); setDealDetailDialog({ open: true, submission: s }); }}>
                                <Eye className="h-3.5 w-3.5" />
                              </Button>
                            </td>
                          </tr>
                        ))
                        })()
                        }
                      </tbody>
                    </table>
                    {((submissions.data as any)?.total ?? 0) > 20 && (
                      <div className="flex justify-center gap-2 mt-4">
                        <Button variant="outline" size="sm" disabled={submissionsPage === 1} onClick={() => setSubmissionsPage(p => p - 1)}>Prev</Button>
                        <span className="text-sm text-slate-500 self-center">Page {submissionsPage}</span>
                        <Button variant="outline" size="sm" disabled={submissionsPage * 20 >= ((submissions.data as any)?.total ?? 0)} onClick={() => setSubmissionsPage(p => p + 1)}>Next</Button>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Commissions Tab */}
          <TabsContent value="commissions">
            <div className="grid md:grid-cols-2 gap-4 mb-4">
              <Card>
                <CardContent className="pt-5 pb-4">
                  <p className="text-xs text-slate-500 mb-1">Total Paid</p>
                  <p className="text-2xl font-bold text-emerald-600">{formatCurrency(stats?.commissions.totalPaid ?? 0)}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-5 pb-4">
                  <p className="text-xs text-slate-500 mb-1">Pending</p>
                  <p className="text-2xl font-bold text-amber-600">{formatCurrency(stats?.commissions.totalPending ?? 0)}</p>
                </CardContent>
              </Card>
            </div>
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Commission History</CardTitle>
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      value={stmtFromDate}
                      onChange={(e) => setStmtFromDate(e.target.value)}
                      className="text-xs border rounded px-2 py-1 text-slate-600 focus:outline-none focus:ring-1 focus:ring-primary"
                      placeholder="From"
                    />
                    <span className="text-slate-400 text-xs">to</span>
                    <input
                      type="date"
                      value={stmtToDate}
                      onChange={(e) => setStmtToDate(e.target.value)}
                      className="text-xs border rounded px-2 py-1 text-slate-600 focus:outline-none focus:ring-1 focus:ring-primary"
                      placeholder="To"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isExporting}
                      onClick={async () => {
                        if (!token) return;
                        setIsExporting(true);
                        try {
                          const params = new URLSearchParams({ token });
                          if (stmtFromDate) params.set("fromDate", stmtFromDate);
                          if (stmtToDate) params.set("toDate", stmtToDate);
                          const res = await fetch(`/api/broker-portal/commission-statement?${params}`);
                          if (!res.ok) throw new Error("Failed to generate statement");
                          const blob = await res.blob();
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement("a");
                          a.href = url;
                          a.download = `commission-statement-${new Date().toISOString().split("T")[0]}.html`;
                          a.click();
                          URL.revokeObjectURL(url);
                          toast.success("Statement downloaded");
                        } catch (e) {
                          toast.error("Failed to download statement");
                        } finally {
                          setIsExporting(false);
                        }
                      }}
                      className="gap-1.5"
                    >
                      {isExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                      Statement
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {commissions.isLoading ? (
                  <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>
                ) : !(commissions.data as any)?.data?.length ? (
                  <div className="text-center py-12">
                    <DollarSign className="h-10 w-10 text-slate-200 mx-auto mb-3" />
                    <p className="text-slate-500 font-medium">No commissions yet</p>
                    <p className="text-slate-400 text-sm mt-1">Commissions are created automatically when a deal is funded</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b text-left">
                          <th className="pb-2 font-medium text-slate-500">Loan #</th>
                          <th className="pb-2 font-medium text-slate-500">Borrower</th>
                          <th className="pb-2 font-medium text-slate-500">Amount</th>
                          <th className="pb-2 font-medium text-slate-500">Type</th>
                          <th className="pb-2 font-medium text-slate-500">Status</th>
                          <th className="pb-2 font-medium text-slate-500">Paid Date</th>
                          <th className="pb-2 font-medium text-slate-500"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {((commissions.data as any).data as any[]).map((c: any) => (
                          <tr key={c.id} className="hover:bg-slate-50">
                            <td className="py-3 font-mono text-xs">{c.loanNumber ?? "—"}</td>
                            <td className="py-3">{c.borrowerFirst ? `${c.borrowerFirst} ${c.borrowerLast}` : "—"}</td>
                            <td className="py-3 font-semibold">{formatCurrency(c.amount)}</td>
                            <td className="py-3 capitalize text-slate-600">{c.commissionType?.replace(/_/g, " ") ?? "—"}</td>
                            <td className="py-3">
                              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${COMMISSION_STATUS_COLORS[c.status] ?? ""}`}>
                                {c.status}
                              </span>
                            </td>
                            <td className="py-3 text-slate-500">{c.paidAt ? formatDate(c.paidAt) : "—"}</td>
                            <td className="py-3 text-right">
                              {c.status !== "paid" ? null : (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 text-xs text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                                  onClick={() => { setDisputeDialog({ open: true, commission: c }); setDisputeReason(""); }}
                                >
                                  <AlertTriangle className="h-3.5 w-3.5 mr-1" />
                                  Dispute
                                </Button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {((commissions.data as any)?.total ?? 0) > 20 && (
                      <div className="flex justify-center gap-2 mt-4">
                        <Button variant="outline" size="sm" disabled={commissionsPage === 1} onClick={() => setCommissionsPage(p => p - 1)}>Prev</Button>
                        <span className="text-sm text-slate-500 self-center">Page {commissionsPage}</span>
                        <Button variant="outline" size="sm" disabled={commissionsPage * 20 >= ((commissions.data as any)?.total ?? 0)} onClick={() => setCommissionsPage(p => p + 1)}>Next</Button>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Leaderboard Tab */}
          <TabsContent value="leaderboard">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Commission Leaderboard</CardTitle>
                  <Select value={leaderboardPeriod} onValueChange={(v) => setLeaderboardPeriod(v as any)}>
                    <SelectTrigger className="w-32 h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mtd">This Month</SelectItem>
                      <SelectItem value="ytd">Year to Date</SelectItem>
                      <SelectItem value="all">All Time</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardHeader>
              <CardContent>
                {leaderboard.isLoading ? (
                  <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>
                ) : !(leaderboard.data as any)?.length ? (
                  <div className="text-center py-12">
                    <Trophy className="h-10 w-10 text-slate-200 mx-auto mb-3" />
                    <p className="text-slate-500 font-medium">No data yet</p>
                    <p className="text-slate-400 text-sm mt-1">Leaderboard populates once commissions are paid</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {(leaderboard.data as any[]).map((entry: any) => (
                      <div
                        key={entry.brokerId}
                        className={`flex items-center gap-4 p-3 rounded-lg ${entry.isCurrentBroker ? "bg-amber-50 border border-amber-200" : "bg-slate-50"}`}
                      >
                        <div className="w-8 text-center">
                          {entry.rank === 1 ? <Medal className="h-5 w-5 text-amber-500 mx-auto" /> :
                           entry.rank === 2 ? <Medal className="h-5 w-5 text-slate-400 mx-auto" /> :
                           entry.rank === 3 ? <Medal className="h-5 w-5 text-amber-700 mx-auto" /> :
                           <span className="text-sm font-semibold text-slate-400">#{entry.rank}</span>}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm text-slate-800">
                            {entry.name}
                            {entry.isCurrentBroker && <span className="ml-2 text-xs text-amber-600 font-normal">(You)</span>}
                          </p>
                          {entry.brokerageName && <p className="text-xs text-slate-500">{entry.brokerageName}</p>}
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-slate-800">{formatCurrency(entry.totalPaid)}</p>
                          <p className="text-xs text-slate-500">{entry.dealCount} deal{entry.dealCount !== 1 ? "s" : ""}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="drafts">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-lg font-semibold text-slate-900">Saved Drafts</h2>
                    <PageHelpButton />
                  </div>
                  <p className="text-sm text-slate-500">Resume or delete in-progress deal submissions</p>
                </div>
                <Button size="sm" onClick={() => setSubmitOpen(true)}>
                  <Plus className="h-4 w-4 mr-1.5" />New Submission
                </Button>
              </div>
              {drafts.isLoading ? (
                <div className="flex items-center justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>
              ) : !drafts.data || drafts.data.length === 0 ? (
                <div className="text-center py-12 text-slate-400">
                  <FileEdit className="h-10 w-10 mx-auto mb-3 opacity-40" />
                  <p className="font-medium">No saved drafts</p>
                  <p className="text-sm mt-1">Start a new submission and it will auto-save here</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {drafts.data.map((draft: any) => (
                    <div key={draft.id} className="flex items-center justify-between bg-white border border-slate-200 rounded-lg px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-slate-900 truncate">
                          {draft.borrowerFirstName || draft.borrowerLastName
                            ? `${draft.borrowerFirstName ?? ""} ${draft.borrowerLastName ?? ""}`.trim()
                            : <span className="text-slate-400 italic">Unnamed draft</span>}
                        </p>
                        <p className="text-sm text-slate-500 mt-0.5">
                          {draft.loanAmount ? `$${Number(draft.loanAmount).toLocaleString()}` : "No amount"} · Last saved {new Date(draft.updatedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 ml-4">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setResumeDraft({
                              id: draft.id,
                              form: {
                                borrowerFirstName: draft.borrowerFirstName ?? "",
                                borrowerLastName: draft.borrowerLastName ?? "",
                                borrowerEmail: draft.borrowerEmail ?? "",
                                borrowerPhone: draft.borrowerPhone ?? "",
                                loanAmount: draft.loanAmount ? String(draft.loanAmount) : "",
                                loanPurpose: draft.loanPurpose ?? "",
                                propertyAddress: draft.propertyAddress ?? "",
                                propertyCity: draft.propertyCity ?? "",
                                propertyState: draft.propertyState ?? "",
                                propertyZip: draft.propertyZip ?? "",
                                propertyType: draft.propertyType ?? "",
                                productType: draft.productType ?? "",
                                ltv: draft.ltv ? String(draft.ltv) : "",
                                creditScore: draft.creditScore ? String(draft.creditScore) : "",
                                brokerNotes: draft.notes ?? "",
                              },
                            });
                            setSubmitOpen(true);
                          }}
                        >
                          <FileEdit className="h-3.5 w-3.5 mr-1" />Resume
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          onClick={() => setDraftToDelete(draft.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {/* Delete draft confirm dialog */}
            <Dialog open={draftToDelete !== null} onOpenChange={open => { if (!open) setDraftToDelete(null); }}>
              <DialogContent className="max-w-sm">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2"><AlertCircle className="h-5 w-5 text-red-500" />Delete Draft?</DialogTitle>
                </DialogHeader>
                <p className="text-sm text-slate-600">This draft will be permanently deleted and cannot be recovered.</p>
                <div className="flex gap-2 justify-end mt-2">
                  <Button variant="outline" size="sm" onClick={() => setDraftToDelete(null)}>Cancel</Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={deleteDraftMutation.isPending}
                    onClick={() => draftToDelete && deleteDraftMutation.mutate({ token: token!, draftId: draftToDelete })}
                  >
                    {deleteDraftMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Delete"}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </TabsContent>

          {/* ─── Profile Tab ─────────────────────────────────────────────────── */}
          <TabsContent value="profile">
            <div className="max-w-2xl mx-auto space-y-6">
              <Card>
                <CardHeader className="pb-4">
                  {/* Avatar row */}
                  <div className="flex items-center gap-5 mb-4">
                    <div className="relative group">
                      {/* Hidden file input */}
                      <input
                        type="file"
                        id="avatar-upload-input"
                        className="hidden"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          if (file.size > 5 * 1024 * 1024) { toast.error("Image must be under 5MB"); return; }
                          const reader = new FileReader();
                          reader.onload = () => {
                            setCropSrc(reader.result as string);
                            setCropFileName(file.name);
                            setCropMimeType(file.type);
                            setCrop(undefined);
                            setCompletedCrop(undefined);
                            setCropModalOpen(true);
                          };
                          reader.readAsDataURL(file);
                          // Reset input so same file can be re-selected
                          e.target.value = "";
                        }}
                      />
                      {/* Avatar circle */}
                      <button
                        type="button"
                        onClick={() => document.getElementById("avatar-upload-input")?.click()}
                        className="h-20 w-20 rounded-full overflow-hidden border-2 border-slate-200 bg-slate-100 flex items-center justify-center cursor-pointer focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
                        title="Click to change profile picture"
                      >
                        {avatarUploading ? (
                          <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
                        ) : getProfile.data?.profilePictureUrl ? (
                          <img
                            src={getProfile.data.profilePictureUrl}
                            alt="Profile"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="text-2xl font-bold text-slate-400 select-none">
                            {(getProfile.data?.firstName ?? broker?.firstName ?? "?")[0]?.toUpperCase()}
                          </span>
                        )}
                      </button>
                      {/* Camera overlay on hover */}
                      <div
                        className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"
                      >
                        <Pencil className="h-5 w-5 text-white" />
                      </div>
                      {/* Remove button with confirmation popover */}
                      {getProfile.data?.profilePictureUrl && !avatarUploading && !avatarRemoving && (
                        <Popover open={removeConfirmOpen} onOpenChange={setRemoveConfirmOpen}>
                          <PopoverTrigger asChild>
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); setRemoveConfirmOpen(true); }}
                              className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-red-500 hover:bg-red-600 text-white flex items-center justify-center shadow focus:outline-none focus:ring-2 focus:ring-red-400 focus:ring-offset-1 z-10"
                              title="Remove profile picture"
                            >
                              <span className="text-xs font-bold leading-none">×</span>
                            </button>
                          </PopoverTrigger>
                          <PopoverContent className="w-56 p-3" side="top" align="center">
                            <p className="text-sm font-medium text-slate-800 mb-1">Remove photo?</p>
                            <p className="text-xs text-slate-500 mb-3">This will delete your profile picture permanently.</p>
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                variant="destructive"
                                className="flex-1 h-7 text-xs"
                                onClick={() => {
                                  setRemoveConfirmOpen(false);
                                  setAvatarRemoving(true);
                                  removeProfilePicture.mutate({ token: token! });
                                }}
                              >
                                Remove
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="flex-1 h-7 text-xs"
                                onClick={() => setRemoveConfirmOpen(false)}
                              >
                                Cancel
                              </Button>
                            </div>
                          </PopoverContent>
                        </Popover>
                      )}
                      {/* Spinner overlay while removing */}
                      {avatarRemoving && (
                        <div className="absolute inset-0 rounded-full bg-white/70 flex items-center justify-center">
                          <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1">
                      <CardTitle className="text-lg">
                        {getProfile.data?.firstName ?? broker?.firstName ?? ""} {getProfile.data?.lastName ?? broker?.lastName ?? ""}
                      </CardTitle>
                      <p className="text-sm text-slate-500">{getProfile.data?.email ?? broker?.email ?? ""}</p>
                      <p className="text-xs text-slate-400 mt-1">
                        {getProfile.data?.profilePictureUrl
                          ? "Click the photo to change it, or × to remove"
                          : "Click the photo to upload a profile picture (max 5MB)"}
                      </p>
                    </div>
                    {!profileEditMode && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const p = getProfile.data;
                          setProfileForm({
                            firstName: p?.firstName ?? broker?.firstName ?? "",
                            lastName: p?.lastName ?? broker?.lastName ?? "",
                            phone: p?.phone ?? "",
                            stateProvince: p?.stateProvince ?? "",
                            country: (p?.country ?? "US") as "US" | "CA",
                            nmlsId: p?.nmlsId ?? "",
                            licenseNumber: p?.licenseNumber ?? "",
                            licenseExpiryDate: p?.licenseExpiryDate
                              ? new Date(p.licenseExpiryDate).toISOString().split("T")[0]
                              : "",
                          });
                          setProfileEditMode(true);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5 mr-1.5" />
                        Edit Profile
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {getProfile.isLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
                    </div>
                  ) : profileEditMode ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        updateProfile.mutate({
                          token: token!,
                          firstName: profileForm.firstName,
                          lastName: profileForm.lastName,
                          phone: profileForm.phone || undefined,
                          stateProvince: profileForm.stateProvince || undefined,
                          country: (profileForm.country || "US") as "US" | "CA",
                          nmlsId: profileForm.nmlsId || undefined,
                          licenseNumber: profileForm.licenseNumber || undefined,
                          licenseExpiryDate: profileForm.licenseExpiryDate || undefined,
                        });
                      }}
                      className="space-y-5"
                    >
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <Label>First Name *</Label>
                          <Input
                            value={profileForm.firstName}
                            onChange={(e) => setProfileForm(f => ({ ...f, firstName: e.target.value }))}
                            placeholder="John"
                            required
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label>Last Name *</Label>
                          <Input
                            value={profileForm.lastName}
                            onChange={(e) => setProfileForm(f => ({ ...f, lastName: e.target.value }))}
                            placeholder="Smith"
                            required
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label>Phone</Label>
                          <Input
                            value={profileForm.phone}
                            onChange={(e) => setProfileForm(f => ({ ...f, phone: e.target.value }))}
                            placeholder="(555) 123-4567"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label>Country</Label>
                          <Select
                            value={profileForm.country}
                            onValueChange={(v) => setProfileForm(f => ({ ...f, country: v as "US" | "CA" }))}
                          >
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="US">United States</SelectItem>
                              <SelectItem value="CA">Canada</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1.5">
                          <Label>State / Province</Label>
                          <Input
                            value={profileForm.stateProvince}
                            onChange={(e) => setProfileForm(f => ({ ...f, stateProvince: e.target.value }))}
                            placeholder="TX"
                            maxLength={50}
                          />
                        </div>
                      </div>

                      <div className="border-t pt-4">
                        <p className="text-sm font-semibold text-slate-700 mb-3">Licensing Information</p>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <Label>License Number</Label>
                            <Input
                              value={profileForm.licenseNumber}
                              onChange={(e) => setProfileForm(f => ({ ...f, licenseNumber: e.target.value }))}
                              placeholder="e.g. LIC-123456"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label>NMLS ID</Label>
                            <Input
                              value={profileForm.nmlsId}
                              onChange={(e) => setProfileForm(f => ({ ...f, nmlsId: e.target.value }))}
                              placeholder="e.g. 123456"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label>License Expiry Date</Label>
                            <Input
                              type="date"
                              value={profileForm.licenseExpiryDate}
                              onChange={(e) => setProfileForm(f => ({ ...f, licenseExpiryDate: e.target.value }))}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex gap-2 pt-2">
                        <Button type="submit" disabled={updateProfile.isPending}>
                          {updateProfile.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <Save className="h-4 w-4 mr-1.5" />}
                          Save Changes
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setProfileEditMode(false)}
                          disabled={updateProfile.isPending}
                        >
                          Cancel
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <div className="space-y-5">
                      {/* Personal Info */}
                      <div>
                        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Personal Information</p>
                        <div className="grid grid-cols-2 gap-x-8 gap-y-3 text-sm">
                          <div>
                            <p className="text-slate-500 text-xs mb-0.5">Full Name</p>
                            <p className="font-medium">{getProfile.data?.firstName} {getProfile.data?.lastName}</p>
                          </div>
                          <div>
                            <p className="text-slate-500 text-xs mb-0.5">Email</p>
                            <p className="font-medium">{getProfile.data?.email ?? broker?.email ?? "—"}</p>
                          </div>
                          <div>
                            <p className="text-slate-500 text-xs mb-0.5">Phone</p>
                            <p className="font-medium">{getProfile.data?.phone ?? "—"}</p>
                          </div>
                          <div>
                            <p className="text-slate-500 text-xs mb-0.5">Location</p>
                            <p className="font-medium">
                              {[getProfile.data?.stateProvince, getProfile.data?.country].filter(Boolean).join(", ") || "—"}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500 text-xs mb-0.5">Brokerage</p>
                            <p className="font-medium">{getProfile.data?.brokerage?.name ?? "—"}</p>
                          </div>
                        </div>
                      </div>

                      {/* Licensing */}
                      <div className="border-t pt-4">
                        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Licensing</p>
                        <div className="grid grid-cols-2 gap-x-8 gap-y-3 text-sm">
                          <div>
                            <p className="text-slate-500 text-xs mb-0.5">License Number</p>
                            <p className="font-medium">
                              {getProfile.data?.licenseNumber ? (
                                <span className="flex items-center gap-1.5">
                                  <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                                  {getProfile.data.licenseNumber}
                                </span>
                              ) : (
                                <span className="text-slate-400 italic">Not set</span>
                              )}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500 text-xs mb-0.5">NMLS ID</p>
                            <p className="font-medium">
                              {getProfile.data?.nmlsId ? (
                                <span className="flex items-center gap-1.5">
                                  <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                                  {getProfile.data.nmlsId}
                                </span>
                              ) : (
                                <span className="text-slate-400 italic">Not set</span>
                              )}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500 text-xs mb-0.5">License Expiry</p>
                            <p className="font-medium">
                              {getProfile.data?.licenseExpiryDate ? (
                                <span className={new Date(getProfile.data.licenseExpiryDate) < new Date() ? "text-red-600 font-semibold" : ""}>
                                  {formatDate(getProfile.data.licenseExpiryDate)}
                                  {new Date(getProfile.data.licenseExpiryDate) < new Date() && " (Expired)"}
                                </span>
                              ) : (
                                <span className="text-slate-400 italic">Not set</span>
                              )}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Onboarding nudge if license missing */}
                      {!getProfile.data?.licenseNumber && !getProfile.data?.nmlsId && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 flex items-start gap-3">
                          <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                          <div className="text-sm">
                            <p className="font-semibold text-amber-800">License information missing</p>
                            <p className="text-amber-700 mt-0.5">Add your license number or NMLS ID to complete your profile and speed up deal processing.</p>
                            <Button
                              size="sm"
                              variant="outline"
                              className="mt-2 border-amber-300 text-amber-800 hover:bg-amber-100"
                              onClick={() => {
                                const p = getProfile.data;
                                setProfileForm({
                                  firstName: p?.firstName ?? broker?.firstName ?? "",
                                  lastName: p?.lastName ?? broker?.lastName ?? "",
                                  phone: p?.phone ?? "",
                                  stateProvince: p?.stateProvince ?? "",
                                  country: (p?.country ?? "US") as "US" | "CA",
                                  nmlsId: p?.nmlsId ?? "",
                                  licenseNumber: p?.licenseNumber ?? "",
                                  licenseExpiryDate: p?.licenseExpiryDate
                                    ? new Date(p.licenseExpiryDate).toISOString().split("T")[0]
                                    : "",
                                });
                                setProfileEditMode(true);
                              }}
                            >
                              Add License Info
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
              {/* Email Preferences Card */}
              <Card className="border border-slate-200 dark:border-slate-700">
                <CardContent className="pt-5 pb-4">
                  <p className="text-sm font-semibold mb-1">Email Preferences</p>
                  <p className="text-xs text-muted-foreground mb-4">Control which automated emails you receive from the lender portal.</p>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">Submission Status Notifications</p>
                      <p className="text-xs text-muted-foreground mt-0.5">Receive emails when your deal submission status changes.</p>
                    </div>
                    <Switch
                      checked={!(getProfile.data?.statusEmailsOptOut ?? false)}
                      onCheckedChange={(v) => {
                        const p = getProfile.data;
                        updateProfile.mutate({
                          token: token ?? "",
                          firstName: p?.firstName ?? "",
                          lastName: p?.lastName ?? "",
                          statusEmailsOptOut: !v,
                        });
                      }}
                      disabled={updateProfile.isPending}
                    />
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
      {/* Deal Detail Dialog with Status Timeline */}
      <Dialog open={dealDetailDialog.open} onOpenChange={open => setDealDetailDialog(s => ({ ...s, open }))}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-slate-500" />
              Deal Details
            </DialogTitle>
          </DialogHeader>
          {dealDetailDialog.submission && (() => {
            const s = dealDetailDialog.submission;
            // Timeline steps definition
            type StepStatus = "completed" | "active" | "pending" | "declined";
            const timelineSteps: Array<{ key: string; label: string; icon: React.ReactNode; completedStatuses: string[] }> = [
              { key: "submitted", label: "Submitted", icon: <Send className="h-4 w-4" />, completedStatuses: ["submitted", "under_review", "approved", "declined", "converted"] },
              { key: "under_review", label: "Under Review", icon: <Eye className="h-4 w-4" />, completedStatuses: ["under_review", "approved", "declined", "converted"] },
              { key: "approved", label: s.status === "declined" ? "Declined" : "Approved", icon: s.status === "declined" ? <XCircle className="h-4 w-4" /> : <CheckCheck className="h-4 w-4" />, completedStatuses: ["approved", "declined", "converted"] },
              { key: "converted", label: "Converted to Loan", icon: <ArrowRightLeft className="h-4 w-4" />, completedStatuses: ["converted"] },
            ];
            const getStepStatus = (step: typeof timelineSteps[0]): StepStatus => {
              if (s.status === "declined" && step.key === "approved") return "declined";
              if (step.completedStatuses.includes(s.status)) return "completed";
              if (step.key === s.status) return "active";
              // Check if this is the current active step
              const statusOrder = ["submitted", "under_review", "approved", "converted"];
              const currentIdx = statusOrder.indexOf(s.status);
              const stepIdx = statusOrder.indexOf(step.key);
              if (stepIdx === currentIdx) return "active";
              return "pending";
            };
            return (
              <div className="space-y-5">
                {/* Status Timeline */}
                <div>
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Pipeline Status</p>
                  <div className="relative">
                    {/* Connector line */}
                    <div className="absolute left-4 top-4 bottom-4 w-0.5 bg-slate-200" />
                    <div className="space-y-0">
                      {timelineSteps.map((step, idx) => {
                        const stepStatus = getStepStatus(step);
                        const isLast = idx === timelineSteps.length - 1;
                        const dotColor = stepStatus === "completed" ? "bg-green-500 border-green-500"
                          : stepStatus === "active" ? "bg-blue-500 border-blue-500"
                          : stepStatus === "declined" ? "bg-red-500 border-red-500"
                          : "bg-white border-slate-300";
                        const textColor = stepStatus === "completed" ? "text-green-700"
                          : stepStatus === "active" ? "text-blue-700 font-semibold"
                          : stepStatus === "declined" ? "text-red-700"
                          : "text-slate-400";
                        const iconColor = stepStatus === "completed" || stepStatus === "active" || stepStatus === "declined" ? "text-white" : "text-slate-300";
                        return (
                          <div key={step.key} className={`relative flex items-start gap-3 ${isLast ? "" : "pb-5"}`}>
                            <div className={`relative z-10 flex items-center justify-center w-8 h-8 rounded-full border-2 ${dotColor} flex-shrink-0`}>
                              <span className={iconColor}>{step.icon}</span>
                            </div>
                            <div className="pt-1">
                              <p className={`text-sm ${textColor}`}>{step.label}</p>
                              {stepStatus === "active" && <p className="text-xs text-slate-400 mt-0.5">Current stage</p>}
                              {stepStatus === "completed" && step.key === "submitted" && <p className="text-xs text-slate-400 mt-0.5">{formatDate(s.createdAt)}</p>}
                              {stepStatus === "declined" && s.lenderNotes && <p className="text-xs text-red-500 mt-0.5">Note: {s.lenderNotes}</p>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
                {/* Deal Details */}
                <div className="border-t pt-4">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Deal Details</p>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                    <div><span className="text-slate-500">Borrower</span><p className="font-medium">{s.borrowerFirstName} {s.borrowerLastName}</p></div>
                    <div><span className="text-slate-500">Loan Amount</span><p className="font-medium">{s.loanAmount ? formatCurrency(s.loanAmount) : "—"}</p></div>
                    {s.propertyAddress && <div className="col-span-2"><span className="text-slate-500">Property</span><p className="font-medium">{s.propertyAddress}{s.propertyCity ? `, ${s.propertyCity}` : ""}{s.propertyState ? `, ${s.propertyState}` : ""}</p></div>}
                    {s.productType && <div><span className="text-slate-500">Product</span><p className="font-medium capitalize">{s.productType}</p></div>}
                    {s.ltv && <div><span className="text-slate-500">LTV</span><p className="font-medium">{s.ltv}%</p></div>}
                    {s.creditScore && <div><span className="text-slate-500">Credit Score</span><p className="font-medium">{s.creditScore}</p></div>}
                  </div>
                </div>
                {/* Lender Notes */}
                {s.lenderNotes && (
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                    <p className="text-xs font-semibold text-amber-700 mb-1">Lender Notes</p>
                    <p className="text-sm text-amber-800">{s.lenderNotes}</p>
                  </div>
                )}
                {/* Broker Notes */}
                {s.brokerNotes && (
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                    <p className="text-xs font-semibold text-slate-600 mb-1">Your Notes</p>
                    <p className="text-sm text-slate-700">{s.brokerNotes}</p>
                  </div>
                )}
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Commission Dispute Dialog */}
      <Dialog open={disputeDialog.open} onOpenChange={open => setDisputeDialog(s => ({ ...s, open }))}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Flag Commission for Review</DialogTitle>
          </DialogHeader>
          {disputeDialog.commission && (
            <div className="space-y-4">
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm">
                <p className="font-medium text-amber-800">Commission #{disputeDialog.commission.id}</p>
                <p className="text-amber-700 mt-0.5">{formatCurrency(disputeDialog.commission.amount)} — {disputeDialog.commission.loanNumber ?? "—"}</p>
              </div>
              <div>
                <Label htmlFor="dispute-reason">Reason for Dispute</Label>
                <Textarea
                  id="dispute-reason"
                  placeholder="Describe the issue with this commission (e.g. incorrect amount, wrong rate, missing payment)…"
                  value={disputeReason}
                  onChange={e => setDisputeReason(e.target.value)}
                  className="mt-1.5 resize-none"
                  rows={4}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setDisputeDialog({ open: false, commission: null })}>Cancel</Button>
                <Button
                  variant="destructive"
                  disabled={!disputeReason.trim() || flagDispute.isPending}
                  onClick={() => flagDispute.mutate({ token: token!, commissionId: disputeDialog.commission.id, reason: disputeReason })}
                >
                  {flagDispute.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <AlertTriangle className="h-4 w-4 mr-1.5" />}
                  Submit Dispute
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ─── Profile Picture Crop Modal ─────────────────────────────────────── */}
      <Dialog open={cropModalOpen} onOpenChange={(open) => { if (!open) { setCropModalOpen(false); setCropSrc(null); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Crop Profile Picture</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center gap-4">
            {cropSrc && (
              <ReactCrop
                crop={crop}
                onChange={(c) => setCrop(c)}
                onComplete={(c) => setCompletedCrop(c)}
                aspect={1}
                circularCrop
                className="max-h-72 w-full"
              >
                <img
                  ref={imgRef}
                  src={cropSrc}
                  alt="Crop preview"
                  style={{ maxHeight: "288px", width: "100%", objectFit: "contain" }}
                  onLoad={(e) => {
                    const { naturalWidth: width, naturalHeight: height } = e.currentTarget;
                    const initialCrop = centerCrop(
                      makeAspectCrop({ unit: "%", width: 80 }, 1, width, height),
                      width,
                      height
                    );
                    setCrop(initialCrop);
                  }}
                />
              </ReactCrop>
            )}
            <p className="text-xs text-slate-500">Drag to reposition. Resize the circle to adjust the crop area.</p>
            <div className="flex gap-3 w-full">
              <Button
                className="flex-1"
                disabled={!completedCrop || avatarUploading}
                onClick={() => {
                  if (!completedCrop || !imgRef.current || !cropSrc) return;
                  const canvas = document.createElement("canvas");
                  const scaleX = imgRef.current.naturalWidth / imgRef.current.width;
                  const scaleY = imgRef.current.naturalHeight / imgRef.current.height;
                  const size = Math.min(completedCrop.width * scaleX, completedCrop.height * scaleY);
                  canvas.width = size;
                  canvas.height = size;
                  const ctx = canvas.getContext("2d")!;
                  ctx.drawImage(
                    imgRef.current,
                    completedCrop.x * scaleX,
                    completedCrop.y * scaleY,
                    completedCrop.width * scaleX,
                    completedCrop.height * scaleY,
                    0, 0, size, size
                  );
                  const outputMime = cropMimeType === "image/png" ? "image/png" : "image/jpeg";
                  const dataUrl = canvas.toDataURL(outputMime, 0.92);
                  const base64 = dataUrl.split(",")[1];
                  const byteLen = Math.ceil((base64.length * 3) / 4);
                  if (byteLen > 5 * 1024 * 1024) { toast.error("Cropped image exceeds 5MB. Try a smaller crop."); return; }
                  setCropModalOpen(false);
                  setCropSrc(null);
                  setAvatarUploading(true);
                  uploadProfilePicture.mutate({
                    token: token!,
                    fileName: cropFileName,
                    mimeType: outputMime,
                    fileSize: byteLen,
                    fileDataBase64: base64,
                  });
                }}
              >
                {avatarUploading ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : null}
                Save Photo
              </Button>
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => { setCropModalOpen(false); setCropSrc(null); }}
              >
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
