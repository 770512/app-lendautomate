/**
 * HmdaExportHistory.tsx — Standalone HMDA Export Audit Trail
 *
 * Surfaces every Annual Filing export event logged to hmda_export_log.
 * Lenders can filter by filing year and download the full log as CSV.
 */
import { useState } from "react";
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
import { Download, RefreshCw, FileDown, History } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = [CURRENT_YEAR, CURRENT_YEAR - 1, CURRENT_YEAR - 2, CURRENT_YEAR - 3];

function formatDate(ts: Date | string | number | null | undefined): string {
  if (!ts) return "—";
  return new Date(ts).toLocaleString();
}

export default function HmdaExportHistory() {
  const [filingYear, setFilingYear] = useState<number | undefined>(CURRENT_YEAR);

  const { data: rows, isLoading, refetch } = trpc.hmda.listExportLog.useQuery(
    { filingYear, limit: 50 },
    { staleTime: 30_000 }
  );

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

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <History className="h-6 w-6 text-primary" />
              HMDA Export History
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Audit trail of every Annual Filing export — timestamp, user, record count, and format.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={filingYear ? String(filingYear) : "all"}
              onValueChange={v => setFilingYear(v === "all" ? undefined : parseInt(v))}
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
              disabled={!rows?.length || csvQuery.isFetching}
            >
              <Download className="h-3.5 w-3.5 mr-1" />
              {csvQuery.isFetching ? "Preparing…" : "Download CSV"}
            </Button>
          </div>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-5">
              <p className="text-2xl font-bold">{rows?.length ?? 0}</p>
              <p className="text-xs text-muted-foreground">Total Exports</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-5">
              <p className="text-2xl font-bold">
                {rows?.reduce((s, r) => s + (r.recordCount ?? 0), 0) ?? 0}
              </p>
              <p className="text-xs text-muted-foreground">Records Exported</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-5">
              <p className="text-2xl font-bold">
                {rows?.[0] ? formatDate(rows[0].exportedAt).split(",")[0] : "—"}
              </p>
              <p className="text-xs text-muted-foreground">Last Export Date</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-5">
              <p className="text-2xl font-bold">
                {new Set(rows?.map(r => r.userId)).size ?? 0}
              </p>
              <p className="text-xs text-muted-foreground">Unique Exporters</p>
            </CardContent>
          </Card>
        </div>

        {/* Table */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <FileDown className="h-4 w-4 text-muted-foreground" />
              Export Log
              {filingYear && (
                <Badge variant="secondary" className="ml-1">{filingYear}</Badge>
              )}
            </CardTitle>
            <CardDescription>
              Each row represents one Annual Filing export action.
            </CardDescription>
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
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-10 text-muted-foreground">
                      <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2" />
                      Loading export history…
                    </TableCell>
                  </TableRow>
                ) : !rows?.length ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-14">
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
                  rows.map((row, idx) => (
                    <TableRow key={row.id}>
                      <TableCell className="text-muted-foreground text-xs">{idx + 1}</TableCell>
                      <TableCell className="text-sm">{formatDate(row.exportedAt)}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{row.filingYear}</Badge>
                      </TableCell>
                      <TableCell className="font-medium">{row.recordCount ?? "—"}</TableCell>
                      <TableCell>
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700">
                          {row.exportFormat ?? "CSV"}
                        </span>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {row.userName ?? `User #${row.userId ?? "?"}`}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
