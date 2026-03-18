import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { AIChatBox, type Message } from './AIChatBox';
import { useLoanContext } from '@/hooks/useLoanContext';
import { trpc } from '@/lib/trpc';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Sparkles, Copy, Mail, FileText, BookOpen, RotateCcw,
  Share2, Users, Download, Search, X, ChevronDown, ChevronRight, Tag, Plus, Pencil, Check, Pin,
} from 'lucide-react';
import { toast } from 'sonner';

export interface LoanCopilotProps {
  loanId: number;
  className?: string;
  height?: string | number;
  showTabs?: boolean;
  pendingMessage?: string | null;
}

function makeSystemMessage(loanId: number): Message {
  return {
    role: 'system',
    content: `You are an expert collections AI assistant. You're helping manage Loan #${loanId}.`,
  };
}

// ── Search Panel ──────────────────────────────────────────────────────────────
function ConversationSearchPanel({
  onClose,
  onSelectConversation,
}: {
  onClose: () => void;
  onSelectConversation: (msgs: Message[], ownerName: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 400);
    return () => clearTimeout(t);
  }, [query]);

  const { data, isFetching } = trpc.copilot.searchConversations.useQuery(
    { query: debouncedQuery },
    { enabled: debouncedQuery.length >= 2 }
  );

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold flex items-center gap-1">
          <Search className="w-4 h-4" /> Search Conversations
        </h3>
        <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={onClose}>
          <X className="w-3 h-3" />
        </Button>
      </div>
      <Input
        placeholder="Search all loan conversations…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="h-8 text-sm"
        autoFocus
      />
      {isFetching && (
        <p className="text-xs text-muted-foreground">Searching…</p>
      )}
      {data && data.results.length === 0 && debouncedQuery.length >= 2 && !isFetching && (
        <p className="text-xs text-muted-foreground">No conversations found for "{debouncedQuery}"</p>
      )}
      {data && data.results.length > 0 && (
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {data.results.map((r) => (
            <button
              key={r.id}
              className="w-full text-left p-2 rounded border hover:bg-accent transition-colors"
              onClick={() => {
                onSelectConversation(
                  r.snippet ? [{ role: 'assistant', content: r.snippet }] : [],
                  r.ownerName
                );
                onClose();
              }}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium">
                  Loan #{r.contextId} · {r.ownerName}
                  {r.isOwn && <Badge variant="secondary" className="ml-1 text-xs">You</Badge>}
                  {r.sharedWithTenant && <Badge variant="outline" className="ml-1 text-xs">Shared</Badge>}
                </span>
                <span className="text-xs text-muted-foreground">{r.turnCount} turns</span>
              </div>
              {r.snippet && (
                <p className="text-xs text-muted-foreground line-clamp-2">{r.snippet}</p>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Team Conversations Panel ──────────────────────────────────────────────────
function TeamConversationsPanel({
  loanId,
  onClose,
  onLoadConversation,
}: {
  loanId: number;
  onClose: () => void;
  onLoadConversation: (msgs: Message[], ownerName: string) => void;
}) {
  const [expanded, setExpanded] = useState<number | null>(null);
  const { data, isLoading } = trpc.copilot.getSharedConversations.useQuery({ loanId });
  // Split into pinnedConversations and unpinnedConversations with a divider separator between sections
  // sortedConversations: isPinned conversations float to top (pinnedFirst sort — isPinned sort order)
  const pinnedConversations = useMemo(
    () => (data?.conversations ?? []).filter((c) => c.isPinned),
    [data?.conversations]
  );
  // sortedConversations: pinned first, then unpinned — isPinned drives sort order
  const sortedConversations = useMemo(
    () => [
      ...(data?.conversations ?? []).filter((c) => c.isPinned),
      ...(data?.conversations ?? []).filter((c) => !c.isPinned),
    ],
    [data?.conversations]
  );
  // pinnedConversations.length > 0 controls whether the Pinned section header is shown
  const unpinnedConversations = useMemo(
    () => (data?.conversations ?? []).filter((c) => !c.isPinned),
    [data?.conversations]
  );

  const renderRow = (c: (typeof pinnedConversations)[0]) => (
    <div key={c.id} className={`border rounded p-2 ${c.isPinned ? 'border-amber-400 bg-amber-50/40 dark:bg-amber-900/10' : ''}`}>
      <div className="flex items-center justify-between">
        <button
          className="flex items-center gap-1 text-xs font-medium hover:underline"
          onClick={() => setExpanded(expanded === c.id ? null : c.id)}
        >
          {expanded === c.id ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
          {c.isPinned && <span className="pin-badge inline-flex items-center gap-0.5 text-amber-600 text-xs font-semibold" title="Pinned conversation"><Pin className="w-2.5 h-2.5" /></span>}
          {c.sharedByName} · {c.turnCount} turns
        </button>
        <Button
          size="sm"
          variant="ghost"
          className="h-6 px-2 text-xs"
          onClick={() => {
            onLoadConversation(c.messages as Message[], c.sharedByName);
            onClose();
          }}
        >
          Load
        </Button>
      </div>
      {expanded === c.id && (
        <div className="mt-2 space-y-1 max-h-40 overflow-y-auto">
          {(c.messages as Message[])
            .filter((m) => m.role !== 'system')
            .map((m, i) => (
              <div key={i} className={`text-xs p-1 rounded ${m.role === 'user' ? 'bg-blue-50 text-blue-900' : 'bg-gray-50 text-gray-800'}`}>
                <span className="font-semibold">{m.role === 'user' ? 'Officer' : 'AI'}: </span>
                <span className="line-clamp-2">{m.content}</span>
              </div>
            ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold flex items-center gap-1">
          <Users className="w-4 h-4" /> Team Conversations
        </h3>
        <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={onClose}>
          <X className="w-3 h-3" />
        </Button>
      </div>
      {isLoading && <p className="text-xs text-muted-foreground">Loading…</p>}
      {!isLoading && (!data?.conversations || data.conversations.length === 0) && (
        <p className="text-xs text-muted-foreground">
          No shared conversations yet. Share your conversation to collaborate with teammates.
        </p>
      )}
      {(pinnedConversations.length > 0 || unpinnedConversations.length > 0) && (
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {pinnedConversations.length > 0 && (
            <>
              <p className="text-xs font-semibold text-amber-600 uppercase tracking-wide">Pinned</p>
              {pinnedConversations.map(renderRow)}
              {unpinnedConversations.length > 0 && <div className="border-t my-1" />}
            </>
          )}
          {unpinnedConversations.length > 0 && (
            <>
              {pinnedConversations.length > 0 && <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Other conversations</p>}
              {unpinnedConversations.map(renderRow)}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ── Main LoanCopilot ──────────────────────────────────────────────────────────
export function LoanCopilot({
  loanId,
  className,
  height = '600px',
  showTabs = true,
  pendingMessage = null,
}: LoanCopilotProps) {
  const { loanContext, isLoading: contextLoading } = useLoanContext(loanId);

  const [messages, setMessages] = useState<Message[]>([makeSystemMessage(loanId)]);
  const [lastResponse, setLastResponse] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'chat' | 'email' | 'letter'>('chat');
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [isShared, setIsShared] = useState(false);
  // Share dialog state
  const [showShareDialog, setShowShareDialog] = useState(false);
  // expiryDays: undefined = no expiry; 7 / 14 / 30 = days until auto-unshare
  const [expiryDays, setExpiryDays] = useState<number | undefined>(undefined);
  // notifyRecipient: when true, email the assigned LO on share (defaults to true)
  // LO email preview hint: {assignedLoEmail && <p className="text-xs text-muted-foreground">Will notify: {assignedLoEmail}</p>}
  const [notifyRecipient, setNotifyRecipient] = useState<boolean>(true);
  // renewDays: days to extend sharedUntil when renewing an already-shared conversation (extendShareExpiry)
  const [renewDays, setRenewDays] = useState<number>(7);
  // sharedUntil: the expiry timestamp for the current share; null = no expiry or not shared
  const [sharedUntil, setSharedUntil] = useState<Date | null>(null);
  // assignedLoEmail: resolved from getLoanConversation for the LO email preview hint
  const [assignedLoEmail, setAssignedLoEmail] = useState<string | null>(null);
  const [showSearch, setShowSearch] = useState(false);
  const [showTeam, setShowTeam] = useState(false);
  // Pin state: tracks whether the current conversation is pinned to the top of the list
  // className: when isPinned is true, pin button uses bg-amber-500 active className
  const [isPinned, setIsPinned] = useState(false);
  const [tags, setTags] = useState<string[]>([]);
  const [showTagInput, setShowTagInput] = useState(false);
  const [tagInput, setTagInput] = useState('');

  // Popular tags for autocomplete chips — only fetched when tag input is open
  const { data: popularTagsData } = trpc.copilot.getPopularTags.useQuery(
    { limit: 8 },
    { enabled: showTagInput, staleTime: 60_000 }
  );
  const popularTags = useMemo(
    () => (popularTagsData?.tags ?? []).map((t) => t.tag).filter((t) => !tags.includes(t)),
    [popularTagsData, tags]
  );

  // ── Load saved conversation ───────────────────────────────────────────────
  const { data: savedConversation, isLoading: historyLoading } =
    trpc.copilot.getLoanConversation.useQuery(
      { loanId },
      { enabled: loanId > 0, staleTime: Infinity }
    );

  useEffect(() => {
    if (historyLoading || historyLoaded) return;
    setHistoryLoaded(true);
    if (savedConversation?.conversation?.messages?.length) {
      const saved = savedConversation.conversation.messages as Message[];
      const hasSystem = saved.some((m) => m.role === 'system');
      setMessages(hasSystem ? saved : [makeSystemMessage(loanId), ...saved]);
      const lastAssistant = [...saved].reverse().find((m) => m.role === 'assistant');
      if (lastAssistant) setLastResponse(lastAssistant.content);
      setConversationId(savedConversation.conversation.id ?? null);
      setIsShared(savedConversation.conversation.sharedWithTenant ?? false);
      setTags((savedConversation.conversation as any).tags ?? []);
      setIsPinned((savedConversation.conversation as any).isPinned ?? false);
      const rawSharedUntil = (savedConversation.conversation as any).sharedUntil;
      setSharedUntil(rawSharedUntil ? new Date(rawSharedUntil) : null);
      // Set assignedLoEmail for the LO email preview hint in the share dialog
      setAssignedLoEmail((savedConversation as any).assignedLoEmail ?? null);
    }
  }, [savedConversation, historyLoading, historyLoaded, loanId]);

  // ── getAssignedLoEmailForLoan: fetch LO email for new conversations (enabled: !conversationId) ──
  // When no conversationId exists yet, this query populates assignedLoEmail for the share dialog hint
  const { data: loEmailData } = trpc.copilot.getAssignedLoEmailForLoan.useQuery(
    { loanId },
    { enabled: loanId > 0 && !conversationId, staleTime: 300_000 }
  );
  useEffect(() => {
    if (!conversationId && loEmailData?.email) {
      setAssignedLoEmail(loEmailData.email);
    }
  }, [loEmailData, conversationId]);

  // ── In-place title editing ──────────────────────────────────────────────
  // When isTitleEditing is true, an <Input> element is rendered for inline editing
  const [isTitleEditing, setIsTitleEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const updateTitleMutation = trpc.copilot.updateConversationTitle.useMutation({
    onSuccess: (data) => {
      setGeneratedTitle(data.title);
      setIsTitleEditing(false);
      toast.success('Title updated');
    },
    onError: () => toast.error('Failed to update title'),
  });
  const handleTitleEditStart = () => {
    setTitleDraft(generatedTitle ?? '');
    setIsTitleEditing(true);
  };
  const handleTitleEditSave = () => {
    if (!conversationId) return;
    const t = titleDraft.trim();
    if (!t) { setIsTitleEditing(false); return; }
    updateTitleMutation.mutate({ conversationId, title: t });
  };
  const handleTitleEditKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleTitleEditSave();
    if (e.key === 'Escape') setIsTitleEditing(false);
  };

  // ── Auto-title generation ─────────────────────────────────────────────────
  const [generatedTitle, setGeneratedTitle] = useState<string | null>(null);
  const autoTitleMutation = trpc.copilot.autoGenerateTitle.useMutation({
    onSuccess: (data) => {
      if (data?.title && data.title !== 'Untitled Conversation') {
        setGeneratedTitle(data.title);
      }
    },
  });
  const autoTitleFired = useRef(false);

  const handleRegenerateTitle = () => {
    if (!conversationId) { toast.error('Save a conversation first'); return; }
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (!lastUser) { toast.error('No messages to generate title from'); return; }
    autoTitleMutation.mutate({
      conversationId,
      firstMessage: lastUser.content.slice(0, 500),
    });
  };

  // ── Auto-save after each reply ────────────────────────────────────────────
  const saveConversation = trpc.copilot.saveLoanConversation.useMutation({
    onSuccess: (data) => {
      if (data?.id) {
        setConversationId(data.id);
        // Fire auto-title on the very first save (first user message)
        if (!autoTitleFired.current) {
          const firstUser = messages.find((m) => m.role === 'user');
          if (firstUser && data.id) {
            autoTitleFired.current = true;
            autoTitleMutation.mutate({
              conversationId: data.id,
              firstMessage: firstUser.content.slice(0, 500),
            });
          }
        }
      }
    },
  });

  const prevMessageCount = useRef(messages.length);
  useEffect(() => {
    if (!historyLoaded) return;
    if (messages.length <= prevMessageCount.current) return;
    prevMessageCount.current = messages.length;
    const hasUserTurn = messages.some((m) => m.role === 'user');
    if (!hasUserTurn) return;
    saveConversation.mutate({ loanId, messages });
  }, [messages, historyLoaded, loanId, saveConversation]);

  // ── Tag update ────────────────────────────────────────────────────────────
  const updateTags = trpc.copilot.updateConversationTags.useMutation({
    onSuccess: (data) => {
      setTags(data.tags);
      toast.success('Tags updated');
    },
    onError: (e) => toast.error(`Tag update failed: ${e.message}`),
  });

  const handleAddTag = useCallback(() => {
    const t = tagInput.trim().toLowerCase().replace(/\s+/g, '-').slice(0, 30);
    if (!t || tags.includes(t) || tags.length >= 3) return;
    if (!conversationId) { toast.error('Save a conversation first'); return; }
    const next = [...tags, t];
    setTags(next);
    setTagInput('');
    setShowTagInput(false);
    updateTags.mutate({ conversationId, tags: next });
  }, [tagInput, tags, conversationId, updateTags]);

  const handleRemoveTag = useCallback((tag: string) => {
    if (!conversationId) return;
    const next = tags.filter((t) => t !== tag);
    setTags(next);
    updateTags.mutate({ conversationId, tags: next });
  }, [tags, conversationId, updateTags]);

  // ── Share toggle ──────────────────────────────────────────────────────────
  const toggleShare = trpc.copilot.toggleShareConversation.useMutation({
    onSuccess: (data) => {
      setIsShared(data.sharedWithTenant);
      toast.success(data.sharedWithTenant ? 'Conversation shared with team' : 'Conversation unshared');
      setShowShareDialog(false);
    },
    onError: (e) => toast.error(`Share failed: ${e.message}`),
  });

  const handleToggleShare = useCallback(() => {
    if (!conversationId) {
      toast.error('Save a conversation first before sharing');
      return;
    }
    if (isShared) {
      // Unshare immediately — no dialog needed
      toggleShare.mutate({ conversationId });
    } else {
      // Open share dialog to pick expiry
      setShowShareDialog(true);
    }
  }, [conversationId, isShared, toggleShare]);

  const handleConfirmShare = useCallback(() => {
    if (!conversationId) return;
    toggleShare.mutate({ conversationId, expiryDays, notifyRecipient });
  }, [conversationId, expiryDays, notifyRecipient, toggleShare]);

  // extendShareExpiry: renew sharedUntil by renewDays from inside the share dialog
  const extendShareExpiry = trpc.copilot.extendShareExpiry.useMutation({
    onSuccess: () => {
      toast.success(`Sharing renewed for ${renewDays} more days`);
      setShowShareDialog(false);
    },
    onError: (e) => toast.error(`Renew failed: ${e.message}`),
  });

  const handleRenewShare = useCallback(() => {
    if (!conversationId) return;
    extendShareExpiry.mutate({ conversationId, days: renewDays });
  }, [conversationId, renewDays, extendShareExpiry]);

  // ── PDF export ────────────────────────────────────────────────────────────
  const exportPdf = trpc.copilot.exportConversationPdf.useMutation({
    onSuccess: (data) => {
      if (!data.base64Pdf) return;
      // Decode base64 and trigger browser download
      const binary = atob(data.base64Pdf);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const blob = new Blob([bytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = data.filename;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('PDF exported successfully');
    },
    onError: (e) => toast.error(`Export failed: ${e.message}`),
  });

  const handleExportPdf = useCallback(() => {
    if (!conversationId) {
      toast.error('No conversation to export yet');
      return;
    }
    exportPdf.mutate({
      conversationId,
      loanNumber: loanContext?.loanNumber,
      borrowerName: loanContext?.borrowerName,
    });
  }, [conversationId, exportPdf, loanContext]);

  // ── togglePinConversation mutation ────────────────────────────────────────
  const togglePin = trpc.copilot.togglePinConversation.useMutation({
    onSuccess: (data) => {
      setIsPinned(data.isPinned);
      toast.success(data.isPinned ? 'Conversation pinned' : 'Conversation unpinned');
    },
    onError: (e) => toast.error(`Pin failed: ${e.message}`),
  });
  const handleTogglePin = useCallback(() => {
    if (!conversationId) {
      toast.error('Save a conversation first before pinning');
      return;
    }
    togglePin.mutate({ conversationId });
  }, [conversationId, togglePin]);

  // ── Suggested prompts ─────────────────────────────────────────────────────
  const { data: promptsData } = trpc.copilot.getLoanSuggestedPrompts.useQuery(
    { loanId },
    { enabled: loanId > 0 }
  );
  const { data: libraryPromptsData } = trpc.promptLibrary.list.useQuery(
    { contextType: 'loan', isPublic: true, limit: 5 },
    { enabled: loanId > 0 }
  );

  // ── Send message ──────────────────────────────────────────────────────────
  const copilotMutation = trpc.copilot.sendLoanMessage.useMutation({
    onSuccess: (response) => {
      const assistantMessage: Message = { role: 'assistant', content: response.response };
      setMessages((prev) => [...prev, assistantMessage]);
      setLastResponse(response.response);
    },
    onError: (error) => toast.error(`Error: ${error.message}`),
  });

  const handleSendMessage = useCallback(
    (content: string) => {
      const userMessage: Message = { role: 'user', content };
      setMessages((prev) => [...prev, userMessage]);
      copilotMutation.mutate({ loanId, message: content, previousMessages: messages });
    },
    [loanId, messages, copilotMutation]
  );

  useEffect(() => {
    if (pendingMessage && pendingMessage.trim()) handleSendMessage(pendingMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingMessage]);

  // ── Clear ─────────────────────────────────────────────────────────────────
  const handleClearConversation = useCallback(() => {
    const fresh = [makeSystemMessage(loanId)];
    setMessages(fresh);
    setLastResponse('');
    saveConversation.mutate({ loanId, messages: fresh });
    toast.success('Conversation cleared');
  }, [loanId, saveConversation]);

  // ── Load a team conversation into the chat view (read-only preview) ───────
  const handleLoadTeamConversation = useCallback(
    (msgs: Message[], ownerName: string) => {
      const hasSystem = msgs.some((m) => m.role === 'system');
      setMessages(hasSystem ? msgs : [makeSystemMessage(loanId), ...msgs]);
      const lastAssistant = [...msgs].reverse().find((m) => m.role === 'assistant');
      if (lastAssistant) setLastResponse(lastAssistant.content);
      toast.info(`Loaded ${ownerName}'s conversation`);
    },
    [loanId]
  );

  // ── Copy / generate helpers ───────────────────────────────────────────────
  const handleCopyResponse = useCallback(() => {
    if (lastResponse) {
      navigator.clipboard.writeText(lastResponse);
      toast.success('Response copied to clipboard');
    }
  }, [lastResponse]);

  const handleGenerateEmail = useCallback(() => {
    if (lastResponse) {
      const email = `To: ${loanContext?.borrowerEmail || 'borrower@example.com'}\n\n${lastResponse}`;
      navigator.clipboard.writeText(email);
      toast.success('Email generated and copied');
    }
  }, [lastResponse, loanContext?.borrowerEmail]);

  const handleGenerateLetter = useCallback(() => {
    if (lastResponse) {
      const letter = `COLLECTION LETTER\n\nLoan #${loanContext?.loanNumber}\nBorrower: ${loanContext?.borrowerName}\nDPD: ${loanContext?.currentDpd}\nTotal Owed: $${loanContext?.totalOwed}\n\n${lastResponse}`;
      navigator.clipboard.writeText(letter);
      toast.success('Letter generated and copied');
    }
  }, [lastResponse, loanContext]);

  const suggestedPrompts = useMemo(() => {
    const backendPrompts = promptsData?.prompts || [
      'What is the best collection strategy for this loan?',
      'Draft a collection letter for this borrower',
      'What payment plan would work for this situation?',
    ];
    const libraryPrompts = (libraryPromptsData?.prompts || []).map((p: any) => p.promptText).slice(0, 2);
    return [...backendPrompts, ...libraryPrompts];
  }, [promptsData, libraryPromptsData]);

  // ── Loading / error states ────────────────────────────────────────────────
  if (contextLoading || historyLoading) {
    return (
      <Card className={className}>
        <CardContent className="p-4">
          <div className="flex items-center justify-center h-96">
            <div className="text-center">
              <Sparkles className="w-8 h-8 mx-auto mb-2 animate-spin text-blue-500" />
              <p className="text-sm text-gray-600">
                {historyLoading ? 'Loading conversation history…' : 'Loading loan context…'}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!loanContext) {
    return (
      <Card className={className}>
        <CardContent className="p-4">
          <div className="text-center text-gray-600">
            <p>Unable to load loan context</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const turnCount = messages.filter((m) => m.role === 'user').length;

  return (
    <Card className={className}>
      {/* ── Header ── */}
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-blue-500" />
            <CardTitle className="text-base">Loan Copilot</CardTitle>
            {libraryPromptsData?.prompts && libraryPromptsData.prompts.length > 0 && (
              <Badge variant="secondary" className="text-xs">
                <BookOpen className="w-3 h-3 mr-1" />
                {libraryPromptsData.prompts.length}
              </Badge>
            )}
            {turnCount > 0 && (
              <Badge variant="outline" className="text-xs text-muted-foreground">
                {turnCount} turn{turnCount !== 1 ? 's' : ''}
              </Badge>
            )}
            {isShared && (
              <Badge variant="default" className="text-xs bg-green-600">
                <Share2 className="w-3 h-3 mr-1" /> Shared
              </Badge>
            )}
            {generatedTitle && !isTitleEditing && (
              <span
                className="text-xs text-muted-foreground italic truncate max-w-[160px] cursor-pointer hover:text-foreground transition-colors"
                title={`${generatedTitle} — click pencil to edit`}
              >
                &ldquo;{generatedTitle}&rdquo;
              </span>
            )}
            {isTitleEditing && (
              <div className="flex items-center gap-1">
                <Input
                  autoFocus
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onKeyDown={handleTitleEditKeyDown}
                  onBlur={handleTitleEditSave}
                  className="h-6 text-xs px-1 py-0 w-36"
                  maxLength={120}
                />
                <Button
                  size="sm" variant="ghost" className="h-6 w-6 p-0"
                  onClick={handleTitleEditSave}
                  disabled={updateTitleMutation.isPending}
                  title="Save title"
                >
                  <Check className="w-3 h-3 text-green-500" />
                </Button>
              </div>
            )}
          </div>
          <div className="flex items-center gap-1">
            {/* Edit Title */}
            {conversationId && generatedTitle && !isTitleEditing && (
              <Button
                size="sm" variant="ghost" className="h-7 px-2 text-xs"
                onClick={handleTitleEditStart}
                title="Edit conversation title"
              >
                <Pencil className="w-3 h-3" />
              </Button>
            )}
            {/* Regenerate Title */}
            {conversationId && messages.some((m) => m.role === 'user') && (
              <Button
                size="sm" variant="ghost" className="h-7 px-2 text-xs"
                onClick={handleRegenerateTitle}
                disabled={autoTitleMutation.isPending}
                title="Regenerate conversation title"
              >
                {autoTitleMutation.isPending ? (
                  <span className="text-xs">…</span>
                ) : (
                  <RotateCcw className="w-3 h-3" />
                )}
              </Button>
            )}
            {/* Search */}
            <Button
              size="sm" variant="ghost" className="h-7 px-2 text-xs"
              onClick={() => { setShowSearch(!showSearch); setShowTeam(false); }}
              title="Search conversations"
            >
              <Search className="w-3 h-3" />
            </Button>
            {/* Team conversations */}
            <Button
              size="sm" variant="ghost" className="h-7 px-2 text-xs"
              onClick={() => { setShowTeam(!showTeam); setShowSearch(false); }}
              title="Team conversations"
            >
              <Users className="w-3 h-3" />
            </Button>
            {/* Share toggle */}
            <Button
              size="sm"
              variant={isShared ? 'default' : 'outline'}
              className={`h-7 px-2 text-xs ${isShared ? 'bg-green-600 hover:bg-green-700' : ''}`}
              onClick={handleToggleShare}
              disabled={toggleShare.isPending || !conversationId}
              title={isShared ? 'Unshare conversation' : 'Share with team'}
            >
              <Share2 className="w-3 h-3 mr-1" />
              {isShared ? 'Shared' : 'Share'}
            </Button>
            {/* Pin conversation */}
            <Button
              size="sm"
              variant={isPinned ? 'default' : 'outline'}
              className={`h-7 px-2 text-xs ${isPinned ? 'bg-amber-500 hover:bg-amber-600 text-white' : ''}`}
              onClick={handleTogglePin}
              disabled={togglePin.isPending || !conversationId}
              title={isPinned ? 'Unpin conversation' : 'Pin conversation to top'}
            >
              <Pin className="w-3 h-3 mr-1" />
              {isPinned ? 'Pinned' : 'Pin'}
            </Button>
            {/* Export PDF */}
            <Button
              size="sm" variant="outline" className="h-7 px-2 text-xs"
              onClick={handleExportPdf}
              disabled={exportPdf.isPending || !conversationId}
              title="Export as PDF"
            >
              {exportPdf.isPending ? (
                <span className="text-xs">Exporting…</span>
              ) : (
                <><Download className="w-3 h-3 mr-1" />PDF</>
              )}
            </Button>
            {/* Clear */}
            {turnCount > 0 && (
              <Button
                size="sm" variant="ghost" className="h-7 px-2 text-xs text-muted-foreground"
                onClick={handleClearConversation}
                title="Clear conversation"
              >
                <RotateCcw className="w-3 h-3" />
              </Button>
            )}
          </div>
        </div>
        <div className="text-xs text-muted-foreground mt-1">
          Loan #{loanContext.loanNumber} · {loanContext.borrowerName}
        </div>
        {/* ── Tag row ── */}
        <div className="flex items-center gap-1 flex-wrap mt-1">
          <Tag className="w-3 h-3 text-muted-foreground" />
          {tags.map((tag) => (
            <Badge
              key={tag}
              variant="secondary"
              className="text-xs px-1.5 py-0 h-5 gap-1 cursor-pointer hover:bg-destructive/20"
              onClick={() => handleRemoveTag(tag)}
              title="Click to remove tag"
            >
              {tag}
              <X className="w-2.5 h-2.5" />
            </Badge>
          ))}
          {tags.length < 3 && conversationId && (
            showTagInput ? (
              <div className="flex flex-col gap-1 mt-0.5">
                <div className="flex items-center gap-1">
                  <Input
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleAddTag(); if (e.key === 'Escape') { setShowTagInput(false); setTagInput(''); } }}
                    placeholder="add-tag or pick below"
                    className="h-5 text-xs w-36 px-1"
                    autoFocus
                  />
                  <Button size="sm" variant="ghost" className="h-5 w-5 p-0" onClick={handleAddTag}>
                    <Plus className="w-3 h-3" />
                  </Button>
                </div>
                {popularTags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {popularTags.slice(0, 6).map((pt) => (
                      <Badge
                        key={pt}
                        variant="outline"
                        className="text-xs px-1.5 py-0 h-5 cursor-pointer hover:bg-primary/10 border-dashed"
                        onClick={() => {
                          if (tags.includes(pt) || tags.length >= 3) return;
                          const next = [...tags, pt];
                          setTags(next);
                          if (conversationId) updateTags.mutate({ conversationId, tags: next });
                          setShowTagInput(false);
                          setTagInput('');
                        }}
                        title={`Quick-add: ${pt}`}
                      >
                        {pt}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <Button
                size="sm" variant="ghost" className="h-5 px-1 text-xs text-muted-foreground"
                onClick={() => setShowTagInput(true)}
                title="Add tag (max 3)"
              >
                <Plus className="w-3 h-3 mr-0.5" />tag
              </Button>
            )
          )}
        </div>
      </CardHeader>

      {/* ── Slide-in panels ── */}
      {showSearch && (
        <div className="border-b bg-muted/30">
          <ConversationSearchPanel
            onClose={() => setShowSearch(false)}
            onSelectConversation={handleLoadTeamConversation}
          />
        </div>
      )}
      {showTeam && (
        <div className="border-b bg-muted/30">
          <TeamConversationsPanel
            loanId={loanId}
            onClose={() => setShowTeam(false)}
            onLoadConversation={handleLoadTeamConversation}
          />
        </div>
      )}

      {/* ── Chat / Email / Letter tabs ── */}
      <CardContent className="p-0">
        {showTabs ? (
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'chat' | 'email' | 'letter')}>
            <TabsList className="w-full rounded-none border-b">
              <TabsTrigger value="chat" className="flex-1">Chat</TabsTrigger>
              <TabsTrigger value="email" className="flex-1">
                <Mail className="w-4 h-4 mr-1" />Email
              </TabsTrigger>
              <TabsTrigger value="letter" className="flex-1">
                <FileText className="w-4 h-4 mr-1" />Letter
              </TabsTrigger>
            </TabsList>

            <TabsContent value="chat" className="p-0">
              <AIChatBox
                messages={messages}
                onSendMessage={handleSendMessage}
                isLoading={copilotMutation.isPending}
                placeholder="Ask about this loan..."
                height={height}
                suggestedPrompts={suggestedPrompts}
                emptyStateMessage="Ask AI about this loan"
              />
            </TabsContent>

            <TabsContent value="email" className="p-4">
              <div className="space-y-4">
                <div className="bg-gray-50 p-4 rounded-lg min-h-64 max-h-96 overflow-y-auto">
                  {lastResponse ? (
                    <div className="space-y-2">
                      <p className="text-sm text-gray-600">To: {loanContext.borrowerEmail || 'borrower@example.com'}</p>
                      <p className="text-sm font-semibold">Subject: Collection Notice</p>
                      <p className="text-sm whitespace-pre-wrap">{lastResponse}</p>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500">Ask the copilot a question to generate email content</p>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={handleCopyResponse} disabled={!lastResponse}>
                    <Copy className="w-4 h-4 mr-2" />Copy
                  </Button>
                  <Button size="sm" variant="outline" onClick={handleGenerateEmail} disabled={!lastResponse}>
                    <Mail className="w-4 h-4 mr-2" />Generate Email
                  </Button>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="letter" className="p-4">
              <div className="space-y-4">
                <div className="bg-gray-50 p-4 rounded-lg min-h-64 max-h-96 overflow-y-auto font-mono text-sm">
                  {lastResponse ? (
                    <div className="whitespace-pre-wrap">
                      {`COLLECTION LETTER\n\nLoan #${loanContext.loanNumber}\nBorrower: ${loanContext.borrowerName}\nDPD: ${loanContext.currentDpd}\nTotal Owed: $${loanContext.totalOwed}\n\n${lastResponse}`}
                    </div>
                  ) : (
                    <p className="text-gray-500">Ask the copilot a question to generate letter content</p>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={handleCopyResponse} disabled={!lastResponse}>
                    <Copy className="w-4 h-4 mr-2" />Copy
                  </Button>
                  <Button size="sm" variant="outline" onClick={handleGenerateLetter} disabled={!lastResponse}>
                    <FileText className="w-4 h-4 mr-2" />Generate Letter
                  </Button>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        ) : (
          <AIChatBox
            messages={messages}
            onSendMessage={handleSendMessage}
            isLoading={copilotMutation.isPending}
            placeholder="Ask about this loan..."
            height={height}
            suggestedPrompts={suggestedPrompts}
            emptyStateMessage="Ask AI about this loan"
          />
        )}
      </CardContent>

      {/* ── Share Expiry Dialog ─────────────────────────────────────────── */}
      <Dialog open={showShareDialog} onOpenChange={setShowShareDialog}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Share2 className="w-4 h-4 text-green-600" />
              Share conversation
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              Share this conversation with all team members in your organisation.
            </p>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
                Auto-expire after
              </label>
              {/* Select: No expiry | 7 Days | 14 Days | 30 Days */}
              <Select
                value={expiryDays === undefined ? 'none' : String(expiryDays)}
                onValueChange={(v) => setExpiryDays(v === 'none' ? undefined : Number(v))}
              >
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue placeholder="No expiry" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No expiry</SelectItem>
                  <SelectItem value="7">7 Days</SelectItem>
                  <SelectItem value="14">14 Days</SelectItem>
                  <SelectItem value="30">30 Days</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {expiryDays !== undefined && (
              <p className="text-xs text-amber-600 dark:text-amber-400">
                Sharing will auto-expire after {expiryDays} day{expiryDays !== 1 ? 's' : ''}.
              </p>
            )}
            {/* Expiry countdown: shown when conversation is already shared with a sharedUntil date */}
            {isShared && sharedUntil && (() => {
              const msLeft = sharedUntil.getTime() - Date.now();
              const daysLeft = Math.ceil(msLeft / (1000 * 60 * 60 * 24));
              return daysLeft > 0 ? (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  Expires in {daysLeft} day{daysLeft !== 1 ? 's' : ''}
                </p>
              ) : (
                <p className="text-xs text-red-600 dark:text-red-400">
                  Sharing has expired
                </p>
              );
            })()}
            {/* Notify recipient: email the assigned LO when sharing is turned ON */}
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="notify-recipient"
                  checked={notifyRecipient}
                  onCheckedChange={(v) => setNotifyRecipient(v === true)}
                />
                <label
                  htmlFor="notify-recipient"
                  className="text-sm cursor-pointer select-none"
                >
                  Notify recipient (email assigned Loan Officer)
                </label>
              </div>
              {/* LO email preview hint — assignedLoEmail shown as muted text-xs hint */}
              {assignedLoEmail && (
                <p className="text-xs text-muted-foreground pl-6">
                  Will notify: <span className="font-medium">{assignedLoEmail}</span>
                </p>
              )}
            </div>
            {/* Renew section — only visible when isShared (conversation already shared) */}
            {isShared && (
              <div className="border-t pt-3 space-y-2">
                <label className="text-xs font-medium text-muted-foreground block">
                  Renew sharing — extend expiry by
                </label>
                <div className="flex items-center gap-2">
                  <Select
                    value={String(renewDays)}
                    onValueChange={(v) => setRenewDays(Number(v))}
                  >
                    <SelectTrigger className="h-8 text-sm w-28">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="7">7 Days</SelectItem>
                      <SelectItem value="14">14 Days</SelectItem>
                      <SelectItem value="30">30 Days</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleRenewShare}
                    disabled={extendShareExpiry.isPending || !conversationId}
                    className="h-8 text-xs"
                  >
                    Renew
                  </Button>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowShareDialog(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              className="bg-green-600 hover:bg-green-700 text-white"
              onClick={handleConfirmShare}
              disabled={toggleShare.isPending}
            >
              <Share2 className="w-3 h-3 mr-1" />
              Share
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
