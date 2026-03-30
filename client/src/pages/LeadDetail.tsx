import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  ArrowLeft, Phone, Mail, Building2, DollarSign, MapPin,
  TrendingUp, Clock, User, MessageSquare, PhoneCall, Send,
  Calendar, CheckCircle2, XCircle, AlertCircle, Pin,
  Loader2, ChevronDown, Edit2, Trash2, RotateCcw, Archive, Sparkles
} from "lucide-react"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { LeadCopilot } from '@/components/LeadCopilot';
import { FloatingCopilot } from '@/components/FloatingCopilot';

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  new:            { label: "New",            color: "text-blue-700",   bg: "bg-blue-50 border-blue-200" },
  contacted:      { label: "Contacted",      color: "text-purple-700", bg: "bg-purple-50 border-purple-200" },
  qualified:      { label: "Qualified",      color: "text-teal-700",   bg: "bg-teal-50 border-teal-200" },
  proposal_sent:  { label: "Proposal Sent",  color: "text-orange-700", bg: "bg-orange-50 border-orange-200" },
  negotiating:    { label: "Negotiating",    color: "text-yellow-700", bg: "bg-yellow-50 border-yellow-200" },
  converted:      { label: "Converted",      color: "text-green-700",  bg: "bg-green-50 border-green-200" },
  lost:           { label: "Lost",           color: "text-red-700",    bg: "bg-red-50 border-red-200" },
  duplicate:      { label: "Duplicate",      color: "text-gray-600",   bg: "bg-gray-50 border-gray-200" },
};

const ACTIVITY_ICONS: Record<string, React.ElementType> = {
  system: Clock,
  call: PhoneCall,
  email_sent: Send,
  email_received: Mail,
  meeting: Calendar,
  status_change: TrendingUp,
  assigned: User,
  note_added: MessageSquare,
  converted: CheckCircle2,
};

const STATUS_TRANSITIONS: Record<string, string[]> = {
  new:           ["contacted", "lost", "duplicate"],
  contacted:     ["qualified", "lost"],
  qualified:     ["proposal_sent", "lost"],
  proposal_sent: ["negotiating", "lost"],
  negotiating:   ["converted", "lost"],
  converted:     [],
  lost:          ["new"],
  duplicate:     [],
};

function formatCurrency(val: string | null | undefined) {
  if (!val) return "—";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(parseFloat(val));
}

function formatDate(date: Date | string | null | undefined) {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function timeAgo(date: Date | string) {
  const d = new Date(date);
  const diff = Date.now() - d.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function LeadDetail() {
  const helpTemplate = useHelpTemplate('leads');
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const [noteText, setNoteText] = useState("");
  const [activityType, setActivityType] = useState<"call" | "email_sent" | "email_received" | "meeting">("call");
  const [activityTitle, setActivityTitle] = useState("");
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [showLogActivity, setShowLogActivity] = useState(false);
  const [showAddNote, setShowAddNote] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showCopilot, setShowCopilot] = useState(false);
  // Sprint 89: selected submission for slide-over drawer
  const [selectedSubmission, setSelectedSubmission] = useState<any>(null);

  const utils = trpc.useUtils();

  const { data, isLoading, error } = trpc.leads.get.useQuery(
    { id: parseInt(id!) },
    { enabled: !!id }
  );

  const updateStatus = trpc.leads.updateStatus.useMutation({
    onSuccess: () => {
      toast.success("Status updated");
      utils.leads.get.invalidate({ id: parseInt(id!) });
      utils.leads.pipeline.invalidate();
      setShowStatusMenu(false);
    },
    onError: (e) => toast.error(e.message),
  });

  const addNote = trpc.leads.addNote.useMutation({
    onSuccess: () => {
      toast.success("Note added");
      setNoteText("");
      setShowAddNote(false);
      utils.leads.get.invalidate({ id: parseInt(id!) });
    },
    onError: (e) => toast.error(e.message),
  });

  const logActivity = trpc.leads.logActivity.useMutation({
    onSuccess: () => {
      toast.success("Activity logged");
      setActivityTitle("");
      setShowLogActivity(false);
      utils.leads.get.invalidate({ id: parseInt(id!) });
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteLead = trpc.leads.delete.useMutation({
    onSuccess: () => {
      toast.success("Lead archived and removed from pipeline");
      navigate("/leads");
    },
    onError: (e) => toast.error(e.message),
  });

  const restoreLead = trpc.leads.restore.useMutation({
    onSuccess: () => {
      toast.success("Lead restored to active pipeline");
      utils.leads.get.invalidate({ id: parseInt(id!) });
      utils.leads.pipeline.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });
  const rescoreQual = trpc.copilot.rescoreLeadQualification.useMutation({
    onSuccess: (result) => {
      toast.success(`AI Score updated: ${result.qualScore}/10`);
      utils.leads.get.invalidate({ id: parseInt(id!) });
    },
    onError: (e) => toast.error(e.message),
  });

  const convertToDeal = trpc.leads.convertToDeal.useMutation({
    onSuccess: () => {
      toast.success("Lead converted to deal!");
      utils.leads.get.invalidate({ id: parseInt(id!) });
    },
    onError: (e) => toast.error(e.message),
  });

  // Sprint 95: fetch tenant settings to get intakeDiffThreshold for diff highlighting
  const { data: tenantSettingsData } = trpc.tenants.getSettings.useQuery(
    { tenantId: (data as any)?.lead?.tenantId ?? 0 },
    { enabled: !!(data as any)?.lead?.tenantId }
  );
  const diffThreshold: number = (tenantSettingsData as any)?.intakeDiffThreshold ?? 0;

  // Sprint 80: intake form submissions inbox — fetch raw answers for this lead
  const { data: submissionsData } = trpc.intakeForms.getLeadSubmissions.useQuery(
    { leadId: parseInt(id!) },
    { enabled: !!id }
  );
  const formSubmissions = (submissionsData ?? []) as any[];

  // Sprint 86: mark submission as reviewed — sets reviewedAt = NOW() and clears badge
  const markReviewedMutation = trpc.intakeForms.markSubmissionReviewed.useMutation({
    onSuccess: () => {
      // Invalidate getUnreviewedSubmissionsCount so the sidebar badge updates
      utils.intakeForms.getUnreviewedSubmissionsCount.invalidate();
      utils.intakeForms.getLeadSubmissions.invalidate({ leadId: parseInt(id!) });
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3">
        <AlertCircle className="w-8 h-8 text-destructive" />
        <p className="text-foreground font-medium">Lead not found</p>
        <Button variant="outline" onClick={() => navigate("/leads")}>
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Leads
        </Button>
      </div>
    );
  }

  const { lead, activities, notes } = data as any;
  const statusCfg = STATUS_CONFIG[lead.status];
  const nextStatuses = STATUS_TRANSITIONS[lead.status] ?? [];
  const pinnedNotes = notes?.filter((n: any) => n.isPinned) ?? [];
  const regularNotes = notes?.filter((n: any) => !n.isPinned) ?? [];

  return (
    <div className="flex flex-col h-full">
      {/* Archived Banner */}
      {lead.deletedAt && (
        <div className="bg-amber-50 border-b border-amber-200 px-6 py-2.5 flex items-center gap-3 flex-shrink-0">
          <Archive className="w-4 h-4 text-amber-600 flex-shrink-0" />
          <span className="text-sm text-amber-800 font-medium">
            This lead was archived on {new Date(lead.deletedAt).toLocaleDateString()}. It is hidden from the active pipeline.
          </span>
          <Button
            size="sm"
            variant="outline"
            className="ml-auto text-amber-700 border-amber-300 hover:bg-amber-100 bg-transparent"
            onClick={() => restoreLead.mutate({ id: lead.id })}
            disabled={restoreLead.isPending}
          >
            {restoreLead.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <RotateCcw className="w-3.5 h-3.5 mr-1" />}
            Restore Lead
          </Button>
        </div>
      )}
      {/* Header */}
      <div className="border-b bg-card px-6 py-4 flex-shrink-0">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={() => navigate("/leads")}>
            <ArrowLeft className="w-4 h-4 mr-1" /> Leads
          </Button>
          <div className="flex-1">
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold text-foreground">
                {lead.firstName} {lead.lastName}
              </h1>
              <span className={`inline-flex items-center text-xs px-2.5 py-1 rounded-full border font-medium ${statusCfg.bg} ${statusCfg.color}`}>
                {statusCfg.label}
              </span>
              {lead.priority === "urgent" && (
                <Badge variant="destructive" className="text-xs">Urgent</Badge>
              )}
              {lead.qualScore != null && (
                <span
                  className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded border font-semibold ${
                    lead.qualScore >= 8 ? "bg-emerald-100 text-emerald-700 border-emerald-200" :
                    lead.qualScore >= 6 ? "bg-blue-100 text-blue-700 border-blue-200" :
                    lead.qualScore >= 4 ? "bg-yellow-100 text-yellow-700 border-yellow-200" :
                                         "bg-red-100 text-red-700 border-red-200"
                  }`}
                  title="AI Qualification Score (1-10)"
                >
                  <Sparkles className="w-3 h-3" /> {lead.qualScore}/10
                </span>
              )}
            </div>
            {lead.companyName && (
              <p className="text-sm text-muted-foreground">{lead.companyName}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {/* Status Transition */}
            {nextStatuses.length > 0 && (
              <div className="relative">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowStatusMenu(!showStatusMenu)}
                >
                  Move to <ChevronDown className="w-3.5 h-3.5 ml-1" />
                </Button>
                {showStatusMenu && (
                  <div className="absolute right-0 top-full mt-1 bg-card border rounded-lg shadow-lg z-50 min-w-40 py-1">
                    {nextStatuses.map((s) => {
                      const cfg = STATUS_CONFIG[s];
                      return (
                        <button
                          key={s}
                          className={`w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors ${cfg.color}`}
                          onClick={() => updateStatus.mutate({ id: lead.id, status: s as any })}
                          disabled={updateStatus.isPending}
                        >
                          {cfg.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
            {lead.status === "negotiating" && (
              <Button
                size="sm"
                className="bg-green-600 hover:bg-green-700"
                onClick={() => convertToDeal.mutate({ id: lead.id })}
                disabled={convertToDeal.isPending}
              >
                {convertToDeal.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-1" />}
                Convert to Deal
              </Button>
            )}
            {lead.status !== "converted" && !lead.deletedAt && (
              <Button
                size="sm"
                variant="outline"
                className="text-amber-600 border-amber-200 hover:bg-amber-50 bg-transparent"
                onClick={() => setShowDeleteConfirm(true)}
              >
                <Archive className="w-4 h-4 mr-1" /> Archive
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() => rescoreQual.mutate({ leadId: parseInt(id!) })}
              disabled={rescoreQual.isPending}
              className="border-purple-200 hover:bg-purple-50 text-purple-700 bg-transparent"
              title="Re-run AI qualification scoring for this lead"
            >
              {rescoreQual.isPending ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <Sparkles className="w-3 h-3 mr-1" />}
              Re-score
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowCopilot(true)}
              className="border-blue-200 hover:bg-blue-50"
            >
              <Sparkles className="w-3 h-3 mr-1 text-blue-500" /> Ask AI
            </Button>
            {lead.deletedAt && (
              <Button
                size="sm"
                variant="outline"
                className="text-green-600 border-green-200 hover:bg-green-50 bg-transparent"
                onClick={() => restoreLead.mutate({ id: lead.id })}
                disabled={restoreLead.isPending}
              >
                {restoreLead.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <RotateCcw className="w-3.5 h-3.5 mr-1" />}
                Restore
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-auto p-6">
        <div className="grid grid-cols-3 gap-6 max-w-6xl mx-auto">
          {/* Left Column — Details */}
          <div className="col-span-2 space-y-5">
            {/* Contact Info */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                  Contact Information
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-4 text-sm">
                {lead.email && (
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                    <a href={`mailto:${lead.email}`} className="text-primary hover:underline">{lead.email}</a>
                  </div>
                )}
                {lead.phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                    <a href={`tel:${lead.phone}`} className="hover:underline">{lead.phone}</a>
                  </div>
                )}
                {lead.companyName && (
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                    <span>{lead.companyName}</span>
                  </div>
                )}
                {lead.referredBy && (
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                    <span>Referred by {lead.referredBy}</span>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Loan Details */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                  Loan Request
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground text-xs mb-0.5">Requested Amount</p>
                  <p className="font-semibold text-lg">{formatCurrency(lead.requestedAmount)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs mb-0.5">Product Type</p>
                  <p className="font-medium capitalize">{lead.productType || "—"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs mb-0.5">Loan Purpose</p>
                  <p className="font-medium">{lead.loanPurpose || "—"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs mb-0.5">Credit Score</p>
                  <p className="font-medium">{lead.creditScore || "—"}</p>
                </div>
                {lead.propertyAddress && (
                  <div className="col-span-2">
                    <p className="text-muted-foreground text-xs mb-0.5">Property Address</p>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-muted-foreground" />
                      <p className="font-medium">{lead.propertyAddress}</p>
                    </div>
                  </div>
                )}
                {lead.propertyValue && (
                  <div>
                    <p className="text-muted-foreground text-xs mb-0.5">Property Value</p>
                    <p className="font-medium">{formatCurrency(lead.propertyValue)}</p>
                  </div>
                )}
                {lead.requestedAmount && lead.propertyValue && (
                  <div>
                    <p className="text-muted-foreground text-xs mb-0.5">LTV Ratio</p>
                    <p className="font-semibold text-primary">
                      {((parseFloat(lead.requestedAmount) / parseFloat(lead.propertyValue)) * 100).toFixed(1)}%
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Form Submissions — Sprint 80 / Sprint 89 */}
            {formSubmissions.length > 0 && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                    Form Submissions
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {formSubmissions.map((sub: any, idx: number) => (
                    // Sprint 89: clicking a row opens the slide-over drawer
                    <div
                      key={sub.id}
                      className="border rounded-lg p-3 bg-muted/20 flex items-center justify-between cursor-pointer hover:bg-muted/30 transition-colors"
                      onClick={() => {
                        // Sprint 86: mark as reviewed when opened
                        if (!sub.reviewedAt) {
                          markReviewedMutation.mutate({ submissionId: sub.id });
                        }
                        setSelectedSubmission(sub);
                      }}
                    >
                      <span className="text-xs font-semibold text-primary">Submission #{idx + 1}</span>
                      <div className="flex items-center gap-2">
                        {sub.reviewedAt ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-green-500/15 text-green-600">Reviewed</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/15 text-amber-600">Unreviewed</span>
                        )}
                        <span className="text-xs text-muted-foreground">{new Date(sub.submittedAt).toLocaleString()}</span>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Sprint 89: Submission detail slide-over drawer */}
            <Sheet open={!!selectedSubmission} onOpenChange={(open) => { if (!open) setSelectedSubmission(null); }}>
              <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
                {selectedSubmission && (
                  <>
                    <SheetHeader className="mb-4">
                      <SheetTitle>Submission Detail</SheetTitle>
                      <SheetDescription>
                        {selectedSubmission.borrowerName && (
                          <span className="block font-medium text-foreground">{selectedSubmission.borrowerName}</span>
                        )}
                        <span className="text-xs text-muted-foreground">
                          Submitted {new Date(selectedSubmission.submittedAt).toLocaleString()}
                        </span>
                      </SheetDescription>
                    </SheetHeader>
                    {/* Reviewed badge */}
                    <div className="mb-4">
                      {selectedSubmission.reviewedAt ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold bg-green-500/15 text-green-600">Reviewed</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold bg-amber-500/15 text-amber-600">Unreviewed</span>
                      )}
                    </div>
                    {/* Sprint 92: Field answer diff table — Field | Submitted | Current */}
                    {(() => {
                      // diffMap: maps common intake field IDs to lead object keys
                      const diffMap: Record<string, keyof typeof lead> = {
                        email: "email",
                        borrower_email: "email",
                        phone: "phone",
                        borrower_phone: "phone",
                        firstName: "firstName",
                        first_name: "firstName",
                        lastName: "lastName",
                        last_name: "lastName",
                        propertyAddress: "propertyAddress",
                        property_address: "propertyAddress",
                      };
                      const answers = (selectedSubmission.fieldAnswers ?? selectedSubmission.answers) ?? {};
                      return (
                        <div className="border rounded-lg overflow-hidden">
                          <table className="w-full text-sm">
                            <thead className="bg-muted/40">
                              <tr>
                                <th className="text-left px-3 py-2 text-xs font-semibold text-muted-foreground">Field</th>
                                <th className="text-left px-3 py-2 text-xs font-semibold text-muted-foreground">Submitted</th>
                                <th className="text-left px-3 py-2 text-xs font-semibold text-muted-foreground">Current</th>
                              </tr>
                            </thead>
                            <tbody>
                              {Object.entries(answers).map(([fieldId, value]) => {
                                const leadKey = diffMap[fieldId];
                                const currentVal = leadKey ? String(lead[leadKey] ?? "") : null;
                                const submittedVal = String(value);
                                // Sprint 95: use intakeDiffThreshold — only highlight if char diff > threshold
                                const charDiff = currentVal !== null ? Math.abs(currentVal.length - submittedVal.length) : 0;
                                const hasDiff = currentVal !== null && currentVal !== submittedVal && (diffThreshold === 0 || charDiff > diffThreshold);
                                const isMatch = currentVal !== null && currentVal === submittedVal;
                                return (
                                  <tr key={fieldId} className="border-t">
                                    <td className="px-3 py-2 text-muted-foreground align-top">{fieldId}</td>
                                    <td className="px-3 py-2 font-medium break-words">{submittedVal}</td>
                                    <td className={`px-3 py-2 break-words ${hasDiff ? "text-amber-600 font-semibold" : isMatch ? "text-green-600" : "text-muted-foreground"}`}>
                                      {currentVal !== null ? currentVal : <span className="italic text-muted-foreground">—</span>}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      );
                    })()}
                  </>
                )}
              </SheetContent>
            </Sheet>

            {/* Notes */}
            <Card>
              <CardHeader className="pb-3 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                  Notes
                </CardTitle>
                <Button variant="ghost" size="sm" onClick={() => setShowAddNote(!showAddNote)}>
                  <MessageSquare className="w-4 h-4 mr-1" /> Add Note
                </Button>
              </CardHeader>
              <CardContent className="space-y-3">
                {showAddNote && (
                  <div className="border rounded-lg p-3 bg-muted/30 space-y-2">
                    <Textarea
                      placeholder="Write a note..."
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      rows={3}
                    />
                    <div className="flex gap-2 justify-end">
                      <Button variant="ghost" size="sm" onClick={() => { setShowAddNote(false); setNoteText(""); }}>
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        disabled={!noteText.trim() || addNote.isPending}
                        onClick={() => addNote.mutate({ leadId: lead.id, content: noteText, isPinned: false })}
                      >
                        {addNote.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Note"}
                      </Button>
                    </div>
                  </div>
                )}
                {[...pinnedNotes, ...regularNotes].length === 0 && !showAddNote && (
                  <p className="text-sm text-muted-foreground text-center py-4">No notes yet</p>
                )}
                {[...pinnedNotes, ...regularNotes].map((note: any) => (
                  <div key={note.id} className={`border rounded-lg p-3 text-sm ${note.isPinned ? "bg-yellow-50 border-yellow-200" : "bg-card"}`}>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-foreground whitespace-pre-wrap flex-1">{note.content}</p>
                      {note.isPinned && <Pin className="w-3.5 h-3.5 text-yellow-600 flex-shrink-0 mt-0.5" />}
                    </div>
                    <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
                      <span>{note.userName || note.userEmail}</span>
                      <span>·</span>
                      <span>{timeAgo(note.createdAt)}</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Log Activity */}
            <Card>
              <CardHeader className="pb-3 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                  Log Activity
                </CardTitle>
                <Button variant="ghost" size="sm" onClick={() => setShowLogActivity(!showLogActivity)}>
                  <PhoneCall className="w-4 h-4 mr-1" /> Log
                </Button>
              </CardHeader>
              {showLogActivity && (
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">Activity Type</label>
                      <Select value={activityType} onValueChange={(v) => setActivityType(v as any)}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="call">Phone Call</SelectItem>
                          <SelectItem value="email_sent">Email Sent</SelectItem>
                          <SelectItem value="email_received">Email Received</SelectItem>
                          <SelectItem value="meeting">Meeting</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">Title / Summary</label>
                      <input
                        className="w-full border rounded-md px-3 py-2 text-sm bg-background"
                        placeholder="e.g. Initial discovery call"
                        value={activityTitle}
                        onChange={(e) => setActivityTitle(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="flex gap-2 justify-end">
                    <Button variant="ghost" size="sm" onClick={() => { setShowLogActivity(false); setActivityTitle(""); }}>
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      disabled={!activityTitle.trim() || logActivity.isPending}
                      onClick={() => logActivity.mutate({ leadId: lead.id, activityType, title: activityTitle })}
                    >
                      {logActivity.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Log Activity"}
                    </Button>
                  </div>
                </CardContent>
              )}
            </Card>
          </div>

          {/* Right Column — Sidebar */}
          <div className="space-y-5">
            {/* Lead Meta */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                  Lead Details
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Source</span>
                  <span className="font-medium capitalize">{lead.source?.replace(/_/g, " ")}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Priority</span>
                  <span className={`text-xs px-2 py-0.5 rounded font-medium capitalize
                    ${lead.priority === "urgent" ? "bg-red-100 text-red-700" :
                      lead.priority === "high" ? "bg-orange-100 text-orange-700" :
                      lead.priority === "medium" ? "bg-blue-100 text-blue-700" :
                      "bg-gray-100 text-gray-600"}`}>
                    {lead.priority}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Assigned To</span>
                  <span className="font-medium">{lead.assigneeName || "Unassigned"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Created</span>
                  <span className="font-medium">{formatDate(lead.createdAt)}</span>
                </div>
                {lead.lastContactedAt && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Last Contact</span>
                    <span className="font-medium">{formatDate(lead.lastContactedAt)}</span>
                  </div>
                )}
                {lead.followUpAt && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Follow-up</span>
                    <span className="font-medium text-orange-600">{formatDate(lead.followUpAt)}</span>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Activity Timeline */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                  Activity Timeline
                </CardTitle>
              </CardHeader>
              <CardContent>
                {(!activities || activities.length === 0) ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No activity yet</p>
                ) : (
                  <div className="space-y-3">
                    {activities.slice(0, 15).map((activity: any, idx: number) => {
                      const Icon = ACTIVITY_ICONS[activity.activityType] ?? Clock;
                      return (
                        <div key={activity.id} className="flex gap-3">
                          <div className="flex flex-col items-center">
                            <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                              <Icon className="w-3.5 h-3.5 text-muted-foreground" />
                            </div>
                            {idx < activities.length - 1 && (
                              <div className="w-px flex-1 bg-border mt-1" />
                            )}
                          </div>
                          <div className="pb-3 flex-1 min-w-0">
                            <p className="text-sm font-medium text-foreground leading-tight">{activity.title}</p>
                            {activity.description && (
                              <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{activity.description}</p>
                            )}
                            <p className="text-xs text-muted-foreground mt-1">{timeAgo(activity.createdAt)}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Archive Confirmation Dialog */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-card rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
                <Archive className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <h3 className="font-semibold text-foreground">Archive Lead</h3>
                <p className="text-sm text-muted-foreground">The lead will be hidden from the active pipeline. You can restore it at any time.</p>
              </div>
            </div>
            <p className="text-sm text-foreground">
              Are you sure you want to archive <strong>{lead.firstName} {lead.lastName}</strong>?
            </p>
            <div className="flex gap-3 justify-end">
              <Button variant="outline" onClick={() => setShowDeleteConfirm(false)} disabled={deleteLead.isPending}>
                Cancel
              </Button>
              <Button
                className="bg-amber-600 hover:bg-amber-700 text-white"
                onClick={() => deleteLead.mutate({ id: lead.id })}
                disabled={deleteLead.isPending}
              >
                {deleteLead.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Archive Lead
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Copilot for Lead Analysis */}
      {showCopilot && (
        <FloatingCopilot leadId={parseInt(id!)} onClose={() => setShowCopilot(false)} />
      )}
    </div>
  );
}
