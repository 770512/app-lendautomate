import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import {
  Card, CardContent, CardHeader, CardTitle, CardDescription,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Search, Mail, MessageSquare, ChevronLeft, ChevronRight, Shield, Download } from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { PageSkeleton } from '@/components/PageSkeleton';
import { PageHelpButton } from "@/components/PageHelpButton";

const PAGE_SIZE = 25;

function relativeTime(ts: number): string {
  const diff = Date.now() - ts;
  const s = Math.floor(diff / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

export default function BorrowerAccessLog() {
  const helpTemplate = useHelpTemplate('borrowers');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [method, setMethod] = useState<"all" | "email_otp" | "sms_otp">("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Debounce search
  const handleSearchChange = (v: string) => {
    setSearch(v);
    clearTimeout((window as unknown as { _balSearchTimer?: ReturnType<typeof setTimeout> })._balSearchTimer);
    (window as unknown as { _balSearchTimer?: ReturnType<typeof setTimeout> })._balSearchTimer = setTimeout(() => {
      setDebouncedSearch(v);
      setPage(1);
    }, 350);
  };

  const fromTs = useMemo(() => fromDate ? new Date(fromDate).getTime() : undefined, [fromDate]);
  const toTs = useMemo(() => toDate ? new Date(toDate + "T23:59:59").getTime() : undefined, [toDate]);

  const [csvEnabled, setCsvEnabled] = useState(false);
  const { data: csvData, isFetching: csvFetching } = trpc.borrower.getAccessLogCsv.useQuery(
    { search: debouncedSearch || undefined, method, fromTs, toTs },
    { enabled: csvEnabled, staleTime: 0 }
  );

  // Trigger CSV download when data arrives
  useMemo(() => {
    if (csvEnabled && csvData?.csv && !csvFetching) {
      const blob = new Blob([csvData.csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `borrower-access-log-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setCsvEnabled(false);
    }
  }, [csvEnabled, csvData, csvFetching]);

  const { data, isLoading } = trpc.borrower.getAccessLog.useQuery({
    page,
    pageSize: PAGE_SIZE,
    search: debouncedSearch || undefined,
    method,
    fromTs,
    toTs,
  });

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  if (isLoading) return <PageSkeleton variant="table" />;
  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">{/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
          <Shield className="w-5 h-5 text-primary" />
        </div>
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-bold text-foreground">Borrower Access Log</h1>
            <PageHelpButton />
          </div>
          <p className="text-sm text-muted-foreground">Compliance audit trail of all borrower portal logins</p>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-wrap gap-3 items-end">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by email or borrower name…"
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={method} onValueChange={(v) => { setMethod(v as typeof method); setPage(1); }}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="All methods" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All methods</SelectItem>
                <SelectItem value="email_otp">Email OTP</SelectItem>
                <SelectItem value="sms_otp">SMS OTP</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex items-center gap-2">
              <Input
                type="date"
                value={fromDate}
                onChange={(e) => { setFromDate(e.target.value); setPage(1); }}
                className="w-[150px]"
                placeholder="From date"
              />
              <span className="text-muted-foreground text-sm">–</span>
              <Input
                type="date"
                value={toDate}
                onChange={(e) => { setToDate(e.target.value); setPage(1); }}
                className="w-[150px]"
                placeholder="To date"
              />
            </div>
            {(debouncedSearch || method !== "all" || fromDate || toDate) && (
              <Button variant="ghost" size="sm" onClick={() => {
                setSearch(""); setDebouncedSearch(""); setMethod("all");
                setFromDate(""); setToDate(""); setPage(1);
              }}>
                Clear filters
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">Login Events</CardTitle>
              <CardDescription>
                {data ? `${data.total.toLocaleString()} total events` : "Loading…"}
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled={csvFetching}
              onClick={() => setCsvEnabled(true)}
            >
              <Download className="w-4 h-4 mr-2" />
              {csvFetching ? "Preparing…" : "Export CSV"}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Borrower</TableHead>
                <TableHead>Loan #</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>IP Address</TableHead>
                <TableHead>When</TableHead>
                <TableHead>Timestamp</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 6 }).map((__, j) => (
                      <TableCell key={j}><div className="h-4 bg-muted rounded animate-pulse w-24" /></TableCell>
                    ))}
                  </TableRow>
                ))
              ) : !data?.rows.length ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                    No login events found
                  </TableCell>
                </TableRow>
              ) : (
                data.rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium text-sm">{row.borrowerName ?? "—"}</p>
                        <p className="text-xs text-muted-foreground">{row.borrowerEmail}</p>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-sm">{row.loanNumber ?? "—"}</TableCell>
                    <TableCell>
                      {row.method === "sms_otp" ? (
                        <Badge variant="secondary" className="gap-1 text-xs">
                          <MessageSquare className="w-3 h-3" /> SMS OTP
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="gap-1 text-xs">
                          <Mail className="w-3 h-3" /> Email OTP
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {row.ipAddress ?? "—"}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {relativeTime(row.loggedInAt)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(row.loggedInAt).toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t">
            <p className="text-sm text-muted-foreground">
              Page {page} of {totalPages}
            </p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
