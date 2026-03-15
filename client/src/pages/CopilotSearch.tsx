import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
  Search,
  MessageSquare,
  Share2,
  User,
  Clock,
  ExternalLink,
  X,
} from "lucide-react";

type ContextType = "loan" | "deal";

export default function CopilotSearch() {
  const [, navigate] = useLocation();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [contextType, setContextType] = useState<ContextType>("loan");

  // Debounce query
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 400);
    return () => clearTimeout(t);
  }, [query]);

  const { data, isFetching } = trpc.copilot.searchConversations.useQuery(
    { query: debouncedQuery, contextType, limit: 50 },
    { enabled: debouncedQuery.length >= 2 }
  );

  const clearQuery = useCallback(() => {
    setQuery("");
    setDebouncedQuery("");
  }, []);

  const handleNavigate = (result: { contextType: string; contextId: number }) => {
    if (result.contextType === "loan") {
      navigate(`/loans/${result.contextId}`);
    } else {
      navigate(`/deals`);
    }
  };

  const formatDate = (iso: string | null | undefined) => {
    if (!iso) return "";
    return new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const highlightSnippet = (snippet: string, q: string) => {
    if (!q || !snippet) return snippet;
    const idx = snippet.toLowerCase().indexOf(q.toLowerCase());
    if (idx === -1) return snippet;
    return (
      <>
        {snippet.slice(0, idx)}
        <mark className="bg-yellow-200 dark:bg-yellow-800/60 text-foreground rounded px-0.5">
          {snippet.slice(idx, idx + q.length)}
        </mark>
        {snippet.slice(idx + q.length)}
      </>
    );
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Search className="w-6 h-6 text-violet-500" />
          Copilot Conversation Search
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Search across all AI Copilot conversations in your tenant — your own and shared ones.
        </p>
      </div>

      {/* Search bar + filter */}
      <Card className="mb-6">
        <CardContent className="pt-4 pb-4">
          <div className="flex gap-3 items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                className="pl-9 pr-9 h-10"
                placeholder="Search conversation content… (min 2 characters)"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoFocus
              />
              {query && (
                <button
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  onClick={clearQuery}
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <Select
              value={contextType}
              onValueChange={(v) => setContextType(v as ContextType)}
            >
              <SelectTrigger className="w-36 h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="loan">Loan Copilot</SelectItem>
                <SelectItem value="deal">Deal Copilot</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      {debouncedQuery.length < 2 && (
        <div className="text-center py-16 text-muted-foreground">
          <MessageSquare className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">Type at least 2 characters to search conversations.</p>
        </div>
      )}

      {debouncedQuery.length >= 2 && isFetching && (
        <div className="text-center py-12 text-muted-foreground text-sm">Searching…</div>
      )}

      {debouncedQuery.length >= 2 && !isFetching && data && data.results.length === 0 && (
        <div className="text-center py-16 text-muted-foreground">
          <Search className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">No conversations found for &ldquo;{debouncedQuery}&rdquo;</p>
          <p className="text-xs mt-1">Try different keywords or switch between Loan / Deal Copilot.</p>
        </div>
      )}

      {data && data.results.length > 0 && (
        <>
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm text-muted-foreground">
              {data.total} result{data.total !== 1 ? "s" : ""} for &ldquo;{debouncedQuery}&rdquo;
            </p>
          </div>
          <div className="space-y-3">
            {data.results.map((r) => (
              <Card
                key={r.id}
                className="hover:border-violet-300 dark:hover:border-violet-700 transition-colors cursor-pointer"
                onClick={() => handleNavigate(r)}
              >
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      {/* Top row */}
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="font-semibold text-sm text-foreground">
                          {r.contextType === "loan" ? "Loan" : "Deal"} #{r.contextId}
                        </span>
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <User className="w-3 h-3" />
                          {r.ownerName}
                          {r.isOwn && (
                            <Badge variant="secondary" className="text-[10px] px-1 py-0 ml-1">
                              You
                            </Badge>
                          )}
                        </span>
                        {r.sharedWithTenant && (
                          <Badge
                            variant="outline"
                            className="text-[10px] px-1.5 py-0 border-violet-300 text-violet-700 dark:text-violet-400"
                          >
                            <Share2 className="w-2.5 h-2.5 mr-1" />
                            Shared
                          </Badge>
                        )}
                        <span className="text-xs text-muted-foreground flex items-center gap-1 ml-auto">
                          <Clock className="w-3 h-3" />
                          {formatDate(r.updatedAt?.toString())}
                        </span>
                      </div>
                      {/* Snippet */}
                      {r.snippet && (
                        <p className="text-xs text-muted-foreground line-clamp-3 mt-1 leading-relaxed">
                          {highlightSnippet(r.snippet, debouncedQuery)}
                        </p>
                      )}
                      {/* Turn count */}
                      <p className="text-[10px] text-muted-foreground mt-1.5">
                        {r.turnCount} turn{r.turnCount !== 1 ? "s" : ""}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="shrink-0 h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleNavigate(r);
                      }}
                      title={`Open ${r.contextType} #${r.contextId}`}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
