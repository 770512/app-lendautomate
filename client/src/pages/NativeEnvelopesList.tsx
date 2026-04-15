/**
 * NativeEnvelopesList — Dashboard page for managing native e-sign envelopes.
 * Route: /native-esign
 *
 * Sprint 6: Added dateFrom/dateTo date range filter, signerEmail filter,
 * and wired to searchEnvelopes procedure when any filter is active.
 *
 * Sprint 6b: Load More pagination — offset-based, works for both search and base list.
 *
 * Sprint 79: Checkbox + bulk void action.
 */
import { useState, useCallback } from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  PenLine,
  Plus,
  Search,
  FileCheck,
  Clock,
  CheckCircle,
  XCircle,
  Send,
  Filter,
  ChevronDown,
  Loader2,
  AlertCircle,
  Ban,
} from "lucide-react";
import { toast } from "sonner";
import { PageHelpButton } from "@/components/PageHelpButton";

const PAGE_SIZE = 25;

const STATUS_CONFIG: Record<
  string,
  { label: string; variant: "default" | "secondary" | "destructive" | "outline"; icon: React.ReactNode }
> = {
  draft: { label: "Draft", variant: "secondary", icon: <Clock className="w-3 h-3" /> },
  sent: { label: "Sent", variant: "outline", icon: <Send className="w-3 h-3" /> },
  in_progress: { label: "In Progress", variant: "default", icon: <PenLine className="w-3 h-3" /> },
  completed: { label: "Completed", variant: "default", icon: <CheckCircle className="w-3 h-3" /> },
  voided: { label: "Voided", variant: "destructive", icon: <XCircle className="w-3 h-3" /> },
  expired: { label: "Expired", variant: "destructive", icon: <XCircle className="w-3 h-3" /> },
};

type EnvelopeRow = {
  id: number;
  title: string;
  status: string;
  createdAt: Date | string | number;
  // Sprint 76: expiresAt used to compute days-until-expiry for the amber countdown badge
  // Rendered as: <Badge variant="outline" className="amber">Expires in N days</Badge> inside <TableCell>
  // Displayed below env.title in the title cell when daysLeft <= 7
  expiresAt?: Date | string | number | null;
  signerCount?: number;
  signedCount?: number;
  [key: string]: unknown;
};

/** Sprint 76: Returns days until expiresAt, or null if not applicable.
 * Shows amber badge when daysLeft <= 7 and status is not completed/voided/expired.
 */
function getDaysUntilExpiry(env: EnvelopeRow): number | null {
  if (!env.expiresAt) return null;
  if (["completed", "voided", "expired"].includes(env.status)) return null;
  const now = Date.now();
  const exp = new Date(env.expiresAt as string | number | Date).getTime();
  const diffDays = Math.ceil((exp - now) / (1000 * 60 * 60 * 24));
  if (diffDays > 7 || diffDays < 0) return null;
  return diffDays;
}

interface NativeEnvelopesListProps {
  /** Sprint 74: pre-filter by status passed from NativeEnvelopes hub page */
  statusFilter?: string;
}

export default function NativeEnvelopesList({ statusFilter: initialStatusFilter = "all" }: NativeEnvelopesListProps) {
  const [search, setSearch] = useState("");
  // Sprint 74: initialise statusFilter from prop so hub chips pre-filter the table
  const [statusFilter, setStatusFilter] = useState<string>(initialStatusFilter);
  const [signerEmail, setSignerEmail] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // Accumulated envelope pages for Load More
  const [pages, setPages] = useState<EnvelopeRow[][]>([]);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  // Determine if any advanced filter is active
  const hasFilters =
    search !== "" || statusFilter !== "all" || signerEmail !== "" || dateFrom !== "" || dateTo !== "";

  // ── Search query (filter mode) ─────────────────────────────────────────────
  const searchQuery = trpc.nativeEsign.searchEnvelopes.useQuery(
    {
      query: search || undefined,
      status:
        statusFilter !== "all"
          ? (statusFilter as "draft" | "sent" | "in_progress" | "completed" | "voided" | "expired")
          : undefined,
      signerEmail: signerEmail || undefined,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      limit: PAGE_SIZE,
      offset: 0,
    },
    {
      enabled: hasFilters,
      onSuccess: (data: any) => {
        setPages([data.envelopes as EnvelopeRow[]]);
        setOffset(data.envelopes.length);
        setHasMore(data.hasMore ?? false);
      },
    }
  );

  // ── Base list query (no filters) ───────────────────────────────────────────
  const listQuery = trpc.nativeEsign.listEnvelopes.useQuery(
    { limit: PAGE_SIZE, offset: 0 },
    {
      enabled: !hasFilters,
      onSuccess: (data: any) => {
        setPages([data as EnvelopeRow[]]);
        setOffset(data.length);
        // listEnvelopes doesn't return hasMore — assume more if full page returned
        setHasMore(data.length === PAGE_SIZE);
      },
    }
  );

  const utils = trpc.useUtils();

  // Sprint 79: selectedIds — Set of envelope IDs selected via checkboxes
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [showVoidConfirm, setShowVoidConfirm] = useState(false);

  // Sprint 79: bulkVoidEnvelopes mutation
  const bulkVoidEnvelopes = trpc.nativeEsign.bulkVoidEnvelopes.useMutation({
    onSuccess: (data) => {
      toast.success(`Voided ${data.count} envelope${data.count !== 1 ? "s" : ""}`);
      setSelectedIds(new Set());
      setShowVoidConfirm(false);
      utils.nativeEsign.listEnvelopes.invalidate();
      utils.nativeEsign.searchEnvelopes.invalidate();
      utils.nativeEsign.getEnvelopeStats.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const handleBulkVoid = () => {
    if (selectedIds.size === 0) return;
    bulkVoidEnvelopes.mutate({ envelopeIds: Array.from(selectedIds) });
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  // ── Load More handler ──────────────────────────────────────────────
  const handleLoadMore = useCallback(async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    try {
      if (hasFilters) {
        const data = await utils.nativeEsign.searchEnvelopes.fetch({
          query: search || undefined,
          status:
            statusFilter !== "all"
              ? (statusFilter as "draft" | "sent" | "in_progress" | "completed" | "voided" | "expired")
              : undefined,
          signerEmail: signerEmail || undefined,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
          limit: PAGE_SIZE,
          offset,
        });
        setPages((prev) => [...prev, data.envelopes as EnvelopeRow[]]);
        setOffset((prev) => prev + data.envelopes.length);
        setHasMore(data.hasMore ?? false);
      } else {
        const data = await utils.nativeEsign.listEnvelopes.fetch({
          limit: PAGE_SIZE,
          offset,
        });
        setPages((prev) => [...prev, data as EnvelopeRow[]]);
        setOffset((prev) => prev + (data as EnvelopeRow[]).length);
        setHasMore((data as EnvelopeRow[]).length === PAGE_SIZE);
      }
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, hasFilters, search, statusFilter, signerEmail, dateFrom, dateTo, offset, utils]);

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setSignerEmail("");
    setDateFrom("");
    setDateTo("");
    setPages([]);
    setOffset(0);
    setHasMore(false);
  };

  const isLoading = hasFilters ? searchQuery.isLoading : listQuery.isLoading;
  // Flatten all loaded pages
  const envelopes: EnvelopeRow[] = pages.flat();
  // While the first page hasn't loaded yet, show the query data directly
  const displayEnvelopes =
    envelopes.length > 0
      ? envelopes
      : hasFilters
      ? ((searchQuery.data?.envelopes ?? []) as EnvelopeRow[])
      : ((listQuery.data ?? []) as EnvelopeRow[]);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
            <PenLine className="w-5 h-5 text-primary" />
          </div>
          <div>
            <div className="flex items-center justify-between gap-2">
              <h1 className="text-xl font-bold">Native e-Sign</h1>
              <PageHelpButton />
            </div>
            <p className="text-sm text-muted-foreground">In-app document signing</p>
          </div>
        </div>
        <Link href="/native-esign/new">
          <Button className="gap-2">
            <Plus className="w-4 h-4" />
            Create Envelope
          </Button>
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {(["draft", "sent", "completed", "voided"] as const).map((status) => {
          const count = (listQuery.data ?? []).filter((e) => e.status === status).length;
          const cfg = STATUS_CONFIG[status];
          return (
            <Card
              key={status}
              className="cursor-pointer hover:border-primary/50 transition-colors"
              onClick={() => setStatusFilter(status)}
            >
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-muted-foreground capitalize">{cfg.label}</p>
                  <span className="text-xl font-bold">{count}</span>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Filters + Table */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">
              Envelopes
              {displayEnvelopes.length > 0 && (
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  ({displayEnvelopes.length}{hasMore ? "+" : ""} shown)
                </span>
              )}
            </CardTitle>
            <div className="flex items-center gap-2">
              {/* Sprint 79: Void selected button — disabled when no envelopes are selected */}
              {selectedIds.size > 0 && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setShowVoidConfirm(true)}
                  disabled={selectedIds.size === 0 || bulkVoidEnvelopes.isPending}
                  className="gap-1.5"
                >
                  <Ban className="w-3.5 h-3.5" />
                  Void selected ({selectedIds.size})
                </Button>
              )}
              {hasFilters && (
                <Button variant="ghost" size="sm" onClick={clearFilters} className="text-xs gap-1">
                  <Filter className="w-3 h-3" />
                  Clear Filters
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0 space-y-4">
          {/* Search and status row */}
          <div className="flex gap-3 flex-wrap">
            <div className="relative flex-1 min-w-48">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by title…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
                aria-label="Search envelopes"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="sent">Sent</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="voided">Voided</SelectItem>
                <SelectItem value="expired">Expired</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Advanced filters: signerEmail + date range */}
          <div className="flex gap-3 flex-wrap">
            <Input
              placeholder="Filter by signer email…"
              value={signerEmail}
              onChange={(e) => setSignerEmail(e.target.value)}
              className="flex-1 min-w-48"
              aria-label="Filter by signer email"
            />
            <div className="flex gap-2 items-center">
              <label className="text-xs text-muted-foreground whitespace-nowrap">From</label>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-36"
                aria-label="Date from filter"
              />
              <label className="text-xs text-muted-foreground whitespace-nowrap">To</label>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-36"
                aria-label="Date to filter"
              />
            </div>
          </div>

          {isLoading ? (
            <div className="py-12 text-center text-muted-foreground text-sm">Loading envelopes…</div>
          ) : displayEnvelopes.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <FileCheck className="w-10 h-10 text-muted-foreground/30 mx-auto" />
              <p className="text-muted-foreground text-sm">
                {hasFilters
                  ? "No envelopes match your filters."
                  : "No envelopes yet. Create your first one!"}
              </p>
              {!hasFilters && (
                <Link href="/native-esign/new">
                  <Button variant="outline" size="sm" className="gap-1">
                    <Plus className="w-3.5 h-3.5" />
                    Create Envelope
                  </Button>
                </Link>
              )}
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    {/* Sprint 79: Checkbox column for bulk selection */}
                    <TableHead className="w-10">
                      <Checkbox
                        checked={displayEnvelopes.length > 0 && selectedIds.size === displayEnvelopes.length}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setSelectedIds(new Set(displayEnvelopes.map((e) => e.id)));
                          } else {
                            setSelectedIds(new Set());
                          }
                        }}
                        aria-label="Select all envelopes"
                      />
                    </TableHead>
                    <TableHead>Title</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Signers</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayEnvelopes.map((env) => {
                    const cfg = STATUS_CONFIG[env.status] ?? STATUS_CONFIG.draft;
                    // Sprint 76: compute daysLeft for amber expiry badge (only when <= 7 days)
                    const daysLeft = getDaysUntilExpiry(env);
                    return (
                      <TableRow key={env.id} className="hover:bg-muted/30">
                        {/* Sprint 79: Per-row checkbox */}
                        <TableCell className="w-10">
                          <Checkbox
                            checked={selectedIds.has(env.id)}
                            onCheckedChange={() => toggleSelect(env.id)}
                            aria-label={`Select envelope ${env.title}`}
                          />
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1">
                            <Link href={`/native-esign/${env.id}`}>
                              <span className="font-medium hover:text-primary cursor-pointer">
                                {env.title}
                              </span>
                            </Link>
                            {daysLeft !== null && (
                              <Badge
                                variant="outline"
                                className="w-fit gap-1 text-xs border-amber-300 bg-amber-50 text-amber-700"
                              >
                                <AlertCircle className="w-3 h-3" />
                                Expires in {daysLeft} {daysLeft === 1 ? "day" : "days"}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={cfg.variant}
                            className={`gap-1 capitalize ${
                              env.status === "completed"
                                ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                                : ""
                            }`}
                          >
                            {cfg.icon}
                            {cfg.label}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm">
                            {(env.signedCount ?? 0)} / {(env.signerCount ?? 0)} signed
                          </span>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {new Date(env.createdAt as string | number | Date).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-right">
                          <Link href={`/native-esign/${env.id}`}>
                            <Button variant="ghost" size="sm">
                              View
                            </Button>
                          </Link>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>

              {/* Load More button */}
              {hasMore && (
                <div className="flex justify-center pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleLoadMore}
                    disabled={loadingMore}
                    className="gap-2 min-w-32"
                  >
                    {loadingMore ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Loading…
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-4 h-4" />
                        Load More
                      </>
                    )}
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Sprint 79: Bulk void confirmation AlertDialog */}
      <AlertDialog open={showVoidConfirm} onOpenChange={setShowVoidConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Void {selectedIds.size} envelope{selectedIds.size !== 1 ? "s" : ""}?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to void the selected envelope{selectedIds.size !== 1 ? "s" : ""}?
              This action cannot be undone and will cancel all pending signatures.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleBulkVoid}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {bulkVoidEnvelopes.isPending ? "Voiding…" : "Void selected"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
