import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FileWarning, Search, Download, ExternalLink } from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";
import { PageHelpButton } from "@/components/PageHelpButton";

function fmtDate(ts: number | null | undefined) {
  if (!ts) return "—";
  return new Date(ts).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function ExpiryChip({ expiresAt }: { expiresAt: number }) {
  const daysLeft = Math.ceil((expiresAt - Date.now()) / (1000 * 60 * 60 * 24));
  if (daysLeft <= 0) return <Badge className="bg-red-900/40 text-red-400 border border-red-700 text-xs">Expired</Badge>;
  if (daysLeft <= 7) return <Badge className="bg-red-900/30 text-red-300 border border-red-700/60 text-xs">{daysLeft}d left</Badge>;
  if (daysLeft <= 14) return <Badge className="bg-orange-900/40 text-orange-400 border border-orange-700 text-xs">{daysLeft}d left</Badge>;
  return <Badge className="bg-amber-900/40 text-amber-400 border border-amber-700 text-xs">{daysLeft}d left</Badge>;
}

export default function ExpiringDocuments() {
  const [withinDays, setWithinDays] = useState(30);
  const [search, setSearch] = useState("");

  const { data: docs = [], isLoading, refetch } = trpc.borrower.getExpiringDocuments.useQuery(
    { withinDays },
    { refetchOnWindowFocus: false }
  );

  const filtered = docs.filter(doc => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      doc.documentName?.toLowerCase().includes(q) ||
      doc.loanNumber?.toLowerCase().includes(q) ||
      doc.borrowerFirstName?.toLowerCase().includes(q) ||
      doc.borrowerLastName?.toLowerCase().includes(q) ||
      doc.borrowerEmail?.toLowerCase().includes(q)
    );
  });

  function exportCsv() {
    if (filtered.length === 0) { toast.error("No documents to export."); return; }
    const header = "Loan Number,Borrower,Email,Document Name,Document Type,Expires At,Days Left";
    const rows = filtered.map(d => {
      const daysLeft = d.expiresAt ? Math.ceil((d.expiresAt - Date.now()) / (1000 * 60 * 60 * 24)) : "";
      return [
        d.loanNumber ?? "",
        `${d.borrowerFirstName ?? ""} ${d.borrowerLastName ?? ""}`.trim(),
        d.borrowerEmail ?? "",
        d.documentName ?? "",
        (d.documentType ?? "").replace(/_/g, " "),
        fmtDate(d.expiresAt ?? undefined),
        daysLeft,
      ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(",");
    });
    const csv = [header, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `expiring-documents-${withinDays}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filtered.length} documents`);
  }

  const expiredCount = docs.filter(d => d.expiresAt && d.expiresAt < Date.now()).length;
  const soonCount = docs.filter(d => d.expiresAt && d.expiresAt >= Date.now() && Math.ceil((d.expiresAt - Date.now()) / 86400000) <= 7).length;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <FileWarning className="h-6 w-6 text-amber-500" /> Expiring Documents
          </h1>
            <PageHelpButton />
          </div>
          <p className="text-muted-foreground text-sm mt-1">
            Accepted borrower documents expiring within the selected window — chase renewals before they lapse.
          </p>
        </div>
        <Button variant="outline" size="sm" className="gap-2" onClick={exportCsv}>
          <Download className="h-4 w-4" /> Export CSV
        </Button>
      </div>

      {/* Summary chips */}
      <div className="flex gap-3 flex-wrap">
        <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/30 rounded-lg px-4 py-2">
          <span className="text-red-400 font-semibold text-lg">{expiredCount}</span>
          <span className="text-red-300 text-sm">Already expired</span>
        </div>
        <div className="flex items-center gap-2 bg-orange-500/10 border border-orange-500/30 rounded-lg px-4 py-2">
          <span className="text-orange-400 font-semibold text-lg">{soonCount}</span>
          <span className="text-orange-300 text-sm">Expiring within 7 days</span>
        </div>
        <div className="flex items-center gap-2 bg-amber-500/10 border border-amber-500/30 rounded-lg px-4 py-2">
          <span className="text-amber-400 font-semibold text-lg">{docs.length}</span>
          <span className="text-amber-300 text-sm">Total in window</span>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex gap-3 flex-wrap items-center">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search borrower, loan number, document…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={String(withinDays)} onValueChange={v => setWithinDays(Number(v))}>
              <SelectTrigger className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7">Within 7 days</SelectItem>
                <SelectItem value="14">Within 14 days</SelectItem>
                <SelectItem value="30">Within 30 days</SelectItem>
                <SelectItem value="60">Within 60 days</SelectItem>
                <SelectItem value="90">Within 90 days</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" onClick={() => refetch()}>Refresh</Button>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            {filtered.length} document{filtered.length !== 1 ? "s" : ""} found
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-12 text-muted-foreground">Loading…</div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12">
              <FileWarning className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground">No expiring documents found for this window.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Loan</TableHead>
                    <TableHead>Borrower</TableHead>
                    <TableHead>Document</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Expires</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map(doc => (
                    <TableRow key={doc.id}>
                      <TableCell className="font-mono text-sm">
                        <Link href={`/loans/${doc.loanId}`} className="text-primary hover:underline flex items-center gap-1">
                          {doc.loanNumber ?? doc.loanId} <ExternalLink className="h-3 w-3" />
                        </Link>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm font-medium">{doc.borrowerFirstName} {doc.borrowerLastName}</div>
                        <div className="text-xs text-muted-foreground">{doc.borrowerEmail}</div>
                      </TableCell>
                      <TableCell className="text-sm max-w-[180px] truncate">{doc.documentName}</TableCell>
                      <TableCell className="text-xs text-muted-foreground capitalize">{(doc.documentType ?? "").replace(/_/g, " ")}</TableCell>
                      <TableCell>
                        <div className="text-sm">{fmtDate(doc.expiresAt ?? undefined)}</div>
                        {doc.expiresAt && <ExpiryChip expiresAt={doc.expiresAt} />}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="capitalize text-xs">{doc.status}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Link href={`/loans/${doc.loanId}`}>
                          <Button size="sm" variant="ghost" className="gap-1 text-xs">
                            View Loan <ExternalLink className="h-3 w-3" />
                          </Button>
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
