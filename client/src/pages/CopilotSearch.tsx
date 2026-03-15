import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent } from "@/components/ui/card";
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
  Tag,
} from "lucide-react";

type ContextType = "loan" | "deal";

export default function CopilotSearch() {
  const [, navigate] = useLocation();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [contextType, setContextType] = useState<ContextType>("loan");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  // Debounce query
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 400);
    return () => clearTimeout(t);
  }, [query]);

  const { data, isFetching } = trpc.copilot.searchConversations.useQuery(
    {
      query: debouncedQuery,
      contextType,
      limit: 50,
      tags: selectedTags.length > 0 ? selectedTags : undefined,
    },
    { enabled: debouncedQuery.length >= 2 }
  );

  // Use getAllTags so chips stay in sync with actual tags in use (not just popular ones)
  const { data: allTagsData } = trpc.copilot.getAllTags.useQuery(
    undefined,
    { staleTime: 5 * 60 * 1000 }
  );
  // Take up to 15 tags sorted by usage count, excluding already-selected ones
  const popularTags = (allTagsData?.tags ?? [])
    .sort((a, b) => b.count - a.count)
    .slice(0, 15)
    .map((t) => t.tag);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag)
        ? prev.filter((t) => t !== tag)
        : prev.length < 3
        ? [...prev, tag]
        : prev
    );
  };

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
      <Card className="mb-4">
        <CardContent className="pt-4 pb-4 space-y-3">
          {/* Row 1: search input + context type */}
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
              onValueChange={(v) => {
                setContextType(v as ContextType);
                setSelectedTags([]); // reset tags when switching context
              }}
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

          {/* Row 2: tag filter chips */}
          {popularTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground flex items-center gap-1 shrink-0">
                <Tag className="w-3 h-3" />
                Filter by tag:
              </span>
              {popularTags.map((tag) => {
                const active = selectedTags.includes(tag);
                const disabled = !active && selectedTags.length >= 3;
                return (
                  <button
                    key={tag}
                    disabled={disabled}
                    onClick={() => toggleTag(tag)}
                    className={[
                      "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition-colors",
                      active
                        ? "bg-violet-100 border-violet-400 text-violet-800 dark:bg-violet-900/40 dark:border-violet-500 dark:text-violet-300"
                        : disabled
                        ? "opacity-40 cursor-not-allowed border-border text-muted-foreground"
                        : "border-border text-muted-foreground hover:border-violet-300 hover:text-violet-700 dark:hover:border-violet-600 dark:hover:text-violet-400",
                    ].join(" ")}
                  >
                    {active && <X className="w-2.5 h-2.5" />}
                    {tag}
                  </button>
                );
              })}
              {selectedTags.length > 0 && (
                <button
                  onClick={() => setSelectedTags([])}
                  className="text-xs text-muted-foreground hover:text-foreground underline ml-1"
                >
                  Clear tags
                </button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Active tag badges */}
      {selectedTags.length > 0 && (
        <div className="flex items-center gap-2 mb-4 text-xs text-muted-foreground">
          <span>Filtering by:</span>
          {selectedTags.map((tag) => (
            <Badge
              key={tag}
              variant="secondary"
              className="text-[11px] px-2 py-0 cursor-pointer"
              onClick={() => toggleTag(tag)}
            >
              {tag} <X className="w-2.5 h-2.5 ml-1 inline" />
            </Badge>
          ))}
        </div>
      )}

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
          <p className="text-sm">No conversations found for &ldquo;{debouncedQuery}&rdquo;{selectedTags.length > 0 ? ` with tags: ${selectedTags.join(", ")}` : ""}</p>
          <p className="text-xs mt-1">Try different keywords, clear tag filters, or switch between Loan / Deal Copilot.</p>
        </div>
      )}

      {data && data.results.length > 0 && (
        <>
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm text-muted-foreground">
              {data.total} result{data.total !== 1 ? "s" : ""} for &ldquo;{debouncedQuery}&rdquo;
              {selectedTags.length > 0 && (
                <span className="ml-1">· tagged {selectedTags.map((t) => `"${t}"`).join(", ")}</span>
              )}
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
                      {/* Tags */}
                      {r.tags && r.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {r.tags.map((tag) => (
                            <span
                              key={tag}
                              className="inline-flex items-center gap-0.5 px-1.5 py-0 rounded text-[10px] bg-violet-50 text-violet-700 border border-violet-200 dark:bg-violet-900/30 dark:text-violet-300 dark:border-violet-700"
                            >
                              <Tag className="w-2 h-2" />
                              {tag}
                            </span>
                          ))}
                        </div>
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
