import { useState } from "react";
import { useModuleAccess } from "@/hooks/useModuleAccess";
import { UpgradePrompt } from "@/components/UpgradePrompt";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Share2, Plus, Search, Users, DollarSign, Calendar,
  ChevronRight, RefreshCw, Building2, Percent, AlertTriangle,
} from "lucide-react";
import { PageHelpButton } from "@/components/PageHelpButton";

// ─── Types ────────────────────────────────────────────────────────────────────

type Room = {
  id: number;
  dealId: number | null;
  name: string;
  description: string | null;
  status: string;
  leadLenderId: number;
  targetAmount: string | null;
  fundedAmount: string | null;
  minParticipation: string | null;
  maxParticipation: string | null;
  closingDeadline: number | null;
  createdAt: number;
  participantCount?: number;
  dealTitle?: string | null;
};

// ─── Status helpers ───────────────────────────────────────────────────────────

const STATUS_COLORS: Record<string, string> = {
  open: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  in_progress: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  closed: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400",
  cancelled: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
};

const STATUS_LABELS: Record<string, string> = {
  open: "Open",
  in_progress: "In Progress",
  closed: "Closed",
  cancelled: "Cancelled",
};

function fmt(n: string | null | undefined): string {
  if (!n) return "—";
  const num = parseFloat(n as any);
  if (isNaN(num)) return "—";
  // amounts are stored in cents on the server
  return new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 }).format(num / 100);
}

function fmtDate(ts: number | null | undefined): string {
  if (!ts) return "—";
  return new Date(ts).toLocaleDateString("en-CA", { year: "numeric", month: "short", day: "numeric" });
}

// ─── Create Room Dialog ───────────────────────────────────────────────────────

function CreateRoomDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [form, setForm] = useState({
    dealId: "",
    roomName: "",
    description: "",
    totalLoanAmount: "",
    leadLenderAmount: "",
    targetSyndicatedAmount: "",
    closingDeadline: "",
  });

  // Fetch funded deals for the deal selector
  const { data: dealsData } = trpc.deals.list.useQuery({ stage: "funded", page: 1, limit: 50 }, { staleTime: 30000 });
  const fundedDeals = (dealsData as any)?.data ?? [];

  const utils = trpc.useUtils();
  const createMutation = trpc.syndication.createRoom.useMutation({
    onSuccess: () => {
      toast.success("Syndication room created");
      utils.syndication.listRooms.invalidate();
      onCreated();
      onClose();
      setForm({ dealId: "", roomName: "", description: "", totalLoanAmount: "", leadLenderAmount: "", targetSyndicatedAmount: "", closingDeadline: "" });
    },
    onError: (err) => toast.error(err.message || "Failed to create room"),
  });

  const handleSubmit = () => {
    if (!form.dealId) { toast.error("Please select a funded deal"); return; }
    if (!form.roomName.trim()) { toast.error("Room name is required"); return; }
    if (!form.totalLoanAmount) { toast.error("Total loan amount is required"); return; }
    if (!form.leadLenderAmount) { toast.error("Lead lender amount is required"); return; }
    if (!form.targetSyndicatedAmount) { toast.error("Target syndicated amount is required"); return; }
    createMutation.mutate({
      dealId: parseInt(form.dealId),
      roomName: form.roomName.trim(),
      description: form.description || undefined,
      totalLoanAmount: Math.round(parseFloat(form.totalLoanAmount) * 100),
      leadLenderAmount: Math.round(parseFloat(form.leadLenderAmount) * 100),
      targetSyndicatedAmount: Math.round(parseFloat(form.targetSyndicatedAmount) * 100),
      closingDeadline: form.closingDeadline || undefined,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Share2 className="w-5 h-5 text-primary" />
            Create Syndication Room
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div>
            <Label>Deal <span className="text-destructive">*</span></Label>
            <Select value={form.dealId} onValueChange={(v) => setForm(f => ({ ...f, dealId: v }))}>
              <SelectTrigger className="mt-1">
                <SelectValue placeholder="Select a funded deal…" />
              </SelectTrigger>
              <SelectContent>
                {fundedDeals.length === 0 && (
                  <SelectItem value="__none__" disabled>No funded deals available</SelectItem>
                )}
                {fundedDeals.map((d: any) => (
                  <SelectItem key={d.id} value={String(d.id)}>
                    {d.borrowerFirstName} {d.borrowerLastName} — {d.loanNumber}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Room Name <span className="text-destructive">*</span></Label>
            <Input
              className="mt-1"
              placeholder="e.g. 123 Main St — Senior Tranche"
              value={form.roomName}
              onChange={(e) => setForm(f => ({ ...f, roomName: e.target.value }))}
            />
          </div>
          <div>
            <Label>Description</Label>
            <Textarea
              className="mt-1 resize-none"
              rows={2}
              placeholder="Brief overview of the deal and participation terms…"
              value={form.description}
              onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label>Total Loan ($) <span className="text-destructive">*</span></Label>
              <Input
                className="mt-1"
                type="number"
                min="0"
                placeholder="e.g. 350000"
                value={form.totalLoanAmount}
                onChange={(e) => setForm(f => ({ ...f, totalLoanAmount: e.target.value }))}
              />
            </div>
            <div>
              <Label>Lead Lender ($) <span className="text-destructive">*</span></Label>
              <Input
                className="mt-1"
                type="number"
                min="0"
                placeholder="e.g. 175000"
                value={form.leadLenderAmount}
                onChange={(e) => setForm(f => ({ ...f, leadLenderAmount: e.target.value }))}
              />
            </div>
            <div>
              <Label>Target Syndicated ($) <span className="text-destructive">*</span></Label>
              <Input
                className="mt-1"
                type="number"
                min="0"
                placeholder="e.g. 175000"
                value={form.targetSyndicatedAmount}
                onChange={(e) => setForm(f => ({ ...f, targetSyndicatedAmount: e.target.value }))}
              />
            </div>
          </div>
          <div>
            <Label>Closing Date</Label>
            <Input
              className="mt-1"
              type="date"
              value={form.closingDeadline}
              onChange={(e) => setForm(f => ({ ...f, closingDeadline: e.target.value }))}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={createMutation.isPending}>
            {createMutation.isPending ? "Creating…" : "Create Room"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Room Card ────────────────────────────────────────────────────────────────

function RoomCard({ room, onClick }: { room: Room; onClick: () => void }) {
  const pct = room.targetAmount && room.fundedAmount
    ? Math.min(100, Math.round((parseFloat(room.fundedAmount) / parseFloat(room.targetAmount)) * 100))
    : null;

  return (
    <Card
      className="cursor-pointer hover:shadow-md transition-shadow border border-border"
      onClick={onClick}
    >
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <CardTitle className="text-base font-semibold truncate">{(room as any).roomName ?? (room as any).name}</CardTitle>
            {room.dealTitle && (
              <p className="text-xs text-muted-foreground mt-0.5 truncate flex items-center gap-1">
                <Building2 className="w-3 h-3 flex-shrink-0" />
                {room.dealTitle}
              </p>
            )}
          </div>
          <Badge className={`text-xs shrink-0 ${STATUS_COLORS[room.status] ?? "bg-gray-100 text-gray-700"}`}>
            {STATUS_LABELS[room.status] ?? room.status}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {room.description && (
          <p className="text-sm text-muted-foreground line-clamp-2">{room.description}</p>
        )}
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <DollarSign className="w-3.5 h-3.5 text-primary/70" />
            <span className="font-medium text-foreground">{fmt((room as any).targetSyndicatedAmount ?? (room as any).targetAmount)}</span>
            <span className="text-xs">target</span>
          </div>
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Users className="w-3.5 h-3.5 text-primary/70" />
            <span className="font-medium text-foreground">{room.participantCount ?? 0}</span>
            <span className="text-xs">participants</span>
          </div>
          {room.minParticipation && room.maxParticipation && (
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Percent className="w-3.5 h-3.5 text-primary/70" />
              <span className="text-xs">{room.minParticipation}% – {room.maxParticipation}% participation</span>
            </div>
          )}
          {room.closingDeadline && (() => {
            const msUntilDeadline = room.closingDeadline! - Date.now();
            const daysUntilDeadline = msUntilDeadline / (24 * 60 * 60 * 1000);
            const isExpiringSoon = daysUntilDeadline >= 0 && daysUntilDeadline <= 7;
            return (
              <div className={`flex items-center gap-1.5 ${isExpiringSoon ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground"}`}>
                {isExpiringSoon
                  ? <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                  : <Calendar className="w-3.5 h-3.5 text-primary/70" />}
                <span className="text-xs">
                  {isExpiringSoon
                    ? `Deadline in ${Math.ceil(daysUntilDeadline)} day${Math.ceil(daysUntilDeadline) !== 1 ? "s" : ""}`
                    : `Closes ${fmtDate(room.closingDeadline)}`}
                </span>
              </div>
            );
          })()}
        </div>
        {pct !== null && (
          <div>
            <div className="flex justify-between text-xs text-muted-foreground mb-1">
              <span>Funded</span>
              <span>{fmt(room.fundedAmount)} / {fmt(room.targetAmount)} ({pct}%)</span>
            </div>
            <div className="h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        )}
        <div className="flex items-center justify-between pt-1">
          <span className="text-xs text-muted-foreground">Created {fmtDate(room.createdAt)}</span>
          <ChevronRight className="w-4 h-4 text-muted-foreground" />
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function SyndicationRooms() {
  const [, navigate] = useLocation();
  const { hasModule: hasSyndication, isLoading: syndicationLoading } = useModuleAccess("syndication");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);

  const { data, isLoading, refetch } = trpc.syndication.listRooms.useQuery(
    {
      status: statusFilter === "all" ? undefined : statusFilter,
      search: search || undefined,
      page,
      pageSize: 12,
    },
    { placeholderData: 'keepPrevious' as any }
  );

  const rooms: Room[] = (data?.rooms ?? []) as Room[];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 12);

  if (syndicationLoading) return null;
  if (!hasSyndication) return <UpgradePrompt module="syndication" />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-bold flex items-center gap-2">
            <Share2 className="w-6 h-6 text-primary" />
            Syndication Rooms
          </h1>
            <PageHelpButton />
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Co-lending workspaces — manage participation, agreements, and shared documents.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="w-4 h-4 mr-1" />
            Refresh
          </Button>
          <Button size="sm" onClick={() => setShowCreate(true)}>
            <Plus className="w-4 h-4 mr-1" />
            New Room
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search rooms…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="open">Open</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="closed">Closed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
        {total > 0 && (
          <span className="text-sm text-muted-foreground ml-auto">
            {total} room{total !== 1 ? "s" : ""}
          </span>
        )}
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-52 rounded-xl bg-muted animate-pulse" />
          ))}
        </div>
      ) : rooms.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Share2 className="w-12 h-12 text-muted-foreground/30 mb-4" />
          <h3 className="text-lg font-semibold text-muted-foreground">No syndication rooms found</h3>
          <p className="text-sm text-muted-foreground mt-1 max-w-sm">
            Create your first co-lending room to invite lender participants and manage deal syndication.
          </p>
          <Button className="mt-4" onClick={() => setShowCreate(true)}>
            <Plus className="w-4 h-4 mr-1" />
            Create First Room
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {rooms.map((room) => (
            <RoomCard
              key={room.id}
              room={room}
              onClick={() => navigate(`/syndication/${room.id}`)}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage(p => p - 1)}
          >
            Previous
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage(p => p + 1)}
          >
            Next
          </Button>
        </div>
      )}

      <CreateRoomDialog
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={() => {}}
      />
    </div>
  );
}
