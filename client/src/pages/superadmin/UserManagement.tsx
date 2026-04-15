import { useState } from "react";
import { SuperAdminLayout } from "@/components/SuperAdminLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  Search, UserCog, Lock, Unlock, CheckCircle2, XCircle, AlertTriangle, Clock,
  MinusCircle, ChevronDown, ChevronRight, History, Download, RefreshCw,
} from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

const roleColors: Record<string, string> = {
  super_admin: "bg-violet-900/50 text-violet-400 border-violet-700",
  admin: "bg-indigo-900/50 text-indigo-400 border-indigo-700",
  user: "bg-slate-800 text-slate-400 border-slate-700",
};

const statusColors: Record<string, string> = {
  active: "bg-emerald-900/50 text-emerald-400 border-emerald-700",
  inactive: "bg-slate-800 text-slate-400 border-slate-700",
  pending: "bg-amber-900/50 text-amber-400 border-amber-700",
};

/** Render a compact digest health indicator for a user row */
function DigestHealthBadge({
  digestEmailEnabled,
  lastDigestSentAt,
  digestSendStatus,
}: {
  digestEmailEnabled: boolean | null;
  lastDigestSentAt: Date | null;
  digestSendStatus: "sent" | "failed" | "skipped" | null;
}) {
  if (digestEmailEnabled === null && !digestSendStatus) {
    return <span className="text-xs text-slate-600">—</span>;
  }

  if (digestEmailEnabled === false) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="flex items-center gap-1 text-xs text-slate-400 cursor-default">
              <XCircle className="w-3.5 h-3.5 text-slate-500" />
              Opted out
            </span>
          </TooltipTrigger>
          <TooltipContent side="left" className="bg-slate-800 border-slate-700 text-slate-200 text-xs">
            User has unsubscribed from digest emails
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  if (!digestSendStatus) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="flex items-center gap-1 text-xs text-slate-500 cursor-default">
              <Clock className="w-3.5 h-3.5" />
              Never sent
            </span>
          </TooltipTrigger>
          <TooltipContent side="left" className="bg-slate-800 border-slate-700 text-slate-200 text-xs">
            No digest email has been sent yet
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  const ago = lastDigestSentAt
    ? formatDistanceToNow(new Date(lastDigestSentAt), { addSuffix: true })
    : null;

  if (digestSendStatus === "sent") {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="flex items-center gap-1 text-xs text-emerald-400 cursor-default">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Delivered
            </span>
          </TooltipTrigger>
          <TooltipContent side="left" className="bg-slate-800 border-slate-700 text-slate-200 text-xs">
            Last digest sent {ago ?? "recently"}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  if (digestSendStatus === "failed") {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="flex items-center gap-1 text-xs text-red-400 cursor-default">
              <AlertTriangle className="w-3.5 h-3.5" />
              Failed
            </span>
          </TooltipTrigger>
          <TooltipContent side="left" className="bg-slate-800 border-slate-700 text-slate-200 text-xs">
            Last send attempt failed {ago ?? "recently"}. Check email provider config.
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  if (digestSendStatus === "skipped") {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="flex items-center gap-1 text-xs text-slate-400 cursor-default">
              <MinusCircle className="w-3.5 h-3.5" />
              Skipped
            </span>
          </TooltipTrigger>
          <TooltipContent side="left" className="bg-slate-800 border-slate-700 text-slate-200 text-xs">
            Skipped {ago ?? "recently"} — user was unsubscribed at send time
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return null;
}

/** Re-send digest to all users with failed status */
function RetryFailedDigestsButton() {
  const utils = trpc.useUtils();
  const [open, setOpen] = useState(false);
  const { data: failedCount } = trpc.superAdmin.countFailedDigests.useQuery();
  const retryMutation = trpc.superAdmin.retryFailedDigests.useMutation({
    onSuccess: (result) => {
      utils.superAdmin.listAllUsers.invalidate();
      utils.superAdmin.countFailedDigests.invalidate();
      setOpen(false);
      if (result.retriedCount === 0) {
        toast.info('No users with failed digest status found.');
      } else {
        toast.success(result.message);
      }
    },
    onError: (e) => { toast.error(`Re-send failed: ${e.message}`); setOpen(false); },
  });

  const count = failedCount?.count ?? 0;

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 gap-2"
        onClick={() => setOpen(true)}
        disabled={retryMutation.isPending}
      >
        <RefreshCw className={`w-4 h-4 ${retryMutation.isPending ? 'animate-spin' : ''}`} />
        Re-send to Failed Users
        {count > 0 && (
          <span className="ml-1 px-1.5 py-0.5 text-xs rounded-full bg-red-900/60 text-red-400 border border-red-800">
            {count}
          </span>
        )}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <RefreshCw className="w-5 h-5 text-amber-400" />
              Confirm Bulk Re-send
            </DialogTitle>
            <DialogDescription className="text-slate-400 pt-1">
              {count === 0 ? (
                'No users currently have a failed digest status. Nothing will be sent.'
              ) : (
                <>
                  This will immediately re-send the tutorial digest email to{' '}
                  <span className="font-semibold text-white">{count} user{count !== 1 ? 's' : ''}</span>{' '}
                  whose last send attempt failed.
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          {count > 0 && (
            <div className="rounded-md border border-amber-800/50 bg-amber-950/30 px-4 py-3 text-sm text-amber-300">
              <strong>Email quota notice:</strong> This action will consume{' '}
              <strong>{count} email credit{count !== 1 ? 's' : ''}</strong> from your configured
              provider. Ensure your provider has sufficient quota before proceeding.
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)} className="text-slate-400">
              Cancel
            </Button>
            <Button
              onClick={() => retryMutation.mutate()}
              disabled={retryMutation.isPending || count === 0}
              className="bg-amber-600 hover:bg-amber-700 text-white"
            >
              {retryMutation.isPending ? (
                <><RefreshCw className="w-4 h-4 mr-2 animate-spin" /> Sending…</>
              ) : (
                `Re-send to ${count} User${count !== 1 ? 's' : ''}`
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Expandable digest send history panel for a single user */
function DigestSendHistoryPanel({ userId }: { userId: number }) {
  const [cursor, setCursor] = useState<number | undefined>(undefined);
  const [allItems, setAllItems] = useState<Array<{ id: number; sentAt: Date | string; status: string; errorMessage: string | null }>>([]);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | "sent" | "failed" | "skipped">("all");

  const { data, isLoading, isFetching } = trpc.superAdmin.getDigestSendLog.useQuery(
    { userId, cursor, limit: 20 },
    {
      onSuccess: (result: any) => {
        // Always update totalCount from the latest response (it's the same across pages)
        setTotalCount(result.totalCount);
        if (cursor === undefined) {
          // First page — replace
          setAllItems(result.items);
        } else {
          // Subsequent pages — append
          setAllItems(prev => [...prev, ...result.items]);
        }
      },
    }
  );

  const exportQuery = trpc.superAdmin.exportDigestSendLog.useQuery(
    { userId },
    { enabled: false }
  );

  const handleExportCsv = async () => {
    const result = await exportQuery.refetch();
    if (!result.data) return;
    const { csv, filename } = result.data;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLoadMore = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (data?.nextCursor) setCursor(data.nextCursor);
  };

  if (isLoading && allItems.length === 0) {
    return (
      <div className="px-5 py-3 text-xs text-slate-500 animate-pulse">Loading history…</div>
    );
  }

  if (!isLoading && allItems.length === 0) {
    return (
      <div className="px-5 py-3 text-xs text-slate-500 italic">No send history recorded yet.</div>
    );
  }

  const statusIcon = (status: string) => {
    if (status === "sent") return <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />;
    if (status === "failed") return <AlertTriangle className="w-3 h-3 text-red-400 shrink-0" />;
    return <MinusCircle className="w-3 h-3 text-slate-500 shrink-0" />;
  };

  const statusLabel = (status: string) => {
    if (status === "sent") return <span className="text-emerald-400">Delivered</span>;
    if (status === "failed") return <span className="text-red-400">Failed</span>;
    return <span className="text-slate-400">Skipped</span>;
  };

  const filteredItems = statusFilter === "all"
    ? allItems
    : allItems.filter(row => {
        if (statusFilter === "skipped") return row.status !== "sent" && row.status !== "failed";
        return row.status === statusFilter;
      });

  return (
    <div className="px-5 py-3 bg-slate-950/60 border-t border-slate-800">
      {/* Header row: count + export */}
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs text-slate-500 flex items-center gap-1">
          <History className="w-3 h-3" />
          {totalCount !== null && totalCount !== allItems.length ? (
            <>{allItems.length} of {totalCount} attempt{totalCount !== 1 ? 's' : ''} loaded</>
          ) : (
            <>{allItems.length} send attempt{allItems.length !== 1 ? 's' : ''} loaded</>
          )}
        </p>
        <Button
          size="sm"
          variant="ghost"
          className="h-6 px-2 text-xs text-slate-400 hover:text-white hover:bg-slate-800"
          onClick={(e) => { e.stopPropagation(); handleExportCsv(); }}
          disabled={exportQuery.isFetching}
        >
          <Download className="w-3 h-3 mr-1" />
          {exportQuery.isFetching ? 'Exporting…' : 'Export CSV'}
        </Button>
      </div>
      {/* Status filter pills */}
      <div className="flex items-center gap-1 mb-2" onClick={e => e.stopPropagation()}>
        {(["all", "sent", "failed", "skipped"] as const).map(s => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-2 py-0.5 rounded text-[10px] font-medium border transition-colors ${
              statusFilter === s
                ? s === "all" ? "bg-slate-700 border-slate-600 text-white"
                  : s === "sent" ? "bg-emerald-900/60 border-emerald-700 text-emerald-300"
                  : s === "failed" ? "bg-red-900/60 border-red-700 text-red-300"
                  : "bg-slate-800 border-slate-700 text-slate-300"
                : "bg-transparent border-slate-800 text-slate-500 hover:text-slate-300 hover:border-slate-700"
            }`}
          >
            {s === "all" ? "All" : s === "sent" ? "Sent" : s === "failed" ? "Failed" : "Skipped"}
          </button>
        ))}
        {statusFilter !== "all" && (
          <span className="text-[10px] text-slate-500 ml-1">
            {filteredItems.length} shown
          </span>
        )}
      </div>
      <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
        {filteredItems.length === 0 && statusFilter !== "all" && (
          <p className="text-xs text-slate-500 italic py-2">No {statusFilter} attempts found.</p>
        )}
        {filteredItems.map((row) => (
          <div key={row.id} className="flex items-start gap-2 text-xs">
            {statusIcon(row.status)}
            <div className="flex-1 min-w-0">
              <span className="text-slate-300 font-medium">
                {format(new Date(row.sentAt), "MMM d, yyyy HH:mm")}
              </span>
              <span className="mx-1.5 text-slate-600">·</span>
              {statusLabel(row.status)}
              {row.errorMessage && (
                <p className="text-red-400/80 mt-0.5 truncate" title={row.errorMessage}>
                  {row.errorMessage}
                </p>
              )}
            </div>
          </div>
        ))}
        {data?.hasMore && (
          <button
            onClick={handleLoadMore}
            disabled={isFetching}
            className="w-full mt-2 text-xs text-violet-400 hover:text-violet-300 py-1 border border-slate-800 rounded hover:bg-slate-900 disabled:opacity-50"
          >
            {isFetching ? 'Loading…' : 'Load more'}
          </button>
        )}
      </div>
    </div>
  );
}

export default function UserManagement() {
  const utils = trpc.useUtils();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [editUser, setEditUser] = useState<{ id: number; name: string; role: string; status: string } | null>(null);
  const [expandedUserId, setExpandedUserId] = useState<number | null>(null);

  const { data, isLoading } = trpc.superAdmin.listAllUsers.useQuery({
    search: search || undefined,
    role: roleFilter !== "all" ? roleFilter as "user" | "admin" | "super_admin" : undefined,
    status: statusFilter !== "all" ? statusFilter as "active" | "inactive" | "pending" : undefined,
    page,
    limit: 20,
  });

  const updateRoleMutation = trpc.superAdmin.updateUserRole.useMutation({
    onSuccess: () => {
      utils.superAdmin.listAllUsers.invalidate();
      setEditUser(null);
      toast.success("User role updated");
    },
    onError: (e) => toast.error(e.message),
  });

  const updateStatusMutation = trpc.superAdmin.updateUserStatus.useMutation({
    onSuccess: () => {
      utils.superAdmin.listAllUsers.invalidate();
      toast.success("User status updated");
    },
    onError: (e) => toast.error(e.message),
  });

  const toggleExpand = (userId: number) => {
    setExpandedUserId(prev => prev === userId ? null : userId);
  };

  return (
    <SuperAdminLayout>
      <div className="p-8">
        <div className="mb-8 flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">User Management</h1>
            <p className="text-slate-400 text-sm mt-1">
              {data?.total ?? 0} users across all tenants
            </p>
          </div>
          <RetryFailedDigestsButton />
        </div>

        {/* Filters */}
        <div className="flex gap-3 mb-6">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input
              placeholder="Search by name or email..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="pl-9 bg-slate-900 border-slate-700 text-white placeholder:text-slate-500"
            />
          </div>
          <Select value={roleFilter} onValueChange={(v) => { setRoleFilter(v); setPage(1); }}>
            <SelectTrigger className="w-36 bg-slate-900 border-slate-700 text-white">
              <SelectValue placeholder="Role" />
            </SelectTrigger>
            <SelectContent className="bg-slate-900 border-slate-700">
              <SelectItem value="all">All Roles</SelectItem>
              <SelectItem value="super_admin">Super Admin</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
              <SelectItem value="user">User</SelectItem>
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
            <SelectTrigger className="w-36 bg-slate-900 border-slate-700 text-white">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent className="bg-slate-900 border-slate-700">
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Card className="bg-slate-900 border-slate-800">
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-8 text-center text-slate-400">Loading users...</div>
            ) : data?.rows.length === 0 ? (
              <div className="p-8 text-center text-slate-400">No users found</div>
            ) : (
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-800">
                    <th className="text-left text-xs text-slate-400 font-medium px-5 py-3">User</th>
                    <th className="text-left text-xs text-slate-400 font-medium px-4 py-3">Tenant</th>
                    <th className="text-left text-xs text-slate-400 font-medium px-4 py-3">Role</th>
                    <th className="text-left text-xs text-slate-400 font-medium px-4 py-3">Status</th>
                    <th className="text-left text-xs text-slate-400 font-medium px-4 py-3">Last Login</th>
                    <th className="text-left text-xs text-slate-400 font-medium px-4 py-3">Digest Email</th>
                    <th className="text-right text-xs text-slate-400 font-medium px-5 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data?.rows.map((row) => (
                    <>
                      <tr
                        key={row.id}
                        className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors cursor-pointer"
                        onClick={() => toggleExpand(row.id)}
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="w-6 h-6 flex items-center justify-center text-slate-500 shrink-0">
                              {expandedUserId === row.id
                                ? <ChevronDown className="w-3.5 h-3.5" />
                                : <ChevronRight className="w-3.5 h-3.5" />}
                            </div>
                            <div className="w-8 h-8 rounded-full bg-indigo-600/30 flex items-center justify-center text-xs font-bold text-indigo-300">
                              {row.name?.charAt(0)?.toUpperCase() ?? "?"}
                            </div>
                            <div>
                              <p className="text-sm font-medium text-white">{row.name ?? "—"}</p>
                              <p className="text-xs text-slate-500">{row.email ?? "—"}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="text-sm text-slate-300">{row.tenantName ?? `Tenant ${row.tenantId}`}</span>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge className={`text-xs ${roleColors[row.role ?? "user"] ?? ""}`}>
                            {row.role ?? "user"}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge className={`text-xs ${statusColors[row.status ?? "active"] ?? ""}`}>
                            {row.status ?? "active"}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="text-xs text-slate-400">
                            {row.lastSignedIn
                              ? formatDistanceToNow(new Date(row.lastSignedIn), { addSuffix: true })
                              : "Never"}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <DigestHealthBadge
                            digestEmailEnabled={row.digestEmailEnabled ?? null}
                            lastDigestSentAt={row.lastDigestSentAt ?? null}
                            digestSendStatus={row.digestSendStatus ?? null}
                          />
                        </td>
                        <td className="px-5 py-3.5" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-slate-400 hover:text-white h-7 px-2"
                              onClick={() => setEditUser({ id: row.id, name: row.name ?? "", role: row.role ?? "user", status: row.status ?? "active" })}
                            >
                              <UserCog className="w-3.5 h-3.5 mr-1" /> Edit Role
                            </Button>
                            {row.status === "active" ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-amber-400 hover:text-amber-300 h-7 px-2"
                                onClick={() => updateStatusMutation.mutate({ userId: row.id, status: "inactive" })}
                              >
                                <Lock className="w-3.5 h-3.5 mr-1" /> Deactivate
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-emerald-400 hover:text-emerald-300 h-7 px-2"
                                onClick={() => updateStatusMutation.mutate({ userId: row.id, status: "active" })}
                              >
                                <Unlock className="w-3.5 h-3.5 mr-1" /> Activate
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                      {expandedUserId === row.id && (
                        <tr key={`${row.id}-history`} className="border-b border-slate-800/50">
                          <td colSpan={7} className="p-0">
                            <DigestSendHistoryPanel userId={row.id} />
                          </td>
                        </tr>
                      )}
                    </>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>

        {/* Pagination */}
        {data && data.total > 20 && (
          <div className="flex items-center justify-between mt-4">
            <p className="text-xs text-slate-400">
              Showing {(page - 1) * 20 + 1}–{Math.min(page * 20, data.total)} of {data.total}
            </p>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage(p => p - 1)}
                className="border-slate-700 text-slate-300">Previous</Button>
              <Button size="sm" variant="outline" disabled={page * 20 >= data.total} onClick={() => setPage(p => p + 1)}
                className="border-slate-700 text-slate-300">Next</Button>
            </div>
          </div>
        )}
      </div>

      {/* Edit Role Dialog */}
      <Dialog open={!!editUser} onOpenChange={() => setEditUser(null)}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white">
          <DialogHeader>
            <DialogTitle>Edit Role: {editUser?.name}</DialogTitle>
          </DialogHeader>
          <div className="py-2">
            <Label className="text-slate-300 text-xs">System Role</Label>
            <Select
              value={editUser?.role ?? "user"}
              onValueChange={(v) => setEditUser(u => u ? { ...u, role: v } : null)}
            >
              <SelectTrigger className="mt-1 bg-slate-800 border-slate-700 text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700">
                <SelectItem value="user">User</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="super_admin">Super Admin</SelectItem>
              </SelectContent>
            </Select>
            {editUser?.role === "super_admin" && (
              <p className="text-xs text-amber-400 mt-2">
                Warning: Super Admin has full platform access across all tenants.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditUser(null)} className="text-slate-400">Cancel</Button>
            <Button
              onClick={() => editUser && updateRoleMutation.mutate({
                userId: editUser.id,
                role: editUser.role as "user" | "admin" | "super_admin"
              })}
              disabled={updateRoleMutation.isPending}
              className="bg-violet-600 hover:bg-violet-700"
            >
              Save Role
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SuperAdminLayout>
  );
}
