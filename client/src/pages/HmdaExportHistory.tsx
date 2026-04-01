/**
 * HmdaExportHistory.tsx — Standalone HMDA Export Audit Trail (Batch 66)
 *
 * Features:
 *  - Server-side pagination (20 rows/page, navigable)
 *  - Notes column with inline edit (click pencil → popover textarea → save)
 *  - Filing year filter
 *  - CSV download (includes Notes column)
 *  - Summary cards (total, records, last export, unique exporters)
 */
import { useState, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Card, CardContent, CardHeader, CardTitle, CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Download, RefreshCw, FileDown, History, ChevronLeft, ChevronRight,
  Pencil, Check, X,
} from "lucide-react";
import {
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from "@/components/ui/tooltip";
import DashboardLayout from "@/components/DashboardLayout";
import { PageHelpButton } from "@/components/PageHelpButton";

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = [CURRENT_YEAR, CURRENT_YEAR - 1, CURRENT_YEAR - 2, CURRENT_YEAR - 3];
const PAGE_SIZE = 20;

function formatDate(ts: Date | string | number | null | undefined): string {
  if (!ts) return "—";
  return new Date(ts).toLocaleString();
}

const NOTE_MAX = 500;

/** Inline note editor for a single row */
function NoteCell({
  rowId,
  initialNote,
  onSaved,
}: {
  rowId: number;
  initialNote: string | null | undefined;
  onSaved: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(initialNote ?? "");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const updateNote = trpc.hmda.updateExportLogNote.useMutation({
    onSuccess: () => {
      toast.success("Note saved");
      setEditing(false);
      onSaved();
    },
    onError: (err) => toast.error(err.message),
  });

  if (!editing) {
    return (
      <div className="flex items-center gap-1 group min-w-0">
        <span className="text-xs text-muted-foreground truncate max-w-[180px]">
          {initialNote || <span className="italic opacity-50">Add note…</span>}
        </span>
        <button
          className="opacity-0 group-hover:opacity-100 transition-opacity ml-1 text-muted-foreground hover:text-foreground"
          onClick={() => { setDraft(initialNote ?? ""); setEditing(true); setTimeout(() => textareaRef.current?.focus(), 50); }}
          title="Edit note"
        >
          <Pencil className="h-3 w-3" />
        </button>
      </div>
    );
  }

  const remaining = NOTE_MAX - draft.length;
  const nearLimit = remaining <= 50;

  return (
    <div className="flex flex-col gap-1 min-w-[200px]">
      <Textarea
        ref={textareaRef}
        value={draft}
        onChange={e => setDraft(e.target.value.slice(0, NOTE_MAX))}
        rows={2}
        className="text-xs resize-none"
        placeholder="e.g. Pre-submission dry run"
      />
      {/* Character counter */}
      <p className={`text-right text-xs ${
        nearLimit ? "text-amber-600 dark:text-amber-400 font-medium" : "text-muted-foreground"
      }`}>
        {draft.length} / {NOTE_MAX}
      </p>
      <div className="flex gap-1">
        <Button
          size="sm"
          className="h-6 px-2 text-xs"
          disabled={updateNote.isPending}
          onClick={() => updateNote.mutate({ id: rowId, notes: draft || null })}
        >
          <Check className="h-3 w-3 mr-1" />
          Save
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="h-6 px-2 text-xs"
          onClick={() => setEditing(false)}
        >
          <X className="h-3 w-3 mr-1" />
          Cancel
        </Button>
      </div>
    </div>
  );
}

export default function HmdaExportHistory() {
  const [filingYear, setFilingYear] = useState<number | undefined>(CURRENT_YEAR);
  const [page, setPage] = useState(1);

  const utils = trpc.useUtils();

  const { data, isLoading, refetch } = trpc.hmda.listExportLog.useQuery(
    { filingYear, page, pageSize: PAGE_SIZE },
    { staleTime: 30_000 }
  );

  const rows = data?.rows ?? [];
  const totalCount = data?.totalCount ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  // Summary stats — fetch all rows (no year filter) for accurate totals
  const { data: allData } = trpc.hmda.listExportLog.useQuery(
    { filingYear, page: 1, pageSize: 1000 },
    { staleTime: 60_000 }
  );
  const allRows = allData?.rows ?? [];

  const csvQuery = trpc.hmda.exportLogCsv.useQuery(
    { filingYear },
    { enabled: false }
  );

  const handleDownloadCsv = async () => {
    const result = await csvQuery.refetch();
    if (!result.data) { toast.error("No data to download"); return; }
    const { csv, rowCount } = result.data;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hmda-export-log-${filingYear ?? "all"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${rowCount} export log row${rowCount !== 1 ? "s" : ""}`);
  };

  const handleYearChange = (v: string) => {
    setFilingYear(v === "all" ? undefined : parseInt(v));
    setPage(1);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h1 className="text-2xl font-bold flex items-center gap-2">
              <History className="h-6 w-6 text-primary" />
              HMDA Export History
            </h1>
              <PageHelpButton />
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              Audit trail of every Annual Filing export — timestamp, user, record count, format, and notes.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Select
              value={filingYear ? String(filingYear) : "all"}
              onValueChange={handleYearChange}
            >
              <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Years</SelectItem>
                {YEAR_OPTIONS.map(y => (
                  <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isLoading}>
              <RefreshCw className={`h-3.5 w-3.5 mr-1 ${isLoading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleDownloadCsv()}
              disabled={!totalCount || csvQuery.isFetching}
            >
              <Download className="h-3.5 w-3.5 mr-1" />
              {csvQuery.isFetching ? "Preparing…" : "Download CSV"}
            </Button>
          </div>
        </div>

        {/* Summary cards — based on all rows for the selected year filter */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-5">
              <p className="text-2xl font-bold">{totalCount}</p>
              <p className="text-xs text-muted-foreground">Total Exports</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-5">
              <p className="text-2xl font-bold">
                {allRows.reduce((s, r) => s + (r.recordCount ?? 0), 0)}
              </p>
              <p className="text-xs text-muted-foreground">Records Exported</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-5">
              <p className="text-2xl font-bold text-sm leading-tight">
                {allRows[0] ? formatDate(allRows[0].exportedAt).split(",")[0] : "—"}
              </p>
              <p className="text-xs text-muted-foreground">Last Export Date</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-5">
              <p className="text-2xl font-bold">
                {new Set(allRows.map(r => r.userId)).size}
              </p>
              <p className="text-xs text-muted-foreground">Unique Exporters</p>
            </CardContent>
          </Card>
        </div>

        {/* Table */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <FileDown className="h-4 w-4 text-muted-foreground" />
                  Export Log
                  {filingYear && (
                    <Badge variant="secondary" className="ml-1">{filingYear}</Badge>
                  )}
                </CardTitle>
                <CardDescription>
                  {totalCount} export event{totalCount !== 1 ? "s" : ""} — hover a row to edit its note.
                </CardDescription>
              </div>
              {/* Pagination controls */}
              {totalPages > 1 && (
                <div className="flex items-center gap-1 text-sm">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 w-7 p-0"
                    disabled={page <= 1}
                    onClick={() => setPage(p => p - 1)}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </Button>
                  <span className="px-2 text-muted-foreground">
                    Page {page} / {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 w-7 p-0"
                    disabled={page >= totalPages}
                    onClick={() => setPage(p => p + 1)}
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">#</TableHead>
                  <TableHead>Exported At</TableHead>
                  <TableHead>Filing Year</TableHead>
                  <TableHead>Records</TableHead>
                  <TableHead>Format</TableHead>
                  <TableHead>Exported By</TableHead>
                  <TableHead>Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-10 text-muted-foreground">
                      <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2" />
                      Loading export history…
                    </TableCell>
                  </TableRow>
                ) : !rows.length ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-14">
                      <div className="flex flex-col items-center gap-3">
                        <History className="h-10 w-10 text-muted-foreground/30" />
                        <p className="text-sm text-muted-foreground">No export events found.</p>
                        <p className="text-xs text-muted-foreground">
                          Export events are recorded automatically when you use Annual Filing export.
                        </p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  <>
                  {rows.map((row, idx) => (
                    <TableRow key={row.id}>
                      <TableCell className="text-muted-foreground text-xs">
                        {(page - 1) * PAGE_SIZE + idx + 1}
                      </TableCell>
                      <TableCell className="text-sm">{formatDate(row.exportedAt)}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{row.filingYear}</Badge>
                      </TableCell>
                      <TableCell className="font-medium">{row.recordCount ?? "—"}</TableCell>
                      <TableCell>
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {(row.exportFormat ?? "CSV").toUpperCase()}
                        </span>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {row.userName ?? `User #${row.userId ?? "?"}`}
                      </TableCell>
                      <TableCell className="max-w-[220px]">
                        <NoteCell
                          rowId={row.id}
                          initialNote={row.notes}
                          onSaved={() => {
                            void utils.hmda.listExportLog.invalidate();
                          }}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                  {/* Batch 67: Filing year summary row */}
                  {totalCount > 0 && (
                    <TableRow className="bg-muted/40 font-semibold border-t-2">
                      <TableCell colSpan={2} className="text-xs text-muted-foreground">
                        {filingYear ? `${filingYear} Totals` : "All Years Totals"}
                      </TableCell>
                      <TableCell>
                        {filingYear ? (
                          <Badge variant="secondary">{filingYear}</Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">All</span>
                        )}
                      </TableCell>
                      <TableCell className="font-bold">
                        {allRows.reduce((s, r) => s + (r.recordCount ?? 0), 0).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {totalCount} export{totalCount !== 1 ? "s" : ""}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {/* Batch 68: Last exported by tooltip */}
                        {(() => {
                          const uniqueCount = new Set(allRows.map(r => r.userId)).size;
                          const lastExporter = allRows[0]?.userName ?? (allRows[0]?.userId ? `User #${allRows[0].userId}` : null);
                          return lastExporter ? (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span className="cursor-help underline decoration-dotted">
                                    {uniqueCount} exporter{uniqueCount !== 1 ? "s" : ""}
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent side="top" className="text-xs">
                                  Last exported by: <strong>{lastExporter}</strong>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          ) : (
                            <span>{uniqueCount} exporter{uniqueCount !== 1 ? "s" : ""}</span>
                          );
                        })()}
                      </TableCell>
                      <TableCell />
                    </TableRow>
                  )}
                  </>
                )}
              </TableBody>
            </Table>

            {/* Bottom pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t">
                <p className="text-xs text-muted-foreground">
                  Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, totalCount)} of {totalCount} events
                </p>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 px-2"
                    disabled={page <= 1}
                    onClick={() => setPage(p => p - 1)}
                  >
                    <ChevronLeft className="h-3.5 w-3.5 mr-1" />
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 px-2"
                    disabled={page >= totalPages}
                    onClick={() => setPage(p => p + 1)}
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5 ml-1" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
