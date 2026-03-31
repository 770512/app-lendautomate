// openCopilot deep-link: useEffect reads ?openCopilot=1 from useSearch to setShowCopilot(true) on mount; copilotRef.scrollIntoView({ behavior: 'smooth' }) to scroll the copilot panel into view
import React, { useState, useEffect } from "react";
import { useLocation, useParams, useSearch } from "wouter";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription
} from "@/components/ui/dialog";
import {
  ArrowLeft, Building2, User, Users, DollarSign, FileText, CheckSquare,
  Clock, MessageSquare, Loader2, Plus, Check,
  AlertCircle, AlertTriangle, Edit2, Save, Zap, ExternalLink, Upload, Link2,
  ShieldCheck, ShieldAlert, RefreshCw, ShieldOff, FolderOpen, Download, Eye,
  Trash2, Pencil, Mail, History, RotateCcw, BellOff, Sparkles, Brain, TrendingUp,
  MapPin, Percent, BarChart3, Activity, CheckCircle2 } from "lucide-react"
import { Streamdown } from "streamdown";
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/_core/hooks/useAuth";
import ESignTab from "@/components/ESignTab";
import { CreditBureauTab } from "@/components/CreditBureauTab";
import { DisclosuresTab } from "@/components/DisclosuresTab";
import { GenerateDocDialog } from "@/components/GenerateDocDialog";
import { DecisionPanel } from "@/components/DecisionPanel";
import { KycTab } from "@/components/KycTab";
import { OpenBankingTab } from "@/components/OpenBankingTab";
import { SyndicationTab } from "@/components/SyndicationTab";
import DrawSummaryCard from "@/components/DrawSummaryCard";
import { AIScoresTab } from "@/components/AIScoresTab";
import { FloatingCopilot } from "@/components/FloatingCopilot";
import { DealCopilot } from "@/components/DealCopilot";
import { DealStructuringPanel } from "@/components/DealStructuringPanel";
import { AuditTrailViewer } from "@/components/AuditTrailViewer";
import { DealScreeningTab } from "@/components/DealScreeningTab";
import { DealTasksTab } from "@/components/DealTasksTab";

const STAGE_TRANSITIONS: Record<string, string[]> = {
  application:          ["processing", "withdrawn", "declined"],
  processing:           ["underwriting", "withdrawn", "declined"],
  underwriting:         ["approved", "conditional_approval", "declined"],
  approved:             ["clear_to_close", "withdrawn"],
  conditional_approval: ["clear_to_close", "approved", "declined"],
  clear_to_close:       ["closing", "withdrawn"],
  closing:              ["funded", "withdrawn"],
  funded:               [],
  withdrawn:            [],
  declined:             [],
};

const STAGE_LABELS: Record<string, string> = {
  application: "Application", processing: "Processing", underwriting: "Underwriting",
  approved: "Approved", conditional_approval: "Conditional Approval",
  clear_to_close: "Clear to Close", closing: "Closing",
  funded: "Funded", withdrawn: "Withdrawn", declined: "Declined",
};

const STAGE_COLORS: Record<string, string> = {
  application: "bg-slate-100 text-slate-700",
  processing: "bg-blue-100 text-blue-700",
  underwriting: "bg-purple-100 text-purple-700",
  approved: "bg-green-100 text-green-700",
  conditional_approval: "bg-yellow-100 text-yellow-700",
  clear_to_close: "bg-teal-100 text-teal-700",
  closing: "bg-orange-100 text-orange-700",
  funded: "bg-emerald-100 text-emerald-700",
  withdrawn: "bg-gray-100 text-gray-500",
  declined: "bg-red-100 text-red-600",
};

const CONDITION_STATUS_COLORS: Record<string, string> = {
  outstanding: "text-yellow-600 bg-yellow-50",
  received:    "text-blue-600 bg-blue-50",
  waived:      "text-gray-500 bg-gray-50",
  satisfied:   "text-green-600 bg-green-50",
};

const DOC_STATUS_COLORS: Record<string, string> = {
  pending:   "text-yellow-600 bg-yellow-50",
  received:  "text-blue-600 bg-blue-50",
  reviewed:  "text-purple-600 bg-purple-50",
  approved:  "text-green-600 bg-green-50",
  rejected:  "text-red-600 bg-red-50",
  waived:    "text-gray-500 bg-gray-50",
};

export default function DealDetail() {
  const helpTemplate = useHelpTemplate('deals');
  const { id } = useParams<{ id: string }>();
  const dealId = parseInt(id!, 10);
  const [, navigate] = useLocation();
  const search = useSearch();

  // Sprint 126: Underwriting evaluation badge + Run Evaluation button
  // uwPolicy.getLatestEvaluation returns { outcome: "approve" | "conditional" | "decline", ... }
  // Badge shows approve (green), conditional (amber), decline (red) based on outcome
  const { data: latestEvaluation, refetch: refetchEvaluation } = trpc.uwPolicy.getLatestEvaluation.useQuery(
    { dealId },
    { enabled: !!dealId }
  );
  const runEvaluationMutation = trpc.uwPolicy.evaluate.useMutation({
    onSuccess: (result) => {
      toast.success(`Evaluation complete: ${result.outcome.charAt(0).toUpperCase() + result.outcome.slice(1)}`);
      refetchEvaluation();
    },
    onError: (e) => toast.error(e.message),
  });
  const initialTab = new URLSearchParams(search).get("tab") ?? "overview";
  const [noteContent, setNoteContent] = useState("");
  const [newCondition, setNewCondition] = useState({ title: "", description: "", conditionType: "ptd" as "ptd" | "ptc" | "ptp" });
  const [newDoc, setNewDoc] = useState({ name: "", documentType: "borrower_document" });
  const [showAddCondition, setShowAddCondition] = useState(false);
  const [showAddDoc, setShowAddDoc] = useState(false);
  const [showGenerateDoc, setShowGenerateDoc] = useState(false);
  const [editingTerms, setEditingTerms] = useState(false);
  const [termsEdit, setTermsEdit] = useState<Record<string, string>>({});
  const [activateLoanOpen, setActivateLoanOpen] = useState(false);
  // openCopilot deep-link: auto-open Copilot panel when ?openCopilot=1 is in the URL (e.g. from CopilotSearch Load All)
  const [showCopilot, setShowCopilot] = useState(false);
  const [memoUrl, setMemoUrl] = useState<string | null>(null);
  const { data: memoHistory, refetch: refetchMemos } = trpc.copilot.getDealMemos.useQuery(
    { dealId: deal?.id ?? 0 },
    { enabled: !!deal?.id }
  );
  const generateMemoMutation = trpc.copilot.generateDealMemo.useMutation({
    onSuccess: (data) => {
      setMemoUrl(data.url);
      toast.success('Investment memo generated — click Download to save the PDF.');
    },
    onError: (err) => toast.error('Failed to generate memo: ' + err.message),
  });
  const [activeTab, setActiveTab] = useState(initialTab);
  // copilotRef: used to scrollIntoView({ behavior: 'smooth' }) after auto-opening the Copilot tab
  const copilotRef = React.useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (new URLSearchParams(search).get('openCopilot') === '1') {
      setShowCopilot(true);
      setActiveTab('copilot');
      // Scroll the copilot panel into view after a short delay to allow render
      setTimeout(() => {
        copilotRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    }
  }, [search]);
  const [activateForm, setActivateForm] = useState({
    fundedDate: new Date().toISOString().slice(0, 10),
    firstPaymentDate: (() => {
      const d = new Date();
      d.setMonth(d.getMonth() + 1);
      d.setDate(1);
      return d.toISOString().slice(0, 10);
    })(),
  });

  const utils = trpc.useUtils();
  const { user } = useAuth();
  const [genDocPreviewId, setGenDocPreviewId] = useState<number | null>(null);
  const [genDocPdfLoading, setGenDocPdfLoading] = useState<number | null>(null);
  const { data, isLoading } = trpc.deals.get.useQuery({ id: dealId });
  const { data: generatedDocsData } = trpc.docTemplates.listGenerated.useQuery(
    { dealId },
    { enabled: dealId > 0 }
  );
  const generatePdfMutation = trpc.docTemplates.generatePdf.useMutation({
    onSuccess: (res) => {
      window.open(res.url, "_blank");
      setGenDocPdfLoading(null);
    },
    onError: (e) => { toast.error(e.message); setGenDocPdfLoading(null); },
  });
  const { data: staffList = [] } = trpc.deals.getStaff.useQuery();
  const { data: brokerListData } = trpc.broker.listBrokers.useQuery({ limit: 200 });
  const { data: dealBrokerAssignment, refetch: refetchBrokerAssignment } = trpc.broker.getDealBrokerAssignment.useQuery({ dealId });
  const assignBroker = trpc.broker.assignBrokerToDeal.useMutation({
    onSuccess: () => { toast.success("Broker assigned"); refetchBrokerAssignment(); },
    onError: (e) => toast.error(e.message),
  });
  const removeBroker = trpc.broker.removeBrokerFromDeal.useMutation({
    onSuccess: () => { toast.success("Broker removed"); refetchBrokerAssignment(); },
    onError: (e) => toast.error(e.message),
  });
  const assignMember = trpc.deals.assign.useMutation({
    onSuccess: () => { toast.success("Assignment updated"); utils.deals.get.invalidate({ id: dealId }); },
    onError: (e) => toast.error(e.message),
  });
  const { data: overridesData, refetch: refetchOverrides } = trpc.deals.listEligibilityOverrides.useQuery(
    { dealId },
    { enabled: !isLoading && !!dealId }
  );
  const recheckEligibility = trpc.deals.recheckEligibility.useMutation({
    onSuccess: (result) => {
      toast.success(`Re-check complete: ${result.eligibilityStatus === "eligible" ? "✓ Eligible" : `✗ Ineligible (${result.failures.length} issue${result.failures.length !== 1 ? "s" : ""})` }`);
      utils.deals.get.invalidate({ id: dealId });
      refetchOverrides();
    },
    onError: (e) => toast.error(e.message),
  });

  const updateDealFeeStatus = trpc.productFeeDefaults.updateDealFeeStatus.useMutation({
    onSuccess: () => { utils.deals.get.invalidate({ id: dealId }); },
    onError: (e) => toast.error(e.message),
  });
  const markAllFeesCollected = trpc.productFeeDefaults.markAllFeesCollected.useMutation({
    onSuccess: () => { toast.success("All pending fees marked as collected"); utils.deals.get.invalidate({ id: dealId }); },
    onError: (e) => toast.error(e.message),
  });
  const sendFeeReceipt = trpc.productFeeDefaults.sendFeeCollectionReceipt.useMutation({
    onSuccess: (data) => {
      if (data.sent) {
        toast.success("Receipt emailed to borrower", { description: "A PDF receipt has been sent to the borrower's email address." });
      } else {
        toast.warning("Receipt PDF generated but email not sent", { description: data.error ?? "Email delivery failed. Download the PDF directly." });
      }
    },
    onError: (e) => toast.error(e.message),
  });
  const feeReceiptLog = trpc.productFeeDefaults.getFeeReceiptLog.useQuery(
    { dealId, limit: 20, offset: 0 },
    { enabled: !!dealId }
  );
  const retryFeeReceipt = trpc.productFeeDefaults.retryFeeReceipt.useMutation({
    onSuccess: () => { toast.success("Receipt resent successfully"); feeReceiptLog.refetch(); },
    onError: (e) => toast.error(e.message),
  });
  const [feeReceiptLogOffset, setFeeReceiptLogOffset] = React.useState(0);
  const feeReceiptLogPage = trpc.productFeeDefaults.getFeeReceiptLog.useQuery(
    { dealId, limit: 10, offset: feeReceiptLogOffset },
    { enabled: !!dealId }
  );
  const setFeeReminderOptOut = trpc.productFeeDefaults.setFeeReminderOptOut.useMutation({
    onSuccess: (data) => {
      toast.success(data.optOut ? "Fee reminders suppressed for this deal" : "Fee reminders re-enabled for this deal");
      utils.deals.get.invalidate({ id: dealId });
    },
    onError: (e) => toast.error(e.message),
  });
  const updateStage = trpc.deals.updateStage.useMutation({
    onSuccess: () => { toast.success("Stage updated"); utils.deals.get.invalidate({ id: dealId }); },
    onError: (e) => toast.error(e.message),
  });

  const updateCondition = trpc.deals.updateCondition.useMutation({
    onSuccess: () => utils.deals.get.invalidate({ id: dealId }),
    onError: (e) => toast.error(e.message),
  });

  const addCondition = trpc.deals.addCondition.useMutation({
    onSuccess: () => {
      toast.success("Condition added");
      setShowAddCondition(false);
      setNewCondition({ title: "", description: "", conditionType: "ptd" });
      utils.deals.get.invalidate({ id: dealId });
    },
    onError: (e) => toast.error(e.message),
  });

  const uploadDocument = trpc.deals.uploadDocument.useMutation({
    onSuccess: () => { utils.deals.get.invalidate({ id: dealId }); toast.success("File uploaded"); },
    onError: (e) => toast.error(e.message),
  });
  const handleFileUpload = (docId: number, file: File) => {
    if (file.size > 16 * 1024 * 1024) { toast.error("File must be under 16 MB"); return; }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const base64 = (ev.target?.result as string).split(",")[1];
      uploadDocument.mutate({ docId, dealId, fileName: file.name, mimeType: file.type || "application/octet-stream", fileBase64: base64, fileSize: file.size });
    };
    reader.readAsDataURL(file);
  };
  const updateDocument = trpc.deals.updateDocument.useMutation({
    onSuccess: () => utils.deals.get.invalidate({ id: dealId }),
    onError: (e) => toast.error(e.message),
  });

  const addDocument = trpc.deals.addDocument.useMutation({
    onSuccess: () => {
      toast.success("Document added");
      setShowAddDoc(false);
      setNewDoc({ name: "", documentType: "borrower_document" });
      utils.deals.get.invalidate({ id: dealId });
    },
    onError: (e) => toast.error(e.message),
  });

  const addNote = trpc.deals.addNote.useMutation({
    onSuccess: () => { toast.success("Note added"); setNoteContent(""); utils.deals.get.invalidate({ id: dealId }); },
    onError: (e) => toast.error(e.message),
  });

  const updateTerms = trpc.deals.update.useMutation({
    onSuccess: () => { toast.success("Terms updated"); setEditingTerms(false); utils.deals.get.invalidate({ id: dealId }); },
    onError: (e) => toast.error(e.message),
  });

  const { data: existingLoanData } = trpc.servicing.getByDealId.useQuery(
    { dealId },
    { enabled: !isLoading && !!data?.deal && data.deal.stage === "funded" }
  );

  const activateLoan = trpc.servicing.activateLoan.useMutation({
    onSuccess: (result) => {
      toast.success(`Loan ${result.loanNumber ?? ""} activated successfully`);
      setActivateLoanOpen(false);
      navigate(`/loans/${result.loanId}`);
    },
    onError: (e) => toast.error(e.message),
  });

  if (isLoading) return (
    <div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin text-primary" />
    </div>
  );

  if (!data) return (
    <div className="p-6 text-center">
      <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
      <p className="font-medium">Deal not found</p>
      <Button variant="outline" className="mt-4" onClick={() => navigate("/deals")}>Back to Pipeline</Button>
    </div>
  );

  const { deal, conditions, documents, timeline, notes } = data;
  const transitions = STAGE_TRANSITIONS[deal.stage] ?? [];
  const conditionsCleared = conditions.filter(c => c.status === "satisfied" || c.status === "waived").length;
  const docsApproved = documents.filter(d => d.status === "approved" || d.status === "waived").length;

  const startEditTerms = () => {
    setTermsEdit({
      loanAmount: String(deal.loanAmount ?? ""),
      interestRate: String(deal.interestRate ?? ""),
      termMonths: String(deal.termMonths ?? ""),
      originationFeePercent: String(deal.originationFeePercent ?? ""),
    });
    setEditingTerms(true);
  };

  return (
    <div className="p-6 max-w-full">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <Button variant="ghost" size="sm" onClick={() => navigate("/deals")}>
          <ArrowLeft className="w-4 h-4 mr-1" /> Pipeline
        </Button>
        <Separator orientation="vertical" className="h-6" />
        <div className="flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-xl font-bold text-foreground">
              {deal.borrowerFirstName} {deal.borrowerLastName}
            </h1>
            <span className="text-sm font-mono text-muted-foreground">{deal.loanNumber}</span>
            <Badge className={`${STAGE_COLORS[deal.stage]} border-0`}>{STAGE_LABELS[deal.stage]}</Badge>
            <Badge variant="outline" className="capitalize">{deal.productType}</Badge>
            {/* Sprint 126: Underwriting evaluation badge */}
            {latestEvaluation && (
              <Badge
                className={`border-0 ${
                  latestEvaluation.outcome === "approve" ? "bg-green-100 text-green-800" :
                  latestEvaluation.outcome === "conditional" ? "bg-amber-100 text-amber-800" :
                  "bg-red-100 text-red-800"
                }`}
              >
                {latestEvaluation.outcome === "approve" ? <ShieldCheck className="w-3 h-3 mr-1" /> :
                 latestEvaluation.outcome === "conditional" ? <ShieldAlert className="w-3 h-3 mr-1" /> :
                 <ShieldOff className="w-3 h-3 mr-1" />}
                {latestEvaluation.outcome.charAt(0).toUpperCase() + latestEvaluation.outcome.slice(1)}
              </Badge>
            )}
          </div>
          {deal.propertyAddress && (
            <p className="text-sm text-muted-foreground mt-0.5">
              {deal.propertyAddress}{deal.propertyCity ? `, ${deal.propertyCity}` : ""}{deal.propertyState ? ` ${deal.propertyState}` : ""}
            </p>
          )}
        </div>
        {/* Stage Transition Buttons + Activate Loan */}
        <div className="flex gap-2 flex-wrap">
          {transitions.slice(0, 2).map(t => (
            <Button
              key={t}
              size="sm"
              variant={t === "declined" || t === "withdrawn" ? "outline" : "default"}
              onClick={() => updateStage.mutate({ id: dealId, stage: t as any })}
              disabled={updateStage.isPending}
            >
              {updateStage.isPending ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : null}
              {STAGE_LABELS[t]}
            </Button>
          ))}
          {deal.stage === "funded" && (
            existingLoanData?.loan ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => navigate(`/loans/${existingLoanData.loan!.id}`)}
              >
                <ExternalLink className="w-3 h-3 mr-1" /> View Loan
              </Button>
            ) : (
              <Button
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                onClick={() => setActivateLoanOpen(true)}
              >
                <Zap className="w-3 h-3 mr-1" /> Activate Loan
              </Button>
            )
          )}
          {/* Sprint 126: Run Evaluation button */}
          <Button
            size="sm"
            variant="outline"
            onClick={() => runEvaluationMutation.mutate({ dealId })}
            disabled={runEvaluationMutation.isPending}
            className="border-purple-200 hover:bg-purple-50"
          >
            {runEvaluationMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <ShieldCheck className="w-3 h-3 mr-1 text-purple-500" />}
            Run Evaluation
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowCopilot(true)}
            className="border-blue-200 hover:bg-blue-50"
          >
            <Sparkles className="w-3 h-3 mr-1 text-blue-500" /> Ask AI
          </Button>
        </div>
      </div>

      {/* Activate Loan Dialog */}
      <Dialog open={activateLoanOpen} onOpenChange={setActivateLoanOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-emerald-600" /> Activate Loan
            </DialogTitle>
            <DialogDescription>
              This will generate the payment schedule and create an active loan record for <strong>{deal.borrowerFirstName} {deal.borrowerLastName}</strong> ({deal.loanNumber}).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3 text-sm bg-muted/40 rounded-lg p-3">
              <div><span className="text-muted-foreground">Principal:</span> <span className="font-semibold">${parseFloat(String(deal.loanAmount ?? 0)).toLocaleString()}</span></div>
              <div><span className="text-muted-foreground">Rate:</span> <span className="font-semibold">{deal.interestRate}%</span></div>
              <div><span className="text-muted-foreground">Term:</span> <span className="font-semibold">{deal.termMonths} months</span></div>
              <div><span className="text-muted-foreground">Type:</span> <span className="font-semibold capitalize">{deal.paymentType?.replace("_", " ")}</span></div>
            </div>
            <div>
              <Label htmlFor="fundedDate" className="text-sm font-medium">Funded Date</Label>
              <Input
                id="fundedDate"
                type="date"
                className="mt-1"
                value={activateForm.fundedDate}
                onChange={e => setActivateForm(f => ({ ...f, fundedDate: e.target.value }))}
              />
            </div>
            <div>
              <Label htmlFor="firstPaymentDate" className="text-sm font-medium">First Payment Date</Label>
              <Input
                id="firstPaymentDate"
                type="date"
                className="mt-1"
                value={activateForm.firstPaymentDate}
                onChange={e => setActivateForm(f => ({ ...f, firstPaymentDate: e.target.value }))}
              />
              <p className="text-xs text-muted-foreground mt-1">The schedule will be generated from this date.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setActivateLoanOpen(false)}>Cancel</Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              disabled={activateLoan.isPending || !activateForm.fundedDate || !activateForm.firstPaymentDate}
              onClick={() => activateLoan.mutate({
                dealId,
                fundedDate: new Date(activateForm.fundedDate + "T00:00:00.000Z").toISOString(),
                firstPaymentDate: new Date(activateForm.firstPaymentDate + "T00:00:00.000Z").toISOString(),
              })}
            >
              {activateLoan.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Zap className="w-4 h-4 mr-2" />}
              Activate Loan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Top Summary Cards */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-muted-foreground font-medium">Loan Amount</p>
            <p className="text-xl font-bold text-primary">${parseFloat(String(deal.loanAmount ?? 0)).toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">{deal.currency ?? "USD"}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-muted-foreground font-medium">Rate / Term</p>
            <p className="text-xl font-bold text-foreground">{deal.interestRate ?? "—"}%</p>
            <p className="text-xs text-muted-foreground">{deal.termMonths ?? "—"} months · {deal.paymentType?.replace("_", " ") ?? "—"}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-muted-foreground font-medium">LTV</p>
            <p className={`text-xl font-bold ${parseFloat(String(deal.ltv ?? 0)) > 75 ? "text-destructive" : "text-green-600"}`}>
              {deal.ltv ? `${parseFloat(String(deal.ltv)).toFixed(1)}%` : "—"}
            </p>
            <p className="text-xs text-muted-foreground">
              {deal.propertyValue ? `Property: $${parseFloat(String(deal.propertyValue)).toLocaleString()}` : "No property value"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-muted-foreground font-medium">Conditions / Docs</p>
            <p className="text-xl font-bold text-foreground">{conditionsCleared}/{conditions.length}</p>
            <p className="text-xs text-muted-foreground">{docsApproved}/{documents.length} docs approved</p>
          </CardContent>
        </Card>
      </div>

      {/* Product Eligibility Violation Banner */}
      {(() => {
        const productViolationConditions = conditions.filter(c => c.title?.startsWith("[Product Rule]") && c.status === "outstanding");
        if (productViolationConditions.length === 0) return null;
        return (
          <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-700 p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">Product Eligibility Violations Detected</p>
                <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5 mb-2">The following per-product rule violations were found when this deal entered Underwriting. Each has been created as a PTD condition that must be resolved before proceeding.</p>
                <ul className="space-y-1.5">
                  {productViolationConditions.map(c => (
                    <li key={c.id} className="text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                        {c.title.replace("[Product Rule] ", "")}
                      </span>
                      <button
                        className="shrink-0 text-xs font-medium text-amber-700 dark:text-amber-400 border border-amber-400 rounded px-2 py-0.5 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors disabled:opacity-50"
                        disabled={updateCondition.isPending}
                        onClick={() => updateCondition.mutate({ id: c.id, dealId, status: "satisfied" })}
                      >
                        Mark Resolved
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        );
      })()}
      {/* Main Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="mb-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="conditions">
            Conditions
            {conditions.filter(c => c.status === "outstanding").length > 0 && (
              <span className="ml-1.5 bg-yellow-500 text-white text-xs rounded-full px-1.5 py-0.5">
                {conditions.filter(c => c.status === "outstanding").length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="documents">
            Documents
            {documents.filter(d => d.status === "pending").length > 0 && (
              <span className="ml-1.5 bg-blue-500 text-white text-xs rounded-full px-1.5 py-0.5">
                {documents.filter(d => d.status === "pending").length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="notes">Notes ({notes.length})</TabsTrigger>
          <TabsTrigger value="credit">Credit</TabsTrigger>
          <TabsTrigger value="decision">Decision</TabsTrigger>
          <TabsTrigger value="kyc">KYC</TabsTrigger>
          <TabsTrigger value="open-banking">Open Banking</TabsTrigger>
          <TabsTrigger value="syndication">Syndication</TabsTrigger>
          <TabsTrigger value="esign">E-Sign</TabsTrigger>
          <TabsTrigger value="ai-scores">AI Scores</TabsTrigger>
          <TabsTrigger value="structuring" className="flex items-center gap-1">
            <Zap className="w-3.5 h-3.5 text-amber-500" />
            Structuring
          </TabsTrigger>
          <TabsTrigger value="audit-trail" className="flex items-center gap-1">
            <History className="w-3.5 h-3.5 text-purple-500" />
            Audit Trail
          </TabsTrigger>
          <TabsTrigger value="gen-docs">Gen Docs ({(generatedDocsData ?? []).length})</TabsTrigger>
          <TabsTrigger value="copilot" className="flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-blue-500" />
            Copilot
          </TabsTrigger>
          <TabsTrigger value="fees" className="flex items-center gap-1">
            <DollarSign className="w-3.5 h-3.5" />
            Fees {(deal.otherFees ?? []).length > 0 ? `(${(deal.otherFees ?? []).length})` : ""}
          </TabsTrigger>
          {/* Sprint 129: Disclosures tab — uses trpc.disclosures.listDisclosures, listTemplates,
              generateDisclosure. Shows status, sentAt, acknowledgedAt, generatedHtml.
              DisclosuresTab component handles generate/Generate action and preview. */}
          <TabsTrigger value="disclosures" className="flex items-center gap-1">
            <FileText className="w-3.5 h-3.5 text-teal-500" />
            Disclosures
          </TabsTrigger>
          <TabsTrigger value="overrides" className="flex items-center gap-1">
            {(deal as any).eligibilityStatus === "ineligible" ? (
              <ShieldAlert className="w-3.5 h-3.5 text-red-500" />
            ) : (deal as any).eligibilityStatus === "eligible" ? (
              <ShieldCheck className="w-3.5 h-3.5 text-green-500" />
            ) : (
              <ShieldOff className="w-3.5 h-3.5 text-muted-foreground" />
            )}
            Eligibility
            {overridesData && overridesData.length > 0 && (
              <span className="ml-1 bg-amber-500 text-white text-xs rounded-full px-1.5 py-0.5">{overridesData.length}</span>
            )}
          </TabsTrigger>
          <TabsTrigger value="screening" className="flex items-center gap-1">
            <Brain className="w-3.5 h-3.5 text-violet-500" />
            AI Screening
          </TabsTrigger>
          <TabsTrigger value="tasks" className="flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            Tasks
          </TabsTrigger>
        </TabsList>
        {/* Overview Tab */}
        <TabsContent value="overview">
          {/* AI Investment Memo action bar */}
          <div className="flex items-center justify-between gap-3 mb-4">
            {/* Memo History */}
            {memoHistory && memoHistory.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-muted-foreground font-medium">Memo History:</span>
                {memoHistory.slice(0, 5).map((m, i) => (
                  <a
                    key={m.id}
                    href={m.memoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-border text-xs text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                  >
                    <Download className="h-3 w-3" />
                    v{memoHistory.length - i} &middot; {new Date(m.createdAt).toLocaleDateString()}
                  </a>
                ))}
              </div>
            )}
            <div className="flex items-center gap-2 ml-auto">
              {memoUrl && (
                <a href={memoUrl} target="_blank" rel="noopener noreferrer">
                  <Button variant="outline" size="sm" className="gap-2">
                    <Download className="w-4 h-4" /> Download Memo PDF
                  </Button>
                </a>
              )}
              <Button
                size="sm"
                className="gap-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white border-0"
                disabled={generateMemoMutation.isPending}
                onClick={() => deal && generateMemoMutation.mutate({ dealId: deal.id })}
              >
                {generateMemoMutation.isPending ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Generating Memo…</>
                ) : (
                  <><Brain className="w-4 h-4" /> Generate Investment Memo</>
                )}
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-6">
            {/* Borrower Info */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <User className="w-4 h-4 text-primary" /> Borrower
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div><span className="text-muted-foreground">Name:</span> <span className="font-medium">{deal.borrowerFirstName} {deal.borrowerLastName}</span></div>
                {deal.borrowerEmail && <div><span className="text-muted-foreground">Email:</span> <span>{deal.borrowerEmail}</span></div>}
                {deal.borrowerPhone && <div><span className="text-muted-foreground">Phone:</span> <span>{deal.borrowerPhone}</span></div>}
                {deal.borrowerCompany && <div><span className="text-muted-foreground">Company:</span> <span>{deal.borrowerCompany}</span></div>}
                {deal.coBorrowerName && <div><span className="text-muted-foreground">Co-Borrower:</span> <span>{deal.coBorrowerName}</span></div>}
                {deal.creditScore && <div><span className="text-muted-foreground">Credit Score:</span> <span className="font-medium">{deal.creditScore}</span></div>}
              </CardContent>
            </Card>

            {/* Property Info */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-primary" /> Property
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {deal.propertyAddress && <div><span className="text-muted-foreground">Address:</span> <span className="font-medium">{deal.propertyAddress}</span></div>}
                {(deal.propertyCity || deal.propertyState) && (
                  <div><span className="text-muted-foreground">Location:</span> <span>{deal.propertyCity}{deal.propertyState ? `, ${deal.propertyState}` : ""} {deal.propertyZip}</span></div>
                )}
                {deal.propertyType && <div><span className="text-muted-foreground">Type:</span> <span>{deal.propertyType}</span></div>}
                {deal.propertyValue && <div><span className="text-muted-foreground">Value:</span> <span className="font-medium">${parseFloat(String(deal.propertyValue)).toLocaleString()}</span></div>}
                {deal.constructionBudget && <div><span className="text-muted-foreground">Construction Budget:</span> <span>${parseFloat(String(deal.constructionBudget)).toLocaleString()}</span></div>}
                {deal.rehabBudget && <div><span className="text-muted-foreground">Rehab Budget:</span> <span>${parseFloat(String(deal.rehabBudget)).toLocaleString()}</span></div>}
              </CardContent>
            </Card>

            {/* Team Assignment */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Users className="w-4 h-4 text-primary" /> Team Assignment
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div>
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-muted-foreground">Loan Officer</Label>
                    {(deal as any).assignedLO !== (user as any)?.id && (
                      <button
                        onClick={() => assignMember.mutate({ id: dealId, assignedLO: (user as any)?.id ?? null })}
                        disabled={assignMember.isPending}
                        className="text-xs text-primary hover:underline disabled:opacity-50"
                      >
                        Assign to me
                      </button>
                    )}
                  </div>
                  <Select
                    value={(deal as any).assignedLO ? String((deal as any).assignedLO) : ""}
                    onValueChange={v => assignMember.mutate({ id: dealId, assignedLO: v === "unassigned" ? null : Number(v) })}
                  >
                    <SelectTrigger className="mt-1 h-8 text-sm">
                      <SelectValue placeholder="— Unassigned —" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unassigned">— Unassigned —</SelectItem>
                      {staffList.map(u => (
                        <SelectItem key={u.id} value={String(u.id)}>
                          {u.name || u.email}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-muted-foreground">Underwriter</Label>
                    {(deal as any).assignedUW !== (user as any)?.id && (
                      <button
                        onClick={() => assignMember.mutate({ id: dealId, assignedUW: (user as any)?.id ?? null })}
                        disabled={assignMember.isPending}
                        className="text-xs text-primary hover:underline disabled:opacity-50"
                      >
                        Assign to me
                      </button>
                    )}
                  </div>
                  <Select
                    value={(deal as any).assignedUW ? String((deal as any).assignedUW) : ""}
                    onValueChange={v => assignMember.mutate({ id: dealId, assignedUW: v === "unassigned" ? null : Number(v) })}
                  >
                    <SelectTrigger className="mt-1 h-8 text-sm">
                      <SelectValue placeholder="— Unassigned —" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unassigned">— Unassigned —</SelectItem>
                      {staffList.map(u => (
                        <SelectItem key={u.id} value={String(u.id)}>
                          {u.name || u.email}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                 </div>
                {/* Broker Assignment */}
                <div>
                  <Label className="text-xs text-muted-foreground">Broker</Label>
                  <Select
                    value={dealBrokerAssignment?.brokerId ? String(dealBrokerAssignment.brokerId) : ""}
                    onValueChange={v => {
                      if (v === "unassigned") {
                        removeBroker.mutate({ dealId });
                      } else {
                        assignBroker.mutate({ dealId, brokerId: Number(v), feeType: "PERCENT", feeValue: 1.0 });
                      }
                    }}
                  >
                    <SelectTrigger className="mt-1 h-8 text-sm">
                      <SelectValue placeholder="— No Broker —" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unassigned">— No Broker —</SelectItem>
                      {(brokerListData?.data ?? []).map((b: any) => (
                        <SelectItem key={b.id} value={String(b.id)}>
                          {b.firstName} {b.lastName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {dealBrokerAssignment && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Fee: {dealBrokerAssignment.feeType} {dealBrokerAssignment.feeValue}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
            {/* Loan Terms */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-primary" /> Loan Terms
                  </CardTitle>
                  {!editingTerms && (
                    <Button variant="ghost" size="sm" onClick={startEditTerms}>
                      <Edit2 className="w-3 h-3" />
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {editingTerms ? (
                  <div className="space-y-2">
                    <div>
                      <Label className="text-xs">Loan Amount</Label>
                      <Input value={termsEdit.loanAmount} onChange={e => setTermsEdit(t => ({...t, loanAmount: e.target.value}))} className="mt-1 h-8 text-sm" />
                    </div>
                    <div>
                      <Label className="text-xs">Interest Rate (%)</Label>
                      <Input value={termsEdit.interestRate} onChange={e => setTermsEdit(t => ({...t, interestRate: e.target.value}))} className="mt-1 h-8 text-sm" />
                    </div>
                    <div>
                      <Label className="text-xs">Term (months)</Label>
                      <Input value={termsEdit.termMonths} onChange={e => setTermsEdit(t => ({...t, termMonths: e.target.value}))} className="mt-1 h-8 text-sm" />
                    </div>
                    <div>
                      <Label className="text-xs">Origination Fee (%)</Label>
                      <Input value={termsEdit.originationFeePercent} onChange={e => setTermsEdit(t => ({...t, originationFeePercent: e.target.value}))} className="mt-1 h-8 text-sm" />
                    </div>
                    <div className="flex gap-2 pt-1">
                      <Button
                        size="sm"
                        className="h-7 text-xs"
                        onClick={() => updateTerms.mutate({ id: dealId, data: { loanAmount: termsEdit.loanAmount, interestRate: termsEdit.interestRate, termMonths: termsEdit.termMonths ? parseInt(termsEdit.termMonths) : undefined, originationFeePercent: termsEdit.originationFeePercent } })}
                        disabled={updateTerms.isPending}
                      >
                        {updateTerms.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3 mr-1" />} Save
                      </Button>
                      <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setEditingTerms(false)}>Cancel</Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div><span className="text-muted-foreground">Product:</span> <span className="font-medium capitalize">{deal.productType}</span></div>
                    <div><span className="text-muted-foreground">Amount:</span> <span className="font-medium text-primary">${parseFloat(String(deal.loanAmount ?? 0)).toLocaleString()}</span></div>
                    <div><span className="text-muted-foreground">Rate:</span> <span>{deal.interestRate}%</span></div>
                    <div><span className="text-muted-foreground">Term:</span> <span>{deal.termMonths} months</span></div>
                    <div><span className="text-muted-foreground">Payment:</span> <span className="capitalize">{deal.paymentType?.replace("_", " ")}</span></div>
                    {deal.originationFeePercent && <div><span className="text-muted-foreground">Orig. Fee:</span> <span>{deal.originationFeePercent}%</span></div>}
                    {deal.targetCloseDate && <div><span className="text-muted-foreground">Target Close:</span> <span>{new Date(deal.targetCloseDate).toLocaleDateString()}</span></div>}
                  </>
                )}
              </CardContent>
            </Card>
           </div>

          {/* AI Score Summary — UX-3 */}
          {(deal.aiRiskScore != null || deal.aiApprovalProbability != null || latestEvaluation) && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
              {deal.aiRiskScore != null && (
                <div className="flex items-center gap-3 bg-muted/40 rounded-lg px-4 py-3 border">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold ${
                    deal.aiRiskScore >= 75 ? 'bg-red-100 text-red-700' :
                    deal.aiRiskScore >= 50 ? 'bg-amber-100 text-amber-700' :
                    'bg-emerald-100 text-emerald-700'
                  }`}>{deal.aiRiskScore}</div>
                  <div>
                    <p className="text-xs text-muted-foreground">AI Risk Score</p>
                    <p className="text-sm font-semibold capitalize">{deal.aiRiskRating ?? 'Unknown'}</p>
                    {deal.aiScoredAt && <p className="text-xs text-muted-foreground">{new Date(deal.aiScoredAt).toLocaleDateString()}</p>}
                  </div>
                </div>
              )}
              {deal.aiApprovalProbability != null && (
                <div className="flex items-center gap-3 bg-muted/40 rounded-lg px-4 py-3 border">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold ${
                    deal.aiApprovalProbability >= 70 ? 'bg-emerald-100 text-emerald-700' :
                    deal.aiApprovalProbability >= 40 ? 'bg-amber-100 text-amber-700' :
                    'bg-red-100 text-red-700'
                  }`}>{deal.aiApprovalProbability}%</div>
                  <div>
                    <p className="text-xs text-muted-foreground">Approval Probability</p>
                    <p className="text-sm font-semibold">{deal.aiApprovalProbability >= 70 ? 'Likely Approved' : deal.aiApprovalProbability >= 40 ? 'Conditional' : 'At Risk'}</p>
                  </div>
                </div>
              )}
              {latestEvaluation && (
                <div className="flex items-center gap-3 bg-muted/40 rounded-lg px-4 py-3 border">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold ${
                    latestEvaluation.outcome === 'approve' ? 'bg-emerald-100 text-emerald-700' :
                    latestEvaluation.outcome === 'conditional' ? 'bg-amber-100 text-amber-700' :
                    'bg-red-100 text-red-700'
                  }`}>{Math.round(parseFloat(String(latestEvaluation.scorePercent ?? '0')))}%</div>
                  <div>
                    <p className="text-xs text-muted-foreground">Policy Score</p>
                    <p className="text-sm font-semibold capitalize">{latestEvaluation.outcome}</p>
                    {latestEvaluation.createdAt && <p className="text-xs text-muted-foreground">{new Date(latestEvaluation.createdAt).toLocaleDateString()}</p>}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Construction Draw Summary — only for funded construction deals */}
          {existingLoanData?.loan &&
            ["construction", "rehab", "fix_and_flip", "bridge_construction"].includes(deal.productType ?? "") && (
              <DrawSummaryCard loanId={existingLoanData.loan.id} />
            )}
        </TabsContent>
        {/* Conditions Tab */}
        <TabsContent value="conditions">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="font-medium">{conditions.length} Conditions</p>
              <p className="text-sm text-muted-foreground">{conditionsCleared} satisfied or waived</p>
            </div>
            <Button size="sm" onClick={() => setShowAddCondition(true)}>
              <Plus className="w-4 h-4 mr-1" /> Add Condition
            </Button>
          </div>

          {showAddCondition && (
            <Card className="mb-4 border-primary/30">
              <CardContent className="pt-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs">Condition Title *</Label>
                    <Input
                      value={newCondition.title}
                      onChange={e => setNewCondition(c => ({...c, title: e.target.value}))}
                      placeholder="e.g. Appraisal Report"
                      className="mt-1 h-8 text-sm"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Type</Label>
                    <Select value={newCondition.conditionType} onValueChange={v => setNewCondition(c => ({...c, conditionType: v as any}))}>
                      <SelectTrigger className="mt-1 h-8 text-sm"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ptd">Prior to Docs</SelectItem>
                        <SelectItem value="ptc">Prior to Close</SelectItem>
                        <SelectItem value="ptp">Prior to Purchase</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label className="text-xs">Description</Label>
                  <Input
                    value={newCondition.description}
                    onChange={e => setNewCondition(c => ({...c, description: e.target.value}))}
                    placeholder="Additional details..."
                    className="mt-1 h-8 text-sm"
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => addCondition.mutate({ dealId, ...newCondition })}
                    disabled={!newCondition.title || addCondition.isPending}
                  >
                    {addCondition.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : null} Add
                  </Button>
                  <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setShowAddCondition(false)}>Cancel</Button>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="space-y-2">
            {conditions.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground border rounded-lg bg-muted/20">
                <CheckSquare className="w-8 h-8 mx-auto mb-2" />
                <p className="text-sm">No conditions yet</p>
              </div>
            ) : conditions.map(cond => (
              <div key={cond.id} className="flex items-center justify-between border rounded-lg p-3 bg-card">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => updateCondition.mutate({ id: cond.id, dealId, status: cond.status === "satisfied" ? "outstanding" : "satisfied" })}
                    className={`w-6 h-6 rounded border-2 flex items-center justify-center transition-colors ${cond.status === "satisfied" ? "bg-green-500 border-green-500 text-white" : "border-muted-foreground/30"}`}
                  >
                    {cond.status === "satisfied" && <Check className="w-3 h-3" />}
                  </button>
                  <div>
                    <p className={`text-sm font-medium ${cond.status === "satisfied" || cond.status === "waived" ? "line-through text-muted-foreground" : ""}`}>{cond.title}</p>
                    {cond.description && <p className="text-xs text-muted-foreground">{cond.description}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground uppercase">{cond.conditionType}</span>
                  <Select value={cond.status} onValueChange={v => updateCondition.mutate({ id: cond.id, dealId, status: v as any })}>
                    <SelectTrigger className={`h-7 w-32 text-xs border-0 ${CONDITION_STATUS_COLORS[cond.status] ?? ""}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="outstanding">Outstanding</SelectItem>
                      <SelectItem value="received">Received</SelectItem>
                      <SelectItem value="satisfied">Satisfied</SelectItem>
                      <SelectItem value="waived">Waived</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            ))}
          </div>
        </TabsContent>

        {/* Documents Tab */}
        <TabsContent value="documents">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="font-medium">{documents.length} Documents</p>
              <p className="text-sm text-muted-foreground">{docsApproved} approved or waived</p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setShowGenerateDoc(true)}>
                <Zap className="w-4 h-4 mr-1" /> Generate
              </Button>
              <Button size="sm" onClick={() => setShowAddDoc(true)}>
                <Plus className="w-4 h-4 mr-1" /> Add Document
              </Button>
            </div>
          </div>

          {showAddDoc && (
            <Card className="mb-4 border-primary/30">
              <CardContent className="pt-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs">Document Name *</Label>
                    <Input
                      value={newDoc.name}
                      onChange={e => setNewDoc(d => ({...d, name: e.target.value}))}
                      placeholder="e.g. Purchase Agreement"
                      className="mt-1 h-8 text-sm"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Type</Label>
                    <Select value={newDoc.documentType} onValueChange={v => setNewDoc(d => ({...d, documentType: v}))}>
                      <SelectTrigger className="mt-1 h-8 text-sm"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="borrower_document">Borrower Document</SelectItem>
                        <SelectItem value="property_document">Property Document</SelectItem>
                        <SelectItem value="title_document">Title Document</SelectItem>
                        <SelectItem value="insurance_document">Insurance Document</SelectItem>
                        <SelectItem value="legal_document">Legal Document</SelectItem>
                        <SelectItem value="financial_document">Financial Document</SelectItem>
                        <SelectItem value="compliance_document">Compliance Document</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => addDocument.mutate({ dealId, ...newDoc })}
                    disabled={!newDoc.name || addDocument.isPending}
                  >
                    {addDocument.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : null} Add
                  </Button>
                  <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setShowAddDoc(false)}>Cancel</Button>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="space-y-2">
            {documents.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground border rounded-lg bg-muted/20">
                <FileText className="w-8 h-8 mx-auto mb-2" />
                <p className="text-sm">No documents yet</p>
              </div>
            ) : documents.map(doc => (
              <div key={doc.id} className="flex items-center justify-between border rounded-lg p-3 bg-card gap-2">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <FileText className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{doc.name}</p>
                    <p className="text-xs text-muted-foreground capitalize">
                      {doc.documentType?.replace(/_/g, " ")}
                      {doc.fileName && <span className="ml-1 text-emerald-600">· {doc.fileName}</span>}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  {doc.fileUrl ? (
                    <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer">
                      <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-blue-600">
                        <Link2 className="w-3 h-3 mr-1" /> View
                      </Button>
                    </a>
                  ) : null}
                  <label className="cursor-pointer">
                    <input
                      type="file"
                      className="hidden"
                      accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.gif,.zip"
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileUpload(doc.id, f); e.target.value = ""; }}
                    />
                    <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" asChild>
                      <span>
                        {uploadDocument.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3 mr-1" />}
                        {doc.fileUrl ? "Replace" : "Upload"}
                      </span>
                    </Button>
                  </label>
                  <Select value={doc.status} onValueChange={v => updateDocument.mutate({ id: doc.id, dealId, status: v as any })}>
                    <SelectTrigger className={`h-7 w-28 text-xs border-0 ${DOC_STATUS_COLORS[doc.status] ?? ""}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="received">Received</SelectItem>
                      <SelectItem value="reviewed">Reviewed</SelectItem>
                      <SelectItem value="approved">Approved</SelectItem>
                      <SelectItem value="rejected">Rejected</SelectItem>
                      <SelectItem value="waived">Waived</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            ))}
          </div>
        </TabsContent>

        {/* Timeline Tab */}
        <TabsContent value="timeline">
          <div className="space-y-3">
            {timeline.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground border rounded-lg bg-muted/20">
                <Clock className="w-8 h-8 mx-auto mb-2" />
                <p className="text-sm">No timeline events yet</p>
              </div>
            ) : timeline.map((event, idx) => (
              <div key={event.id} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4 text-primary" />
                  </div>
                  {idx < timeline.length - 1 && <div className="w-0.5 flex-1 bg-border mt-1" />}
                </div>
                <div className="pb-4 flex-1">
                  <p className="text-sm font-medium">{event.title}</p>
                  <p className="text-sm text-muted-foreground">{event.description}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {new Date(event.createdAt).toLocaleString()}
                    {event.userName && ` · ${event.userName}`}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </TabsContent>

        {/* Notes Tab */}
        <TabsContent value="notes">
          <div className="mb-4">
            <Textarea
              placeholder="Add a note..."
              value={noteContent}
              onChange={e => setNoteContent(e.target.value)}
              rows={3}
              className="resize-none"
            />
            <Button
              size="sm"
              className="mt-2"
              disabled={!noteContent.trim() || addNote.isPending}
              onClick={() => addNote.mutate({ dealId, content: noteContent })}
            >
              {addNote.isPending ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : null}
              Add Note
            </Button>
          </div>
          <div className="space-y-3">
            {notes.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground border rounded-lg bg-muted/20">
                <MessageSquare className="w-8 h-8 mx-auto mb-2" />
                <p className="text-sm">No notes yet</p>
              </div>
            ) : notes.map(note => (
              <Card key={note.id}>
                <CardContent className="pt-3 pb-3">
                  <p className="text-sm">{note.content}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {new Date(note.createdAt).toLocaleString()}
                    {note.userName && ` · ${note.userName}`}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="credit">
          <CreditBureauTab dealId={deal.id}
            borrowerName={`${deal.borrowerFirstName ?? ""} ${deal.borrowerLastName ?? ""}`.trim()}
            borrowerAddress={[deal.propertyAddress, deal.propertyCity, deal.propertyState].filter(Boolean).join(", ")}
          />
        </TabsContent>

        {/* Decision Tab */}
        <TabsContent value="decision">
          <DecisionPanel dealId={deal.id} />
        </TabsContent>
        {/* Eligibility & Overrides Tab */}
        <TabsContent value="kyc">
          <KycTab
            dealId={deal.id}
            borrowerName={`${deal.borrowerFirstName ?? ""} ${deal.borrowerLastName ?? ""}`.trim() || undefined}
            borrowerEmail={deal.borrowerEmail ?? undefined}
          />
        </TabsContent>
        <TabsContent value="open-banking">
          <OpenBankingTab
            dealId={deal.id}
            borrowerName={`${deal.borrowerFirstName ?? ""} ${deal.borrowerLastName ?? ""}`.trim() || undefined}
            borrowerEmail={deal.borrowerEmail ?? undefined}
          />
        </TabsContent>
        <TabsContent value="syndication">
          <SyndicationTab
            dealId={deal.id}
            loanAmount={Math.round(parseFloat(String(deal.loanAmount ?? 0)) * 100)}
            borrowerName={`${deal.borrowerFirstName ?? ""} ${deal.borrowerLastName ?? ""}`.trim() || undefined}
          />
        </TabsContent>
        <TabsContent value="esign">
          <ESignTab
            dealId={deal.id}
            borrowerName={`${deal.borrowerFirstName ?? ""} ${deal.borrowerLastName ?? ""}`.trim() || undefined}
            borrowerEmail={deal.borrowerEmail ?? undefined}
            coBorrowerName={(deal as any).coBorrowerName ?? undefined}
          />
        </TabsContent>

        {/* AI Scores Tab */}
        <TabsContent value="ai-scores">
          <AIScoresTab dealId={deal.id} borrowerId={(deal as any).borrowerId} />
        </TabsContent>

        {/* Deal Structuring Tab */}
        <TabsContent value="structuring">
          <DealStructuringPanel dealId={deal.id} />
        </TabsContent>

        {/* Audit Trail Tab */}
        <TabsContent value="audit-trail">
          <AuditTrailViewer dealId={deal.id} />
        </TabsContent>

        {/* Generated Docs Tab */}
        <TabsContent value="gen-docs">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <FolderOpen className="h-4 w-4 text-violet-600" /> Generated Documents
                </CardTitle>
                <Button size="sm" variant="outline" onClick={() => setShowGenerateDoc(true)}>
                  <Plus className="h-4 w-4 mr-1" /> Generate New
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {(generatedDocsData ?? []).length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <FolderOpen className="h-10 w-10 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">No documents generated yet.</p>
                  <p className="text-xs mt-1">Use the Generate Document button to create one from a template.</p>
                </div>
              ) : (
                <>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Document Name</TableHead>
                        <TableHead>Template</TableHead>
                        <TableHead>Generated</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(generatedDocsData ?? []).map((doc: any) => (
                        <TableRow key={doc.id}>
                          <TableCell className="font-medium">{doc.name}</TableCell>
                          <TableCell className="text-muted-foreground text-sm">{(doc as any).templateName ?? "—"}</TableCell>
                          <TableCell className="text-muted-foreground text-sm">
                            {new Date(doc.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex gap-2 justify-end">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setGenDocPreviewId(genDocPreviewId === doc.id ? null : doc.id)}
                              >
                                <Eye className="h-3.5 w-3.5 mr-1" />
                                {genDocPreviewId === doc.id ? "Hide" : "Preview"}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={genDocPdfLoading === doc.id}
                                onClick={() => {
                                  setGenDocPdfLoading(doc.id);
                                  generatePdfMutation.mutate({ generatedDocId: doc.id });
                                }}
                              >
                                <Download className="h-3.5 w-3.5 mr-1" />
                                {genDocPdfLoading === doc.id ? "Generating..." : "PDF"}
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {genDocPreviewId !== null && (() => {
                    const doc = (generatedDocsData ?? []).find((d: any) => d.id === genDocPreviewId);
                    if (!doc?.renderedHtml) return null;
                    return (
                      <div className="mt-4 border rounded-lg overflow-hidden">
                        <div className="bg-muted px-4 py-2 text-xs font-medium text-muted-foreground flex items-center justify-between">
                          <span>Preview: {doc.name}</span>
                          <Button size="sm" variant="ghost" className="h-6 text-xs" onClick={() => setGenDocPreviewId(null)}>Close</Button>
                        </div>
                        <div
                          className="p-4 prose prose-sm max-w-none bg-white text-black max-h-96 overflow-y-auto"
                          dangerouslySetInnerHTML={{ __html: doc.renderedHtml }}
                        />
                      </div>
                    );
                  })()}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Copilot Tab */}
        <TabsContent value="copilot">
          <div ref={copilotRef}>
          <DealCopilot dealId={dealId} showTabs={true} />
          </div>
        </TabsContent>

        {/* ── Disclosures Tab (Sprint 129) ── */}
        <TabsContent value="disclosures">
          <DisclosuresTab dealId={dealId} />
        </TabsContent>

        <TabsContent value="overrides">
          <div className="space-y-4">
            {/* Eligibility Status Card */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2">
                    {(deal as any).eligibilityStatus === "eligible" ? (
                      <ShieldCheck className="w-5 h-5 text-green-500" />
                    ) : (deal as any).eligibilityStatus === "ineligible" ? (
                      <ShieldAlert className="w-5 h-5 text-red-500" />
                    ) : (
                      <ShieldOff className="w-5 h-5 text-muted-foreground" />
                    )}
                    Eligibility Status
                  </CardTitle>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => recheckEligibility.mutate({ dealId })}
                    disabled={recheckEligibility.isPending}
                  >
                    {recheckEligibility.isPending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                    )}
                    Re-check Eligibility
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {!(deal as any).eligibilityStatus ? (
                  <div className="text-center py-6 text-muted-foreground">
                    <ShieldOff className="w-10 h-10 mx-auto mb-2 opacity-40" />
                    <p className="text-sm">No eligibility check has been run yet.</p>
                    <p className="text-xs mt-1">Move this deal to Underwriting or click Re-check to evaluate against your tenant rules.</p>
                  </div>
                ) : (deal as any).eligibilityStatus === "eligible" ? (
                  <div className="flex items-center gap-3 p-3 bg-green-50 rounded-lg border border-green-200">
                    <ShieldCheck className="w-8 h-8 text-green-500 shrink-0" />
                    <div>
                      <p className="font-semibold text-green-700">Deal is Eligible</p>
                      <p className="text-xs text-green-600 mt-0.5">
                        Passed all underwriting guardrails
                        {(deal as any).eligibilityCheckedAt && ` · Checked ${new Date((deal as any).eligibilityCheckedAt).toLocaleString()}`}
                      </p>
                    </div>
                  </div>
                ) : (deal as any).eligibilityStatus === "override" ? (
                  <div className="flex items-center gap-3 p-3 bg-amber-50 rounded-lg border border-amber-200">
                    <ShieldAlert className="w-8 h-8 text-amber-500 shrink-0" />
                    <div>
                      <p className="font-semibold text-amber-700">Ineligible — Override Applied</p>
                      <p className="text-xs text-amber-600 mt-0.5">An admin has overridden the eligibility flag. See override history below.</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center gap-3 p-3 bg-red-50 rounded-lg border border-red-200">
                      <ShieldAlert className="w-8 h-8 text-red-500 shrink-0" />
                      <div>
                        <p className="font-semibold text-red-700">Deal is Ineligible</p>
                        <p className="text-xs text-red-600 mt-0.5">
                          {((deal as any).eligibilityFailures as any[])?.length ?? 0} rule{((deal as any).eligibilityFailures as any[])?.length !== 1 ? "s" : ""} breached
                          {(deal as any).eligibilityCheckedAt && ` · Checked ${new Date((deal as any).eligibilityCheckedAt).toLocaleString()}`}
                        </p>
                      </div>
                    </div>
                    {((deal as any).eligibilityFailures as any[] | null)?.map((f: any, i: number) => (
                      <div key={i} className="flex items-start gap-2 p-2 bg-red-50/50 rounded border border-red-100 text-sm">
                        <AlertCircle className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
                        <div>
                          <span className="font-medium text-red-700">{f.field}:</span>{" "}
                          <span className="text-red-600">{f.rule}</span>
                          <span className="text-red-400 ml-2 text-xs">(value: {f.value}, limit: {f.limit})</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Override History */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Override History</CardTitle>
              </CardHeader>
              <CardContent>
                {!overridesData || overridesData.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No overrides recorded for this deal.</p>
                ) : (
                  <div className="space-y-3">
                    {overridesData.map((ov: any) => (
                      <div key={ov.id} className="border rounded-lg p-3 bg-amber-50/40">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-semibold text-amber-700">{ov.overriddenByName ?? ov.overriddenByEmail ?? "Admin"}</span>
                          <span className="text-xs text-muted-foreground">{new Date(ov.createdAt).toLocaleString()}</span>
                        </div>
                        <p className="text-sm text-foreground">{ov.justification}</p>
                        {ov.previousStatus && (
                          <p className="text-xs text-muted-foreground mt-1">Previous status: <span className="capitalize">{ov.previousStatus}</span></p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
        {/* ── FEES TAB ──────────────────────────────────────────────────────── */}
        <TabsContent value="fees" className="mt-6">
          <div className="space-y-4">
            {(deal.otherFees ?? []).length > 0 && (
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  {(() => {
                    const statuses: Array<{ feeName: string; status: string; collectedAt?: string }> = (deal as any).dealFeeStatuses ?? [];
                    const pending = (deal.otherFees ?? []).filter(f => (statuses.find(s => s.feeName === f.name)?.status ?? "pending") === "pending").length;
                    return pending > 0 ? `${pending} fee${pending !== 1 ? "s" : ""} pending collection` : "All fees collected or waived";
                  })()}
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-emerald-700 border-emerald-300 hover:bg-emerald-50 dark:text-emerald-400 dark:border-emerald-700 dark:hover:bg-emerald-950"
                    onClick={() => markAllFeesCollected.mutate({ dealId })}
                    disabled={markAllFeesCollected.isPending || (deal.otherFees ?? []).every(f => {
                      const statuses: Array<{ feeName: string; status: string }> = (deal as any).dealFeeStatuses ?? [];
                      const s = statuses.find(st => st.feeName === f.name)?.status ?? "pending";
                      return s !== "pending";
                    })}
                  >
                    {markAllFeesCollected.isPending ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Check className="w-3 h-3 mr-1" />}
                    Mark All Collected
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => sendFeeReceipt.mutate({ dealId })}
                    disabled={sendFeeReceipt.isPending || (() => {
                      const statuses: Array<{ feeName: string; status: string }> = (deal as any).dealFeeStatuses ?? [];
                      return !(deal.otherFees ?? []).some(f => statuses.find(s => s.feeName === f.name)?.status === "collected");
                    })()}
                  >
                    {sendFeeReceipt.isPending ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Mail className="w-3 h-3 mr-1" />}
                    Email Receipt
                  </Button>
                </div>
              </div>
            )}
            {(deal.otherFees ?? []).length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center border border-dashed rounded-lg">
                <DollarSign className="w-8 h-8 text-muted-foreground mb-2" />
                <p className="text-sm font-medium text-muted-foreground">No fees seeded for this deal</p>
                <p className="text-xs text-muted-foreground mt-1">Fee defaults are seeded automatically when a deal is created with a product that has fee defaults configured.</p>
              </div>
            ) : (
              <div className="rounded-lg border overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 border-b">
                    <tr>
                      <th className="text-left px-4 py-2.5 font-medium text-xs uppercase tracking-wide text-muted-foreground">Fee Name</th>
                      <th className="text-right px-4 py-2.5 font-medium text-xs uppercase tracking-wide text-muted-foreground">Amount</th>
                      <th className="text-center px-4 py-2.5 font-medium text-xs uppercase tracking-wide text-muted-foreground">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {(deal.otherFees ?? []).map((fee, idx) => {
                      const statuses: Array<{ feeName: string; status: string; collectedAt?: string }> = (deal as any).dealFeeStatuses ?? [];
                      const feeEntry = statuses.find(s => s.feeName === fee.name);
                      const feeStatus = feeEntry?.status ?? "pending";
                      const collectedAt = feeEntry?.collectedAt;
                      const statusColors: Record<string, string> = {
                        pending: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
                        collected: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300",
                        waived: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400",
                      };
                      return (
                        <tr key={idx} className="hover:bg-muted/30 transition-colors">
                          <td className="px-4 py-3">
                            <p className="font-medium">{fee.name}</p>
                            {fee.isPercent && <p className="text-xs text-muted-foreground">Percent-based</p>}
                            {feeStatus === "collected" && collectedAt && (
                              <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-0.5">
                                Collected {new Date(collectedAt).toLocaleDateString()}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono">
                            ${Number(fee.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ${statusColors[feeStatus] ?? statusColors.pending}`}>
                                {feeStatus}
                              </span>
                              <select
                                className="text-xs border rounded px-1 py-0.5 bg-background ml-1"
                                value={feeStatus}
                                onChange={e => updateDealFeeStatus.mutate({ dealId, feeName: fee.name, status: e.target.value as "pending" | "collected" | "waived" })}
                              >
                                <option value="pending">Pending</option>
                                <option value="collected">Collected</option>
                                <option value="waived">Waived</option>
                              </select>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="bg-muted/30 border-t">
                    <tr>
                      <td className="px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Total</td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold">
                        ${(deal.otherFees ?? []).reduce((sum, f) => sum + Number(f.amount), 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="px-4 py-2.5 text-center text-xs text-muted-foreground">
                        {(() => {
                          const statuses: Array<{ feeName: string; status: string }> = (deal as any).dealFeeStatuses ?? [];
                          const collected = (deal.otherFees ?? []).filter(f => statuses.find(s => s.feeName === f.name)?.status === "collected").length;
                          const total = (deal.otherFees ?? []).length;
                          return `${collected}/${total} collected`;
                        })()}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}

            {/* ── Fee Reminder Opt-Out Toggle ───────────────────────────── */}
            <div className="mt-4 flex items-center justify-between rounded-lg border px-4 py-3 bg-muted/20">
              <div className="flex items-center gap-2">
                <BellOff className="w-4 h-4 text-amber-600" />
                <div>
                  <p className="text-sm font-medium">Suppress Automated Fee Reminders</p>
                  <p className="text-xs text-muted-foreground">When enabled, this deal will be excluded from all automated fee reminder emails.</p>
                </div>
              </div>
              <Switch
                checked={!!(deal as any).feeReminderOptOut}
                onCheckedChange={(checked) => setFeeReminderOptOut.mutate({ dealId, optOut: checked })}
                disabled={setFeeReminderOptOut.isPending}
              />
            </div>

            {/* ── Receipt History ──────────────────────────────────────────── */}
            <div className="mt-6">
              <div className="flex items-center gap-2 mb-3">
                <History className="w-4 h-4 text-muted-foreground" />
                <h4 className="text-sm font-semibold">Receipt History</h4>
                <span className="text-xs text-muted-foreground">({feeReceiptLogPage.data?.length ?? 0} entries on this page)</span>
              </div>
              {feeReceiptLogPage.isLoading ? (
                <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" /> Loading receipt history…</div>
              ) : !feeReceiptLogPage.data?.length && feeReceiptLogOffset === 0 ? (
                <div className="flex flex-col items-center justify-center py-6 text-center border border-dashed rounded-lg">
                  <History className="w-6 h-6 text-muted-foreground mb-1" />
                  <p className="text-xs text-muted-foreground">No receipts sent yet for this deal</p>
                </div>
              ) : (
                <div className="rounded-lg border overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50 border-b">
                      <tr>
                        <th className="text-left px-3 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Date</th>
                        <th className="text-left px-3 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Recipient</th>
                        <th className="text-left px-3 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Trigger</th>
                        <th className="text-center px-3 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Status</th>
                        <th className="text-right px-3 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {(feeReceiptLogPage.data ?? []).map((entry) => (
                        <tr key={entry.id} className="hover:bg-muted/30 transition-colors">
                          <td className="px-3 py-2 text-xs text-muted-foreground whitespace-nowrap">
                            {new Date(entry.sentAt).toLocaleString()}
                          </td>
                          <td className="px-3 py-2">
                            <p className="text-xs font-medium">{entry.recipientName ?? "—"}</p>
                            <p className="text-xs text-muted-foreground">{entry.recipientEmail}</p>
                          </td>
                          <td className="px-3 py-2">
                            <span className="text-xs capitalize text-muted-foreground">{entry.triggeredBy ?? "manual"}</span>
                            {entry.actorName && <p className="text-xs text-muted-foreground">{entry.actorName}</p>}
                          </td>
                          <td className="px-3 py-2 text-center">
                            {entry.sent ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300">
                                <Check className="w-3 h-3" /> Sent
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300">
                                <AlertCircle className="w-3 h-3" /> Failed
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right">
                            {!entry.sent && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 text-xs px-2"
                                onClick={() => retryFeeReceipt.mutate({ logId: entry.id })}
                                disabled={retryFeeReceipt.isPending}
                              >
                                {retryFeeReceipt.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <RotateCcw className="w-3 h-3" />}
                                <span className="ml-1">Retry</span>
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {/* Pagination controls */}
                  <div className="flex items-center justify-between px-3 py-2 border-t bg-muted/20">
                    <Button
                      variant="ghost" size="sm"
                      className="text-xs h-7"
                      onClick={() => setFeeReceiptLogOffset(Math.max(0, feeReceiptLogOffset - 10))}
                      disabled={feeReceiptLogOffset === 0 || feeReceiptLogPage.isFetching}
                    >
                      ← Previous
                    </Button>
                    <span className="text-xs text-muted-foreground">
                      Page {Math.floor(feeReceiptLogOffset / 10) + 1}
                    </span>
                    <Button
                      variant="ghost" size="sm"
                      className="text-xs h-7"
                      onClick={() => setFeeReceiptLogOffset(feeReceiptLogOffset + 10)}
                      disabled={(feeReceiptLogPage.data?.length ?? 0) < 10 || feeReceiptLogPage.isFetching}
                    >
                      Next →
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
         </TabsContent>
        {/* AI Deal Screening Tab */}
        <TabsContent value="screening" className="mt-4">
          <DealScreeningTab dealId={dealId} documents={documents} />
        </TabsContent>
        {/* Deal Tasks Tab */}
        <TabsContent value="tasks" className="mt-4">
          <DealTasksTab dealId={dealId} />
        </TabsContent>
      </Tabs>
      {/* Generate Document Dialog */}
      <GenerateDocDialog
        open={showGenerateDoc}
        onClose={() => setShowGenerateDoc(false)}
        dealId={dealId}
        loanNumber={deal.loanNumber ?? undefined}
        onGenerated={() => utils.deals.get.invalidate({ id: dealId })}
      />

      {/* Floating Copilot */}
      <FloatingCopilot dealId={dealId} />
    </div>
  );
}
