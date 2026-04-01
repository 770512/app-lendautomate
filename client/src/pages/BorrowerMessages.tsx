import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  MessageSquare, Search, CheckCheck, Reply, ExternalLink,
  Inbox, ArrowRight, RefreshCw,
} from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { toast } from "sonner";
import { useLocation } from "wouter";
import { PageSkeleton } from '@/components/PageSkeleton';
import { PageHelpButton } from "@/components/PageHelpButton";

export default function BorrowerMessages() {
  const helpTemplate = useHelpTemplate('borrowers');
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [replyBody, setReplyBody] = useState("");

  const utils = trpc.useUtils();

  const { data: messages = [], isLoading, refetch } = trpc.borrower.listAllMessages.useQuery(
    { unreadOnly, limit: 100 },
    { refetchInterval: 30_000 }
  );

  const { data: stats } = trpc.borrower.getPortalStats.useQuery(undefined, {
    refetchInterval: 60_000,
  });

  const markAllRead = trpc.borrower.markAllMessagesRead.useMutation({
    onSuccess: () => {
      utils.borrower.listAllMessages.invalidate();
      utils.borrower.getPortalStats.invalidate();
      toast.success("All messages marked as read.");
    },
  });

  const sendReply = trpc.borrower.lenderSendMessage.useMutation({
    onSuccess: () => {
      setReplyBody("");
      toast.success("Reply sent to borrower.");
      utils.borrower.listAllMessages.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const filtered = messages.filter((m) => {
    if (!search) return true;
    const q = search.toLowerCase();
  if (isLoading) return <PageSkeleton variant="table" />;
    return (
      m.loanNumber?.toLowerCase().includes(q) ||
      m.senderName?.toLowerCase().includes(q) ||
      m.subject?.toLowerCase().includes(q) ||
      m.body?.toLowerCase().includes(q)
    );
  });

  const selected = filtered.find((m) => m.id === selectedId) ?? null;

  const unreadCount = messages.filter((m) => !m.isRead && m.senderType === "borrower").length;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">{/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Inbox className="h-6 w-6 text-teal-500" />
            Borrower Messages
          </h1>
            <PageHelpButton />
          </div>
          <p className="text-muted-foreground text-sm mt-1">
            All messages from borrowers across your loan portfolio
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
          {unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => markAllRead.mutate({})}
              disabled={markAllRead.isPending}
              className="gap-1.5"
            >
              <CheckCheck className="h-3.5 w-3.5" /> Mark All Read
            </Button>
          )}
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Unread Messages", value: stats?.unreadMessages ?? 0, color: "text-amber-500" },
          { label: "Pending Doc Requests", value: stats?.pendingDocRequests ?? 0, color: "text-blue-500" },
          { label: "Active Portal Sessions", value: stats?.activePortals ?? 0, color: "text-teal-500" },
          { label: "Logins (7 days)", value: stats?.recentLogins ?? 0, color: "text-purple-500" },
        ].map((s) => (
          <Card key={s.label} className="border-border/50">
            <CardContent className="pt-4 pb-3">
              <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{s.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main inbox */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 min-h-[500px]">
        {/* Message list */}
        <div className="lg:col-span-1 space-y-2">
          {/* Filters */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Search messages..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 h-9 text-sm"
              />
            </div>
            <Button
              variant={unreadOnly ? "default" : "outline"}
              size="sm"
              onClick={() => setUnreadOnly(!unreadOnly)}
              className="shrink-0 h-9"
            >
              Unread {unreadOnly && unreadCount > 0 && <Badge className="ml-1.5 h-4 px-1 text-[10px]">{unreadCount}</Badge>}
            </Button>
          </div>

          {/* List */}
          <div className="space-y-1 max-h-[520px] overflow-y-auto pr-1">
            {isLoading ? (
              <div className="text-center py-12 text-muted-foreground text-sm">Loading messages…</div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-30" />
                <p className="text-sm">{unreadOnly ? "No unread messages" : "No messages yet"}</p>
              </div>
            ) : (
              filtered.map((msg) => {
                const isBorrower = msg.senderType === "borrower";
                const isSelected = msg.id === selectedId;
                return (
                  <button
                    key={msg.id}
                    onClick={() => setSelectedId(msg.id)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors ${
                      isSelected
                        ? "bg-teal-500/10 border-teal-500/40"
                        : "bg-card border-border/50 hover:bg-accent/50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          {isBorrower && !msg.isRead && (
                            <span className="w-1.5 h-1.5 rounded-full bg-teal-500 shrink-0" />
                          )}
                          <p className={`text-sm font-medium truncate ${isBorrower && !msg.isRead ? "text-foreground" : "text-muted-foreground"}`}>
                            {msg.senderName ?? "Borrower"}
                          </p>
                        </div>
                        <p className="text-xs text-muted-foreground truncate mt-0.5">
                          {msg.loanNumber} · {msg.subject ?? "No subject"}
                        </p>
                        <p className="text-xs text-muted-foreground/70 truncate mt-0.5 line-clamp-1">
                          {msg.body}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-[10px] text-muted-foreground">
                          {new Date(msg.createdAt).toLocaleDateString()}
                        </p>
                        <Badge
                          variant="outline"
                          className={`text-[9px] mt-1 ${isBorrower ? "border-teal-500/40 text-teal-600" : "border-slate-400/40 text-slate-500"}`}
                        >
                          {isBorrower ? "Borrower" : "You"}
                        </Badge>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Message detail + reply */}
        <div className="lg:col-span-2">
          {selected ? (
            <Card className="h-full border-border/50 flex flex-col">
              <CardHeader className="pb-3 border-b border-border/50">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CardTitle className="text-base">{selected.subject ?? "(No subject)"}</CardTitle>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      From <span className="font-medium text-foreground">{selected.senderName}</span>
                      {" · "}Loan <span className="font-medium text-foreground">{selected.loanNumber}</span>
                      {" · "}{new Date(selected.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/loans/${selected.loanId}?tab=borrower-portal`)}
                    className="gap-1.5 shrink-0"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> View Loan
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="flex-1 pt-4 space-y-4">
                <div className="bg-muted/40 rounded-lg p-4 text-sm text-foreground whitespace-pre-wrap">
                  {selected.body}
                </div>

                {/* Reply box */}
                {selected.senderType === "borrower" && (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Reply to Borrower</p>
                    <Textarea
                      placeholder="Type your reply..."
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value)}
                      rows={4}
                      className="text-sm resize-none"
                    />
                    <div className="flex justify-end">
                      <Button
                        size="sm"
                        onClick={() => {
                          if (!replyBody.trim()) { toast.error("Please enter a reply."); return; }
                          sendReply.mutate({ loanId: selected.loanId, body: replyBody.trim() });
                        }}
                        disabled={sendReply.isPending}
                        className="gap-1.5 bg-teal-600 hover:bg-teal-500 text-white"
                      >
                        <Reply className="h-3.5 w-3.5" />
                        {sendReply.isPending ? "Sending…" : "Send Reply"}
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="h-full flex items-center justify-center text-muted-foreground border border-dashed border-border/50 rounded-lg">
              <div className="text-center">
                <MessageSquare className="h-10 w-10 mx-auto mb-3 opacity-20" />
                <p className="text-sm">Select a message to read and reply</p>
                <p className="text-xs mt-1 opacity-60">Messages from borrowers appear here in real time</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
