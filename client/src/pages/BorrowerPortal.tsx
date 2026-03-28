import React, { useState, useRef, useCallback, useEffect } from "react";
import { io, Socket } from "socket.io-client";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Building2, LogOut, DollarSign, Calendar, TrendingDown, CheckCircle, Clock,
  FileText, MessageSquare, Bell, Upload, AlertCircle, ChevronRight, Send,
  Download, RefreshCw, Home, CreditCard, X, HelpCircle, Zap, TrendingUp,
  ShieldCheck, BarChart3, FilePlus, Paperclip, Eye, FileEdit, Plus, Loader2, Activity, ListChecks, ArrowUpCircle, SlidersHorizontal,
} from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { useHelpTemplate } from "@/hooks/useHelpTemplate";
import { HelpSection } from "@/components/HelpSection";
import { Bar, BarChart, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { toast } from "sonner";

// ─── Formatters ───────────────────────────────────────────────────────────────
function fmtCurrency(val: string | number | null | undefined) {
  const n = typeof val === "string" ? parseFloat(val) : (val ?? 0);
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
}
function fmtDate(d: Date | string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
function fmtPct(val: string | number | null | undefined) {
  const n = typeof val === "string" ? parseFloat(val) : (val ?? 0);
  return `${n.toFixed(3)}%`;
}
function fmtFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ─── Status colour maps ───────────────────────────────────────────────────────
const SCHEDULE_STATUS_COLORS: Record<string, string> = {
  paid: "bg-emerald-100 text-emerald-800",
  partial: "bg-amber-100 text-amber-800",
  upcoming: "bg-slate-100 text-slate-700",
  due: "bg-blue-100 text-blue-800",
  late: "bg-orange-100 text-orange-800",
  missed: "bg-red-100 text-red-800",
};
const TX_STATUS_COLORS: Record<string, string> = {
  posted: "bg-emerald-100 text-emerald-800",
  pending: "bg-amber-100 text-amber-800",
  reversed: "bg-red-100 text-red-800",
  returned: "bg-red-200 text-red-900",
  voided: "bg-gray-100 text-gray-600",
};
const DOC_STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  uploaded: "bg-blue-100 text-blue-800",
  approved: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-800",
  waived: "bg-gray-100 text-gray-600",
};
const SUBMITTED_DOC_STATUS_COLORS: Record<string, string> = {
  submitted: "bg-blue-100 text-blue-800",
  under_review: "bg-amber-100 text-amber-800",
  accepted: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-800",
};

const DOCUMENT_TYPES = [
  { value: "insurance", label: "Insurance Certificate" },
  { value: "tax_return", label: "Tax Return" },
  { value: "bank_statement", label: "Bank Statement" },
  { value: "property_appraisal", label: "Property Appraisal" },
  { value: "title_report", label: "Title Report" },
  { value: "renovation_update", label: "Renovation Update / Photos" },
  { value: "income_verification", label: "Income Verification" },
  { value: "entity_docs", label: "Entity / LLC Documents" },
  { value: "other", label: "Other" },
];


// ── BP-2: Support / Callback Request Tab ─────────────────────────────────────
function SupportTab({ token, prefillSubject, prefillMessage, prefillType, autoOpen }: { token: string; prefillSubject?: string; prefillMessage?: string; prefillType?: "general" | "callback" | "payment_issue" | "document" | "modification"; autoOpen?: boolean }) {
  const utils = trpc.useUtils();
  const { data: requests = [], isLoading } = trpc.borrower.getMySupportRequests.useQuery({ token });
  const [open, setOpen] = React.useState(autoOpen ?? false);
  const [form, setForm] = React.useState({
    requestType: (prefillType ?? "general") as "general" | "callback" | "payment_issue" | "document" | "modification",
    subject: prefillSubject ?? "",
    message: prefillMessage ?? "",
    preferredCallbackTime: "",
    preferredCallbackPhone: "",
  });
  const submitMutation = trpc.borrower.submitSupportRequest.useMutation({
    onSuccess: () => {
      setOpen(false);
      setForm({ requestType: "general", subject: "", message: "", preferredCallbackTime: "", preferredCallbackPhone: "" });
      void utils.borrower.getMySupportRequests.invalidate({ token });
      toast.success("Support request submitted. Your lender will follow up shortly.");
    },
    onError: (e) => toast.error(e.message),
  });
  const statusColors: Record<string, string> = {
    open: "bg-amber-100 text-amber-800",
    in_progress: "bg-blue-100 text-blue-800",
    resolved: "bg-green-100 text-green-800",
    closed: "bg-slate-100 text-slate-600",
  };
  const typeLabels: Record<string, string> = {
    general: "General Inquiry",
    callback: "Request Callback",
    payment_issue: "Payment Issue",
    document: "Document Help",
    modification: "Modification Request",
  };
  return (
    <div className="space-y-4">
      <Card className="bg-slate-800/60 border-slate-700">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <CardTitle className="text-white text-base flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-teal-400" /> Support Requests
            </CardTitle>
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="bg-teal-600 hover:bg-teal-700 text-white gap-1.5">
                  <Plus className="h-3.5 w-3.5" /> New Request
                </Button>
              </DialogTrigger>
              <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-lg">
                <DialogHeader>
                  <DialogTitle className="text-white">Submit a Support Request</DialogTitle>
                  <DialogDescription className="text-slate-400">
                    Your lender will review your request and follow up via email or phone.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-2">
                  <div className="space-y-1.5">
                    <Label className="text-slate-300">Request Type</Label>
                    <Select value={form.requestType} onValueChange={v => setForm(f => ({ ...f, requestType: v as typeof f.requestType }))}>
                      <SelectTrigger className="bg-slate-800 border-slate-600 text-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-slate-800 border-slate-600">
                        <SelectItem value="general">General Inquiry</SelectItem>
                        <SelectItem value="callback">Request a Callback</SelectItem>
                        <SelectItem value="payment_issue">Payment Issue</SelectItem>
                        <SelectItem value="document">Document Help</SelectItem>
                        <SelectItem value="modification">Modification Request</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {form.requestType === "callback" && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label className="text-slate-300">Preferred Callback Time</Label>
                        <Input
                          placeholder="e.g. Mon–Fri 9am–12pm EST"
                          className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-500"
                          value={form.preferredCallbackTime}
                          onChange={e => setForm(f => ({ ...f, preferredCallbackTime: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-slate-300">Callback Phone Number</Label>
                        <Input
                          placeholder="e.g. +1 (555) 123-4567"
                          className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-500"
                          value={form.preferredCallbackPhone}
                          onChange={e => setForm(f => ({ ...f, preferredCallbackPhone: e.target.value }))}
                        />
                      </div>
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <Label className="text-slate-300">Subject</Label>
                    <Input
                      placeholder="Brief summary of your request"
                      className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-500"
                      value={form.subject}
                      onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-slate-300">Message</Label>
                    <Textarea
                      placeholder="Describe your issue or question in detail…"
                      className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-500 min-h-[100px]"
                      value={form.message}
                      onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setOpen(false)} className="border-slate-600 text-slate-300">Cancel</Button>
                  <Button
                    className="bg-teal-600 hover:bg-teal-700 text-white"
                    disabled={submitMutation.isPending || !form.subject.trim() || !form.message.trim()}
                    onClick={() => submitMutation.mutate({ token, ...form })}
                  >
                    {submitMutation.isPending ? "Submitting…" : "Submit Request"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="py-8 text-center text-slate-400">Loading…</div>
          ) : requests.length === 0 ? (
            <div className="py-10 text-center text-slate-500">
              <HelpCircle className="h-8 w-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm">No support requests yet.</p>
              <p className="text-xs mt-1">Use the button above to contact your lender.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-700">
              {requests.map((req: any) => (
                <div key={req.id} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div>
                      <p className="text-white text-sm font-medium">{req.subject}</p>
                      <p className="text-slate-400 text-xs mt-0.5">{typeLabels[req.requestType] ?? req.requestType}</p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColors[req.status] ?? "bg-slate-100 text-slate-600"}`}>
                      {req.status.replace("_", " ")}
                    </span>
                  </div>
                  <p className="text-slate-300 text-sm mt-1.5 line-clamp-2">{req.message}</p>
                  {req.resolutionNote && (
                    <div className="mt-2 p-2 bg-green-900/30 border border-green-700/40 rounded text-xs text-green-300">
                      <span className="font-medium">Lender response:</span> {req.resolutionNote}
                    </div>
                  )}
                  <p className="text-slate-500 text-xs mt-1.5">{new Date(req.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}


// ── Borrower Portal Onboarding Tour ──────────────────────────────────────────
const TOUR_STEPS = [
  {
    title: "Welcome to Your Loan Portal",
    body: "This is your personal loan portal. Here you can view your loan details, payment schedule, and communicate with your lender — all in one place.",
    icon: "🏠",
  },
  {
    title: "Overview Tab",
    body: "The Overview tab shows your loan summary: current balance, interest rate, maturity date, and a quick payoff estimate.",
    icon: "📊",
  },
  {
    title: "Payments Tab",
    body: "The Payments tab shows your full repayment schedule and payment history. You can also download a PDF statement from here.",
    icon: "💳",
  },
  {
    title: "Documents Tab",
    body: "Upload documents requested by your lender and download any documents they've shared with you.",
    icon: "📄",
  },
  {
    title: "Messages Tab",
    body: "Send and receive messages directly with your lender. You'll see a badge here when you have unread messages.",
    icon: "💬",
  },
  {
    title: "Support Tab",
    body: "Need help? Submit a support request or schedule a callback from the Support tab. Your lender will respond promptly.",
    icon: "🎧",
  },
];

const TOUR_STORAGE_KEY = "bp_tour_completed";

function OnboardingTour({ onComplete }: { onComplete: () => void }) {
  const [step, setStep] = React.useState(0);
  const current = TOUR_STEPS[step];
  const isLast = step === TOUR_STEPS.length - 1;

  const handleNext = () => {
    if (isLast) {
      localStorage.setItem(TOUR_STORAGE_KEY, "1");
      onComplete();
    } else {
      setStep(s => s + 1);
    }
  };

  const handleSkip = () => {
    localStorage.setItem(TOUR_STORAGE_KEY, "1");
    onComplete();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 relative">
        {/* Progress dots */}
        <div className="flex gap-1.5 mb-6 justify-center">
          {TOUR_STEPS.map((_, i) => (
            <div
              key={i}
              className={`h-1.5 rounded-full transition-all ${i === step ? "w-6 bg-blue-600" : "w-1.5 bg-gray-200"}`}
            />
          ))}
        </div>
        {/* Icon */}
        <div className="text-5xl text-center mb-4">{current.icon}</div>
        {/* Content */}
        <h2 className="text-xl font-bold text-gray-900 text-center mb-3">{current.title}</h2>
        <p className="text-gray-600 text-sm text-center leading-relaxed mb-8">{current.body}</p>
        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={handleSkip}
            className="flex-1 px-4 py-2.5 text-sm text-gray-500 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Skip Tour
          </button>
          <button
            onClick={handleNext}
            className="flex-1 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
          >
            {isLast ? "Get Started" : "Next →"}
          </button>
        </div>
        {/* Step counter */}
        <p className="text-xs text-gray-400 text-center mt-4">{step + 1} of {TOUR_STEPS.length}</p>
      </div>
    </div>
  );
}

export default function BorrowerPortal() {
  const [showTour, setShowTour] = React.useState(() => !localStorage.getItem(TOUR_STORAGE_KEY));
  const helpTemplate = useHelpTemplate("borrowers");
  const [, navigate] = useLocation();
  const token = sessionStorage.getItem("borrower_token") ?? localStorage.getItem("borrower_token") ?? "";
  // ── Batch 31: Session timeout countdown ─────────────────────────────────────
  const [sessionTimeoutCountdown, setSessionTimeoutCountdown] = useState<number | null>(null);
  const [showSessionModal, setShowSessionModal] = useState(false);
  const sessionTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [renewingSession, setRenewingSession] = useState(false);
  const renewSessionMutation = trpc.borrower.renewSession.useMutation({
    onSuccess: (data) => {
      // Reset the countdown timer — session extended by 4 hours
      setShowSessionModal(false);
      setSessionTimeoutCountdown(null);
      if (sessionTimerRef.current) clearInterval(sessionTimerRef.current);
      // Persist updated token if server returns a new one
      if (data?.token) {
        sessionStorage.setItem("borrower_token", data.token);
        localStorage.setItem("borrower_token", data.token);
      }
      setRenewingSession(false);
    },
    onError: () => {
      setRenewingSession(false);
    },
  });
  const [activeTab, setActiveTab] = useState("overview");
  // Support reply notification badge (incremented by WS event, cleared when user opens Support tab)
  const [unreadSupportReplies, setUnreadSupportReplies] = useState(0);

  // Messages state
  const [msgBody, setMsgBody] = useState("");
  const [msgSubject, setMsgSubject] = useState("");

  // Notifications
  const [showNotifications, setShowNotifications] = useState(false);

  // Lender-requested doc upload
  const [uploadingId, setUploadingId] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingUploadReqId, setPendingUploadReqId] = useState<number | null>(null);

  // Payoff quote
  const [showPayoffQuote, setShowPayoffQuote] = useState(false);

  // Formal payoff request
  const [showPayoffRequestModal, setShowPayoffRequestModal] = useState(false);
  const [payoffRequestDate, setPayoffRequestDate] = useState(() => {
    const d = new Date(); d.setDate(d.getDate() + 10);
    return d.toISOString().split("T")[0];
  });
  const [payoffRequestNotes, setPayoffRequestNotes] = useState("");

  // WebSocket for real-time borrower events
  const socketRef = useRef<Socket | null>(null);

  // Borrower-initiated document upload
  const [isDragging, setIsDragging] = useState(false);
  const [submitDocType, setSubmitDocType] = useState("");
  const [submitDocName, setSubmitDocName] = useState("");
  const [submitDocFile, setSubmitDocFile] = useState<File | null>(null);
  const submitFileRef = useRef<HTMLInputElement>(null);
  const dragZoneRef = useRef<HTMLDivElement>(null);
  // ── Batch 34: Multi-file upload queue with progress bars ──────────────────
  type UploadQueueItem = { id: string; file: File; progress: number; status: "pending" | "uploading" | "done" | "error"; error?: string };
  const [uploadQueue, setUploadQueue] = useState<UploadQueueItem[]>([]);
  const [isUploadingQueue, setIsUploadingQueue] = useState(false);

  if (!token) {
    navigate("/borrower/login");
    return null;
  }

  const utils = trpc.useUtils();

  // ── Core data queries ──────────────────────────────────────────────────────
  const { data: loan, isLoading: loanLoading, error: loanError } = trpc.borrower.getLoanSummary.useQuery(
    { token }, { retry: false }
  );
  useEffect(() => {
    if (loanError) { sessionStorage.removeItem("borrower_token"); navigate("/borrower/login"); }
  }, [loanError]);

  const { data: schedule = [] } = trpc.borrower.getSchedule.useQuery({ token });
  const { data: transactions = [] } = trpc.borrower.getTransactions.useQuery({ token });
  const { data: docRequests = [] } = trpc.borrower.getDocRequests.useQuery({ token });
  const { data: messages = [] } = trpc.borrower.getMessages.useQuery({ token });
  const { data: notifications = [] } = trpc.borrower.getNotifications.useQuery({ token });

  // ── New self-service queries ───────────────────────────────────────────────
  const { data: loanStatus } = trpc.borrower.getLoanStatus.useQuery({ token });
  const { data: payoffQuote } = trpc.borrower.getPayoffQuote.useQuery(
    { token },
    { enabled: showPayoffQuote }
  );
  const { data: paymentSummary } = trpc.borrower.getPaymentSummary.useQuery({ token });
  const { data: myDocuments = [] } = trpc.borrower.getMyDocuments.useQuery({ token });
  const { data: txCsvData } = trpc.borrower.getTransactionsCsv.useQuery(
    { token },
    { enabled: false }
  );
  // ── Batch 22: statement history + activity feed ────────────────────────────
  const { data: statementHistory = [] } = trpc.borrower.getBorrowerStatementHistory.useQuery({ token });
  const [activityCursor, setActivityCursor] = React.useState<number | undefined>(undefined);
  const [activityItems, setActivityItems] = React.useState<any[]>([]);
  const [activityCategory, setActivityCategory] = React.useState<"all" | "payment" | "document" | "modification" | "support">("all");
  // B25-2: Renewal request prefill state
  const [renewalPrefill, setRenewalPrefill] = React.useState<{ subject: string; message: string } | null>(null);
  // B26-3: Activity feed CSV export
  const [activityCsvExporting, setActivityCsvExporting] = React.useState(false);
  const exportActivityMutation = trpc.borrower.exportActivityFeed.useMutation();
  const { data: activityPage, isFetching: activityLoading } = trpc.borrower.getBorrowerActivityFeed.useQuery(
    { token, cursor: activityCursor, limit: 10, eventCategory: activityCategory },
    {
      onSuccess: (page: any) => {
        if (activityCursor === undefined) {
          setActivityItems(page.items ?? []);
        } else {
          setActivityItems(prev => [...prev, ...(page.items ?? [])]);
        }
      },
    }
  );

  // ── Batch 28: Payment request state ──────────────────────────────────────
  const [showPaymentRequestModal, setShowPaymentRequestModal] = React.useState(false);
  const [prRequestType, setPrRequestType] = React.useState<"make_payment" | "payment_plan" | "defer_payment" | "payoff_quote" | "other">("make_payment");
  const [prAmount, setPrAmount] = React.useState("");
  const [prPreferredDate, setPrPreferredDate] = React.useState("");
  const [prNotes, setPrNotes] = React.useState("");

  // ── Mutations ─────────────────────────────────────────────────────────────
  const { data: sessionExpiryData } = trpc.borrower.getSessionExpiry.useQuery(
    { token },
    { enabled: !!token, refetchInterval: 30_000 }
  );
  // Session timeout countdown effect
  useEffect(() => {
    if (!sessionExpiryData?.expiresAtMs) return;
    const WARNING_MS = 2 * 60 * 1000; // 2 minutes warning
    if (sessionTimerRef.current) clearInterval(sessionTimerRef.current);
    sessionTimerRef.current = setInterval(() => {
      const remaining = sessionExpiryData.expiresAtMs - Date.now();
      if (remaining <= 0) {
        clearInterval(sessionTimerRef.current!);
        sessionStorage.removeItem("borrower_token");
        navigate("/borrower/login");
      } else if (remaining <= WARNING_MS) {
        setSessionTimeoutCountdown(Math.ceil(remaining / 1000));
        setShowSessionModal(true);
      } else {
        setShowSessionModal(false);
        setSessionTimeoutCountdown(null);
      }
    }, 1000);
    return () => { if (sessionTimerRef.current) clearInterval(sessionTimerRef.current); };
  }, [sessionExpiryData?.expiresAtMs]);
  const logoutMutation = trpc.borrower.logout.useMutation({
    onSuccess: () => { sessionStorage.removeItem("borrower_token"); navigate("/borrower/login"); },
  });

  const sendMessageMutation = trpc.borrower.sendMessage.useMutation({
    onSuccess: () => {
      toast.success("Message sent to your lender.");
      setMsgBody(""); setMsgSubject("");
      utils.borrower.getMessages.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const uploadMutation = trpc.borrower.uploadDocRequest.useMutation({
    onSuccess: () => {
      toast.success("Document uploaded successfully.");
      setUploadingId(null); setPendingUploadReqId(null);
      utils.borrower.getDocRequests.invalidate();
    },
    onError: (e) => { toast.error(e.message); setUploadingId(null); },
  });

  const submitDocMutation = trpc.borrower.submitDocument.useMutation({
    onSuccess: () => {
      toast.success("Document submitted to your lender.");
      setSubmitDocType(""); setSubmitDocName(""); setSubmitDocFile(null);
      utils.borrower.getMyDocuments.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const markNotifRead = trpc.borrower.markNotificationRead.useMutation({
    onSuccess: () => {
      utils.borrower.getNotifications.invalidate();
      utils.borrower.getUnreadNotificationCount.invalidate();
    },
  });
  // ── Batch 35: Unread count + mark-all-read ──────────────────────────────
  const { data: unreadCountData } = trpc.borrower.getUnreadNotificationCount.useQuery(
    { token },
    { enabled: !!token, refetchInterval: 30_000 },
  );
  const markAllReadMutation = trpc.borrower.markAllNotificationsRead.useMutation({
    onSuccess: () => {
      utils.borrower.getNotifications.invalidate();
      utils.borrower.getUnreadNotificationCount.invalidate();
    },
  });
  // Payoff request mutation
  const createPayoffRequestMutation = trpc.borrower.createPayoffRequest.useMutation({
    onSuccess: () => {
      toast.success("Payoff request submitted. Your lender will be in touch.");
      setShowPayoffRequestModal(false);
      setPayoffRequestNotes("");
      utils.borrower.getMyPayoffRequests.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  // Payoff requests query
  const { data: myPayoffRequests = [] } = trpc.borrower.getMyPayoffRequests.useQuery({ token });

  // ── Batch 28: Payment requests ────────────────────────────────────────────
  const { data: myPaymentRequests = [], refetch: refetchPaymentRequests } = trpc.borrower.getMyPaymentRequests.useQuery({ token });
  const submitPaymentRequestMutation = trpc.borrower.submitPaymentRequest.useMutation({
    onSuccess: () => {
      toast.success("Payment request submitted. Your lender will review it shortly.");
      setShowPaymentRequestModal(false);
      setPrAmount(""); setPrPreferredDate(""); setPrNotes("");
      refetchPaymentRequests();
    },
    onError: (e) => toast.error(e.message),
  });

  // ── Batch 28: Notification preferences ──────────────────────────────────
  const { data: notifPrefs, refetch: refetchNotifPrefs } = trpc.borrower.getNotificationPrefs.useQuery({ token });
  const updateNotifPrefsMutation = trpc.borrower.updateNotificationPrefs.useMutation({
    onSuccess: () => {
      toast.success("Notification preferences saved.");
      refetchNotifPrefs();
    },
    onError: (e) => toast.error(e.message),
  });

  // Modifications pending count (for tab badge)
  const { data: borrowerMods = [] } = trpc.borrower.getModifications.useQuery({ token });
  const pendingMods = (borrowerMods as any[]).filter((m) => m.status === "pending").length;

  // ── WebSocket: subscribe to real-time borrower events ────────────────────
  useEffect(() => {
    if (!loan?.id) return;
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const socket = io(`${protocol}//${window.location.host}`, {
      transports: ["websocket", "polling"],
    });
    socketRef.current = socket;
    socket.on("connect", () => {
      socket.emit("borrower:subscribe", { loanId: loan.id });
    });
    // Real-time doc status change
    socket.on("borrower:docStatusChanged", (data: { documentName: string; status: string; reviewNote?: string }) => {
      const label = data.status === "accepted" ? "✅ Accepted" : data.status === "rejected" ? "❌ Rejected" : "🔍 Under Review";
      toast.info(`Document update: "${data.documentName}" — ${label}${data.reviewNote ? `. Note: ${data.reviewNote}` : ""}`);
      utils.borrower.getMyDocuments.invalidate();
    });
    // Real-time payoff status change
    socket.on("borrower:payoffStatusChanged", (data: { status: string; payoffAmount?: string }) => {
      toast.info(`Payoff request status updated to: ${data.status}${data.payoffAmount ? `. Amount: $${parseFloat(data.payoffAmount).toLocaleString()}` : ""}`);
      utils.borrower.getMyPayoffRequests.invalidate();
    });
    // Real-time support reply from lender
    socket.on("borrower:supportReply", (data: { subject: string; authorName: string }) => {
      toast.info(`New reply from your lender on: "${data.subject}"`);
      setUnreadSupportReplies(prev => prev + 1);
    });
    return () => { socket.disconnect(); socketRef.current = null; };
  }, [loan?.id]);

  // ── File handlers ─────────────────────────────────────────────────────────
  const handleFileSelect = (reqId: number) => {
    setPendingUploadReqId(reqId);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !pendingUploadReqId) return;
    if (file.size > 16 * 1024 * 1024) { toast.error("File too large (max 16MB)."); return; }
    setUploadingId(pendingUploadReqId);
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = (reader.result as string).split(",")[1];
      uploadMutation.mutate({ token, requestId: pendingUploadReqId!, fileName: file.name, mimeType: file.type, fileBase64: base64, fileSize: file.size });
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  // Drag-and-drop for borrower-initiated uploads
  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);
  const onDragLeave = useCallback(() => setIsDragging(false), []);
  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length === 0) return;
    if (files.length === 1) {
      setSubmitDocFile(files[0]);
    } else {
      // Multi-file: add to upload queue
      const items: UploadQueueItem[] = files.map(f => ({
        id: `${f.name}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file: f,
        progress: 0,
        status: "pending" as const,
      }));
      setUploadQueue(prev => [...prev, ...items]);
    }
  }, []);

  const handleSubmitFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setSubmitDocFile(file);
    e.target.value = "";
  };

  const handleSubmitDocument = () => {
    if (!submitDocFile || !submitDocType) {
      toast.error("Please select a document type and file.");
      return;
    }
    if (submitDocFile.size > 16 * 1024 * 1024) { toast.error("File too large (max 16MB)."); return; }
    const name = submitDocName.trim() || submitDocFile.name;
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = (reader.result as string).split(",")[1];
      submitDocMutation.mutate({
        token,
        documentType: submitDocType,
        documentName: name,
        fileName: submitDocFile!.name,
        mimeType: submitDocFile!.type,
        fileBase64: base64,
        fileSize: submitDocFile!.size,
      });
    };
    reader.readAsDataURL(submitDocFile);
  };

  // ── Batch 34: Process multi-file upload queue sequentially ────────────────
  // ── Batch 35: XHR-based uploader with real network progress events ─────────
  const uploadFileXhr = (item: UploadQueueItem, docType: string, docName: string): Promise<void> =>
    new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append("token", token);
      formData.append("documentType", docType);
      formData.append("documentName", docName.trim() || item.file.name);
      formData.append("file", item.file, item.file.name);

      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/borrower/upload-doc");

      // Real upload progress (fires as bytes are sent to the server)
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          const pct = Math.round((e.loaded / e.total) * 90); // cap at 90 until server confirms
          setUploadQueue(prev => prev.map(q => q.id === item.id ? { ...q, progress: Math.max(q.progress, pct) } : q));
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          setUploadQueue(prev => prev.map(q => q.id === item.id ? { ...q, status: "done" as const, progress: 100 } : q));
          // Refresh the documents list
          utils.borrower.getMyDocuments.invalidate();
          resolve();
        } else {
          let msg = "Upload failed";
          try { msg = JSON.parse(xhr.responseText)?.error ?? msg; } catch {/* ignore */}
          reject(new Error(msg));
        }
      };

      xhr.onerror = () => reject(new Error("Network error during upload."));
      xhr.ontimeout = () => reject(new Error("Upload timed out."));
      xhr.timeout = 120_000; // 2-minute timeout

      xhr.send(formData);
    });

  const handleQueueUpload = async () => {
    if (!submitDocType) { toast.error("Please select a document type first."); return; }
    if (uploadQueue.length === 0) return;
    setIsUploadingQueue(true);
    let successCount = 0;
    let failCount = 0;
    for (const item of uploadQueue) {
      if (item.status !== "pending") continue;
      if (item.file.size > 16 * 1024 * 1024) {
        setUploadQueue(prev => prev.map(q => q.id === item.id ? { ...q, status: "error" as const, progress: 0, error: "File too large (max 16 MB)" } : q));
        failCount++;
        continue;
      }
      // Mark as uploading at 1% so the bar appears immediately
      setUploadQueue(prev => prev.map(q => q.id === item.id ? { ...q, status: "uploading" as const, progress: 1 } : q));
      try {
        await uploadFileXhr(item, submitDocType, submitDocName);
        successCount++;
      } catch (err: any) {
        setUploadQueue(prev => prev.map(q => q.id === item.id ? { ...q, status: "error" as const, progress: 0, error: err?.message ?? "Upload failed" } : q));
        failCount++;
      }
    }
    setIsUploadingQueue(false);
    if (successCount > 0) toast.success(`${successCount} document${successCount > 1 ? "s" : ""} uploaded successfully.`);
    if (failCount > 0) toast.error(`${failCount} document${failCount > 1 ? "s" : ""} failed to upload.`);
    // Clear done items after a short delay
    setTimeout(() => setUploadQueue(prev => prev.filter(q => q.status !== "done")), 3000);
  };

  // CSV export
  const handleExportCsv = async () => {
    const result = await utils.borrower.getTransactionsCsv.fetch({ token });
    if (!result?.csv) { toast.error("No data to export."); return; }
    const blob = new Blob([result.csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = result.filename ?? "payment-history.csv";
    a.click(); URL.revokeObjectURL(url);
    toast.success("Payment history exported.");
  };

  // ── Derived values ────────────────────────────────────────────────────────
  // Batch 35: use server-side count (refreshed every 30s) with local fallback
  const unreadNotifs = unreadCountData?.count ?? notifications.filter(n => !n.isRead).length;
  const upcomingPayments = schedule.filter(s => ["upcoming", "due", "late", "missed"].includes(s.status));
  const paidPeriods = schedule.filter(s => ["paid", "partial"].includes(s.status));
  const pendingDocs = docRequests.filter(d => d.status === "pending").length;
  const unreadMessages = messages.filter(m => !m.isRead && m.senderType === "lender").length;

  const nextDue = upcomingPayments.find(p => ["due", "upcoming", "late", "missed"].includes(p.status));
  const daysUntilNext = nextDue?.dueDate
    ? Math.ceil((new Date(nextDue.dueDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;

  const chartData = [
    ...paidPeriods.slice(-9).map(p => ({ label: `#${p.periodNumber}`, paid: parseFloat(String(p.paidAmount ?? p.totalDue ?? 0)), upcoming: 0 })),
    ...upcomingPayments.slice(0, 3).map(p => ({ label: `#${p.periodNumber}`, paid: 0, upcoming: parseFloat(String(p.totalDue ?? 0)) })),
  ];

  // ── Loading state ─────────────────────────────────────────────────────────
  if (loanLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center">
        <div className="space-y-3 w-80">
          <Skeleton className="h-8 w-full bg-slate-700" />
          <Skeleton className="h-32 w-full bg-slate-700" />
          <Skeleton className="h-32 w-full bg-slate-700" />
        </div>
      </div>
    );
  }

  if (!loan) return null;

  return (
    <>
      {showTour && <OnboardingTour onComplete={() => setShowTour(false)} />}
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Hidden file inputs */}
      <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileChange} accept=".pdf,.jpg,.jpeg,.png,.webp" />
      <input ref={submitFileRef} type="file" className="hidden" onChange={handleSubmitFileChange} accept=".pdf,.jpg,.jpeg,.png,.webp" />

      {/* Next-Payment Banner */}
      {nextDue && daysUntilNext !== null && (
        <div className={`border-b px-4 py-2.5 flex items-center justify-between gap-3 ${
          daysUntilNext < 0 ? "bg-red-900/40 border-red-700/50" : daysUntilNext <= 7 ? "bg-amber-900/40 border-amber-700/50" : "bg-teal-900/30 border-teal-700/40"
        }`}>
          <div className="flex items-center gap-2 flex-wrap">
            <Zap className={`h-4 w-4 shrink-0 ${daysUntilNext < 0 ? "text-red-400" : daysUntilNext <= 7 ? "text-amber-400" : "text-teal-400"}`} />
            <span className={`text-sm font-medium ${daysUntilNext < 0 ? "text-red-300" : daysUntilNext <= 7 ? "text-amber-300" : "text-teal-300"}`}>
              {daysUntilNext < 0 ? `Payment overdue by ${Math.abs(daysUntilNext)} day${Math.abs(daysUntilNext) !== 1 ? "s" : ""}` : daysUntilNext === 0 ? "Payment due today" : `Next payment due in ${daysUntilNext} day${daysUntilNext !== 1 ? "s" : ""}`}
            </span>
            <span className="text-slate-400 text-sm hidden sm:inline">— Period #{nextDue.periodNumber} ({fmtDate(nextDue.dueDate)})</span>
          </div>
          <span className={`font-bold text-sm shrink-0 ${daysUntilNext < 0 ? "text-red-300" : daysUntilNext <= 7 ? "text-amber-300" : "text-white"}`}>{fmtCurrency(nextDue.totalDue)}</span>
        </div>
      )}

      {/* Header */}
      <header className="border-b border-slate-700/50 bg-slate-900/80 backdrop-blur-sm sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-3 sm:px-4 py-2.5 sm:py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            {loan.tenantLogoUrl ? (
              <img src={loan.tenantLogoUrl} alt={loan.tenantName ?? "Lender"} className="h-8 w-auto max-w-[120px] object-contain" />
            ) : (
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${loan.tenantPrimaryColor ?? "#0d9488"}22`, border: `1px solid ${loan.tenantPrimaryColor ?? "#0d9488"}55` }}>
                <Building2 className="h-4 w-4" style={{ color: loan.tenantPrimaryColor ?? "#0d9488" }} />
              </div>
            )}
            <div>
              <p className="text-white font-semibold text-sm leading-tight truncate max-w-[120px] sm:max-w-none">{loan.tenantName ?? "Borrower Portal"}</p>
              <p className="text-slate-400 text-xs">{loan.loanNumber}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setShowNotifications(!showNotifications)}
              className="relative p-2 rounded-lg hover:bg-slate-700/50 text-slate-400 hover:text-white transition-colors">
              <Bell className="h-4 w-4" />
              {unreadNotifs > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 bg-red-500 rounded-full flex items-center justify-center text-[9px] font-bold text-white px-0.5">
                  {unreadNotifs > 99 ? "99+" : unreadNotifs}
                </span>
              )}
            </button>
              <Button variant="ghost" size="sm" onClick={() => logoutMutation.mutate({ token })} className="text-slate-400 hover:text-white hover:bg-slate-700/50 px-2 sm:px-3">
              <LogOut className="h-4 w-4 sm:mr-1.5" /><span className="hidden sm:inline">Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Notifications drawer */}
      {showNotifications && (
        <div className="fixed inset-0 z-50 flex justify-end" onClick={() => setShowNotifications(false)}>
          <div className="w-80 h-full bg-slate-900 border-l border-slate-700 overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="p-4 border-b border-slate-700 flex items-center justify-between gap-2">
              <h3 className="text-white font-semibold flex items-center gap-2">
                Notifications
                {unreadNotifs > 0 && <span className="bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">{unreadNotifs}</span>}
              </h3>
              <div className="flex items-center gap-1.5">
                {unreadNotifs > 0 && (
                  <button
                    onClick={() => markAllReadMutation.mutate({ token })}
                    disabled={markAllReadMutation.isPending}
                    className="text-teal-400 hover:text-teal-300 text-xs font-medium disabled:opacity-50 transition-colors"
                  >
                    {markAllReadMutation.isPending ? "Marking..." : "Mark all read"}
                  </button>
                )}
                <button onClick={() => setShowNotifications(false)} className="text-slate-400 hover:text-white ml-1"><X className="h-4 w-4" /></button>
              </div>
            </div>
            {notifications.length === 0 ? (
              <p className="text-slate-400 text-sm text-center py-8">No notifications yet.</p>
            ) : (
              <div className="divide-y divide-slate-700/50">
                {notifications.map(n => (
                  <div key={n.id} className={`p-4 cursor-pointer hover:bg-slate-800/50 ${!n.isRead ? "bg-slate-800/30" : ""}`}
                    onClick={() => { if (!n.isRead) markNotifRead.mutate({ token, notificationId: n.id }); }}>
                    <div className="flex items-start gap-2">
                      {!n.isRead && <span className="w-2 h-2 mt-1.5 bg-teal-400 rounded-full shrink-0" />}
                      <div className={!n.isRead ? "" : "ml-4"}>
                        <p className="text-white text-sm font-medium">{n.title}</p>
                        <p className="text-slate-400 text-xs mt-0.5">{n.body}</p>
                        <p className="text-slate-600 text-xs mt-1">{fmtDate(n.createdAt)}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="max-w-5xl mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-4 sm:space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">Welcome back, {loan.borrowerFirstName ?? "Borrower"}</h1>
          <p className="text-slate-400 text-sm mt-0.5">{loan.productType?.replace(/_/g, " ")} · {loan.status?.replace(/_/g, " ")}</p>
        </div>

        {/* Alert banners */}
        {pendingDocs > 0 && (
          <div className="flex items-center gap-3 bg-amber-500/10 border border-amber-500/30 rounded-lg p-3 cursor-pointer" onClick={() => setActiveTab("documents")}>
            <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />
            <p className="text-amber-300 text-sm flex-1">{pendingDocs} document{pendingDocs > 1 ? "s" : ""} requested by your lender</p>
            <ChevronRight className="h-4 w-4 text-amber-400" />
          </div>
        )}
        {unreadMessages > 0 && (
          <div className="flex items-center gap-3 bg-teal-500/10 border border-teal-500/30 rounded-lg p-3 cursor-pointer" onClick={() => setActiveTab("messages")}>
            <MessageSquare className="h-4 w-4 text-teal-400 shrink-0" />
            <p className="text-teal-300 text-sm flex-1">{unreadMessages} unread message{unreadMessages > 1 ? "s" : ""} from your lender</p>
            <ChevronRight className="h-4 w-4 text-teal-400" />
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-3">
          {[
            { icon: <DollarSign className="h-4 w-4 text-teal-400" />, label: "Outstanding Balance", value: fmtCurrency(loan.currentPrincipal), sub: `of ${fmtCurrency(loan.originalPrincipal)}` },
            { icon: <TrendingDown className="h-4 w-4 text-purple-400" />, label: "Interest Rate", value: fmtPct(loan.interestRate), sub: loan.paymentFrequency ?? "monthly" },
            { icon: <Calendar className="h-4 w-4 text-blue-400" />, label: "Next Payment", value: fmtCurrency(loan.nextPaymentAmount), sub: fmtDate(loan.nextPaymentDate) },
            { icon: <Clock className="h-4 w-4 text-orange-400" />, label: "Maturity Date", value: fmtDate(loan.maturityDate), sub: `${loan.termMonths ?? "—"} month term` },
          ].map(card => (
            <Card key={card.label} className="bg-slate-800/60 border-slate-700">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">{card.icon}<span className="text-slate-400 text-xs">{card.label}</span></div>
                <p className="text-white font-bold text-lg">{card.value}</p>
                <p className="text-slate-500 text-xs capitalize">{card.sub}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="bg-slate-800/60 border border-slate-700 w-full justify-start overflow-x-auto flex-nowrap">
            <TabsTrigger value="overview" className="data-[state=active]:bg-slate-700 text-slate-300 gap-1 sm:gap-1.5 px-2 sm:px-3 shrink-0">
              <Home className="h-3.5 w-3.5" /><span className="hidden sm:inline">Overview</span>
            </TabsTrigger>
            <TabsTrigger value="payments" className="data-[state=active]:bg-slate-700 text-slate-300 gap-1 sm:gap-1.5 px-2 sm:px-3 shrink-0">
              <CreditCard className="h-3.5 w-3.5" /><span className="hidden sm:inline">Payments</span>
            </TabsTrigger>
            <TabsTrigger value="documents" className="data-[state=active]:bg-slate-700 text-slate-300 gap-1 sm:gap-1.5 px-2 sm:px-3 shrink-0">
              <FileText className="h-3.5 w-3.5" /><span className="hidden sm:inline">Documents</span>
              {pendingDocs > 0 && <span className="ml-0.5 bg-amber-500 text-white text-xs rounded-full px-1.5">{pendingDocs}</span>}
            </TabsTrigger>
            <TabsTrigger value="messages" className="data-[state=active]:bg-slate-700 text-slate-300 gap-1 sm:gap-1.5 px-2 sm:px-3 shrink-0">
              <MessageSquare className="h-3.5 w-3.5" /><span className="hidden sm:inline">Messages</span>
              {unreadMessages > 0 && <span className="ml-0.5 bg-teal-500 text-white text-xs rounded-full px-1.5">{unreadMessages}</span>}
            </TabsTrigger>
            <TabsTrigger value="faq" className="data-[state=active]:bg-slate-700 text-slate-300 gap-1 sm:gap-1.5 px-2 sm:px-3 shrink-0">
              <HelpCircle className="h-3.5 w-3.5" /><span className="hidden sm:inline">FAQ</span>
            </TabsTrigger>
            <TabsTrigger value="modifications" className="data-[state=active]:bg-slate-700 text-slate-300 gap-1 sm:gap-1.5 px-2 sm:px-3 shrink-0">
              <FileEdit className="h-3.5 w-3.5" /><span className="hidden sm:inline">Modifications</span>
              {pendingMods > 0 && <span className="ml-0.5 bg-amber-500 text-white text-xs rounded-full px-1.5 py-0.5 leading-none">{pendingMods}</span>}
            </TabsTrigger>
            <TabsTrigger value="support" className="data-[state=active]:bg-slate-700 text-slate-300 gap-1 sm:gap-1.5 px-2 sm:px-3 shrink-0" onClick={() => setUnreadSupportReplies(0)}>
              <HelpCircle className="h-3.5 w-3.5" /><span className="hidden sm:inline">Support</span>
              {unreadSupportReplies > 0 && <span className="ml-0.5 bg-red-500 text-white text-xs rounded-full px-1.5">{unreadSupportReplies}</span>}
            </TabsTrigger>
          </TabsList>

          {/* ─── OVERVIEW TAB ─────────────────────────────────────────────── */}
          <TabsContent value="overview" className="space-y-4 mt-4">

            {/* Loan Health / Status Overview */}
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-3">
                <CardTitle className="text-white text-base flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-teal-400" /> Loan Status Overview
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Status + days until maturity */}
                <div className="flex flex-wrap items-center gap-4">
                  <div>
                    <p className="text-slate-400 text-xs mb-1">Loan Status</p>
                    <Badge className={`capitalize ${
                      loan.status === "active" ? "bg-emerald-100 text-emerald-800" :
                      loan.status === "late" ? "bg-red-100 text-red-800" :
                      loan.status === "paid_off" ? "bg-blue-100 text-blue-800" :
                      "bg-slate-100 text-slate-700"
                    }`}>{loan.status?.replace(/_/g, " ") ?? "—"}</Badge>
                  </div>
                  {loanStatus?.daysUntilMaturity !== null && loanStatus?.daysUntilMaturity !== undefined && (
                    <div>
                      <p className="text-slate-400 text-xs mb-1">Days Until Maturity</p>
                      <p className={`font-bold text-sm ${loanStatus.daysUntilMaturity < 30 ? "text-red-400" : loanStatus.daysUntilMaturity < 90 ? "text-amber-400" : "text-white"}`}>
                        {loanStatus.daysUntilMaturity > 0 ? `${loanStatus.daysUntilMaturity} days` : "Matured"}
                      </p>
                    </div>
                  )}
                  {loanStatus && (
                    <div>
                      <p className="text-slate-400 text-xs mb-1">Total Paid to Date</p>
                      <p className="text-emerald-400 font-bold text-sm">{fmtCurrency(loanStatus.totalPaid)}</p>
                    </div>
                  )}
                </div>

                {/* Principal paydown progress bar */}
                {loanStatus && loanStatus.originalPrincipal > 0 && (
                  <div>
                    <div className="flex justify-between text-xs text-slate-400 mb-1.5">
                      <span>Principal Paydown</span>
                      <span>{loanStatus.principalPaidPct.toFixed(1)}% paid</span>
                    </div>
                    <Progress value={loanStatus.principalPaidPct} className="h-2 bg-slate-700" />
                    <div className="flex justify-between text-xs text-slate-500 mt-1">
                      <span>Paid: {fmtCurrency(loanStatus.totalPrincipalPaid)}</span>
                      <span>Remaining: {fmtCurrency(loanStatus.outstandingBalance)}</span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Payoff Quote */}
            <Card className="bg-slate-800/60 border-slate-700">
              <CardContent className="p-4">
                {!showPayoffQuote ? (
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-white font-medium text-sm">Get a Payoff Quote</p>
                      <p className="text-slate-400 text-xs mt-0.5">See the exact amount to pay off your loan, including per-diem interest and a good-through date.</p>
                    </div>
                    <Button size="sm" className="shrink-0 bg-teal-600 hover:bg-teal-500 text-white" onClick={() => setShowPayoffQuote(true)}>
                      Calculate Payoff
                    </Button>
                  </div>
                ) : payoffQuote ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-white font-semibold text-sm">Payoff Quote</p>
                      <button onClick={() => setShowPayoffQuote(false)} className="text-slate-500 hover:text-slate-300"><X className="h-4 w-4" /></button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      <div className="bg-teal-500/10 border border-teal-500/20 rounded-lg p-3">
                        <p className="text-slate-400 text-xs mb-1">Payoff Amount</p>
                        <p className="text-teal-300 font-bold text-lg">{fmtCurrency(payoffQuote.payoffAmount)}</p>
                      </div>
                      <div className="bg-slate-700/40 rounded-lg p-3">
                        <p className="text-slate-400 text-xs mb-1">Per Diem Interest</p>
                        <p className="text-white font-semibold">{fmtCurrency(payoffQuote.perDiem)}/day</p>
                      </div>
                      <div className="bg-slate-700/40 rounded-lg p-3">
                        <p className="text-slate-400 text-xs mb-1">Good Through Date</p>
                        <p className="text-white font-semibold">{fmtDate(payoffQuote.goodThroughDate)}</p>
                      </div>
                    </div>
                    <p className="text-slate-500 text-xs">This is an estimate based on current principal and interest rate. Contact your lender to confirm the official payoff amount before wiring funds.</p>
                    {/* Formal payoff request button */}
                    {myPayoffRequests.length === 0 ? (
                      <Button size="sm" className="bg-amber-600 hover:bg-amber-500 text-white" onClick={() => setShowPayoffRequestModal(true)}>
                        Request Payoff
                      </Button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Badge className={`capitalize ${
                          myPayoffRequests[0].status === "completed" ? "bg-emerald-100 text-emerald-800" :
                          myPayoffRequests[0].status === "accepted" ? "bg-blue-100 text-blue-800" :
                          myPayoffRequests[0].status === "cancelled" ? "bg-red-100 text-red-800" :
                          "bg-amber-100 text-amber-800"
                        }`}>
                          Payoff Requested — {myPayoffRequests[0].status}
                        </Badge>
                        <span className="text-slate-500 text-xs">{fmtDate(myPayoffRequests[0].createdAt)}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-slate-400 text-sm">
                    <RefreshCw className="h-4 w-4 animate-spin" /> Calculating…
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Payoff Request Modal */}
            {showPayoffRequestModal && (
              <Card className="bg-slate-800/60 border-amber-500/40">
                <CardHeader className="pb-3">
                  <CardTitle className="text-white text-base flex items-center justify-between">
                    <span className="flex items-center gap-2"><FilePlus className="h-4 w-4 text-amber-400" /> Submit Payoff Request</span>
                    <button onClick={() => setShowPayoffRequestModal(false)} className="text-slate-500 hover:text-slate-300"><X className="h-4 w-4" /></button>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    <Label className="text-slate-300 text-xs">Requested Payoff Date</Label>
                    <Input type="date" value={payoffRequestDate} onChange={e => setPayoffRequestDate(e.target.value)}
                      className="bg-slate-700 border-slate-600 text-white mt-1" />
                  </div>
                  <div>
                    <Label className="text-slate-300 text-xs">Notes (optional)</Label>
                    <Textarea value={payoffRequestNotes} onChange={e => setPayoffRequestNotes(e.target.value)}
                      placeholder="Any special instructions or questions for your lender..."
                      className="bg-slate-700 border-slate-600 text-white mt-1 resize-none" rows={3} />
                  </div>
                  <Button className="w-full bg-amber-600 hover:bg-amber-500 text-white"
                    disabled={createPayoffRequestMutation.isPending}
                    onClick={() => createPayoffRequestMutation.mutate({ token, requestedPayoffDate: payoffRequestDate, notes: payoffRequestNotes || undefined })}>
                    {createPayoffRequestMutation.isPending ? <><RefreshCw className="h-4 w-4 animate-spin mr-2" /> Submitting...</> : "Submit Payoff Request"}
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* Loan Details + Upcoming Payments */}
            <div className="grid md:grid-cols-2 gap-4">
              <Card className="bg-slate-800/60 border-slate-700">
                <CardHeader className="pb-2"><CardTitle className="text-white text-base flex items-center gap-2"><CheckCircle className="h-4 w-4 text-teal-400" /> Loan Details</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {[
                    ["Loan Number", loan.loanNumber],
                    ["Product Type", loan.productType?.replace(/_/g, " ")],
                    ["Status", loan.status?.replace(/_/g, " ")],
                    ["Funded Date", fmtDate(loan.fundedDate)],
                    ["First Payment", fmtDate(loan.firstPaymentDate)],
                    ["Payment Type", loan.paymentType?.replace(/_/g, " ")],
                  ].map(([label, value]) => (
                    <div key={label} className="flex justify-between">
                      <span className="text-slate-400">{label}</span>
                      <span className="text-white capitalize">{value ?? "—"}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
              <Card className="bg-slate-800/60 border-slate-700">
                <CardHeader className="pb-2"><CardTitle className="text-white text-base flex items-center gap-2"><Calendar className="h-4 w-4 text-blue-400" /> Upcoming Payments</CardTitle></CardHeader>
                <CardContent className="p-0">
                  {upcomingPayments.length === 0 ? (
                    <p className="text-slate-400 text-sm text-center py-6">No upcoming payments.</p>
                  ) : (
                    <div className="divide-y divide-slate-700/50">
                      {upcomingPayments.slice(0, 4).map(p => (
                        <div key={p.id} className="px-4 py-2.5 flex items-center justify-between">
                          <div>
                            <p className="text-white text-sm">Period #{p.periodNumber}</p>
                            <p className="text-slate-400 text-xs">{fmtDate(p.dueDate)}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-white font-semibold text-sm">{fmtCurrency(p.totalDue)}</p>
                            <Badge className={`${SCHEDULE_STATUS_COLORS[p.status] ?? ""} capitalize text-xs`}>{p.status}</Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Recent Activity Feed */}
            {(true) && (
              <Card className="bg-slate-800/60 border-slate-700">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <CardTitle className="text-white text-base flex items-center gap-2">
                      <Zap className="h-4 w-4 text-teal-400" /> Recent Activity
                    </CardTitle>
                    <div className="flex items-center gap-2">
                      <select
                        value={activityCategory}
                        onChange={(e) => {
                          const cat = e.target.value as typeof activityCategory;
                          setActivityCategory(cat);
                          setActivityCursor(undefined);
                          setActivityItems([]);
                        }}
                        className="text-xs bg-slate-700 border border-slate-600 text-slate-200 rounded-md px-2 py-1 focus:outline-none focus:ring-1 focus:ring-teal-500"
                      >
                        <option value="all">All Events</option>
                        <option value="payment">Payments</option>
                        <option value="document">Documents</option>
                        <option value="modification">Modifications</option>
                        <option value="support">Support</option>
                      </select>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-slate-400 hover:text-teal-300"
                        disabled={activityCsvExporting || activityItems.length === 0}
                        title="Export activity as CSV"
                        onClick={async () => {
                          setActivityCsvExporting(true);
                          try {
                            const result = await exportActivityMutation.mutateAsync({
                              token,
                              eventCategory: activityCategory === "all" ? "all"
                                : activityCategory === "payment" ? "payments"
                                : activityCategory === "document" ? "documents"
                                : activityCategory === "modification" ? "modifications"
                                : "support",
                            });
                            if (result.csv) {
                              const blob = new Blob([result.csv], { type: "text/csv" });
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement("a");
                              a.href = url;
                              a.download = `activity-${activityCategory}-${new Date().toISOString().slice(0, 10)}.csv`;
                              a.click();
                              URL.revokeObjectURL(url);
                              toast.success(`Exported ${result.count} event(s).`);
                            }
                          } catch { toast.error("Export failed."); }
                          finally { setActivityCsvExporting(false); }
                        }}
                      >
                        <Download className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {/* Empty state illustration */}
                  {!activityLoading && activityItems.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-10 gap-4">
                      <div className="relative">
                        <div className="w-20 h-20 rounded-full bg-slate-700/60 flex items-center justify-center">
                          <Activity className="h-9 w-9 text-slate-500" />
                        </div>
                        <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-teal-500/20 flex items-center justify-center">
                          <Zap className="h-3.5 w-3.5 text-teal-400" />
                        </div>
                      </div>
                      <div className="text-center space-y-1 max-w-xs">
                        <p className="text-slate-300 font-medium text-sm">
                          {activityCategory === "all" ? "No activity yet" : `No ${activityCategory} events yet`}
                        </p>
                        <p className="text-slate-500 text-xs leading-relaxed">
                          {activityCategory === "all"
                            ? "Your loan activity will appear here — payments, document updates, support messages, and more."
                            : `${activityCategory.charAt(0).toUpperCase() + activityCategory.slice(1)} events will appear here once they occur.`}
                        </p>
                      </div>
                      {activityCategory !== "all" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-teal-400 hover:text-teal-300 text-xs h-7"
                          onClick={() => { setActivityCategory("all"); setActivityCursor(undefined); setActivityItems([]); }}
                        >
                          View all events
                        </Button>
                      )}
                    </div>
                  )}
                  {activityLoading && activityItems.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-8 gap-3">
                      <Loader2 className="h-6 w-6 text-teal-400 animate-spin" />
                      <p className="text-slate-500 text-xs">Loading activity…</p>
                    </div>
                  )}
                  <div className="space-y-2">
                    {activityItems.map((event: any) => (
                      <div key={event.id} className="flex items-start gap-3 text-sm">
                        <div className="w-1.5 h-1.5 rounded-full bg-teal-400 mt-1.5 shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-slate-200">{event.description}</p>
                          <p className="text-slate-500 text-xs">{fmtDate(new Date(event.createdAt))}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  {activityPage?.nextCursor != null && (
                    <div className="mt-3 text-center">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-teal-400 hover:text-teal-300 text-xs"
                        disabled={activityLoading}
                        onClick={() => setActivityCursor(activityPage.nextCursor)}
                      >
                        {activityLoading ? "Loading..." : "Load more"}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* ── Batch 28: Notification Preferences Card ───────────────── */}
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-2">
                <CardTitle className="text-white text-base flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-purple-400" /> Notification Preferences
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-slate-400 text-xs mb-4">Choose which email notifications you receive from your lender.</p>
                <div className="space-y-3">
                  {[
                    {
                      key: "paymentReminders" as const,
                      label: "Payment Reminders",
                      desc: "Upcoming payment due dates and overdue alerts",
                      icon: <CreditCard className="h-4 w-4 text-blue-400" />,
                    },
                    {
                      key: "docExpiryAlerts" as const,
                      label: "Document Expiry Alerts",
                      desc: "Notifications when your submitted documents are nearing expiry",
                      icon: <FileText className="h-4 w-4 text-amber-400" />,
                    },
                    {
                      key: "supportReplies" as const,
                      label: "Support Reply Notifications",
                      desc: "Email alerts when your lender replies to a support request",
                      icon: <MessageSquare className="h-4 w-4 text-teal-400" />,
                    },
                  ].map(({ key, label, desc, icon }) => {
                    const currentVal = notifPrefs ? (notifPrefs as any)[key] : 1;
                    const isOn = currentVal === 1;
                    return (
                      <div key={key} className="flex items-center justify-between gap-3 border border-slate-700 rounded-lg px-3 py-2.5">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="mt-0.5 shrink-0">{icon}</div>
                          <div>
                            <p className="text-sm text-white font-medium">{label}</p>
                            <p className="text-xs text-slate-400">{desc}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={`Toggle ${label}`}
                          disabled={updateNotifPrefsMutation.isLoading}
                          onClick={() => {
                            const current = notifPrefs ?? { paymentReminders: 1, docExpiryAlerts: 1, supportReplies: 1 };
                            updateNotifPrefsMutation.mutate({
                              token,
                              paymentReminders: (current as any).paymentReminders ?? 1,
                              docExpiryAlerts:  (current as any).docExpiryAlerts ?? 1,
                              supportReplies:   (current as any).supportReplies ?? 1,
                              [key]: isOn ? 0 : 1,
                            });
                          }}
                          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${isOn ? "bg-teal-500" : "bg-slate-600"}`}
                        >
                          <span className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-lg transition-transform ${isOn ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── PAYMENTS TAB ─────────────────────────────────────────────── */}
          <TabsContent value="payments" className="space-y-4 mt-4">

            {/* Payment Summary Stats */}
            {paymentSummary && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-3">
                {[
                  { label: "Total Paid", value: fmtCurrency(paymentSummary.totalPaid), color: "text-emerald-400", icon: <DollarSign className="h-4 w-4 text-emerald-400" /> },
                  { label: "Total Principal Paid", value: fmtCurrency(paymentSummary.totalPrincipalPaid), color: "text-teal-400", icon: <TrendingDown className="h-4 w-4 text-teal-400" /> },
                  { label: "Total Interest Paid", value: fmtCurrency(paymentSummary.totalInterestPaid), color: "text-purple-400", icon: <TrendingUp className="h-4 w-4 text-purple-400" /> },
                  { label: "Payment Count", value: String(paymentSummary.paymentCount), color: "text-blue-400", icon: <BarChart3 className="h-4 w-4 text-blue-400" /> },
                ].map(stat => (
                  <Card key={stat.label} className="bg-slate-800/60 border-slate-700">
                    <CardContent className="p-4">
                      <div className="flex items-center gap-2 mb-1">{stat.icon}<span className="text-slate-400 text-xs">{stat.label}</span></div>
                      <p className={`font-bold text-lg ${stat.color}`}>{stat.value}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}

            {/* Payment Chart */}
            {chartData.length > 0 && (
              <Card className="bg-slate-800/60 border-slate-700">
                <CardHeader className="pb-2"><CardTitle className="text-white text-base">Payment Activity</CardTitle></CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={180}>
                    <BarChart data={chartData} margin={{ top: 4, right: 4, left: 4, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                      <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} tickFormatter={v => `$${(v / 1000).toFixed(0)}k`} />
                      <Tooltip formatter={(v: number) => fmtCurrency(v)} contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8 }} labelStyle={{ color: "#e2e8f0" }} />
                      <Bar dataKey="paid" name="Paid" fill="#0d9488" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="upcoming" name="Upcoming" fill="#3b82f6" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}

            {/* Payment Schedule */}
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <CardTitle className="text-white text-base">Payment Schedule</CardTitle>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-slate-600 text-slate-300 hover:bg-slate-700 gap-1.5"
                    onClick={async () => {
                      try {
                        const result = await trpc.borrower.downloadStatement.query({ token });
                        const byteChars = atob(result.pdfBase64);
                        const byteArr = new Uint8Array(byteChars.length);
                        for (let i = 0; i < byteChars.length; i++) byteArr[i] = byteChars.charCodeAt(i);
                        const blob = new Blob([byteArr], { type: "application/pdf" });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = `loan-statement-${result.loanNumber ?? "loan"}.pdf`;
                        a.click();
                        URL.revokeObjectURL(url);
                        toast.success("Statement downloaded.");
                      } catch (e: any) {
                        toast.error(e.message ?? "Failed to generate statement.");
                      }
                    }}
                  >
                    <Download className="h-3.5 w-3.5" /> Download Statement
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {schedule.length === 0 ? (
                  <p className="text-slate-400 text-sm text-center py-8">No schedule available.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-slate-700 hover:bg-transparent">
                          <TableHead className="text-slate-400">#</TableHead>
                          <TableHead className="text-slate-400">Due Date</TableHead>
                          <TableHead className="text-slate-400 text-right">Principal</TableHead>
                          <TableHead className="text-slate-400 text-right">Interest</TableHead>
                          <TableHead className="text-slate-400 text-right">Total</TableHead>
                          <TableHead className="text-slate-400">Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {schedule.map(p => (
                          <TableRow key={p.id} className="border-slate-700 hover:bg-slate-700/30">
                            <TableCell className="text-slate-300 font-mono text-sm">{p.periodNumber}</TableCell>
                            <TableCell className="text-slate-300">{fmtDate(p.dueDate)}</TableCell>
                            <TableCell className="text-right text-slate-400">{fmtCurrency(p.principalDue)}</TableCell>
                            <TableCell className="text-right text-slate-400">{fmtCurrency(p.interestDue)}</TableCell>
                            <TableCell className="text-right font-semibold text-white">{fmtCurrency(p.totalDue)}</TableCell>
                            <TableCell><Badge className={`${SCHEDULE_STATUS_COLORS[p.status] ?? ""} capitalize text-xs`}>{p.status}</Badge></TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Transaction History with Allocation Breakdown + CSV Export */}
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <CardTitle className="text-white text-base">Transaction History</CardTitle>
                  <Button size="sm" variant="outline" className="text-slate-300 border-slate-600 bg-slate-700/40 hover:bg-slate-700 text-xs gap-1.5" onClick={handleExportCsv}>
                    <Download className="h-3.5 w-3.5" /> Download CSV
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {transactions.length === 0 ? (
                  <p className="text-slate-400 text-sm text-center py-8">No transactions recorded yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-slate-700 hover:bg-transparent">
                          <TableHead className="text-slate-400">Date</TableHead>
                          <TableHead className="text-slate-400">Type</TableHead>
                          <TableHead className="text-slate-400 text-right">Amount</TableHead>
                          <TableHead className="text-slate-400 text-right">Allocated Principal</TableHead>
                          <TableHead className="text-slate-400 text-right">Allocated Interest</TableHead>
                          <TableHead className="text-slate-400">Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {transactions.map(tx => (
                          <TableRow key={tx.id} className="border-slate-700 hover:bg-slate-700/30">
                            <TableCell className="text-slate-300">{fmtDate(tx.paymentDate)}</TableCell>
                            <TableCell className="text-slate-300 capitalize">{tx.transactionType.replace(/_/g, " ")}</TableCell>
                            <TableCell className="text-right font-semibold text-white">{fmtCurrency(tx.amount)}</TableCell>
                            <TableCell className="text-right text-teal-400">{fmtCurrency(tx.allocatedPrincipal)}</TableCell>
                            <TableCell className="text-right text-purple-400">{fmtCurrency(tx.allocatedInterest)}</TableCell>
                            <TableCell><Badge className={`${TX_STATUS_COLORS[tx.status] ?? ""} capitalize text-xs`}>{tx.status}</Badge></TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Statement History */}
            {statementHistory.length > 0 && (
              <Card className="bg-slate-800/60 border-slate-700">
                <CardHeader className="pb-2">
                  <CardTitle className="text-white text-base flex items-center gap-2">
                    <FileText className="h-4 w-4 text-purple-400" /> Previous Statements
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {statementHistory.map((stmt: any) => (
                      <div key={stmt.id} className="flex items-center justify-between border border-slate-700 rounded-lg px-3 py-2">
                        <div className="text-sm text-slate-300">
                          Statement generated {fmtDate(new Date(stmt.generatedAt))}
                        </div>
                        <a href={stmt.s3Url} target="_blank" rel="noopener noreferrer">
                          <Button size="sm" variant="ghost" className="text-slate-400 hover:text-white gap-1.5">
                            <Download className="h-3.5 w-3.5" /> Download
                          </Button>
                        </a>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* ── Batch 28: Payment Request Section ─────────────────────── */}
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <CardTitle className="text-white text-base flex items-center gap-2">
                    <ArrowUpCircle className="h-4 w-4 text-blue-400" /> Payment Requests
                  </CardTitle>
                  <Button
                    size="sm"
                    className="bg-blue-600 hover:bg-blue-700 text-white gap-1.5"
                    onClick={() => setShowPaymentRequestModal(true)}
                  >
                    <Plus className="h-3.5 w-3.5" /> New Request
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {(myPaymentRequests as any[]).length === 0 ? (
                  <div className="text-center py-8 text-slate-400">
                    <ListChecks className="h-8 w-8 mx-auto mb-2 opacity-40" />
                    <p className="text-sm">No payment requests yet.</p>
                    <p className="text-xs mt-1">Use the button above to request a payment plan, deferral, or payoff quote.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {(myPaymentRequests as any[]).map((req: any) => {
                      const labelMap: Record<string, string> = {
                        make_payment:  "Payment Submission",
                        payment_plan:  "Payment Plan Request",
                        defer_payment: "Payment Deferral",
                        payoff_quote:  "Payoff Quote",
                        other:         "Payment Inquiry",
                      };
                      const statusColor: Record<string, string> = {
                        pending:    "bg-amber-500/20 text-amber-300 border-amber-500/30",
                        in_review:  "bg-blue-500/20 text-blue-300 border-blue-500/30",
                        approved:   "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
                        declined:   "bg-red-500/20 text-red-300 border-red-500/30",
                        completed:  "bg-slate-500/20 text-slate-300 border-slate-500/30",
                      };
                      return (
                        <div key={req.id} className="border border-slate-700 rounded-lg p-3 space-y-1">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-sm font-medium text-white">{labelMap[req.requestType] ?? req.requestType}</span>
                            <Badge className={`text-xs border ${statusColor[req.status] ?? "bg-slate-700 text-slate-300"}`}>
                              {req.status.replace("_", " ")}
                            </Badge>
                          </div>
                          {req.requestedAmount && (
                            <p className="text-xs text-slate-400">Amount: {fmtCurrency(req.requestedAmount / 100)}</p>
                          )}
                          {req.preferredDate && (
                            <p className="text-xs text-slate-400">Preferred date: {req.preferredDate}</p>
                          )}
                          {req.notes && (
                            <p className="text-xs text-slate-500 italic">"{req.notes.slice(0, 120)}{req.notes.length > 120 ? "…" : ""}"</p>
                          )}
                          {req.lenderNote && (
                            <p className="text-xs text-teal-300 mt-1">Lender note: {req.lenderNote}</p>
                          )}
                          <p className="text-xs text-slate-600">{fmtDate(new Date(req.createdAt))}</p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* ── Payment Request Modal ──────────────────────────────────── */}
            <Dialog open={showPaymentRequestModal} onOpenChange={setShowPaymentRequestModal}>
              <DialogContent className="bg-slate-800 border-slate-700 text-white max-w-md">
                <DialogHeader>
                  <DialogTitle className="text-white">New Payment Request</DialogTitle>
                  <DialogDescription className="text-slate-400">
                    Submit a payment request or inquiry to your lender. A support ticket will be created automatically.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 pt-2">
                  <div>
                    <Label className="text-slate-300 text-sm mb-1.5 block">Request Type</Label>
                    <Select value={prRequestType} onValueChange={(v: any) => setPrRequestType(v)}>
                      <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-slate-700 border-slate-600">
                        <SelectItem value="make_payment">Make a Payment</SelectItem>
                        <SelectItem value="payment_plan">Request Payment Plan</SelectItem>
                        <SelectItem value="defer_payment">Request Payment Deferral</SelectItem>
                        <SelectItem value="payoff_quote">Request Payoff Quote</SelectItem>
                        <SelectItem value="other">Other Payment Inquiry</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {(prRequestType === "make_payment" || prRequestType === "payment_plan") && (
                    <div>
                      <Label className="text-slate-300 text-sm mb-1.5 block">Amount (optional)</Label>
                      <div className="relative">
                        <DollarSign className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="0.00"
                          value={prAmount}
                          onChange={e => setPrAmount(e.target.value)}
                          className="bg-slate-700 border-slate-600 text-white pl-9"
                        />
                      </div>
                    </div>
                  )}
                  <div>
                    <Label className="text-slate-300 text-sm mb-1.5 block">Preferred Date (optional)</Label>
                    <Input
                      type="date"
                      value={prPreferredDate}
                      onChange={e => setPrPreferredDate(e.target.value)}
                      className="bg-slate-700 border-slate-600 text-white"
                    />
                  </div>
                  <div>
                    <Label className="text-slate-300 text-sm mb-1.5 block">Notes (optional)</Label>
                    <Textarea
                      placeholder="Describe your request or any relevant details..."
                      value={prNotes}
                      onChange={e => setPrNotes(e.target.value)}
                      className="bg-slate-700 border-slate-600 text-white resize-none"
                      rows={3}
                    />
                  </div>
                </div>
                <DialogFooter className="gap-2 pt-2">
                  <Button variant="outline" className="border-slate-600 text-slate-300" onClick={() => setShowPaymentRequestModal(false)}>
                    Cancel
                  </Button>
                  <Button
                    className="bg-blue-600 hover:bg-blue-700 text-white"
                    disabled={submitPaymentRequestMutation.isLoading}
                    onClick={() => {
                      submitPaymentRequestMutation.mutate({
                        token,
                        requestType: prRequestType,
                        requestedAmount: prAmount ? Math.round(parseFloat(prAmount) * 100) : undefined,
                        preferredDate: prPreferredDate || undefined,
                        notes: prNotes || undefined,
                      });
                    }}
                  >
                    {submitPaymentRequestMutation.isLoading ? (
                      <><Loader2 className="h-4 w-4 animate-spin mr-1" /> Submitting…</>
                    ) : (
                      <><Send className="h-4 w-4 mr-1" /> Submit Request</>
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </TabsContent>

          {/* ─── DOCUMENTS TAB ────────────────────────────────────────────── */}
          <TabsContent value="documents" className="space-y-4 mt-4">

            {/* Lender-Requested Documents */}
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-2">
                <CardTitle className="text-white text-base flex items-center gap-2">
                  <FileText className="h-4 w-4 text-amber-400" /> Lender Document Requests
                </CardTitle>
              </CardHeader>
              <CardContent>
                {docRequests.length === 0 ? (
                  <div className="text-center py-8">
                    <FileText className="h-10 w-10 text-slate-600 mx-auto mb-3" />
                    <p className="text-slate-400 text-sm">No document requests yet.</p>
                    <p className="text-slate-500 text-xs mt-1">Your lender will request documents here when needed.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {docRequests.map(req => (
                      <div key={req.id} className="border border-slate-700 rounded-lg p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-white font-medium text-sm">{req.documentName}</p>
                              <Badge className={`${DOC_STATUS_COLORS[req.status] ?? ""} capitalize text-xs`}>{req.status}</Badge>
                            </div>
                            {req.description && <p className="text-slate-400 text-xs mt-1">{req.description}</p>}
                            <div className="flex items-center gap-3 mt-2 text-xs text-slate-500">
                              {req.dueDate && <span>Due: {fmtDate(req.dueDate)}</span>}
                              {req.fileName && <span>{req.fileName}</span>}
                            </div>
                            {req.reviewNote && <p className="text-amber-400 text-xs mt-1.5 bg-amber-500/10 rounded px-2 py-1">Note: {req.reviewNote}</p>}
                          </div>
                          <div className="shrink-0 flex gap-1">
                            {(req.status === "pending" || req.status === "rejected") && (
                              <Button size="sm" className="bg-teal-600 hover:bg-teal-500 text-white text-xs" disabled={uploadingId === req.id} onClick={() => handleFileSelect(req.id)}>
                                {uploadingId === req.id ? <><RefreshCw className="h-3 w-3 mr-1.5 animate-spin" />Uploading…</> : <><Upload className="h-3 w-3 mr-1.5" />Upload</>}
                              </Button>
                            )}
                            {req.fileUrl && (
                              <a href={req.fileUrl} target="_blank" rel="noopener noreferrer">
                                <Button size="sm" variant="ghost" className="text-slate-400 hover:text-white text-xs"><Download className="h-3 w-3" /></Button>
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Borrower-Initiated Document Upload */}
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-2">
                <CardTitle className="text-white text-base flex items-center gap-2">
                  <FilePlus className="h-4 w-4 text-teal-400" /> Submit a Document
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-slate-400 text-xs">Proactively share documents with your lender — insurance certificates, tax returns, bank statements, and more.</p>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-slate-300 text-xs">Document Type</Label>
                    <Select value={submitDocType} onValueChange={setSubmitDocType}>
                      <SelectTrigger className="mt-1 bg-slate-700/50 border-slate-600 text-white focus:border-teal-500 text-sm">
                        <SelectValue placeholder="Select type…" />
                      </SelectTrigger>
                      <SelectContent className="bg-slate-800 border-slate-700">
                        {DOCUMENT_TYPES.map(dt => (
                          <SelectItem key={dt.value} value={dt.value} className="text-white focus:bg-slate-700">{dt.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-slate-300 text-xs">Document Name (optional)</Label>
                    <Input
                      className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 focus:border-teal-500 text-sm"
                      placeholder="e.g. Homeowners Insurance 2025"
                      value={submitDocName}
                      onChange={e => setSubmitDocName(e.target.value)}
                    />
                  </div>
                </div>

                {/* Drag-and-drop zone */}
                <div
                  ref={dragZoneRef}
                  onDragOver={onDragOver}
                  onDragLeave={onDragLeave}
                  onDrop={onDrop}
                  onClick={() => submitFileRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
                    isDragging ? "border-teal-400 bg-teal-500/10" : "border-slate-600 hover:border-slate-500 hover:bg-slate-700/30"
                  }`}
                >
                  {submitDocFile ? (
                    <div className="flex items-center justify-center gap-3">
                      <Paperclip className="h-5 w-5 text-teal-400 shrink-0" />
                      <div className="text-left">
                        <p className="text-white text-sm font-medium">{submitDocFile.name}</p>
                        <p className="text-slate-400 text-xs">{fmtFileSize(submitDocFile.size)}</p>
                      </div>
                      <button className="ml-2 text-slate-500 hover:text-red-400" onClick={e => { e.stopPropagation(); setSubmitDocFile(null); }}>
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <Upload className="h-8 w-8 text-slate-500 mx-auto mb-2" />
                      <p className="text-slate-300 text-sm">Drag & drop a file here, or click to browse</p>
                      <p className="text-slate-500 text-xs mt-1">PDF, JPG, PNG, WEBP — max 16 MB</p>
                    </>
                  )}
                </div>

                {/* ── Batch 34: Upload queue with progress bars ─────────────────────────── */}
                {uploadQueue.length > 0 && (
                  <div className="space-y-2 mt-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-400">{uploadQueue.length} file{uploadQueue.length > 1 ? "s" : ""} queued</span>
                      <button
                        className="text-xs text-slate-500 hover:text-red-400"
                        onClick={() => setUploadQueue([])}
                        disabled={isUploadingQueue}
                      >
                        Clear all
                      </button>
                    </div>
                    {uploadQueue.map(item => (
                      <div key={item.id} className="bg-slate-700/50 rounded-lg p-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {item.status === "done" ? (
                              <CheckCircle className="h-4 w-4 text-teal-400 shrink-0" />
                            ) : item.status === "error" ? (
                              <AlertCircle className="h-4 w-4 text-red-400 shrink-0" />
                            ) : item.status === "uploading" ? (
                              <RefreshCw className="h-4 w-4 text-blue-400 shrink-0 animate-spin" />
                            ) : (
                              <Paperclip className="h-4 w-4 text-slate-400 shrink-0" />
                            )}
                            <div className="min-w-0">
                              <p className="text-white text-xs font-medium truncate">{item.file.name}</p>
                              <p className="text-slate-500 text-xs">{fmtFileSize(item.file.size)}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {item.status === "error" && (
                              <span className="text-red-400 text-xs">{item.error}</span>
                            )}
                            {item.status !== "uploading" && (
                              <button
                                className="text-slate-500 hover:text-red-400"
                                onClick={() => setUploadQueue(prev => prev.filter(q => q.id !== item.id))}
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                        {(item.status === "uploading" || item.status === "done") && (
                          <Progress
                            value={item.progress}
                            className="h-1.5 bg-slate-600"
                          />
                        )}
                      </div>
                    ))}
                    <Button
                      className="bg-teal-600 hover:bg-teal-500 text-white w-full text-sm"
                      disabled={!submitDocType || isUploadingQueue || uploadQueue.every(q => q.status !== "pending")}
                      onClick={handleQueueUpload}
                    >
                      {isUploadingQueue ? (
                        <><RefreshCw className="h-4 w-4 mr-2 animate-spin" />Uploading {uploadQueue.filter(q => q.status === "uploading").length}/{uploadQueue.length}…</>
                      ) : (
                        <><Upload className="h-4 w-4 mr-2" />Upload {uploadQueue.filter(q => q.status === "pending").length} File{uploadQueue.filter(q => q.status === "pending").length !== 1 ? "s" : ""}</>
                      )}
                    </Button>
                  </div>
                )}

                <Button
                  className="bg-teal-600 hover:bg-teal-500 text-white w-full sm:w-auto"
                  disabled={!submitDocFile || !submitDocType || submitDocMutation.isPending}
                  onClick={handleSubmitDocument}
                >
                  {submitDocMutation.isPending ? <><RefreshCw className="h-4 w-4 mr-2 animate-spin" />Uploading…</> : <><Send className="h-4 w-4 mr-2" />Submit Document</>}
                </Button>
              </CardContent>
            </Card>

            {/* My Submitted Documents */}
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-2">
                <CardTitle className="text-white text-base flex items-center gap-2">
                  <Eye className="h-4 w-4 text-blue-400" /> My Documents
                </CardTitle>
              </CardHeader>
              <CardContent>
                {myDocuments.length === 0 ? (
                  <div className="text-center py-8">
                    <Paperclip className="h-8 w-8 text-slate-600 mx-auto mb-2" />
                    <p className="text-slate-400 text-sm">No documents submitted yet.</p>
                    <p className="text-slate-500 text-xs mt-1">Documents you submit above will appear here.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {myDocuments.map(doc => (
                      <div key={doc.id} className="border border-slate-700 rounded-lg p-3 flex items-center justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-white text-sm font-medium truncate">{doc.documentName}</p>
                            <Badge className={`${SUBMITTED_DOC_STATUS_COLORS[doc.status] ?? ""} capitalize text-xs`}>
                              {doc.status.replace(/_/g, " ")}
                            </Badge>
                            {(doc as any).expiresAt && (() => {
                              const daysLeft = Math.ceil(((doc as any).expiresAt - Date.now()) / (1000 * 60 * 60 * 24));
                              const expiryDateStr = new Date((doc as any).expiresAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
                              const isExpiredOrSoon = daysLeft <= 30;
                              const badge = daysLeft <= 0
                                ? <span className="text-[10px] font-medium bg-red-900/40 text-red-400 border border-red-700 rounded-full px-2 py-0.5">Expired · {expiryDateStr}</span>
                                : daysLeft <= 7
                                  ? <span className="text-[10px] font-medium bg-red-900/30 text-red-300 border border-red-700/60 rounded-full px-2 py-0.5">Expires {expiryDateStr} ({daysLeft}d left)</span>
                                  : daysLeft <= 30
                                    ? <span className="text-[10px] font-medium bg-amber-900/40 text-amber-400 border border-amber-700 rounded-full px-2 py-0.5">Expires {expiryDateStr} ({daysLeft}d left)</span>
                                    : <span className="text-[10px] font-medium bg-emerald-900/30 text-emerald-400 border border-emerald-700/60 rounded-full px-2 py-0.5">Valid until {expiryDateStr}</span>;
                              return <>
                                {badge}
                                {isExpiredOrSoon && (
                                  <button
                                    onClick={() => {
                                      setRenewalPrefill({
                                        subject: `Document Renewal Request: ${doc.documentName}`,
                                        message: `Hi, my document "${doc.documentName}" ${daysLeft <= 0 ? 'has expired' : `expires on ${expiryDateStr}`}. Please advise on how to renew it.`,
                                      });
                                      setActiveTab("support");
                                    }}
                                    className="text-[10px] font-medium text-teal-400 hover:text-teal-300 underline underline-offset-2 cursor-pointer"
                                  >
                                    Request renewal
                                  </button>
                                )}
                              </>;
                            })()}
                          </div>
                          <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
                            <span className="capitalize">{doc.documentType.replace(/_/g, " ")}</span>
                            <span>·</span>
                            <span>{fmtFileSize(doc.fileSize)}</span>
                            <span>·</span>
                            <span>{fmtDate(doc.createdAt)}</span>

                          </div>
                          {doc.reviewNote && (
                            <p className="text-amber-400 text-xs mt-1 bg-amber-500/10 rounded px-2 py-1">Note: {doc.reviewNote}</p>
                          )}
                        </div>
                        <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer">
                          <Button size="sm" variant="ghost" className="text-slate-400 hover:text-white shrink-0">
                            <Download className="h-3.5 w-3.5" />
                          </Button>
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── MESSAGES TAB ─────────────────────────────────────────────── */}
          <TabsContent value="messages" className="mt-4 space-y-4">
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-2"><CardTitle className="text-white text-base flex items-center gap-2"><MessageSquare className="h-4 w-4 text-teal-400" /> Messages</CardTitle></CardHeader>
              <CardContent>
                {messages.length === 0 ? (
                  <div className="text-center py-10">
                    <MessageSquare className="h-10 w-10 text-slate-600 mx-auto mb-3" />
                    <p className="text-slate-400 text-sm">No messages yet.</p>
                    <p className="text-slate-500 text-xs mt-1">Send a message below to contact your lender.</p>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                    {messages.map(msg => (
                      <div key={msg.id} className={`flex ${msg.senderType === "borrower" ? "justify-end" : "justify-start"}`}>
                        <div className={`max-w-[80%] rounded-xl px-4 py-2.5 ${msg.senderType === "borrower" ? "bg-teal-600/30 border border-teal-500/30" : "bg-slate-700/60 border border-slate-600/50"}`}>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-xs font-medium text-slate-300">{msg.senderName}</span>
                            <span className="text-xs text-slate-500">{fmtDate(msg.createdAt)}</span>
                          </div>
                          {msg.subject && <p className="text-xs text-slate-400 mb-1 font-medium">{msg.subject}</p>}
                          <p className="text-white text-sm whitespace-pre-wrap">{msg.body}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-2"><CardTitle className="text-white text-base">Send a Message</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <Label className="text-slate-300 text-xs">Subject (optional)</Label>
                  <Input className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 focus:border-teal-500 text-sm" placeholder="e.g. Question about my payment" value={msgSubject} onChange={e => setMsgSubject(e.target.value)} />
                </div>
                <div>
                  <Label className="text-slate-300 text-xs">Message</Label>
                  <Textarea className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 focus:border-teal-500 text-sm resize-none" placeholder="Type your message here…" rows={4} value={msgBody} onChange={e => setMsgBody(e.target.value)} />
                </div>
                <Button className="bg-teal-600 hover:bg-teal-500 text-white" disabled={!msgBody.trim() || sendMessageMutation.isPending} onClick={() => sendMessageMutation.mutate({ token, subject: msgSubject.trim() || undefined, body: msgBody.trim() })}>
                  <Send className="h-4 w-4 mr-2" />{sendMessageMutation.isPending ? "Sending…" : "Send Message"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── MODIFICATIONS TAB ────────────────────────────────────── */}
          <TabsContent value="modifications" className="space-y-4 mt-4">
            <BorrowerModificationsSection token={token} />
          </TabsContent>
          {/* ─── FAQ TAB ──────────────────────────────────────────────────── */}
          <TabsContent value="faq" className="mt-4">
            <Card className="bg-slate-800/60 border-slate-700">
              <CardHeader className="pb-2"><CardTitle className="text-white text-base flex items-center gap-2"><HelpCircle className="h-4 w-4 text-teal-400" /> Frequently Asked Questions</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {[
                  { q: "How do I make a payment?", a: "Payments are processed by your lender directly. Contact them via the Messages tab or using the contact information in your loan documents. This portal is read-only and does not process payments." },
                  { q: "What does 'current principal' mean?", a: "Current principal is the outstanding balance of your loan — the original amount borrowed minus any principal payments you have made to date." },
                  { q: "How do I get a payoff quote?", a: "Go to the Overview tab and click 'Calculate Payoff'. The portal will instantly show you the estimated payoff amount, per-diem interest, and a good-through date. Contact your lender to confirm the official amount before wiring funds." },
                  { q: "What happens if I miss a payment?", a: "A missed payment may incur late fees as defined in your loan agreement. Your loan status will update to 'late' or 'missed'. Contact your lender immediately via the Messages tab to discuss your options." },
                  { q: "How do I upload a document?", a: "Go to the Documents tab. You can respond to lender requests using the Upload button, or proactively submit documents (insurance, tax returns, etc.) using the 'Submit a Document' section. Accepted formats are PDF, JPG, PNG, and WEBP (max 16MB)." },
                  { q: "How do I export my payment history?", a: "Go to the Payments tab and click the 'Download CSV' button in the Transaction History section. This will download a CSV file with all your payment details including principal and interest allocation." },
                  { q: "Why can't I see my full payment history?", a: "This portal shows payments recorded in the system. If you believe a payment is missing, contact your lender via the Messages tab with your payment confirmation details." },
                  { q: "How do I update my contact information?", a: "Contact your lender directly via the Messages tab to request a contact information update. Changes to your loan file must be processed by your lender." },
                ].map(({ q, a }) => (
                  <div key={q} className="border-b border-slate-700/50 pb-4 last:border-0 last:pb-0">
                    <p className="text-white font-medium text-sm mb-1.5">{q}</p>
                    <p className="text-slate-400 text-sm leading-relaxed">{a}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
            {/* Replay Tour card */}
            <Card className="bg-slate-800/40 border-slate-700 mt-3">
              <CardContent className="py-4 flex items-center justify-between">
                <div>
                  <p className="text-white text-sm font-medium">Need a refresher?</p>
                  <p className="text-slate-400 text-xs mt-0.5">Replay the guided tour to revisit all portal features.</p>
                </div>
                <button
                  onClick={() => {
                    localStorage.removeItem(TOUR_STORAGE_KEY);
                    setShowTour(true);
                  }}
                  className="text-xs bg-teal-600 hover:bg-teal-500 text-white px-3 py-1.5 rounded-md font-medium transition-colors"
                >
                  Replay Tour
                </button>
              </CardContent>
            </Card>
          </TabsContent>
          {/* ─── SUPPORT TAB ──────────────────────────────────────────────── */}
          <TabsContent value="support" className="space-y-4 mt-4">
            <SupportTab
              token={token}
              prefillSubject={renewalPrefill?.subject}
              prefillMessage={renewalPrefill?.message}
              prefillType={renewalPrefill ? "document" : undefined}
              autoOpen={!!renewalPrefill}
              key={renewalPrefill ? `renewal-${renewalPrefill.subject}` : "support-tab"}
            />
          </TabsContent>
        </Tabs>

        <div className="flex flex-col items-center gap-2 pb-4">
          <p className="text-center text-slate-600 text-xs">
            This portal provides secure access to your loan information. Contact your lender for payments or modifications.
          </p>
          <button
            onClick={() => {
              localStorage.removeItem(TOUR_STORAGE_KEY);
              setShowTour(true);
            }}
            className="text-xs text-slate-500 hover:text-teal-400 underline underline-offset-2 transition-colors"
          >
            Replay onboarding tour
          </button>
        </div>
      </div>
    </div>
      {/* ── Batch 31: Session Timeout Warning Modal ───────────────────────────── */}
      {showSessionModal && sessionTimeoutCountdown !== null && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-slate-800 border border-amber-500/40 rounded-2xl shadow-2xl p-6 max-w-sm w-full mx-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-full bg-amber-500/20">
                <Clock className="h-6 w-6 text-amber-400" />
              </div>
              <div>
                <h3 className="text-white font-semibold text-base">Session Expiring Soon</h3>
                <p className="text-slate-400 text-sm">Your session will expire in</p>
              </div>
            </div>
            <div className="text-center my-4">
              <span className="text-5xl font-bold text-amber-400 tabular-nums">
                {Math.floor(sessionTimeoutCountdown / 60)}:{String(sessionTimeoutCountdown % 60).padStart(2, "0")}
              </span>
            </div>
            <p className="text-slate-400 text-sm text-center mb-5">
              Any unsaved form progress will be lost. You can extend your session by staying active.
            </p>
            <div className="flex gap-3">
              <Button
                className="flex-1 bg-teal-600 hover:bg-teal-700 text-white"
                disabled={renewingSession}
                onClick={() => {
                  setRenewingSession(true);
                  renewSessionMutation.mutate({ token });
                }}
              >
                {renewingSession ? (
                  <><Loader2 className="h-4 w-4 mr-1.5 animate-spin" />Extending…</>
                ) : (
                  "Stay Logged In"
                )}
              </Button>
              <Button
                variant="outline"
                className="flex-1 border-slate-600 text-slate-300 hover:bg-slate-700"
                onClick={() => logoutMutation.mutate({ token })}
              >
                <LogOut className="h-4 w-4 mr-1.5" />
                Log Out
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ─── Borrower Modifications Section ──────────────────────────────────────────

const MOD_STATUS_COLORS: Record<string, string> = {
  pending:   "bg-yellow-100 text-yellow-800",
  approved:  "bg-green-100 text-green-800",
  rejected:  "bg-red-100 text-red-800",
  withdrawn: "bg-gray-100 text-gray-700",
  applied:   "bg-blue-100 text-blue-800",
};

const MOD_TYPE_LABELS_B: Record<string, string> = {
  rate_change:           "Rate Change",
  term_extension:        "Term Extension",
  principal_adjustment:  "Principal Adjustment",
  forbearance:           "Forbearance",
  other:                 "Other",
};

function BorrowerModificationsSection({ token }: { token: string }) {
  const utils = trpc.useUtils();
  const { data: mods = [], isLoading } = trpc.borrower.getModifications.useQuery({ token });
  const { data: history = [] } = trpc.borrower.getModificationHistory.useQuery({ token });
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState({
    modType: "rate_change" as "rate_change" | "term_extension" | "principal_adjustment" | "forbearance" | "other",
    fieldName: "",
    oldValue: "",
    newValue: "",
    effectiveDate: "",
    reason: "",
  });
  const submitMod = trpc.borrower.submitModificationRequest.useMutation({
    onSuccess: () => {
      setOpen(false);
      setForm({ modType: "rate_change", fieldName: "", oldValue: "", newValue: "", effectiveDate: "", reason: "" });
      void utils.borrower.getModifications.invalidate({ token });
    },
  });

  if (isLoading) {
    return (
      <Card className="bg-slate-800/60 border-slate-700">
        <CardContent className="py-8 text-center text-slate-400">Loading modifications…</CardContent>
      </Card>
    );
  }

  return (
    <>
      {/* ── Active / Recent Modification Requests ── */}
      <Card className="bg-slate-800/60 border-slate-700">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-white text-base flex items-center gap-2">
              <FileEdit className="h-4 w-4 text-amber-400" /> Loan Modification Requests
            </CardTitle>
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="bg-teal-600 hover:bg-teal-700 text-white gap-1.5">
                  <Plus className="h-3.5 w-3.5" /> Request Modification
                </Button>
              </DialogTrigger>
              <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-lg">
                <DialogHeader>
                  <DialogTitle className="text-white">Request a Loan Modification</DialogTitle>
                  <DialogDescription className="text-slate-400">Submit a modification request to your lender. They will review and respond within the agreed SLA window.</DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-2">
                  <div className="space-y-1.5">
                    <Label className="text-slate-300">Modification Type</Label>
                    <Select value={form.modType} onValueChange={v => setForm(f => ({ ...f, modType: v as typeof f.modType }))}>
                      <SelectTrigger className="bg-slate-800 border-slate-600 text-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-slate-800 border-slate-600">
                        <SelectItem value="rate_change">Rate Change</SelectItem>
                        <SelectItem value="term_extension">Term Extension</SelectItem>
                        <SelectItem value="principal_adjustment">Principal Adjustment</SelectItem>
                        <SelectItem value="forbearance">Forbearance</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-slate-300">Field / Parameter Being Changed</Label>
                    <Input
                      placeholder="e.g. Interest Rate, Loan Term, Monthly Payment"
                      className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-500"
                      value={form.fieldName}
                      onChange={e => setForm(f => ({ ...f, fieldName: e.target.value }))}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-slate-300">Current Value</Label>
                      <Input
                        placeholder="e.g. 8.5%"
                        className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-500"
                        value={form.oldValue}
                        onChange={e => setForm(f => ({ ...f, oldValue: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-slate-300">Requested Value</Label>
                      <Input
                        placeholder="e.g. 7.0%"
                        className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-500"
                        value={form.newValue}
                        onChange={e => setForm(f => ({ ...f, newValue: e.target.value }))}
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-slate-300">Requested Effective Date (optional)</Label>
                    <Input
                      type="date"
                      className="bg-slate-800 border-slate-600 text-white"
                      value={form.effectiveDate}
                      onChange={e => setForm(f => ({ ...f, effectiveDate: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-slate-300">Reason / Supporting Notes (optional)</Label>
                    <Textarea
                      rows={3}
                      placeholder="Explain why you are requesting this modification..."
                      className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-500 resize-none"
                      value={form.reason}
                      onChange={e => setForm(f => ({ ...f, reason: e.target.value }))}
                    />
                  </div>
                  {submitMod.error && (
                    <p className="text-red-400 text-sm">{submitMod.error.message}</p>
                  )}
                </div>
                <DialogFooter>
                  <Button variant="ghost" className="text-slate-400 hover:text-white" onClick={() => setOpen(false)}>Cancel</Button>
                  <Button
                    className="bg-teal-600 hover:bg-teal-700 text-white"
                    disabled={submitMod.isPending || !form.fieldName || !form.oldValue || !form.newValue}
                    onClick={() => submitMod.mutate({ token, ...form })}
                  >
                    {submitMod.isPending ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Submitting...</> : "Submit Request"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {mods.length === 0 ? (
            <p className="text-slate-400 text-sm py-4 text-center">No modification requests on file.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-slate-700">
                    <TableHead className="text-slate-400 text-xs">Type</TableHead>
                    <TableHead className="text-slate-400 text-xs">Field</TableHead>
                    <TableHead className="text-slate-400 text-xs">From → To</TableHead>
                    <TableHead className="text-slate-400 text-xs">Effective</TableHead>
                    <TableHead className="text-slate-400 text-xs">Status</TableHead>
                    <TableHead className="text-slate-400 text-xs">Submitted</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {mods.map((m) => (
                    <TableRow key={m.id} className="border-slate-700 hover:bg-slate-700/30">
                      <TableCell className="text-white text-xs font-medium">
                        {MOD_TYPE_LABELS_B[m.modType] ?? m.modType}
                      </TableCell>
                      <TableCell className="text-slate-300 text-xs">{m.fieldName}</TableCell>
                      <TableCell className="text-slate-300 text-xs">
                        <span className="line-through text-slate-500">{m.oldValue}</span>
                        {" → "}
                        <span className="text-teal-400 font-medium">{m.newValue}</span>
                      </TableCell>
                      <TableCell className="text-slate-300 text-xs">
                        {m.effectiveDate ? new Date(m.effectiveDate).toLocaleDateString() : "—"}
                      </TableCell>
                      <TableCell>
                        <Badge className={`text-xs ${MOD_STATUS_COLORS[m.status] ?? "bg-slate-100 text-slate-700"}`}>
                          {m.status.charAt(0).toUpperCase() + m.status.slice(1)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-slate-400 text-xs">
                        {new Date(m.createdAt).toLocaleDateString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          {/* Show rejection reason if any mod was rejected */}
          {mods.filter((m) => m.status === "rejected" && m.rejectionReason).map((m) => (
            <div key={`rej-${m.id}`} className="mt-3 p-3 bg-red-900/30 border border-red-700 rounded text-sm">
              <span className="text-red-400 font-medium">Rejection reason for {MOD_TYPE_LABELS_B[m.modType] ?? m.modType}:</span>
              <span className="text-red-300 ml-2">{m.rejectionReason}</span>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* ── Applied Modification History Ledger ── */}
      {history.length > 0 && (
        <Card className="bg-slate-800/60 border-slate-700">
          <CardHeader className="pb-2">
            <CardTitle className="text-white text-base flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-emerald-400" /> Applied Modification History
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-slate-700">
                    <TableHead className="text-slate-400 text-xs">Field</TableHead>
                    <TableHead className="text-slate-400 text-xs">From → To</TableHead>
                    <TableHead className="text-slate-400 text-xs">Applied By</TableHead>
                    <TableHead className="text-slate-400 text-xs">Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {history.map((h) => (
                    <TableRow key={h.id} className="border-slate-700 hover:bg-slate-700/30">
                      <TableCell className="text-white text-xs font-medium">{h.fieldName}</TableCell>
                      <TableCell className="text-slate-300 text-xs">
                        <span className="line-through text-slate-500">{h.oldValue}</span>
                        {" → "}
                        <span className="text-teal-400 font-medium">{h.newValue}</span>
                      </TableCell>
                      <TableCell className="text-slate-300 text-xs">{h.changedBy}</TableCell>
                      <TableCell className="text-slate-400 text-xs">
                        {new Date(h.changedAt).toLocaleDateString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </>
  );
}