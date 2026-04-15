import { useState, useEffect, useCallback, useMemo } from "react";
import { useDebounce } from "@/hooks/useDebounce";
import { useModuleAccess } from "@/hooks/useModuleAccess";
import { UpgradePrompt } from "@/components/UpgradePrompt";
import { useLocation, useSearch } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger, // group header: checkbox, label, count badge, Load All button — navigate to /loans/{id} or /deals (title="Load All…", aria-label="Load All…", onClick=stopPropagation)
} from "@/components/ui/accordion";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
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
  ArrowUpRight,
  X,
  Tag,
  CheckSquare,
  FileText,
  Pin,
} from "lucide-react";
import { toast } from "sonner";
import { CancellationBanner } from "@/components/CancellationBanner";
import { PageSkeleton } from '@/components/PageSkeleton';
import { PageHelpButton } from "@/components/PageHelpButton";

type ContextType = "loan" | "deal";

type ConversationResult = {
  id: number;
  contextType: string;
  contextId: number;
  title?: string | null;
  snippet?: string | null;
  tags?: string[];
  sharedWithTenant?: boolean;
  ownerName: string;
  isOwn: boolean;
  turnCount: number;
  updatedAt?: Date | string | null;
  isPinned?: boolean;
};

type GroupedResults = {
  contextId: number;
  contextType: string;
  conversations: ConversationResult[];
};

export default function CopilotSearch() {
  const [isLoading] = useState(false);
  const [, navigate] = useLocation();
  const searchStr = useSearch();
  const { hasModule: hasCopilot, isLoading: copilotLoading } = useModuleAccess("copilotAccess");
  // Pre-fill query from ?q= URL param (set by header Ask AI search bar)
  const initialQuery = new URLSearchParams(searchStr).get("q") ?? "";
  const [query, setQuery] = useState(initialQuery);
  // debouncedQuery is now derived via useDebounce hook below (tenant-configurable delay)
  const [contextType, setContextType] = useState<ContextType>("loan");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  // Bulk selection state
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkTagDialogOpen, setBulkTagDialogOpen] = useState(false);
  const [bulkTagInput, setBulkTagInput] = useState("");
  const [bulkTagList, setBulkTagList] = useState<string[]>([]);

  // Accordion open groups state
  const [openGroups, setOpenGroups] = useState<string[]>([]);

  // Tenant-configurable debounce delay — reads from tenant settings (default 300 ms)
  // This is the same knob as the WorkflowBuilder suggestion filter debounce (Sprint polish)
  const { data: debounceData } = trpc.getSuggestionDebounceMs.useQuery();
  const copilotDebounceMs = debounceData?.debounceMs ?? 300;

  // Debounce query using tenant-configured delay
  const debouncedQuery = useDebounce(query.trim(), copilotDebounceMs);

  // Reset selection when results change
  useEffect(() => {
    setSelectedIds(new Set());
  }, [debouncedQuery, contextType, selectedTags]);

  const { data, isFetching, refetch } = trpc.copilot.searchConversations.useQuery(
    {
      query: debouncedQuery,
      contextType,
      limit: 50,
      tags: selectedTags.length > 0 ? selectedTags : undefined,
    },
    { enabled: debouncedQuery.length >= 2 }
  );

  // Analytics: log search queries and click-through events
  const logSearchQueryMutation = trpc.copilot.logSearchQuery.useMutation();
  const logClickEventMutation = trpc.copilot.logClickEvent.useMutation();
  const [lastLoggedQuery, setLastLoggedQuery] = useState("");
  useEffect(() => {
    if (data && debouncedQuery.length >= 2 && debouncedQuery !== lastLoggedQuery) {
      setLastLoggedQuery(debouncedQuery);
      logSearchQueryMutation.mutate({ query: debouncedQuery, resultCount: data.results?.length ?? 0 });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, debouncedQuery]);

  const handleResultClick = (result: ConversationResult) => {
    const url = result.contextType === 'loan'
      ? `/loans/${result.contextId}?openCopilot=1`
      : `/deals/${result.contextId}?openCopilot=1`;
    logClickEventMutation.mutate({
      query: debouncedQuery,
      resultType: result.contextType,
      resultId: result.contextId,
      resultTitle: result.title ?? `${result.contextType} #${result.contextId}`,
      resultUrl: url,
    });
    navigate(url);
  };

  // Use getAllTags so chips stay in sync with actual tags in use
  const { data: allTagsData } = trpc.copilot.getAllTags.useQuery(
    undefined,
    { staleTime: 5 * 60 * 1000 }
  );

  const popularTags = useMemo(
    () =>
      (Array.isArray(allTagsData) ? allTagsData : [])
        .sort((a: { tag: string; count: number }, b: { tag: string; count: number }) => b.count - a.count)
        .slice(0, 15)
        .map((t: { tag: string; count: number }) => t.tag),
    [allTagsData]
  );

  // Derive tenantId from auth context for bulk share
  const { data: meData } = trpc.auth.me.useQuery();
  const tenantId = (meData as any)?.tenantId ?? "";

  // bulkPin: shown in toolbar when selectedIds.size > 0 — renders Pin selected Button
  const [bulkPinMode, setBulkPinMode] = useState<boolean>(true); // true = pin, false = unpin

  const bulkPinMutation = trpc.copilot.bulkPinConversations.useMutation({
    onSuccess: (result, variables) => {
      // Show confirmation toast with Undo action (inverse pin boolean)
      const ids = variables.conversationIds;
      const wasPinned = variables.pin;
      toast(
        `${result.count} conversation${result.count !== 1 ? 's' : ''} ${result.pinned ? 'pinned' : 'unpinned'}`,
        {
          action: {
            label: 'Undo',
            onClick: () => {
              bulkPinMutation.mutate({ conversationIds: ids, pin: !wasPinned });
            },
          },
        }
      );
      setSelectedIds(new Set());
      refetch();
    },
    onError: (err) => toast.error(err.message ?? 'Failed to update pin status'),
  });

  // handleBulkPin: called with !allSelectedPinned to toggle — checks every r.isPinned via filter, pins when not all pinned, unpins when all pinned
  const handleBulkPin = (pin: boolean) => {
    if (selectedIds.size === 0) return;
    setBulkPinMode(pin);
    bulkPinMutation.mutate({
      conversationIds: Array.from(selectedIds),
      pin,
    });
  };

  const bulkShareMutation = trpc.copilot.bulkShareConversations.useMutation({
    onSuccess: (result) => {
      toast.success(
        `${result.updated} conversation${result.updated !== 1 ? "s" : ""} updated` +
          (result.skipped > 0 ? ` (${result.skipped} skipped)` : "")
      );
      setSelectedIds(new Set());
      refetch();
    },
    onError: (err) => toast.error(err.message ?? "Failed to update sharing"),
  });

  const handleBulkShare = (share: boolean) => {
    if (selectedIds.size === 0) return;
    bulkShareMutation.mutate({
      tenantId,
      conversationIds: Array.from(selectedIds),
      sharedWithTenant: share,
    });
  };

  const bulkUpdateMutation = trpc.copilot.bulkUpdateConversationTags.useMutation({
    onSuccess: (result) => {
      toast.success(
        `Tags applied to ${result.updated} conversation${result.updated !== 1 ? "s" : ""}` +
          (result.skipped > 0 ? ` (${result.skipped} skipped — not your conversations)` : "")
      );
      setBulkTagDialogOpen(false);
      setBulkTagList([]);
      setBulkTagInput("");
      setSelectedIds(new Set());
      refetch();
    },
    onError: (err) => {
      toast.error(err.message ?? "Failed to apply tags");
    },
  });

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
    // debouncedQuery is derived from query via useDebounce — clearing query is sufficient
  }, []);

  const handleNavigate = (result: { contextType: string; contextId: number }) => {
    if (result.contextType === "loan") {
      navigate(`/loans/${result.contextId}`);
    } else {
      navigate(`/deals`);
    }
  };

  /** Navigate to the loan/deal page with ?openCopilot=1 for a single result row (deep-link) */
  const handleNavigateWithCopilot = (e: React.MouseEvent, result: { contextType: string; contextId: number }) => {
    e.stopPropagation();
    if (result.contextType === 'loan') {
      navigate(`/loans/${result.contextId}?openCopilot=1`);
    } else if (result.contextType === 'deal') {
      // Navigate to deals/{contextId}?openCopilot=1 for deal conversations
      navigate(`/deals/${result.contextId}?openCopilot=1`);
    } else {
      navigate(`/deals?openCopilot=1`);
    }
  };
  /** Load All: navigate to the loan/deal page for the given group */
  const handleLoadAllForGroup = (e: React.MouseEvent, group: { contextType: string; contextId: number }) => {
    e.stopPropagation();
    // Append ?openCopilot=1 so LoanDetail/DealDetail auto-opens the Copilot panel
    if (group.contextType === "loan") {
      navigate(`/loans/${group.contextId}?openCopilot=1`);
    } else if (group.contextType === 'deal') {
      // Navigate to deals/{contextId}?openCopilot=1 for deal conversations
      navigate(`/deals/${group.contextId}?openCopilot=1`);
    } else {
      navigate(`/deals?openCopilot=1`);
    }
  };

  const formatDate = (iso: string | Date | null | undefined) => {
    if (!iso) return "";
    return new Date(iso as string).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const highlightSnippet = (snippet: string, q: string) => {
    if (!q || !snippet) return snippet;
    const idx = snippet.toLowerCase().indexOf(q.toLowerCase());
    if (idx === -1) return snippet;
  if (isLoading) return <PageSkeleton variant="table" />;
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

  const results: ConversationResult[] = data?.results ?? [];
  const allSelected = results.length > 0 && results.every((r) => selectedIds.has(r.id));
  const someSelected = selectedIds.size > 0;
  // allSelectedPinned: true when every selected conversation is already pinned
  // label: 'Unpin selected' when allSelectedPinned is true, else 'Pin selected'
  // onClick: handleBulkPin(!allSelectedPinned) — toggles pin state for all selectedIds
  const allSelectedPinned = someSelected && results
    .filter((r) => selectedIds.has(r.id))
    .every((r) => r.isPinned);

  // ── Group results by contextId ──────────────────────────────────────────────
  const groupedResults: GroupedResults[] = useMemo(() => {
    const map = new Map<number, GroupedResults>();
    for (const r of results) {
      if (!map.has(r.contextId)) {
        map.set(r.contextId, {
          contextId: r.contextId,
          contextType: r.contextType,
          conversations: [],
        });
      }
      map.get(r.contextId)!.conversations.push(r);
    }
    // Sort groups by most recent updatedAt within each group
    const groups = Array.from(map.values());
    groups.sort((a, b) => {
      const aLatest = a.conversations.reduce(
        (max, c) => Math.max(max, c.updatedAt ? new Date(c.updatedAt as string).getTime() : 0),
        0
      );
      const bLatest = b.conversations.reduce(
        (max, c) => Math.max(max, c.updatedAt ? new Date(c.updatedAt as string).getTime() : 0),
        0
      );
      // isPinned: float groups with at least one pinned conversation to the top
      const aPinned = a.conversations.some((c) => c.isPinned);
      const bPinned = b.conversations.some((c) => c.isPinned);
      if (aPinned && !bPinned) return -1;
      if (!aPinned && bPinned) return 1;
      return bLatest - aLatest;
    });
    return groups;
  }, [results]);

  // Auto-open all groups when results arrive
  useEffect(() => {
    if (groupedResults.length > 0) {
      setOpenGroups(groupedResults.map((g) => `group-${g.contextId}`));
    }
  }, [groupedResults.length]);

  // Keyboard shortcut: press 'p' to bulk pin/unpin when selectedIds.size > 0 and focus is not in an input/textarea/select
  useEffect(() => {
    const handleKeydown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'p' && selectedIds.size > 0) {
        handleBulkPin(!allSelectedPinned);
      }
    };
    document.addEventListener('keydown', handleKeydown);
    return () => document.removeEventListener('keydown', handleKeydown);
  }, [selectedIds, allSelectedPinned]);

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(results.map((r) => r.id)));
    }
  };

  const toggleSelectOne = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Bulk tag dialog helpers
  const addBulkTag = (tag: string) => {
    const trimmed = tag.trim().toLowerCase().replace(/\s+/g, "-");
    if (!trimmed || bulkTagList.includes(trimmed) || bulkTagList.length >= 3) return;
    setBulkTagList((prev) => [...prev, trimmed]);
    setBulkTagInput("");
  };

  const removeBulkTag = (tag: string) => {
    setBulkTagList((prev) => prev.filter((t) => t !== tag));
  };

  const handleBulkTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addBulkTag(bulkTagInput);
    }
  };

  const handleApplyBulkTags = () => {
    if (bulkTagList.length === 0) {
      toast.error("Add at least one tag before applying.");
      return;
    }
    bulkUpdateMutation.mutate({
      conversationIds: Array.from(selectedIds),
      tags: bulkTagList,
    });
  };

  if (copilotLoading) return null;
  if (!hasCopilot) return <UpgradePrompt module="copilotAccess" />;

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <CancellationBanner addonKey="copilotAccess" moduleName="AI Copilot Search" />
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Search className="w-6 h-6 text-violet-500" />
          Copilot Conversation Search
        </h1>
          <PageHelpButton />
        </div>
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
                setSelectedTags([]);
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

      {debouncedQuery.length >= 2 && !isFetching && data && results.length === 0 && (
        <div className="text-center py-16 text-muted-foreground">
          <Search className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">
            No conversations found for &ldquo;{debouncedQuery}&rdquo;
            {selectedTags.length > 0 ? ` with tags: ${selectedTags.join(", ")}` : ""}
          </p>
          <p className="text-xs mt-1">
            Try different keywords, clear tag filters, or switch between Loan / Deal Copilot.
          </p>
        </div>
      )}

      {results.length > 0 && (
        <>
          {/* Results header + select-all */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <Checkbox
                id="select-all"
                checked={allSelected}
                onCheckedChange={toggleSelectAll}
                aria-label="Select all results"
              />
              <label htmlFor="select-all" className="text-sm text-muted-foreground cursor-pointer">
                {data?.total ?? results.length} result{(data?.total ?? results.length) !== 1 ? "s" : ""} in{" "}
                {groupedResults.length} {contextType === "loan" ? "loan" : "deal"}
                {groupedResults.length !== 1 ? "s" : ""} for &ldquo;{debouncedQuery}&rdquo;
                {selectedTags.length > 0 && (
                  <span className="ml-1">· tagged {selectedTags.map((t) => `"${t}"`).join(", ")}</span>
                )}
              </label>
            </div>
            {someSelected && (
              <Button
                size="sm"
                variant="outline"
                className="h-8 gap-1.5 text-xs border-violet-300 text-violet-700 hover:bg-violet-50 dark:border-violet-600 dark:text-violet-400 dark:hover:bg-violet-900/30"
                onClick={() => {
                  setBulkTagList([]);
                  setBulkTagInput("");
                  setBulkTagDialogOpen(true);
                }}
              >
                <CheckSquare className="w-3.5 h-3.5" />
                Tag {selectedIds.size} selected
              </Button>
            )}
          </div>

          {/* Bulk action bar */}
          {someSelected && (
            <div className="flex items-center gap-2 mb-3 px-3 py-2 rounded-lg bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 text-xs text-violet-800 dark:text-violet-300">
              <CheckSquare className="w-3.5 h-3.5 shrink-0" />
              <span>
                <strong>{selectedIds.size}</strong> conversation{selectedIds.size !== 1 ? "s" : ""} selected
              </span>
              <div className="flex items-center gap-1.5 ml-auto">
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-6 px-2 text-xs gap-1 text-violet-700 dark:text-violet-400 hover:bg-violet-100 dark:hover:bg-violet-900/30"
                  disabled={bulkShareMutation.isPending}
                  onClick={() => handleBulkShare(true)}
                  title="Share selected conversations with your tenant"
                >
                  <Share2 className="w-3 h-3" />
                  Share
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-6 px-2 text-xs gap-1 text-muted-foreground hover:text-foreground"
                  disabled={bulkShareMutation.isPending}
                  onClick={() => handleBulkShare(false)}
                  title="Unshare selected conversations"
                >
                  <X className="w-3 h-3" />
                  Unshare
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className={`h-6 px-2 text-xs gap-1 ${allSelectedPinned ? 'text-muted-foreground hover:text-foreground' : 'text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/30'}`}
                  disabled={bulkPinMutation.isPending || !someSelected}
                  onClick={() => handleBulkPin(!allSelectedPinned)}
                  title={allSelectedPinned ? 'Unpin selected conversations' : 'Pin selected conversations'}
                >
                  <Pin className="w-3 h-3" />
                  {allSelectedPinned ? 'Unpin selected' : 'Pin selected'}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-6 px-2 text-xs text-muted-foreground"
                  onClick={() => setSelectedIds(new Set())}
                >
                  Clear
                </Button>
              </div>
            </div>
          )}

          {/* ── Grouped results by loan/deal context ── */}
          <Accordion
            type="multiple"
            value={openGroups}
            onValueChange={setOpenGroups}
            className="space-y-3"
          >
            {groupedResults.map((group) => {
              const groupKey = `group-${group.contextId}`;
              const groupSelectedCount = group.conversations.filter((c) =>
                selectedIds.has(c.id)
              ).length;
              const allGroupSelected =
                group.conversations.length > 0 &&
                group.conversations.every((c) => selectedIds.has(c.id));

              const toggleGroupSelectAll = () => {
                setSelectedIds((prev) => {
                  const next = new Set(prev);
                  if (allGroupSelected) {
                    group.conversations.forEach((c) => next.delete(c.id));
                  } else {
                    group.conversations.forEach((c) => next.add(c.id));
                  }
                  return next;
                });
              };

              return (
                <AccordionItem
                  key={groupKey}
                  value={groupKey}
                  className="border rounded-lg overflow-hidden"
                >
                  <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-muted/30 [&[data-state=open]]:bg-muted/20">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      {/* Group select-all checkbox */}
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="shrink-0"
                      >
                        <Checkbox
                          checked={allGroupSelected}
                          onCheckedChange={toggleGroupSelectAll}
                          aria-label={`Select all in ${group.contextType} #${group.contextId}`}
                        />
                      </div>

                      {/* Group label */}
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <FileText className="w-4 h-4 text-violet-500 shrink-0" />
                        <span className="font-semibold text-sm">
                          {group.contextType === "loan" ? `Loan #${group.contextId}` : `Deal #${group.contextId}`}
                        </span>
                        <Badge
                          variant="secondary"
                          className="text-[10px] px-1.5 py-0 shrink-0"
                        >
                          {group.conversations.length} conversation{group.conversations.length !== 1 ? "s" : ""}
                        </Badge>
                        {groupSelectedCount > 0 && (
                          <Badge
                            variant="outline"
                            className="text-[10px] px-1.5 py-0 border-violet-300 text-violet-700 dark:border-violet-600 dark:text-violet-400 shrink-0"
                          >
                            {groupSelectedCount} selected
                          </Badge>
                        )}
                      </div>

                      {/* Load All button — navigate to the loan/deal page */}
                      <div onClick={(e) => e.stopPropagation()} className="shrink-0 ml-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 px-2 text-[11px] text-violet-600 hover:text-violet-700 hover:bg-violet-50 dark:text-violet-400 dark:hover:bg-violet-900/20"
                          title={`Load All conversations for ${group.contextType === 'loan' ? `Loan #${group.contextId}` : `Deal #${group.contextId}`} in Copilot`}
                          aria-label={`Load All conversations for ${group.contextType} #${group.contextId}`}
                          onClick={(e) => handleLoadAllForGroup(e, group)}
                        >
                          Load All
                        </Button>
                      </div>
                    </div>
                  </AccordionTrigger>

                  <AccordionContent className="px-4 pb-3 pt-0">
                    <div className="space-y-2 mt-1">
                      {group.conversations.map((r) => (
                        <Card
                          key={r.id}
                          className={[
                            "transition-colors",
                            selectedIds.has(r.id)
                              ? "border-violet-400 dark:border-violet-600 bg-violet-50/40 dark:bg-violet-900/10"
                              : "hover:border-violet-300 dark:hover:border-violet-700",
                          ].join(" ")}
                        >
                          <CardContent className="pt-3 pb-3">
                            <div className="flex items-start gap-3">
                              {/* Checkbox */}
                              <Checkbox
                                checked={selectedIds.has(r.id)}
                                onCheckedChange={() => toggleSelectOne(r.id)}
                                aria-label={`Select conversation ${r.id}`}
                                className="mt-0.5 shrink-0"
                              />

                              {/* Content — clickable to navigate */}
                              <div
                                className="flex-1 min-w-0 cursor-pointer"
                                onClick={() => handleNavigate(r)}
                              >
                                {/* Title row */}
                                <div className="flex flex-wrap items-center gap-2 mb-0.5">
                                  <span className="font-semibold text-sm text-foreground truncate max-w-[280px]">
                                    {r.title ?? "Untitled Conversation"}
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
                                  {(r as any).isPinned && (
                                    <span className="pin-badge inline-flex items-center gap-0.5 text-amber-600 text-[10px] font-semibold" title="Pinned conversation">
                                      <Pin className="w-2.5 h-2.5" />
                                      Pinned
                                    </span>
                                  )}
                                  <span className="text-xs text-muted-foreground flex items-center gap-1 ml-auto">
                                    <Clock className="w-3 h-3" />
                                    {formatDate(r.updatedAt)}
                                  </span>
                                </div>
                                {/* Subtitle: owner */}
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                                    <User className="w-3 h-3" />
                                    {r.ownerName}
                                    {r.isOwn && (
                                      <Badge variant="secondary" className="text-[10px] px-1 py-0 ml-1">
                                        You
                                      </Badge>
                                    )}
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

                              {/* Open in context button — uses r.contextId to navigate with ?openCopilot=1 */}
                              <Button
                                variant="ghost"
                                size="sm"
                                className="shrink-0 h-7 px-2 text-xs text-violet-600 hover:text-violet-800 hover:bg-violet-50 dark:text-violet-400 dark:hover:bg-violet-900/30"
                                onClick={(e) => { e.stopPropagation(); handleResultClick(r); }}
                                title={`Open in context — ${r.contextType} #${r.contextId} with Copilot open`}
                              >
                                <ArrowUpRight className="w-3.5 h-3.5 mr-1" />
                                Open in context
                              </Button>
                              {/* Open button */}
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
                  </AccordionContent>
                </AccordionItem>
              );
            })}
          </Accordion>
        </>
      )}

      {/* Bulk Tag Dialog */}
      <Dialog open={bulkTagDialogOpen} onOpenChange={setBulkTagDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Tag className="w-4 h-4 text-violet-500" />
              Tag {selectedIds.size} Conversation{selectedIds.size !== 1 ? "s" : ""}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              The selected tags will <strong>replace</strong> existing tags on all chosen conversations.
              Only conversations you own will be updated.
            </p>

            {/* Tag input */}
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
                Add tags (max 3, press Enter or comma to add)
              </label>
              <div className="flex gap-2">
                <Input
                  placeholder="e.g. follow-up"
                  value={bulkTagInput}
                  onChange={(e) => setBulkTagInput(e.target.value)}
                  onKeyDown={handleBulkTagKeyDown}
                  disabled={bulkTagList.length >= 3}
                  className="h-9 text-sm"
                />
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 shrink-0"
                  disabled={!bulkTagInput.trim() || bulkTagList.length >= 3}
                  onClick={() => addBulkTag(bulkTagInput)}
                >
                  Add
                </Button>
              </div>
            </div>

            {/* Selected tags */}
            {bulkTagList.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {bulkTagList.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-violet-100 border border-violet-300 text-violet-800 dark:bg-violet-900/40 dark:border-violet-600 dark:text-violet-300"
                  >
                    <Tag className="w-2.5 h-2.5" />
                    {tag}
                    <button onClick={() => removeBulkTag(tag)} className="ml-0.5 hover:text-red-500">
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Popular tag quick-add chips */}
            {popularTags.length > 0 && (
              <div>
                <p className="text-xs text-muted-foreground mb-1.5">Quick-add from popular tags:</p>
                <div className="flex flex-wrap gap-1.5">
                  {popularTags
                    .filter((t) => !bulkTagList.includes(t))
                    .slice(0, 10)
                    .map((tag) => (
                      <button
                        key={tag}
                        disabled={bulkTagList.length >= 3}
                        onClick={() => addBulkTag(tag)}
                        className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-xs border border-border text-muted-foreground hover:border-violet-300 hover:text-violet-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      >
                        + {tag}
                      </button>
                    ))}
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setBulkTagDialogOpen(false)}
              disabled={bulkUpdateMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              className="bg-violet-600 hover:bg-violet-700 text-white"
              onClick={handleApplyBulkTags}
              disabled={bulkTagList.length === 0 || bulkUpdateMutation.isPending}
            >
              {bulkUpdateMutation.isPending ? "Applying…" : `Apply to ${selectedIds.size} conversation${selectedIds.size !== 1 ? "s" : ""}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
