import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CheckCircle, XCircle, Clock, RefreshCw, ShieldCheck, ChevronDown, AlertTriangle } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { PageHelpButton } from "@/components/PageHelpButton";

/** Returns how many full days a request has been pending. */
function pendingDays(createdAt: string | Date): number {
  const ms = Date.now() - new Date(createdAt).getTime();
  return Math.floor(ms / (1000 * 60 * 60 * 24));
}

const STATUS_BADGE: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  pending: { label: "Pending", variant: "default" },
  approved: { label: "Approved", variant: "secondary" },
  dismissed: { label: "Dismissed", variant: "outline" },
};

export default function AccessRequestsQueue() {
  const { user } = useAuth();
  const [statusFilter, setStatusFilter] = useState<"pending" | "approved" | "dismissed" | "all">("pending");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const utils = trpc.useUtils();

  const { data: requests = [], isLoading, refetch } = trpc.accessRequests.list.useQuery(
    { status: statusFilter },
    { enabled: !!user }
  );

  // Fetch the tenant's configured SLA threshold (falls back to 3 if not set)
  const tenantId = (user as any)?.tenantId as number | undefined;
  const { data: tenantSettings } = trpc.tenants.getSettings.useQuery(
    { tenantId: tenantId! },
    { enabled: !!tenantId }
  );
  const SLA_DAYS_TENANT: number = (tenantSettings as any)?.accessRequestSlaDays ?? 3;

  const resolveMutation = trpc.accessRequests.resolve.useMutation({
    onSuccess: (data) => {
      toast.success(
        data.resolution === "approved"
          ? "Request approved — resolution email sent to requester."
          : "Request dismissed."
      );
      void refetch();
      void utils.accessRequests.pendingCount.invalidate();
      setSelectedIds([]);
    },
    onError: (err) => toast.error(err.message),
  });

  const bulkResolveMutation = trpc.accessRequests.bulkResolve.useMutation({
    onSuccess: (data) => {
      toast.success(
        `${data.count} request${data.count !== 1 ? "s" : ""} ${data.resolution}.`
      );
      void refetch();
      void utils.accessRequests.pendingCount.invalidate();
      setSelectedIds([]);
    },
    onError: (err) => toast.error(err.message),
  });

  const grantRoleMutation = trpc.accessRequests.grantRole.useMutation({
    onSuccess: (data) => {
      const msg = data.alreadyHadRole
        ? `${data.roleGranted} role already assigned — request marked approved.`
        : `${data.roleGranted} role granted successfully. Approval email sent.`;
      toast.success(msg);
      void refetch();
      void utils.accessRequests.pendingCount.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleAll = () => {
    const pendingIds = requests.filter((r) => r.status === "pending").map((r) => r.id);
    setSelectedIds((prev) =>
      prev.length === pendingIds.length ? [] : pendingIds
    );
  };

  const pendingRequests = requests.filter((r) => r.status === "pending");

  /** Per-tenant SLA threshold in days (from tenant settings, default 3) */
  const SLA_DAYS = SLA_DAYS_TENANT;
  const allPendingSelected =
    pendingRequests.length > 0 &&
    selectedIds.length === pendingRequests.length;

  const isBusy =
    resolveMutation.isPending ||
    bulkResolveMutation.isPending ||
    grantRoleMutation.isPending;

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-semibold text-foreground">Stage Access Requests</h1>
            <PageHelpButton />
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Officers requesting permission to advance deals past restricted pipeline stages.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Select
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v as typeof statusFilter);
              setSelectedIds([]);
            }}
          >
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="dismissed">Dismissed</SelectItem>
              <SelectItem value="all">All</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Bulk action bar */}
      {selectedIds.length > 0 && (
        <div className="flex items-center gap-3 bg-muted/60 border rounded-lg px-4 py-2">
          <span className="text-sm font-medium text-foreground">
            {selectedIds.length} selected
          </span>
          <Button
            size="sm"
            variant="default"
            onClick={() =>
              bulkResolveMutation.mutate({ ids: selectedIds, resolution: "approved" })
            }
            disabled={isBusy}
          >
            <CheckCircle className="h-4 w-4 mr-1" />
            Approve All
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              bulkResolveMutation.mutate({ ids: selectedIds, resolution: "dismissed" })
            }
            disabled={isBusy}
          >
            <XCircle className="h-4 w-4 mr-1" />
            Dismiss All
          </Button>
        </div>
      )}

      {/* Table */}
      {isLoading ? (
        <div className="text-sm text-muted-foreground py-8 text-center">Loading requests…</div>
      ) : requests.length === 0 ? (
        <div className="text-sm text-muted-foreground py-12 text-center border rounded-lg bg-muted/20">
          <Clock className="h-8 w-8 mx-auto mb-2 opacity-40" />
          No {statusFilter === "all" ? "" : statusFilter} access requests.
        </div>
      ) : (
        <div className="border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                {statusFilter === "pending" && (
                  <TableHead className="w-10">
                    <input
                      type="checkbox"
                      checked={allPendingSelected}
                      onChange={toggleAll}
                      className="rounded"
                    />
                  </TableHead>
                )}
                <TableHead>Requester</TableHead>
                <TableHead>Requested Stage</TableHead>
                <TableHead>Message</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Submitted</TableHead>
                {statusFilter === "pending" && <TableHead className="text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {requests.map((req) => {
                const days = pendingDays(req.createdAt);
                const isOverdue = req.status === "pending" && days >= SLA_DAYS;
                // Compute a stricter "red" overdue threshold (same as SLA_DAYS for now)
                const isRedOverdue = isOverdue;
                return (
                <TableRow
                  key={req.id}
                  className={[
                    selectedIds.includes(req.id) ? "bg-muted/30" : "",
                    isOverdue ? "bg-amber-50/60 dark:bg-amber-950/20" : "",
                  ].join(" ")}
                >
                  {statusFilter === "pending" && (
                    <TableCell>
                      {req.status === "pending" && (
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(req.id)}
                          onChange={() => toggleSelect(req.id)}
                          className="rounded"
                        />
                      )}
                    </TableCell>
                  )}
                  <TableCell>
                    <div className="font-medium text-sm">{req.requesterName ?? "Unknown"}</div>
                    <div className="text-xs text-muted-foreground">{req.requesterEmail ?? ""}</div>
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-xs bg-muted px-2 py-0.5 rounded">
                      {req.stageLabel}
                    </span>
                  </TableCell>
                  <TableCell className="max-w-xs">
                    <span className="text-sm text-muted-foreground line-clamp-2">
                      {req.message ?? <span className="italic opacity-50">No message</span>}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <Badge variant={STATUS_BADGE[req.status]?.variant ?? "outline"}>
                        {STATUS_BADGE[req.status]?.label ?? req.status}
                      </Badge>
                      {isRedOverdue && (
                        <Badge variant="destructive" className="text-[10px] px-1.5 py-0 h-4 w-fit">
                          <AlertTriangle className="h-2.5 w-2.5 mr-0.5" />
                          Overdue
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <span>{new Date(req.createdAt).toLocaleDateString()}</span>
                      {req.status === "pending" && (
                        <TooltipProvider delayDuration={200}>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span
                                className={[
                                  "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold cursor-default",
                                  days >= SLA_DAYS
                                    ? "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400"
                                    : "bg-muted text-muted-foreground",
                                ].join(" ")}
                              >
                                {days >= SLA_DAYS && (
                                  <AlertTriangle className="h-2.5 w-2.5" />
                                )}
                                {days === 0 ? "Today" : `${days}d`}
                              </span>
                            </TooltipTrigger>
                            <TooltipContent side="top">
                              {days === 0
                                ? "Submitted today"
                                : days >= SLA_DAYS
                                ? `Overdue — pending for ${days} day${days !== 1 ? "s" : ""} (SLA: ${SLA_DAYS} days)`
                                : `Pending for ${days} day${days !== 1 ? "s" : ""}`}
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      )}
                    </div>
                  </TableCell>
                  {statusFilter === "pending" && (
                    <TableCell className="text-right">
                      {req.status === "pending" && (
                        <div className="flex items-center justify-end gap-2">
                          {/* Grant Role dropdown — primary action */}
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                size="sm"
                                variant="default"
                                disabled={isBusy}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                              >
                                <ShieldCheck className="h-3.5 w-3.5 mr-1" />
                                Grant Role
                                <ChevronDown className="h-3 w-3 ml-1" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-52">
                              <DropdownMenuItem
                                onClick={() =>
                                  grantRoleMutation.mutate({
                                    requestId: req.id,
                                    roleCode: "LO",
                                  })
                                }
                              >
                                <ShieldCheck className="h-4 w-4 mr-2 text-blue-500" />
                                Grant Loan Officer (LO)
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() =>
                                  grantRoleMutation.mutate({
                                    requestId: req.id,
                                    roleCode: "UW",
                                  })
                                }
                              >
                                <ShieldCheck className="h-4 w-4 mr-2 text-purple-500" />
                                Grant Underwriter (UW)
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() =>
                                  resolveMutation.mutate({ id: req.id, resolution: "approved" })
                                }
                              >
                                <CheckCircle className="h-4 w-4 mr-2 text-green-500" />
                                Approve (no role change)
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>

                          {/* Dismiss button */}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              resolveMutation.mutate({ id: req.id, resolution: "dismissed" })
                            }
                            disabled={isBusy}
                          >
                            <XCircle className="h-3.5 w-3.5 mr-1" />
                            Dismiss
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
