import React, { useState } from "react";
import { useRoute, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  ArrowLeft, UserCheck, Building2, Phone, Mail,
  FileText, DollarSign, Pencil, AlertTriangle, ClipboardList, ChevronDown, ShieldOff,
  Activity, LogIn, LogOut, Send, RefreshCw, UserPlus, Settings, ShieldX, Link2, Mail as MailIcon, MailX,
} from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { MetricsWidget } from "@/components/MetricsWidget";

function fmt(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

const STATUS_COLORS: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-700",
  inactive: "bg-gray-100 text-gray-600",
  suspended: "bg-red-100 text-red-700",
  pending: "bg-amber-100 text-amber-700",
  approved: "bg-blue-100 text-blue-700",
  paid: "bg-emerald-100 text-emerald-700",
  void: "bg-gray-100 text-gray-500",
};

const SUB_STATUS_COLORS: Record<string, string> = {
  draft: "bg-gray-100 text-gray-600",
  submitted: "bg-blue-100 text-blue-700",
  under_review: "bg-amber-100 text-amber-700",
  approved: "bg-emerald-100 text-emerald-700",
  declined: "bg-red-100 text-red-700",
  converted: "bg-violet-100 text-violet-700",
};

export default function BrokerDetail() {
  const helpTemplate = useHelpTemplate('brokers');
  const [, navigate] = useLocation();
  const [, params] = useRoute("/brokers/:id");
  const id = Number(params?.id);
  const [editOpen, setEditOpen] = useState(false);
  const [reviewSubmission, setReviewSubmission] = useState<any>(null);
  const [reviewStatus, setReviewStatus] = useState("under_review");
  const [reviewNotes, setReviewNotes] = useState("");
  const [submissionsPage, setSubmissionsPage] = useState(1);
  const [revokeConfirmOpen, setRevokeConfirmOpen] = useState(false);
  const [activityPage, setActivityPage] = useState(1);
  const [activityEventFilter, setActivityEventFilter] = useState<string | undefined>(undefined);
  const [disputeResolveDialog, setDisputeResolveDialog] = useState<{ open: boolean; dispute: any | null; action: 'under_review' | 'resolved' | 'rejected' }>({ open: false, dispute: null, action: 'resolved' });
  const [disputeAdminNotes, setDisputeAdminNotes] = useState("");
  const [emailToggleOpen, setEmailToggleOpen] = useState(false);
  const utils = trpc.useUtils();

  const setEmailOptOut = trpc.broker.setBrokerEmailOptOut.useMutation({
    onSuccess: () => {
      toast.success("Email notification preference updated");
      utils.broker.getBroker.invalidate({ id });
      setEmailToggleOpen(false);
    },
    onError: (e) => toast.error(e.message),
  });

  const { data: broker, isLoading } = trpc.broker.getBroker.useQuery({ id }, { enabled: !!id });
  const { data: dealsData } = trpc.broker.getBrokerDeals.useQuery({ brokerId: id }, { enabled: !!id });
  const { data: sessionData } = trpc.brokerPortal.getActiveSessionCount.useQuery({ brokerId: id }, { enabled: !!id });
  const revokeAccess = trpc.brokerPortal.revokePortalAccess.useMutation({
    onSuccess: (res) => {
      toast.success(`Portal access revoked — ${res.sessionsRevoked} session${res.sessionsRevoked !== 1 ? 's' : ''} invalidated. Broker notified by email.`);
      utils.brokerPortal.getActiveSessionCount.invalidate({ brokerId: id });
      setRevokeConfirmOpen(false);
    },
    onError: (e) => toast.error(e.message),
  });
  const { data: commissionsData } = trpc.broker.getBrokerCommissions.useQuery({ brokerId: id }, { enabled: !!id });
  const { data: brokeragesData } = trpc.broker.listBrokerages.useQuery({ page: 1, limit: 100 });
  const { data: activityData } = trpc.brokerPortal.getActivityLog.useQuery(
    { brokerId: id, page: activityPage, limit: 30, eventType: activityEventFilter },
    { enabled: !!id },
  );
  const { data: activityCounts } = trpc.brokerPortal.getActivityLogCounts.useQuery(
    { brokerId: id },
    { enabled: !!id },
  );
  const { data: submissionsData, refetch: refetchSubmissions } = trpc.brokerPortal.listAllSubmissions.useQuery(
    { page: submissionsPage },
    { enabled: !!id },
  );
  const { data: disputesData, refetch: refetchDisputes } = trpc.brokerPortal.listCommissionDisputes.useQuery(
    { status: 'all' },
    { enabled: !!id },
  );
  const brokerDisputes = (disputesData ?? []).filter((d: any) => d.dispute.brokerId === id);
  const updateDisputeStatus = trpc.brokerPortal.updateDisputeStatus.useMutation({
    onSuccess: () => {
      toast.success("Dispute status updated");
      refetchDisputes();
      setDisputeResolveDialog({ open: false, dispute: null, action: 'resolved' });
      setDisputeAdminNotes("");
    },
    onError: (e) => toast.error(e.message),
  });
  const brokerages = brokeragesData?.data ?? [];

  // Filter submissions to this broker by matching email or name
  const allSubmissions = submissionsData?.data ?? [];
  const brokerSubmissions = allSubmissions.filter((s: any) =>
    (broker?.email && s.brokerEmail === broker.email) ||
    (broker && s.brokerFirstName === broker.firstName && s.brokerLastName === broker.lastName)
  );

  const updateStatusMutation = trpc.brokerPortal.updateSubmissionStatus.useMutation({
    onSuccess: () => {
      toast.success("Status updated — broker notified by email");
      refetchSubmissions();
      setReviewSubmission(null);
    },
    onError: (e) => toast.error(e.message),
  });

  const updateMutation = trpc.broker.updateBroker.useMutation({
    onSuccess: () => {
      toast.success("Broker updated");
      utils.broker.getBroker.invalidate({ id });
      utils.broker.getBrokerDeals.invalidate({ brokerId: id });
      utils.broker.getBrokerCommissions.invalidate({ brokerId: id });
      setEditOpen(false);
    },
    onError: (e) => toast.error(e.message),
  });

  const editForm = useForm<any>();

  const isExpired = (d: string | Date | null) => d ? new Date(d) < new Date() : false;
  const isExpiringSoon = (d: string | Date | null) => {
    if (!d) return false;
    const diff = (new Date(d).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    return diff > 0 && diff <= 30;
  };

  if (isLoading) {
    return (
      <div className="p-6">
        {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-48" />
          <div className="h-32 bg-muted rounded" />
        </div>
      </div>
    );
  }

  if (!broker) {
    return (
      <div className="p-6 text-center">
        <p className="text-muted-foreground">Broker not found.</p>
        <Button variant="link" onClick={() => navigate("/brokers")}>← Back to Brokers</Button>
      </div>
    );
  }

  const deals = dealsData ?? [];
  const commissions = commissionsData ?? [];
  const totalCommissions = commissions.reduce((s: number, c: any) => s + Number(c.amount), 0);
  const paidCommissions = commissions.filter((c: any) => c.status === "paid").reduce((s: number, c: any) => s + Number(c.amount), 0);

  return (
    <div className="space-y-6">
      {/* Metrics Widget */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <MetricsWidget compact={true} showTrends={false} />
        </div>
      </div>
      
      <div className="p-6 space-y-6">
      {/* Back + Header */}
      <div className="flex items-start gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate("/brokers")} className="mt-0.5">
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
              <UserCheck className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">{broker.firstName} {broker.lastName}</h1>
              <p className="text-sm text-muted-foreground">{broker.brokerageName ?? "Independent"}</p>
            </div>
            <span className={`ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${STATUS_COLORS[broker.status] ?? ""}`}>
              {broker.status}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {(sessionData?.count ?? 0) > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="text-red-600 border-red-200 hover:bg-red-50 dark:text-red-400 dark:border-red-800 dark:hover:bg-red-950"
              onClick={() => setRevokeConfirmOpen(true)}
            >
              <ShieldOff className="w-4 h-4 mr-2" />
              Revoke Portal Access
              <span className="ml-1.5 bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300 text-xs px-1.5 py-0.5 rounded-full">
                {sessionData?.count ?? 0}
              </span>
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => {
            editForm.reset({
              ...broker,
              licenseExpiryDate: broker.licenseExpiryDate ? new Date(broker.licenseExpiryDate).toISOString().split("T")[0] : undefined,
              brokerageId: broker.brokerageId ?? undefined,
            });
            setEditOpen(true);
          }}>
            <Pencil className="w-4 h-4 mr-2" /> Edit
          </Button>
        </div>
      </div>

      {/* License expiry alert */}
      {broker.licenseExpiryDate && (isExpired(broker.licenseExpiryDate) || isExpiringSoon(broker.licenseExpiryDate)) && (
        <div className={`flex items-center gap-2 px-4 py-3 rounded-lg border text-sm font-medium ${isExpired(broker.licenseExpiryDate) ? "bg-red-50 border-red-200 text-red-700" : "bg-amber-50 border-amber-200 text-amber-700"}`}>
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          {isExpired(broker.licenseExpiryDate)
            ? `License expired on ${new Date(broker.licenseExpiryDate!).toLocaleDateString()}`
            : `License expiring on ${new Date(broker.licenseExpiryDate!).toLocaleDateString()} — renew soon`}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: "Total Deals", value: deals.length, icon: FileText },
          { label: "Funded Deals", value: deals.filter((d: any) => d.stage === "funded").length, icon: DollarSign },
          { label: "Total Commissions", value: fmt(totalCommissions), icon: DollarSign },
          { label: "Paid Out", value: fmt(paidCommissions), icon: DollarSign },
        ].map((s) => (
          <div key={s.label} className="border rounded-lg p-4">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{s.label}</p>
            <p className="text-xl font-bold mt-1">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Submission Stats Badge Row */}
      {broker.submissionStats && broker.submissionStats.total > 0 && (
        <div className="flex flex-wrap items-center gap-2 px-1">
          <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide mr-1">Submissions</span>
          <span className="inline-flex items-center rounded-full bg-slate-100 text-slate-700 px-3 py-1 text-xs font-semibold">
            {broker.submissionStats.total} Total
          </span>
          {broker.submissionStats.approved > 0 && (
            <span className="inline-flex items-center rounded-full bg-green-100 text-green-700 px-3 py-1 text-xs font-semibold">
              ✓ {broker.submissionStats.approved} Approved
            </span>
          )}
          {broker.submissionStats.underReview > 0 && (
            <span className="inline-flex items-center rounded-full bg-blue-100 text-blue-700 px-3 py-1 text-xs font-semibold">
              ⏳ {broker.submissionStats.underReview} Under Review
            </span>
          )}
          {broker.submissionStats.declined > 0 && (
            <span className="inline-flex items-center rounded-full bg-red-100 text-red-700 px-3 py-1 text-xs font-semibold">
              ✗ {broker.submissionStats.declined} Declined
            </span>
          )}
          <span className="text-xs text-muted-foreground ml-1">
            ({Math.round((broker.submissionStats.approved / broker.submissionStats.total) * 100)}% approval rate)
          </span>
        </div>
      )}

      {/* Tabs */}
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="deals">Deals ({deals.length})</TabsTrigger>
          <TabsTrigger value="commissions">Commissions ({commissions.length})</TabsTrigger>
          <TabsTrigger value="activity" className="gap-1.5"><Activity className="w-3.5 h-3.5" />Activity</TabsTrigger>
          <TabsTrigger value="submissions" className="gap-1.5">
            <ClipboardList className="w-3.5 h-3.5" />
            Submissions {brokerSubmissions.length > 0 ? `(${brokerSubmissions.length})` : ""}
          </TabsTrigger>
          <TabsTrigger value="disputes" className="gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" />
            Disputes
            {brokerDisputes.filter((d: any) => d.dispute.status === 'open' || d.dispute.status === 'under_review').length > 0 && (
              <span className="ml-1 bg-red-100 text-red-700 text-xs font-semibold px-1.5 py-0.5 rounded-full">
                {brokerDisputes.filter((d: any) => d.dispute.status === 'open' || d.dispute.status === 'under_review').length}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        {/* Overview */}
        <TabsContent value="overview" className="mt-4">
          <div className="grid grid-cols-2 gap-6">
            <div className="border rounded-lg p-5 space-y-4">
              <h3 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">Contact</h3>
              {broker.email && (
                <div className="flex items-center gap-2 text-sm">
                  <Mail className="w-4 h-4 text-muted-foreground" />
                  <a href={`mailto:${broker.email}`} className="hover:underline">{broker.email}</a>
                </div>
              )}
              {broker.phone && (
                <div className="flex items-center gap-2 text-sm">
                  <Phone className="w-4 h-4 text-muted-foreground" />
                  {broker.phone}
                </div>
              )}
              {broker.brokerageName && (
                <div className="flex items-center gap-2 text-sm">
                  <Building2 className="w-4 h-4 text-muted-foreground" />
                  {broker.brokerageName}
                </div>
              )}
              {/* Email notification status badge with quick-toggle */}
              <div className="flex items-center gap-2 text-sm pt-3 border-t">
                {broker.statusEmailsOptOut ? (
                  <MailX className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                ) : (
                  <MailIcon className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                )}
                <span className="text-muted-foreground">Email notifications</span>
                {broker.statusEmailsOptOut ? (
                  <span className="inline-flex items-center rounded-full bg-red-100 text-red-700 px-2 py-0.5 text-xs font-semibold">Off</span>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-emerald-100 text-emerald-700 px-2 py-0.5 text-xs font-semibold">On</span>
                )}
                <Popover open={emailToggleOpen} onOpenChange={setEmailToggleOpen}>
                  <PopoverTrigger asChild>
                    <button className="ml-auto text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground transition-colors">Change</button>
                  </PopoverTrigger>
                  <PopoverContent className="w-64 p-4" align="end">
                    <p className="text-sm font-medium mb-1">Email notifications</p>
                    <p className="text-xs text-muted-foreground mb-3">
                      {broker.statusEmailsOptOut
                        ? "This broker has opted out of status emails. Re-enable to resume notifications."
                        : "This broker currently receives status emails. Disable to stop all notifications."}
                    </p>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant={broker.statusEmailsOptOut ? "default" : "outline"}
                        className="flex-1"
                        disabled={setEmailOptOut.isPending}
                        onClick={() => setEmailOptOut.mutate({ brokerIds: [id], optOut: false })}
                      >
                        Enable
                      </Button>
                      <Button
                        size="sm"
                        variant={!broker.statusEmailsOptOut ? "destructive" : "outline"}
                        className="flex-1"
                        disabled={setEmailOptOut.isPending}
                        onClick={() => setEmailOptOut.mutate({ brokerIds: [id], optOut: true })}
                      >
                        Disable
                      </Button>
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
            </div>
            <div className="border rounded-lg p-5 space-y-4">
              <h3 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">License</h3>
              {broker.licenseNumber ? (
                <>
                  <div className="text-sm">
                    <span className="text-muted-foreground">Number: </span>
                    <span className="font-medium">{broker.licenseNumber}</span>
                    {broker.stateProvince && <span className="text-muted-foreground"> ({broker.stateProvince})</span>}
                  </div>
                  {broker.licenseExpiryDate && (
                    <div className="text-sm">
                      <span className="text-muted-foreground">Expires: </span>
                      <span className={`font-medium ${isExpired(broker.licenseExpiryDate) ? "text-red-600" : isExpiringSoon(broker.licenseExpiryDate) ? "text-amber-600" : ""}`}>
                        {new Date(broker.licenseExpiryDate).toLocaleDateString()}
                      </span>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-sm text-muted-foreground">No license information on file.</p>
              )}
            </div>
            {broker.notes && (
              <div className="col-span-2 border rounded-lg p-5">
                <h3 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground mb-2">Notes</h3>
                <p className="text-sm whitespace-pre-wrap">{broker.notes}</p>
              </div>
            )}
          </div>
        </TabsContent>

        {/* Deals */}
        <TabsContent value="deals" className="mt-4">
          <div className="border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Deal</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Borrower</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Amount</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Stage</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Assigned</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {!deals.length ? (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">No deals assigned to this broker.</td></tr>
                ) : deals.map((d: any) => (
                  <tr key={d.id} className="hover:bg-muted/30 cursor-pointer" onClick={() => navigate(`/deals/${d.dealId}`)}>
                    <td className="px-4 py-3 font-medium">{d.loanNumber ?? `Deal #${d.dealId}`}</td>
                    <td className="px-4 py-3 text-muted-foreground">{d.borrowerFirstName ? `${d.borrowerFirstName} ${d.borrowerLastName}` : "—"}</td>
                    <td className="px-4 py-3">{d.loanAmount ? fmt(Number(d.loanAmount)) : "—"}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize bg-muted text-muted-foreground">
                        {d.stage?.replace(/_/g, " ") ?? "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {d.assignedAt ? new Date(d.assignedAt).toLocaleDateString() : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>

        {/* Commissions */}
        <TabsContent value="commissions" className="mt-4">
          <div className="border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Deal</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Amount</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Rate</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Type</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Status</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Paid Date</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {!commissions.length ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">No commissions recorded yet.</td></tr>
                ) : commissions.map((c: any) => (
                  <tr key={c.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3 font-medium">{c.loanNumber ?? `Deal #${c.dealId}`}</td>
                    <td className="px-4 py-3 font-semibold">{fmt(Number(c.amount))}</td>
                    <td className="px-4 py-3 text-muted-foreground">{c.rate ? `${Number(c.rate).toFixed(2)}%` : "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground capitalize">{c.commissionType?.replace("_", " ") ?? "—"}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ${STATUS_COLORS[c.status] ?? ""}`}>
                        {c.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {c.paidAt ? new Date(c.paidAt).toLocaleDateString() : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>

        {/* Deal Submissions */}
        <TabsContent value="submissions" className="mt-4">
          <div className="border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Borrower</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Loan Amount</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Product</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">LTV</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Status</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Submitted</th>
                  <th className="w-10 px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {!brokerSubmissions.length ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center">
                      <ClipboardList className="w-8 h-8 mx-auto text-muted-foreground/40 mb-2" />
                      <p className="text-muted-foreground text-sm">No deal submissions from this broker yet.</p>
                    </td>
                  </tr>
                ) : brokerSubmissions.map((s: any) => (
                  <tr key={s.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3 font-medium">
                      {s.borrowerFirstName} {s.borrowerLastName}
                      {s.borrowerEmail && <div className="text-xs text-muted-foreground">{s.borrowerEmail}</div>}
                    </td>
                    <td className="px-4 py-3">{s.loanAmount ? fmt(Number(s.loanAmount)) : "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground">{s.productType ?? "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground">{s.ltv ? `${Number(s.ltv).toFixed(1)}%` : "—"}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ${SUB_STATUS_COLORS[s.status] ?? "bg-muted text-muted-foreground"}`}>
                        {s.status.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{new Date(s.createdAt).toLocaleDateString()}</td>
                    <td className="px-4 py-3">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs">
                            Review <ChevronDown className="w-3 h-3" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => { setReviewSubmission(s); setReviewStatus("under_review"); setReviewNotes(""); }}>
                            Mark Under Review
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => { setReviewSubmission(s); setReviewStatus("approved"); setReviewNotes(""); }}>
                            Approve
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => { setReviewSubmission(s); setReviewStatus("declined"); setReviewNotes(""); }}>
                            Decline
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => { setReviewSubmission(s); setReviewStatus("converted"); setReviewNotes(""); }}>
                            Mark Converted to Loan
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {submissionsData && submissionsData.total > 25 && (
            <div className="flex items-center justify-between mt-3 text-sm text-muted-foreground">
              <span>{submissionsData.total} total submissions</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={submissionsPage === 1} onClick={() => setSubmissionsPage(p => p - 1)}>Previous</Button>
                <Button variant="outline" size="sm" disabled={submissionsPage * 25 >= submissionsData.total} onClick={() => setSubmissionsPage(p => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </TabsContent>

        {/* Activity Log Tab */}
        <TabsContent value="activity" className="mt-4">
          {/* Filter chips */}
          <div className="flex flex-wrap items-center gap-1.5 mb-3">
            {([
              { label: "All Events", value: undefined, icon: null },
              { label: "Portal Logins", value: "portal_login", icon: <LogIn className="w-3 h-3" /> },
              { label: "Submissions", value: "submission_created", icon: <Send className="w-3 h-3" /> },
              { label: "Status Changes", value: "status_changed", icon: <RefreshCw className="w-3 h-3" /> },
              { label: "Email Pref", value: "email_pref_changed", icon: <MailX className="w-3 h-3" /> },
            ] as { label: string; value: string | undefined; icon: React.ReactNode }[]).map((opt) => {
              const cnt = opt.value === undefined
                ? (activityCounts?.total ?? 0)
                : (activityCounts?.counts?.[opt.value] ?? 0);
              return (
                <button
                  key={opt.label}
                  onClick={() => { setActivityEventFilter(opt.value); setActivityPage(1); }}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                    activityEventFilter === opt.value
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background text-muted-foreground border-border hover:text-foreground"
                  }`}
                >
                  {opt.icon}
                  {opt.label}
                  {cnt > 0 && (
                    <span className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-semibold leading-none ${
                      activityEventFilter === opt.value ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted text-muted-foreground"
                    }`}>{cnt}</span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="space-y-0.5">
            {!activityData || activityData.data.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Activity className="h-8 w-8 mx-auto mb-2 opacity-40" />
                <p className="text-sm">No activity recorded yet.</p>
              </div>
            ) : (
              <>
                {activityData.data.map((entry: any) => {
                  const iconMap: Record<string, React.ReactNode> = {
                    portal_login: <LogIn className="h-4 w-4 text-emerald-500" />,
                    portal_logout: <LogOut className="h-4 w-4 text-slate-400" />,
                    submission_created: <Send className="h-4 w-4 text-blue-500" />,
                    submission_updated: <RefreshCw className="h-4 w-4 text-amber-500" />,
                    status_changed: <RefreshCw className="h-4 w-4 text-purple-500" />,
                    broker_created: <UserPlus className="h-4 w-4 text-emerald-500" />,
                    broker_updated: <Settings className="h-4 w-4 text-slate-500" />,
                    portal_access_revoked: <ShieldX className="h-4 w-4 text-red-500" />,
                    magic_link_sent: <Link2 className="h-4 w-4 text-blue-400" />,
                    onboarding_email_sent: <MailIcon className="h-4 w-4 text-indigo-500" />,
                    email_pref_changed: <MailX className="h-4 w-4 text-amber-500" />,
                    esign_completed_cc: <MailIcon className="h-4 w-4 text-emerald-500" />,
                  };
                  return (
                    <div key={entry.id} className="flex items-start gap-3 py-3 border-b last:border-0">
                      <div className="mt-0.5 shrink-0">{iconMap[entry.eventType] ?? <Activity className="h-4 w-4 text-muted-foreground" />}</div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm">{entry.description}</p>
                        {entry.actorName && (
                          <p className="text-xs text-muted-foreground mt-0.5">by {entry.actorName} ({entry.actorType})</p>
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground shrink-0">
                        {new Date(entry.createdAt).toLocaleString()}
                      </span>
                    </div>
                  );
                })}
                {activityData.total > 30 && (
                  <div className="flex justify-between items-center pt-3">
                    <span className="text-xs text-muted-foreground">{activityData.total} total events</span>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" disabled={activityPage === 1} onClick={() => setActivityPage(p => p - 1)}>Previous</Button>
                      <Button variant="outline" size="sm" disabled={activityPage * 30 >= activityData.total} onClick={() => setActivityPage(p => p + 1)}>Next</Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </TabsContent>

        {/* Disputes Tab */}
        <TabsContent value="disputes" className="mt-4">
          {brokerDisputes.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground border rounded-lg">
              <AlertTriangle className="h-8 w-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm font-medium">No commission disputes filed</p>
              <p className="text-xs mt-1">Disputes appear here when a broker flags a commission for review</p>
            </div>
          ) : (
            <div className="border rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 border-b">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Commission</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Reason</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Filed</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Status</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Admin Notes</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {brokerDisputes.map((d: any) => {
                    const DISPUTE_COLORS: Record<string, string> = {
                      open: 'bg-red-100 text-red-700',
                      under_review: 'bg-amber-100 text-amber-700',
                      resolved: 'bg-emerald-100 text-emerald-700',
                      rejected: 'bg-gray-100 text-gray-600',
                    };
                    return (
                      <tr key={d.dispute.id} className="hover:bg-muted/20">
                        <td className="px-4 py-3">
                          <p className="font-medium">${Number(d.commissionAmount).toLocaleString()}</p>
                          <p className="text-xs text-muted-foreground">#{d.dispute.commissionId}</p>
                        </td>
                        <td className="px-4 py-3 max-w-[200px]">
                          <p className="text-sm truncate" title={d.dispute.reason}>{d.dispute.reason}</p>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                          {new Date(d.dispute.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ${DISPUTE_COLORS[d.dispute.status] ?? 'bg-gray-100 text-gray-600'}`}>
                            {d.dispute.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-4 py-3 max-w-[160px]">
                          <p className="text-xs text-muted-foreground truncate">{d.dispute.adminNotes ?? '—'}</p>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {(d.dispute.status === 'open' || d.dispute.status === 'under_review') && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="outline" size="sm" className="h-7 text-xs">
                                  Action <ChevronDown className="h-3 w-3 ml-1" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                {d.dispute.status === 'open' && (
                                  <DropdownMenuItem onClick={() => { setDisputeResolveDialog({ open: true, dispute: d, action: 'under_review' }); setDisputeAdminNotes(d.dispute.adminNotes ?? ''); }}>
                                    Mark Under Review
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem onClick={() => { setDisputeResolveDialog({ open: true, dispute: d, action: 'resolved' }); setDisputeAdminNotes(d.dispute.adminNotes ?? ''); }}>
                                  <span className="text-emerald-600">Resolve — Accept</span>
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => { setDisputeResolveDialog({ open: true, dispute: d, action: 'rejected' }); setDisputeAdminNotes(d.dispute.adminNotes ?? ''); }}>
                                  <span className="text-red-600">Reject Dispute</span>
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                          {d.dispute.status === 'resolved' && <span className="text-xs text-emerald-600 font-medium">Resolved</span>}
                          {d.dispute.status === 'rejected' && <span className="text-xs text-muted-foreground">Rejected</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Dispute Resolve Dialog */}
      <Dialog open={disputeResolveDialog.open} onOpenChange={open => setDisputeResolveDialog(s => ({ ...s, open }))}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {disputeResolveDialog.action === 'under_review' ? 'Mark Dispute Under Review' :
               disputeResolveDialog.action === 'resolved' ? 'Resolve Dispute' : 'Reject Dispute'}
            </DialogTitle>
          </DialogHeader>
          {disputeResolveDialog.dispute && (
            <div className="space-y-4">
              <div className="bg-muted/40 rounded-lg p-3 text-sm">
                <p className="font-medium">Commission #{disputeResolveDialog.dispute.dispute.commissionId} — ${Number(disputeResolveDialog.dispute.commissionAmount).toLocaleString()}</p>
                <p className="text-muted-foreground mt-1">{disputeResolveDialog.dispute.dispute.reason}</p>
              </div>
              <div>
                <Label>Internal Notes {disputeResolveDialog.action !== 'under_review' ? '*' : '(optional)'}</Label>
                <Textarea
                  value={disputeAdminNotes}
                  onChange={e => setDisputeAdminNotes(e.target.value)}
                  placeholder={disputeResolveDialog.action === 'resolved' ? 'Describe the resolution (e.g. commission adjusted, payment issued)…' : disputeResolveDialog.action === 'rejected' ? 'Explain why the dispute is being rejected…' : 'Notes for internal tracking…'}
                  rows={3}
                  className="mt-1.5"
                />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDisputeResolveDialog(s => ({ ...s, open: false }))}>Cancel</Button>
                <Button
                  variant={disputeResolveDialog.action === 'rejected' ? 'destructive' : 'default'}
                  disabled={updateDisputeStatus.isPending || (disputeResolveDialog.action !== 'under_review' && !disputeAdminNotes.trim())}
                  onClick={() => updateDisputeStatus.mutate({ disputeId: disputeResolveDialog.dispute.dispute.id, status: disputeResolveDialog.action, adminNotes: disputeAdminNotes || undefined })}
                >
                  {updateDisputeStatus.isPending ? 'Saving…' : disputeResolveDialog.action === 'under_review' ? 'Mark Under Review' : disputeResolveDialog.action === 'resolved' ? 'Confirm Resolution' : 'Reject Dispute'}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
      {/* Review Submission Dialog */}
      <Dialog open={!!reviewSubmission} onOpenChange={(o) => !o && setReviewSubmission(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Update Submission Status</DialogTitle></DialogHeader>
          {reviewSubmission && (
            <div className="space-y-4">
              <div className="bg-muted/50 rounded-lg p-3 text-sm space-y-1">
                <p><span className="text-muted-foreground">Borrower:</span> <strong>{reviewSubmission.borrowerFirstName} {reviewSubmission.borrowerLastName}</strong></p>
                {reviewSubmission.loanAmount && <p><span className="text-muted-foreground">Amount:</span> {fmt(Number(reviewSubmission.loanAmount))}</p>}
                {reviewSubmission.productType && <p><span className="text-muted-foreground">Product:</span> {reviewSubmission.productType}</p>}
              </div>
              <div className="space-y-1">
                <Label>New Status</Label>
                <Select value={reviewStatus} onValueChange={setReviewStatus}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="under_review">Under Review</SelectItem>
                    <SelectItem value="approved">Approved</SelectItem>
                    <SelectItem value="declined">Declined</SelectItem>
                    <SelectItem value="converted">Converted to Loan</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>
                  Lender Notes{" "}
                  <span className="text-muted-foreground text-xs font-normal">(sent to broker via email)</span>
                </Label>
                <Textarea
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Optional notes for the broker…"
                  rows={3}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewSubmission(null)}>Cancel</Button>
            <Button
              disabled={!reviewStatus || updateStatusMutation.isPending}
              onClick={() => updateStatusMutation.mutate({
                id: reviewSubmission.id,
                status: reviewStatus as any,
                lenderNotes: reviewNotes || undefined,
              })}
            >
              {updateStatusMutation.isPending ? "Saving…" : "Update & Notify Broker"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Edit Broker</DialogTitle></DialogHeader>
          <form onSubmit={editForm.handleSubmit((d) => updateMutation.mutate({ id, ...d }))} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>First Name *</Label>
                <Input {...editForm.register("firstName", { required: true })} />
              </div>
              <div className="space-y-1">
                <Label>Last Name *</Label>
                <Input {...editForm.register("lastName", { required: true })} />
              </div>
              <div className="space-y-1">
                <Label>Email</Label>
                <Input {...editForm.register("email")} type="email" />
              </div>
              <div className="space-y-1">
                <Label>Phone</Label>
                <Input {...editForm.register("phone")} />
              </div>
              <div className="space-y-1">
                <Label>License Number</Label>
                <Input {...editForm.register("licenseNumber")} />
              </div>
              <div className="space-y-1">
                <Label>License State</Label>
                <Input {...editForm.register("stateProvince")} />
              </div>
              <div className="space-y-1">
                <Label>License Expiry</Label>
                <Input {...editForm.register("licenseExpiryDate")} type="date" />
              </div>
              <div className="space-y-1">
                <Label>Status</Label>
                <Select value={editForm.watch("status") ?? "active"} onValueChange={(v) => editForm.setValue("status", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                    <SelectItem value="suspended">Suspended</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Brokerage</Label>
                <Select
                  value={String(editForm.watch("brokerageId") ?? "none")}
                  onValueChange={(v) => editForm.setValue("brokerageId", v && v !== "none" ? Number(v) : undefined)}
                >
                  <SelectTrigger><SelectValue placeholder="Select brokerage" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {brokerages.map((b: any) => (
                      <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-2 space-y-1">
                <Label>Notes</Label>
                <Textarea {...editForm.register("notes")} rows={2} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? "Saving…" : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {/* Revoke Portal Access Confirmation Dialog */}
      <Dialog open={revokeConfirmOpen} onOpenChange={setRevokeConfirmOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <ShieldOff className="w-5 h-5" />
              Revoke Portal Access
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <p>
              This will immediately invalidate all <strong>{sessionData?.count ?? 0} active portal session{(sessionData?.count ?? 0) !== 1 ? 's' : ''}</strong> for{" "}
              <strong>{broker.firstName} {broker.lastName}</strong>.
            </p>
            <p className="text-muted-foreground">
              The broker will be logged out and will need to request a new magic-link to regain access. They will be notified by email.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRevokeConfirmOpen(false)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => revokeAccess.mutate({ brokerId: id })}
              disabled={revokeAccess.isPending}
            >
              {revokeAccess.isPending ? "Revoking…" : "Revoke Access"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </div>
    </div>
  );
}
