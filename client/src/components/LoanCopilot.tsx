import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { AIChatBox, type Message } from './AIChatBox';
import { useLoanContext } from '@/hooks/useLoanContext';
import { trpc } from '@/lib/trpc';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Sparkles, Copy, Mail, FileText, BookOpen, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';

export interface LoanCopilotProps {
  loanId: number;
  className?: string;
  height?: string | number;
  showTabs?: boolean;
  pendingMessage?: string | null;
}

/** Initial system message for a given loanId */
function makeSystemMessage(loanId: number): Message {
  return {
    role: 'system',
    content: `You are an expert collections AI assistant. You're helping manage Loan #${loanId}.`,
  };
}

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

  // ── Persistence: load saved conversation ──────────────────────────────────
  const { data: savedConversation, isLoading: historyLoading } =
    trpc.copilot.getLoanConversation.useQuery(
      { loanId },
      { enabled: loanId > 0, staleTime: Infinity }
    );

  // Restore saved messages once (only on first load)
  useEffect(() => {
    if (historyLoading || historyLoaded) return;
    setHistoryLoaded(true);
    if (savedConversation?.conversation?.messages?.length) {
      const saved = savedConversation.conversation.messages as Message[];
      // Ensure system message is always first
      const hasSystem = saved.some((m) => m.role === 'system');
      setMessages(hasSystem ? saved : [makeSystemMessage(loanId), ...saved]);
      // Restore lastResponse from the last assistant message
      const lastAssistant = [...saved].reverse().find((m) => m.role === 'assistant');
      if (lastAssistant) setLastResponse(lastAssistant.content);
    }
  }, [savedConversation, historyLoading, historyLoaded, loanId]);

  // ── Persistence: save after each assistant reply ──────────────────────────
  const saveConversation = trpc.copilot.saveLoanConversation.useMutation({
    onError: () => {
      // Silent fail — don't disrupt the user experience for a background save
    },
  });

  // Track whether we need to save (only after new messages arrive)
  const prevMessageCount = useRef(messages.length);
  useEffect(() => {
    if (!historyLoaded) return;
    if (messages.length <= prevMessageCount.current) return;
    prevMessageCount.current = messages.length;
    // Only save if there's at least one user turn
    const hasUserTurn = messages.some((m) => m.role === 'user');
    if (!hasUserTurn) return;
    saveConversation.mutate({ loanId, messages });
  }, [messages, historyLoaded, loanId, saveConversation]);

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
    onError: (error) => {
      toast.error(`Error: ${error.message}`);
    },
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
    if (pendingMessage && pendingMessage.trim()) {
      handleSendMessage(pendingMessage);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingMessage]);

  // ── Clear conversation ────────────────────────────────────────────────────
  const handleClearConversation = useCallback(() => {
    const fresh = [makeSystemMessage(loanId)];
    setMessages(fresh);
    setLastResponse('');
    // Persist the cleared state
    saveConversation.mutate({ loanId, messages: fresh });
    toast.success('Conversation cleared');
  }, [loanId, saveConversation]);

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
    const libraryPrompts = (libraryPromptsData?.prompts || [])
      .map((p: any) => p.promptText)
      .slice(0, 2);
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
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-blue-500" />
            <CardTitle className="text-lg">Loan Copilot</CardTitle>
            {libraryPromptsData?.prompts && libraryPromptsData.prompts.length > 0 && (
              <Badge variant="secondary" className="ml-2 text-xs">
                <BookOpen className="w-3 h-3 mr-1" />
                {libraryPromptsData.prompts.length} saved
              </Badge>
            )}
            {turnCount > 0 && (
              <Badge variant="outline" className="ml-1 text-xs text-muted-foreground">
                {turnCount} turn{turnCount !== 1 ? 's' : ''}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500">
              Loan #{loanContext.loanNumber} · {loanContext.borrowerName}
            </span>
            {turnCount > 0 && (
              <Button
                size="sm"
                variant="ghost"
                className="h-6 px-2 text-xs text-muted-foreground"
                onClick={handleClearConversation}
                title="Clear conversation"
              >
                <RotateCcw className="w-3 h-3 mr-1" />
                Clear
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {showTabs ? (
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'chat' | 'email' | 'letter')}>
            <TabsList className="w-full rounded-none border-b">
              <TabsTrigger value="chat" className="flex-1">Chat</TabsTrigger>
              <TabsTrigger value="email" className="flex-1">
                <Mail className="w-4 h-4 mr-2" />Email
              </TabsTrigger>
              <TabsTrigger value="letter" className="flex-1">
                <FileText className="w-4 h-4 mr-2" />Letter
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
    </Card>
  );
}
