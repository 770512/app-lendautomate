/**
 * NativeEnvelopesList — Dashboard page for managing native e-sign envelopes.
 * Route: /native-esign
 */
import { useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
import { PenLine, Plus, Search, FileCheck, Clock, CheckCircle, XCircle, Send } from "lucide-react";

const STATUS_CONFIG: Record<
  string,
  { label: string; variant: "default" | "secondary" | "destructive" | "outline"; icon: React.ReactNode }
> = {
  draft: { label: "Draft", variant: "secondary", icon: <Clock className="w-3 h-3" /> },
  sent: { label: "Sent", variant: "outline", icon: <Send className="w-3 h-3" /> },
  in_progress: { label: "In Progress", variant: "default", icon: <PenLine className="w-3 h-3" /> },
  completed: { label: "Completed", variant: "default", icon: <CheckCircle className="w-3 h-3" /> },
  voided: { label: "Voided", variant: "destructive", icon: <XCircle className="w-3 h-3" /> },
};

export default function NativeEnvelopesList() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const { data: envelopes, isLoading } = trpc.nativeEsign.listEnvelopes.useQuery({
    status: statusFilter !== "all"
      ? (statusFilter as "draft" | "sent" | "in_progress" | "completed" | "voided")
      : undefined,
    limit: 100,
    offset: 0,
  });

  const filtered = (envelopes ?? []).filter((env) =>
    search === "" || env.title.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
            <PenLine className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Native e-Sign</h1>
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
          const count = (envelopes ?? []).filter((e) => e.status === status).length;
          const cfg = STATUS_CONFIG[status];
          return (
            <Card key={status} className="cursor-pointer hover:border-primary/50 transition-colors"
              onClick={() => setStatusFilter(status)}>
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

      {/* Filters */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Envelopes</CardTitle>
        </CardHeader>
        <CardContent className="pt-0 space-y-4">
          <div className="flex gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by title…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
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
              </SelectContent>
            </Select>
          </div>

          {isLoading ? (
            <div className="py-12 text-center text-muted-foreground text-sm">Loading envelopes…</div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <FileCheck className="w-10 h-10 text-muted-foreground/30 mx-auto" />
              <p className="text-muted-foreground text-sm">
                {search || statusFilter !== "all"
                  ? "No envelopes match your filters."
                  : "No envelopes yet. Create your first one!"}
              </p>
              {!search && statusFilter === "all" && (
                <Link href="/native-esign/new">
                  <Button variant="outline" size="sm" className="gap-1">
                    <Plus className="w-3.5 h-3.5" />
                    Create Envelope
                  </Button>
                </Link>
              )}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Signers</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((env) => {
                  const cfg = STATUS_CONFIG[env.status] ?? STATUS_CONFIG.draft;
                  return (
                    <TableRow key={env.id} className="hover:bg-muted/30">
                      <TableCell>
                        <Link href={`/native-esign/${env.id}`}>
                          <span className="font-medium hover:text-primary cursor-pointer">{env.title}</span>
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={cfg.variant}
                          className={`gap-1 capitalize ${env.status === "completed" ? "bg-emerald-100 text-emerald-700 border-emerald-200" : ""}`}
                        >
                          {cfg.icon}
                          {cfg.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm">
                          {(env as any).signedCount ?? 0} / {(env as any).signerCount ?? 0} signed
                        </span>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(env.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <Link href={`/native-esign/${env.id}`}>
                          <Button variant="ghost" size="sm">View</Button>
                        </Link>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
