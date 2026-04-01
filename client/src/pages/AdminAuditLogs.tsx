/**
 * Admin Audit Logs Dashboard
 * Display and manage notification audit logs
 */

import React, { useState, useMemo, useRef, useCallback } from "react";

/**
 * HighlightText — wraps matched search terms in <mark> elements.
 * Splits `text` on `query` (case-insensitive) and highlights each match.
 */
function HighlightText({ text, query }: { text: string; query: string }) {
  if (!query.trim() || !text) return <>{text}</>;
  const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
  const parts = text.split(regex);
  return (
    <>
      {parts.map((part, i) =>
        regex.test(part) ? (
          <mark key={i} className="bg-yellow-200 text-yellow-900 rounded px-0.5">{part}</mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { format } from "date-fns";

/**
 * IpGeoTooltip — shows city/country from ip-api.com on hover.
 * Results are cached in a module-level Map to avoid repeated API calls.
 * Uses clearTimeout on mouseLeave to cancel pending debounced fetches.
 */
/** Geo cache TTL: 24 hours in ms (86400000). Entries store { label, cachedAt: Date.now() timestamp }. */
const GEO_CACHE_TTL = 24 * 60 * 60 * 1000; // 86400000 ms
const ipGeoCache = new Map<string, { label: string; cachedAt: number }>();

function IpGeoTooltip({ ip, children }: { ip: string; children: React.ReactNode }) {
  const cached = ipGeoCache.get(ip);
  const isStale = cached ? (Date.now() - cached.cachedAt > GEO_CACHE_TTL) : true;
  const [geoData, setGeoData] = useState<string | null>(cached && !isStale ? cached.label : null);
  const [loading, setLoading] = useState(false);
  // geoError: true when ip-api.com returns status !== 'success' or fetch throws
  const [geoError, setGeoError] = useState(false);
  // Debounce timer ref — prevents exhausting ip-api.com's 45 req/min free-tier limit
  // Pattern: setTimeout(handler, 300) — 300 ms debounce before firing the geo fetch
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleMouseEnter = useCallback(() => {
    if (geoData || loading || !ip || ip === 'N/A') return;
    // Check cache: skip if entry exists and is not stale (age < 24h TTL)
    const entry = ipGeoCache.get(ip);
    if (entry && (Date.now() - entry.cachedAt) < GEO_CACHE_TTL) { setGeoData(entry.label); return; }
    // Debounce: wait 300 ms before firing the fetch
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(async () => {
      setLoading(true);
      setGeoError(false);
      try {
        const res = await fetch(`https://ip-api.com/json/${ip}?fields=city,country,status`);
        const json = await res.json();
        if (json.status === 'success') {
          const label = `${json.city}, ${json.country}`;
          ipGeoCache.set(ip, { label, cachedAt: Date.now() });
          setGeoData(label);
        } else {
          // status !== 'success': show amber warning badge
          setGeoError(true);
        }
      } catch {
        // fetch threw: show amber warning badge
        setGeoError(true);
      } finally {
        setLoading(false);
      }
    }, 300);
  }, [ip, geoData, loading]);

  const handleMouseLeave = useCallback(() => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
  }, []);

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave} className="cursor-help">{children}</span>
        </TooltipTrigger>
        <TooltipContent side="top">
          {loading ? (
            'Loading...'
          ) : geoError ? (
            // Amber warning badge for failed lookups (fetch error or status !== success)
            <span className="flex items-center gap-1 text-amber-500">
              <span className="text-amber-500 font-bold">⚠</span>
              <span className="text-amber-500">Location unavailable</span>
            </span>
          ) : (
            geoData ?? ip
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Download,
  Search,
  Filter,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { PageSkeleton } from '@/components/PageSkeleton';
import { PageHelpButton } from "@/components/PageHelpButton";

/**
 * Audit log type options
 */
const AUDIT_LOG_TYPES = [
  { value: "all", label: "All Types" },
  { value: "preference_change", label: "Preference Changes" },
  { value: "delivery_attempt", label: "Delivery Attempts" },
  { value: "bounce_received", label: "Bounces Received" },
  { value: "complaint_received", label: "Complaints Received" },
  { value: "channel_disabled", label: "Channel Disabled" },
  { value: "channel_enabled", label: "Channel Enabled" },
  { value: "digest_sent", label: "Digest Sent" },
  { value: "digest_failed", label: "Digest Failed" },
  { value: "snooze_applied", label: "Snooze Applied" },
  { value: "snooze_expired", label: "Snooze Expired" },
  { value: "test_email_sent", label: "Test Email Sent" },
  { value: "preference_reset", label: "Preference Reset" },
];

/**
 * Get badge color for log type
 */
function getLogTypeBadgeColor(type: string): string {
  const colorMap: Record<string, string> = {
    preference_change: "bg-blue-100 text-blue-800",
    delivery_attempt: "bg-green-100 text-green-800",
    bounce_received: "bg-red-100 text-red-800",
    complaint_received: "bg-orange-100 text-orange-800",
    channel_disabled: "bg-red-100 text-red-800",
    channel_enabled: "bg-green-100 text-green-800",
    digest_sent: "bg-purple-100 text-purple-800",
    digest_failed: "bg-red-100 text-red-800",
    snooze_applied: "bg-yellow-100 text-yellow-800",
    snooze_expired: "bg-gray-100 text-gray-800",
    test_email_sent: "bg-blue-100 text-blue-800",
    preference_reset: "bg-orange-100 text-orange-800",
  };

  return colorMap[type] || "bg-gray-100 text-gray-800";
}

/**
 * Format log type for display
 */
function formatLogType(type: string): string {
  return type
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/**
 * Admin Audit Logs Page
 */
export function AdminAuditLogs() {
  const [selectedType, setSelectedType] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(20);
  // SSE export progress state
  const [exportProgress, setExportProgress] = useState<{ active: boolean; processed: number; message: string }>({ active: false, processed: 0, message: "" });
  const exportEventSourceRef = useRef<EventSource | null>(null);
  // Inline cancellation feedback message (shown briefly after Cancel is clicked)
  const [cancelMessage, setCancelMessage] = useState<string>("");

  // Fetch audit logs
  const { data: logsData, isLoading, refetch } = trpc.auditLog.getAuditLogsByType.useQuery(
    {
      type: (selectedType as any) || "preference_change",
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      limit: 1000,
    },
    {
      enabled: selectedType !== "all",
    }
  );

  // Fetch statistics
  const { data: statsData } = trpc.auditLog.getAuditLogStatistics.useQuery(
    { days: 7 },
    { staleTime: 60_000 } // stats change slowly — re-fetch at most every 60 s
  );

  // Estimated record count for the current filter combination
  const { data: logCountData } = trpc.auditLog.getAuditLogCount.useQuery(
    {
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      type: selectedType !== "all" ? selectedType : undefined,
      searchQuery: searchQuery.trim() || undefined,
    },
    { staleTime: 10_000 } // re-fetch at most every 10 s as filters change
  );

  // Filter logs based on search query
  const filteredLogs = useMemo(() => {
    if (!logsData?.logs) return [];

    // HighlightText is applied in the table to actorName, actorEmail, and action columns
    return logsData.logs.filter((log: any) => {
      const searchLower = searchQuery.toLowerCase();
  if (isLoading) return <PageSkeleton variant="table" />;
      return (
        log.userId?.toLowerCase().includes(searchLower) ||
        log.action?.toLowerCase().includes(searchLower) ||
        JSON.stringify(log.details).toLowerCase().includes(searchLower) ||
        // Actor enrichment: also search by actorName and actorEmail (HighlightText marks matches in table)
        (log.actorName ?? "").toLowerCase().includes(searchLower) ||
        (log.actorEmail ?? "").toLowerCase().includes(searchLower)
      );
    });
  }, [logsData?.logs, searchQuery]);

  // Paginate logs
  const paginatedLogs = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return filteredLogs.slice(startIndex, startIndex + pageSize);
  }, [filteredLogs, currentPage, pageSize]);

  const totalPages = Math.ceil(filteredLogs.length / pageSize);

  /**
   * Handle export via SSE — streams progress events from the server and triggers
   * a browser download when the "done" event arrives with the base64-encoded CSV.
   */
  const handleExport = () => {
    // Close any existing SSE connection
    if (exportEventSourceRef.current) {
      exportEventSourceRef.current.close();
    }
    setExportProgress({ active: true, processed: 0, message: "Starting export..." });

    const params = new URLSearchParams();
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);
    if (selectedType !== "all") params.set("typeFilter", selectedType);
    if (searchQuery.trim()) params.set("searchQuery", searchQuery.trim());

    const url = `/api/audit-log-export-progress?${params.toString()}`;
    const es = new EventSource(url);
    exportEventSourceRef.current = es;

    es.addEventListener("progress", (e) => {
      const data = JSON.parse(e.data);
      setExportProgress({ active: true, processed: data.processed ?? 0, message: data.message ?? "Exporting..." });
    });

    es.addEventListener("done", (e) => {
      es.close();
      exportEventSourceRef.current = null;
      const data = JSON.parse(e.data);
      setExportProgress({ active: false, processed: data.totalRows ?? 0, message: "" });
      // Decode base64 CSV and trigger download
      try {
        const csvText = atob(data.csv);
        const blob = new Blob([csvText], { type: "text/csv" });
        const blobUrl = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = `audit-log-export-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(blobUrl);
        const rowCount = data.totalRows ?? 0;
        toast.success(`Export complete — ${rowCount.toLocaleString()} record${rowCount !== 1 ? "s" : ""} downloaded`);
      } catch (err) {
        toast.error("Failed to decode export data");
      }
    });

    es.addEventListener("error", (e) => {
      es.close();
      exportEventSourceRef.current = null;
      const data = (e as any).data ? JSON.parse((e as any).data) : {};
      setExportProgress({ active: false, processed: 0, message: "" });
      toast.error(`Export failed: ${data.message ?? "Connection error"}`);
    });

    es.onerror = () => {
      es.close();
      exportEventSourceRef.current = null;
      setExportProgress({ active: false, processed: 0, message: "" });
    };
  };

  /**
   * Cancel an in-progress SSE export by closing the EventSource.
   */
  const handleCancelExport = () => {
    if (exportEventSourceRef.current) {
      exportEventSourceRef.current.close();
      exportEventSourceRef.current = null;
    }
    setExportProgress({ active: false, processed: 0, message: "" });
    // Show inline "Export cancelled" feedback, then auto-clear after 3 s
    setCancelMessage("Export cancelled");
    setTimeout(() => setCancelMessage(""), 3000);
    toast.info("Export cancelled");
  };

  /**
   * Handle refresh
   */
  const handleRefresh = () => {
    refetch();
    setCurrentPage(1);
  };

  /**
   * Handle reset filters
   */
  const handleResetFilters = () => {
    setSelectedType("all");
    setSearchQuery("");
    setStartDate("");
    setEndDate("");
    setCurrentPage(1);
  };

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-3xl font-bold">Audit Logs</h1>
            <PageHelpButton />
          </div>
          <p className="text-gray-600 mt-1">
            View and manage notification audit logs for compliance and debugging
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            {logCountData !== undefined && !exportProgress.active && (
              <Badge variant="secondary" className="text-xs tabular-nums">
                {logCountData.count.toLocaleString()} record{logCountData.count !== 1 ? "s" : ""}
              </Badge>
            )}
            <Button
              onClick={handleExport}
              disabled={exportProgress.active}
              className="min-w-[130px] transition-all"
            >
              {exportProgress.active ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Exporting…
                </>
              ) : (
                <>
                  <Download className="mr-2 h-4 w-4" />
                  Export CSV
                </>
              )}
            </Button>
          </div>
          {/* SSE Export Progress Bar — aria-live region so screen readers announce row-count updates */}
          {/* Inline cancelMessage shown briefly after Cancel is clicked */}
          {exportProgress.active ? (
            <div className="w-72 space-y-1" aria-live="polite" aria-atomic="true" role="status" aria-label="Export progress">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{exportProgress.message}</span>
                <div className="flex items-center gap-2">
                  {exportProgress.processed > 0 && (
                    <span>{exportProgress.processed.toLocaleString()} rows</span>
                  )}
                  {exportProgress.active && <button onClick={handleCancelExport} className="text-xs text-destructive hover:underline" aria-label="Cancel export">Cancel</button>}
                </div>
              </div>
              <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full animate-pulse"
                  style={{ width: "100%" }}
                />
              </div>
            </div>
          ) : cancelMessage ? (
            <span className="text-xs text-muted-foreground italic">{cancelMessage}</span>
          ) : null}
        </div>
      </div>

      {/* Statistics Cards */}
      {statsData?.stats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Total Logs</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{statsData.stats.totalLogs}</div>
              <p className="text-xs text-gray-600">Last 7 days</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Preference Changes</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{statsData.stats.preferenceChanges}</div>
              <p className="text-xs text-gray-600">User updates</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Delivery Attempts</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{statsData.stats.deliveryAttempts}</div>
              <p className="text-xs text-gray-600">Notifications sent</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Issues</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {statsData.stats.bouncesReceived + statsData.stats.complaintsReceived}
              </div>
              <p className="text-xs text-gray-600">Bounces + Complaints</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Filters</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Log Type Filter */}
            <div>
              <label className="text-sm font-medium">Log Type</label>
              <Select value={selectedType} onValueChange={setSelectedType}>
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {AUDIT_LOG_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Start Date Filter */}
            <div>
              <label className="text-sm font-medium">Start Date</label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>

            {/* End Date Filter */}
            <div>
              <label className="text-sm font-medium">End Date</label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>

            {/* Search */}
            <div>
              <label className="text-sm font-medium">Search</label>
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Search logs..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="pl-8"
                />
              </div>
            </div>
          </div>

          {/* Filter Actions */}
          <div className="flex gap-2">
            <Button onClick={handleRefresh} variant="outline" size="sm">
              <RefreshCw className="mr-2 h-4 w-4" />
              Refresh
            </Button>
            <Button onClick={handleResetFilters} variant="outline" size="sm">
              <Filter className="mr-2 h-4 w-4" />
              Reset Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Logs Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Audit Logs</CardTitle>
              <CardDescription>
                Showing {paginatedLogs.length} of {filteredLogs.length} logs
              </CardDescription>
            </div>
            <div className="text-sm text-gray-600">
              Page {currentPage} of {totalPages || 1}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8">
              <p className="text-gray-600">Loading audit logs...</p>
            </div>
          ) : paginatedLogs.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-gray-600">No audit logs found</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Timestamp</TableHead>
                      <TableHead>Actor Name</TableHead>
                      <TableHead>Actor Email</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Details</TableHead>
                      <TableHead>IP Address</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedLogs.map((log: any, index: number) => (
                      <TableRow key={index}>
                        <TableCell className="text-sm">
                          {log.createdAt
                            ? format(new Date(log.createdAt), "MMM dd, yyyy HH:mm:ss")
                            : "N/A"}
                        </TableCell>
                        <TableCell className="text-sm font-medium">
                          <HighlightText text={log.actorName || log.userId || "Unknown"} query={searchQuery} />
                        </TableCell>
                        <TableCell className="text-sm text-gray-500">
                          <HighlightText text={log.actorEmail || ""} query={searchQuery} />
                        </TableCell>
                        <TableCell>
                          <Badge className={getLogTypeBadgeColor(log.type)}>
                            {formatLogType(log.type)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm">
                          <HighlightText text={log.action || ""} query={searchQuery} />
                        </TableCell>
                        <TableCell className="text-sm">
                          <details>
                            <summary className="cursor-pointer text-blue-600">
                              View Details
                            </summary>
                            {/* Apply HighlightText to stringified JSON so search matches inside nested detail payloads are highlighted */}
                            <pre className="mt-2 bg-gray-100 p-2 rounded text-xs overflow-auto max-w-xs">
                              <HighlightText text={JSON.stringify(log.details, null, 2)} query={searchQuery} />
                            </pre>
                          </details>
                        </TableCell>
                        <TableCell className="text-sm">
                          <IpGeoTooltip ip={log.ipAddress || 'N/A'}>
                            <HighlightText text={log.ipAddress || "N/A"} query={searchQuery} />
                          </IpGeoTooltip>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between mt-4">
                  <div className="text-sm text-gray-600">
                    {(currentPage - 1) * pageSize + 1} -{" "}
                    {Math.min(currentPage * pageSize, filteredLogs.length)} of{" "}
                    {filteredLogs.length}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                      disabled={currentPage === 1}
                      variant="outline"
                      size="sm"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                      disabled={currentPage === totalPages}
                      variant="outline"
                      size="sm"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default AdminAuditLogs;
