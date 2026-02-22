import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Users,
  Plus,
  MoreHorizontal,
  Building2,
  TrendingUp,
  DollarSign,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  MessageSquare,
  ChevronDown,
  Loader2,
  Activity,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────
interface SyndicationTabProps {
  dealId: number;
  loanAmount: number; // cents
  borrowerName?: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function fmtUsd(cents: number) {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

function fmtPct(basisPoints: number) {
  return (basisPoints / 100).toFixed(2) + "%";
}

function formatActivityDate(date: Date | string) {
  return new Date(date).toLocaleString("en-US", {
    month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  });
}

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  invited:   { label: "Invited",   color: "bg-blue-100 text-blue-800",   icon: <Clock className="h-3 w-3" /> },
  reviewing: { label: "Reviewing", color: "bg-yellow-100 text-yellow-800", icon: <AlertCircle className="h-3 w-3" /> },
  committed: { label: "Committed", color: "bg-purple-100 text-purple-800", icon: <CheckCircle2 className="h-3 w-3" /> },
  funded:    { label: "Funded",    color: "bg-green-100 text-green-800",  icon: <CheckCircle2 className="h-3 w-3" /> },
  declined:  { label: "Declined",  color: "bg-red-100 text-red-800",     icon: <XCircle className="h-3 w-3" /> },
  withdrawn: { label: "Withdrawn", color: "bg-gray-100 text-gray-600",   icon: <XCircle className="h-3 w-3" /> },
};

const ROOM_STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  open:        { label: "Open",        color: "bg-green-100 text-green-800" },
  soft_closed: { label: "Soft Closed", color: "bg-yellow-100 text-yellow-800" },
  closed:      { label: "Closed",      color: "bg-gray-100 text-gray-600" },
  cancelled:   { label: "Cancelled",   color: "bg-red-100 text-red-800" },
};

const ACTIVITY_ICONS: Record<string, React.ReactNode> = {
  room_created:          <Building2 className="h-4 w-4 text-blue-600" />,
  participant_invited:   <Users className="h-4 w-4 text-blue-500" />,
  participant_committed: <CheckCircle2 className="h-4 w-4 text-purple-600" />,
  participant_funded:    <DollarSign className="h-4 w-4 text-green-600" />,
  participant_declined:  <XCircle className="h-4 w-4 text-red-500" />,
  participant_withdrawn: <XCircle className="h-4 w-4 text-gray-500" />,
  participant_removed:   <XCircle className="h-4 w-4 text-gray-500" />,
  status_updated:        <Activity className="h-4 w-4 text-gray-500" />,
  note_posted:           <MessageSquare className="h-4 w-4 text-blue-400" />,
  room_closed:           <CheckCircle2 className="h-4 w-4 text-gray-600" />,
  room_cancelled:        <XCircle className="h-4 w-4 text-red-600" />,
};

// ─── Create Room Dialog ───────────────────────────────────────────────────────
function CreateRoomDialog({
  open,
  onClose,
  dealId,
  loanAmount,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  dealId: number;
  loanAmount: number;
  onSuccess: () => void;
}) {
  const utils = trpc.useUtils();
  const [form, setForm] = useState({
    roomName: "",
    description: "",
    leadLenderPct: "50",
    closingDeadline: "",
  });

  const createRoom = trpc.syndication.createRoom.useMutation({
    onSuccess: () => {
      toast.success("Syndication room created!");
      utils.syndication.getRoom.invalidate({ dealId });
      onSuccess();
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });

  const leadLenderAmount = Math.round(loanAmount * (parseFloat(form.leadLenderPct || "0") / 100));
  const targetSyndicatedAmount = loanAmount - leadLenderAmount;

  function handleSubmit() {
    if (!form.roomName.trim()) return toast.error("Room name is required.");
    if (targetSyndicatedAmount <= 0) return toast.error("Syndicated amount must be positive.");
    createRoom.mutate({
      dealId,
      roomName: form.roomName,
      description: form.description || undefined,
      totalLoanAmount: loanAmount,
      leadLenderAmount,
      targetSyndicatedAmount,
      closingDeadline: form.closingDeadline || undefined,
    });
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-indigo-600" />
            Open Syndication Room
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1">
            <Label>Room Name *</Label>
            <Input
              placeholder="e.g. 123 Main St Bridge Loan — Co-Lender Room"
              value={form.roomName}
              onChange={(e) => setForm(f => ({ ...f, roomName: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <Label>Description</Label>
            <Textarea
              placeholder="Deal summary for co-lenders…"
              rows={2}
              value={form.description}
              onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Total Loan Amount</Label>
              <div className="rounded-md border bg-muted px-3 py-2 text-sm font-medium">{fmtUsd(loanAmount)}</div>
            </div>
            <div className="space-y-1">
              <Label>Lead Lender Retention %</Label>
              <Input
                type="number"
                min="1"
                max="99"
                value={form.leadLenderPct}
                onChange={(e) => setForm(f => ({ ...f, leadLenderPct: e.target.value }))}
              />
            </div>
          </div>
          <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Lead lender retains:</span>
              <span className="font-semibold">{fmtUsd(leadLenderAmount)} ({form.leadLenderPct}%)</span>
            </div>
            <div className="flex justify-between mt-1">
              <span className="text-muted-foreground">Target to syndicate:</span>
              <span className="font-semibold text-indigo-700">{fmtUsd(targetSyndicatedAmount)} ({(100 - parseFloat(form.leadLenderPct || "0")).toFixed(0)}%)</span>
            </div>
          </div>
          <div className="space-y-1">
            <Label>Closing Deadline (optional)</Label>
            <Input
              type="date"
              value={form.closingDeadline}
              onChange={(e) => setForm(f => ({ ...f, closingDeadline: e.target.value }))}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={createRoom.isPending}>
            {createRoom.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Open Room
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Invite Participant Dialog ────────────────────────────────────────────────
function InviteDialog({
  open,
  onClose,
  syndicationId,
  totalLoanAmount,
  remainingAmount,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  syndicationId: number;
  totalLoanAmount: number;
  remainingAmount: number;
  onSuccess: () => void;
}) {
  const utils = trpc.useUtils();
  const [form, setForm] = useState({
    lenderName: "",
    lenderEmail: "",
    lenderPhone: "",
    lenderType: "individual" as "individual" | "fund" | "bank" | "family_office" | "other",
    participationPct: "",
    notes: "",
  });

  const pctNum = parseFloat(form.participationPct || "0");
  const commitmentAmount = Math.round(totalLoanAmount * (pctNum / 100));

  const invite = trpc.syndication.inviteParticipant.useMutation({
    onSuccess: () => {
      toast.success(`${form.lenderName} invited to the syndication room.`);
      utils.syndication.getRoom.invalidate();
      onSuccess();
      onClose();
      setForm({ lenderName: "", lenderEmail: "", lenderPhone: "", lenderType: "individual", participationPct: "", notes: "" });
    },
    onError: (e) => toast.error(e.message),
  });

  function handleSubmit() {
    if (!form.lenderName.trim()) return toast.error("Lender name is required.");
    if (!form.participationPct || pctNum <= 0) return toast.error("Participation % is required.");
    if (commitmentAmount > remainingAmount) return toast.error("Commitment exceeds remaining unfilled amount.");
    invite.mutate({
      syndicationId,
      lenderName: form.lenderName,
      lenderEmail: form.lenderEmail || undefined,
      lenderPhone: form.lenderPhone || undefined,
      lenderType: form.lenderType,
      participationPct: Math.round(pctNum * 100), // convert to basis points
      commitmentAmount,
      notes: form.notes || undefined,
    });
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-indigo-600" />
            Invite Co-Lender
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 space-y-1">
              <Label>Lender Name *</Label>
              <Input
                placeholder="e.g. Acme Capital Partners"
                value={form.lenderName}
                onChange={(e) => setForm(f => ({ ...f, lenderName: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>Email</Label>
              <Input
                type="email"
                placeholder="partner@lender.com"
                value={form.lenderEmail}
                onChange={(e) => setForm(f => ({ ...f, lenderEmail: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>Phone</Label>
              <Input
                placeholder="+1 (555) 000-0000"
                value={form.lenderPhone}
                onChange={(e) => setForm(f => ({ ...f, lenderPhone: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>Lender Type</Label>
              <Select value={form.lenderType} onValueChange={(v) => setForm(f => ({ ...f, lenderType: v as typeof form.lenderType }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="individual">Individual</SelectItem>
                  <SelectItem value="fund">Fund</SelectItem>
                  <SelectItem value="bank">Bank / Institution</SelectItem>
                  <SelectItem value="family_office">Family Office</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Participation % *</Label>
              <Input
                type="number"
                min="0.01"
                max="100"
                step="0.01"
                placeholder="e.g. 25"
                value={form.participationPct}
                onChange={(e) => setForm(f => ({ ...f, participationPct: e.target.value }))}
              />
            </div>
          </div>
          {pctNum > 0 && (
            <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Commitment amount:</span>
                <span className="font-semibold text-indigo-700">{fmtUsd(commitmentAmount)}</span>
              </div>
              <div className="flex justify-between mt-1">
                <span className="text-muted-foreground">Remaining unfilled:</span>
                <span className={`font-semibold ${commitmentAmount > remainingAmount ? "text-red-600" : "text-green-700"}`}>
                  {fmtUsd(remainingAmount - commitmentAmount)}
                </span>
              </div>
            </div>
          )}
          <div className="space-y-1">
            <Label>Notes (optional)</Label>
            <Textarea
              placeholder="Any notes about this co-lender or their participation terms…"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm(f => ({ ...f, notes: e.target.value }))}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={invite.isPending}>
            {invite.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Send Invite
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Post Note Dialog ─────────────────────────────────────────────────────────
function PostNoteDialog({
  open,
  onClose,
  syndicationId,
}: {
  open: boolean;
  onClose: () => void;
  syndicationId: number;
}) {
  const utils = trpc.useUtils();
  const [note, setNote] = useState("");

  const postNote = trpc.syndication.postNote.useMutation({
    onSuccess: () => {
      toast.success("Note posted to deal room.");
      utils.syndication.getRoom.invalidate();
      setNote("");
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-blue-600" />
            Post Note to Deal Room
          </DialogTitle>
        </DialogHeader>
        <Textarea
          placeholder="Share an update with co-lenders…"
          rows={4}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => postNote.mutate({ syndicationId, note })} disabled={!note.trim() || postNote.isPending}>
            {postNote.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Post Note
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main SyndicationTab ──────────────────────────────────────────────────────
export function SyndicationTab({ dealId, loanAmount }: SyndicationTabProps) {
  const utils = trpc.useUtils();
  const [showCreateRoom, setShowCreateRoom] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [showPostNote, setShowPostNote] = useState(false);

  const { data: room, isLoading } = trpc.syndication.getRoom.useQuery({ dealId });

  const updateParticipant = trpc.syndication.updateParticipant.useMutation({
    onSuccess: () => {
      toast.success("Participant status updated.");
      utils.syndication.getRoom.invalidate({ dealId });
    },
    onError: (e) => toast.error(e.message),
  });

  const removeParticipant = trpc.syndication.removeParticipant.useMutation({
    onSuccess: () => {
      toast.success("Participant removed.");
      utils.syndication.getRoom.invalidate({ dealId });
    },
    onError: (e) => toast.error(e.message),
  });

  const updateRoomStatus = trpc.syndication.updateRoomStatus.useMutation({
    onSuccess: () => {
      toast.success("Room status updated.");
      utils.syndication.getRoom.invalidate({ dealId });
    },
    onError: (e) => toast.error(e.message),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // ── No room yet ─────────────────────────────────────────────────────────────
  if (!room) {
    return (
      <>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-semibold">Deal Syndication</h3>
            <p className="text-sm text-muted-foreground">Invite co-lenders, track commitments, and manage the deal room.</p>
          </div>
        </div>
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16 text-center">
          <Building2 className="h-10 w-10 text-muted-foreground mb-3" />
          <p className="font-medium text-muted-foreground">No syndication room open</p>
          <p className="text-sm text-muted-foreground mt-1 mb-4">Open a room to invite co-lenders and track participation.</p>
          <Button onClick={() => setShowCreateRoom(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Open Syndication Room
          </Button>
        </div>
        <CreateRoomDialog
          open={showCreateRoom}
          onClose={() => setShowCreateRoom(false)}
          dealId={dealId}
          loanAmount={loanAmount}
          onSuccess={() => {}}
        />
      </>
    );
  }

  // ── Room exists ─────────────────────────────────────────────────────────────
  const roomStatusCfg = ROOM_STATUS_CONFIG[room.status] ?? ROOM_STATUS_CONFIG.open;
  const fillPct = room.stats.fillPct;
  const remainingAmount = room.targetSyndicatedAmount - room.syndicatedAmount;
  const isActive = room.status === "open" || room.status === "soft_closed";

  return (
    <>
      {/* ── Room Header ─────────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between mb-5">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-semibold">{room.roomName}</h3>
            <Badge className={roomStatusCfg.color}>{roomStatusCfg.label}</Badge>
          </div>
          {room.description && <p className="text-sm text-muted-foreground mt-0.5">{room.description}</p>}
          {room.closingDeadline && (
            <p className="text-xs text-muted-foreground mt-0.5">
              Closing deadline: {new Date(room.closingDeadline).toLocaleDateString()}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {isActive && (
            <>
              <Button size="sm" variant="outline" onClick={() => setShowPostNote(true)}>
                <MessageSquare className="h-4 w-4 mr-1" />
                Post Note
              </Button>
              <Button size="sm" onClick={() => setShowInvite(true)}>
                <Plus className="h-4 w-4 mr-1" />
                Invite Co-Lender
              </Button>
            </>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="outline">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {room.status === "open" && (
                <DropdownMenuItem onClick={() => updateRoomStatus.mutate({ syndicationId: room.id, status: "soft_closed" })}>
                  Soft Close Room
                </DropdownMenuItem>
              )}
              {(room.status === "open" || room.status === "soft_closed") && (
                <DropdownMenuItem onClick={() => updateRoomStatus.mutate({ syndicationId: room.id, status: "closed" })}>
                  Close Room
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              {room.status !== "cancelled" && (
                <DropdownMenuItem
                  className="text-red-600"
                  onClick={() => updateRoomStatus.mutate({ syndicationId: room.id, status: "cancelled" })}
                >
                  Cancel Room
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* ── Capital Stack Summary ────────────────────────────────────────────── */}
      <div className="grid grid-cols-4 gap-3 mb-5">
        <div className="rounded-lg border p-3">
          <p className="text-xs text-muted-foreground uppercase tracking-wide">Total Loan</p>
          <p className="text-lg font-bold mt-0.5">{fmtUsd(room.totalLoanAmount)}</p>
        </div>
        <div className="rounded-lg border p-3">
          <p className="text-xs text-muted-foreground uppercase tracking-wide">Lead Lender</p>
          <p className="text-lg font-bold mt-0.5">{fmtUsd(room.leadLenderAmount)}</p>
          <p className="text-xs text-muted-foreground">{fmtPct(Math.round((room.leadLenderAmount / room.totalLoanAmount) * 10000))}</p>
        </div>
        <div className="rounded-lg border p-3">
          <p className="text-xs text-muted-foreground uppercase tracking-wide">Committed</p>
          <p className="text-lg font-bold mt-0.5 text-purple-700">{fmtUsd(room.syndicatedAmount)}</p>
          <p className="text-xs text-muted-foreground">{fillPct}% of target</p>
        </div>
        <div className="rounded-lg border p-3">
          <p className="text-xs text-muted-foreground uppercase tracking-wide">Remaining</p>
          <p className={`text-lg font-bold mt-0.5 ${remainingAmount <= 0 ? "text-green-700" : "text-orange-600"}`}>
            {remainingAmount <= 0 ? "Fully Filled" : fmtUsd(remainingAmount)}
          </p>
        </div>
      </div>

      {/* ── Fill Progress Bar ────────────────────────────────────────────────── */}
      <div className="mb-5">
        <div className="flex justify-between text-xs text-muted-foreground mb-1">
          <span>Syndication Progress</span>
          <span>{fillPct}% filled ({fmtUsd(room.syndicatedAmount)} of {fmtUsd(room.targetSyndicatedAmount)})</span>
        </div>
        <div className="h-2.5 rounded-full bg-muted overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${fillPct >= 100 ? "bg-green-500" : fillPct >= 75 ? "bg-blue-500" : "bg-indigo-400"}`}
            style={{ width: `${Math.min(100, fillPct)}%` }}
          />
        </div>
      </div>

      {/* ── Participant Stats ────────────────────────────────────────────────── */}
      <div className="flex gap-4 mb-5 text-sm">
        {[
          { label: "Invited", count: room.stats.invited, color: "text-blue-600" },
          { label: "Reviewing", count: room.stats.reviewing, color: "text-yellow-600" },
          { label: "Committed", count: room.stats.committed, color: "text-purple-600" },
          { label: "Funded", count: room.stats.funded, color: "text-green-600" },
          { label: "Declined", count: room.stats.declined, color: "text-red-500" },
        ].map(s => (
          <div key={s.label} className="flex items-center gap-1">
            <span className={`font-semibold ${s.color}`}>{s.count}</span>
            <span className="text-muted-foreground">{s.label}</span>
          </div>
        ))}
      </div>

      {/* ── Participants Table ───────────────────────────────────────────────── */}
      <div className="rounded-lg border mb-5 overflow-hidden">
        <div className="bg-muted/40 px-4 py-2 border-b flex items-center justify-between">
          <span className="text-sm font-medium">Co-Lenders ({room.participants.length})</span>
          {isActive && (
            <Button size="sm" variant="ghost" onClick={() => setShowInvite(true)}>
              <Plus className="h-3.5 w-3.5 mr-1" />
              Add
            </Button>
          )}
        </div>
        {room.participants.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <Users className="h-8 w-8 text-muted-foreground mb-2" />
            <p className="text-sm text-muted-foreground">No co-lenders invited yet.</p>
            {isActive && (
              <Button size="sm" variant="outline" className="mt-3" onClick={() => setShowInvite(true)}>
                <Plus className="h-4 w-4 mr-1" />
                Invite First Co-Lender
              </Button>
            )}
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/20 text-xs text-muted-foreground uppercase tracking-wide">
                <th className="text-left px-4 py-2">Lender</th>
                <th className="text-left px-4 py-2">Type</th>
                <th className="text-right px-4 py-2">Participation</th>
                <th className="text-right px-4 py-2">Commitment</th>
                <th className="text-right px-4 py-2">Funded</th>
                <th className="text-left px-4 py-2">Status</th>
                <th className="px-4 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {room.participants.map((p) => {
                const statusCfg = STATUS_CONFIG[p.status] ?? STATUS_CONFIG.invited;
                return (
                  <tr key={p.id} className="border-b last:border-0 hover:bg-muted/10">
                    <td className="px-4 py-3">
                      <div className="font-medium">{p.lenderName}</div>
                      {p.lenderEmail && <div className="text-xs text-muted-foreground">{p.lenderEmail}</div>}
                    </td>
                    <td className="px-4 py-3 capitalize text-muted-foreground">{p.lenderType.replace("_", " ")}</td>
                    <td className="px-4 py-3 text-right font-mono">{fmtPct(p.participationPct)}</td>
                    <td className="px-4 py-3 text-right font-mono">{fmtUsd(p.commitmentAmount)}</td>
                    <td className="px-4 py-3 text-right font-mono text-green-700">
                      {p.fundedAmount > 0 ? fmtUsd(p.fundedAmount) : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge className={`${statusCfg.color} flex items-center gap-1 w-fit`}>
                        {statusCfg.icon}
                        {statusCfg.label}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      {isActive && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button size="icon" variant="ghost" className="h-7 w-7">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {p.status === "invited" && (
                              <DropdownMenuItem onClick={() => updateParticipant.mutate({ participantId: p.id, status: "reviewing" })}>
                                Mark as Reviewing
                              </DropdownMenuItem>
                            )}
                            {(p.status === "invited" || p.status === "reviewing") && (
                              <DropdownMenuItem onClick={() => updateParticipant.mutate({ participantId: p.id, status: "committed" })}>
                                Mark as Committed
                              </DropdownMenuItem>
                            )}
                            {p.status === "committed" && (
                              <DropdownMenuItem onClick={() => updateParticipant.mutate({ participantId: p.id, status: "funded", fundedAmount: p.commitmentAmount })}>
                                Mark as Funded
                              </DropdownMenuItem>
                            )}
                            {(p.status === "invited" || p.status === "reviewing") && (
                              <DropdownMenuItem onClick={() => updateParticipant.mutate({ participantId: p.id, status: "declined" })}>
                                Mark as Declined
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-red-600"
                              onClick={() => removeParticipant.mutate({ participantId: p.id })}
                            >
                              Remove
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* ── Activity Feed ────────────────────────────────────────────────────── */}
      <div className="rounded-lg border overflow-hidden">
        <div className="bg-muted/40 px-4 py-2 border-b flex items-center justify-between">
          <span className="text-sm font-medium">Deal Room Activity</span>
          {isActive && (
            <Button size="sm" variant="ghost" onClick={() => setShowPostNote(true)}>
              <MessageSquare className="h-3.5 w-3.5 mr-1" />
              Post Note
            </Button>
          )}
        </div>
        {room.activity.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">No activity yet.</div>
        ) : (
          <div className="divide-y">
            {room.activity.map((entry) => (
              <div key={entry.id} className="flex gap-3 px-4 py-3">
                <div className="mt-0.5 flex-shrink-0">
                  {ACTIVITY_ICONS[entry.activityType] ?? <Activity className="h-4 w-4 text-gray-400" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm">{entry.description}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{formatActivityDate(entry.createdAt)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Dialogs ──────────────────────────────────────────────────────────── */}
      <InviteDialog
        open={showInvite}
        onClose={() => setShowInvite(false)}
        syndicationId={room.id}
        totalLoanAmount={room.totalLoanAmount}
        remainingAmount={Math.max(0, remainingAmount)}
        onSuccess={() => {}}
      />
      <PostNoteDialog
        open={showPostNote}
        onClose={() => setShowPostNote(false)}
        syndicationId={room.id}
      />
    </>
  );
}
