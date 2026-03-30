/**
 * DealCopilot Component
 * Integrates AIChatBox with deal context for AI-powered deal analysis
 */

import { useState, useCallback, useMemo, useEffect } from 'react';
import { AIChatBox, type Message } from './AIChatBox';
import { useDealContext } from '@/hooks/useDealContext';
import { trpc } from '@/lib/trpc';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Sparkles, Copy, Mail, FileText, BookOpen,
  ShieldCheck, BarChart2, ListChecks, CheckCircle2,
  FileCheck, ClipboardList, Search, TrendingUp, Layers,
} from 'lucide-react';
import { toast } from 'sonner';

export interface DealCopilotProps {
  dealId: number;
  className?: string;
  height?: string | number;
  showTabs?: boolean;
  pendingMessage?: string | null;
}

// Map icon string from backend to Lucide icon component
const CHIP_ICONS: Record<string, React.ReactNode> = {
  'shield': <ShieldCheck className="w-3.5 h-3.5" />,
  'bar-chart': <BarChart2 className="w-3.5 h-3.5" />,
  'list-checks': <ListChecks className="w-3.5 h-3.5" />,
  'check-circle': <CheckCircle2 className="w-3.5 h-3.5" />,
  'file-text': <FileText className="w-3.5 h-3.5" />,
  'clipboard-list': <ClipboardList className="w-3.5 h-3.5" />,
  'file-check': <FileCheck className="w-3.5 h-3.5" />,
  'check-square': <CheckCircle2 className="w-3.5 h-3.5" />,
  'search': <Search className="w-3.5 h-3.5" />,
  'trending-up': <TrendingUp className="w-3.5 h-3.5" />,
  'layers': <Layers className="w-3.5 h-3.5" />,
};

export function DealCopilot({
  dealId,
  className,
  height = '520px',
  showTabs = true,
  pendingMessage = null,
}: DealCopilotProps) {
  const { dealContext, isLoading: contextLoading } = useDealContext(dealId);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'system',
      content: `You are an expert mortgage underwriting AI assistant. You're helping analyze Deal #${dealId}.`,
    },
  ]);
  const [lastResponse, setLastResponse] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'chat' | 'underwriting' | 'email' | 'letter'>('chat');
  // Underwriting assistant conversation state
  const [uwMessages, setUwMessages] = useState<Message[]>([]);

  // Underwriting quick-action chips
  const { data: uwPromptsData } = trpc.copilot.getUnderwritingPrompts.useQuery(
    { dealId },
    { enabled: dealId > 0 }
  );

  // Get suggested prompts
  const { data: promptsData } = trpc.copilot.getSuggestedPrompts.useQuery(
    { dealId },
    { enabled: dealId > 0 }
  );

  // Fetch prompts from the Prompt Library for deal context
  const { data: libraryPromptsData } = trpc.promptLibrary.list.useQuery(
    {
      contextType: 'deal',
      isPublic: true,
      limit: 5,
    },
    { enabled: dealId > 0 }
  );

  // Underwriting copilot mutation
  const uwMutation = trpc.copilot.sendUnderwritingMessage.useMutation({
    onSuccess: (response) => {
      if (response.success) {
        setUwMessages(prev => [...prev, { role: 'assistant', content: response.response }]);
        setLastResponse(response.response);
      }
    },
    onError: (error) => { toast.error(`Underwriting assistant error: ${error.message}`); },
  });

  // Generic copilot mutation
  const copilotMutation = trpc.copilot.sendMessage.useMutation({
    onSuccess: (response) => {
      const assistantMessage: Message = {
        role: 'assistant',
        content: response.message,
      };
      setMessages((prev) => [...prev, assistantMessage]);
      setLastResponse(response.message);
    },
    onError: (error) => {
      toast.error(`Error: ${error.message}`);
    },
  });

  const handleSendMessage = useCallback(
    (content: string) => {
      const userMessage: Message = { role: 'user', content };
      setMessages((prev) => [...prev, userMessage]);
      copilotMutation.mutate({
        dealId,
        message: content,
        previousMessages: messages.filter(m => m.role !== 'system') as any,
      });
    },
    [dealId, messages, copilotMutation]
  );

  const handleUwSendMessage = useCallback(
    (content: string) => {
      const userMessage: Message = { role: 'user', content };
      setUwMessages(prev => [...prev, userMessage]);
      uwMutation.mutate({
        dealId,
        message: content,
        previousMessages: uwMessages.filter(m => m.role !== 'system') as any,
      });
    },
    [dealId, uwMessages, uwMutation]
  );

  // Auto-submit pending message from search bar
  useEffect(() => {
    if (pendingMessage && pendingMessage.trim()) {
      handleSendMessage(pendingMessage);
    }
  }, [pendingMessage, handleSendMessage]);

  const handleCopyResponse = useCallback(() => {
    if (lastResponse) {
      navigator.clipboard.writeText(lastResponse);
      toast.success('Response copied to clipboard');
    }
  }, [lastResponse]);

  const handleGenerateEmail = useCallback(() => {
    if (lastResponse) {
      // In a real implementation, this would call a tRPC procedure to generate a formatted email
      const email = `To: ${dealContext?.borrowerEmail || 'borrower@example.com'}\n\n${lastResponse}`;
      navigator.clipboard.writeText(email);
      toast.success('Email generated and copied');
    }
  }, [lastResponse, dealContext?.borrowerEmail]);

  const handleGenerateLetter = useCallback(() => {
    if (lastResponse) {
      // In a real implementation, this would call a tRPC procedure to generate a formatted letter
      const letter = `LOAN APPROVAL LETTER\n\nDeal #${dealId}\n\n${lastResponse}`;
      navigator.clipboard.writeText(letter);
      toast.success('Letter generated and copied');
    }
  }, [lastResponse, dealId]);

  const suggestedPrompts = useMemo(() => {
    const backendPrompts = promptsData?.prompts || [
      'Why is this deal high risk?',
      'Summarize the underwriting notes.',
      'What conditions need to be satisfied?',
    ];
    const libraryPrompts = (libraryPromptsData?.prompts || [])
      .map((p: any) => p.promptText)
      .slice(0, 2);
    return [...backendPrompts, ...libraryPrompts];
  }, [promptsData, libraryPromptsData]);

  const uwChips = useMemo(() => uwPromptsData?.chips ?? [], [uwPromptsData]);

  if (contextLoading) {
    return (
      <Card className={className}>
        <CardContent className="p-4">
          <div className="flex items-center justify-center h-96">
            <div className="text-center">
              <Sparkles className="w-8 h-8 mx-auto mb-2 animate-spin text-blue-500" />
              <p className="text-sm text-gray-600">Loading deal context...</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!dealContext) {
    return (
      <Card className={className}>
        <CardContent className="p-4">
          <div className="text-center text-gray-600">
            <p>Unable to load deal context</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-blue-500" />
            <CardTitle className="text-base font-semibold">AI Assistant</CardTitle>
            {libraryPromptsData?.prompts && libraryPromptsData.prompts.length > 0 && (
              <Badge variant="secondary" className="ml-2 text-xs">
                <BookOpen className="w-3 h-3 mr-1" />
                {libraryPromptsData.prompts.length} saved
              </Badge>
            )}
          </div>
          <div className="text-xs text-gray-500">
            Deal #{dealContext.dealId} • {dealContext.borrowerName}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {showTabs ? (
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
            <TabsList className="w-full rounded-none border-b">
              <TabsTrigger value="chat" className="flex-1 text-xs">Chat</TabsTrigger>
              <TabsTrigger value="underwriting" className="flex-1 text-xs flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-violet-500" />
                Underwriting
              </TabsTrigger>
              <TabsTrigger value="email" className="flex-1 text-xs">
                <Mail className="w-3.5 h-3.5 mr-1" />Email
              </TabsTrigger>
              <TabsTrigger value="letter" className="flex-1 text-xs">
                <FileText className="w-3.5 h-3.5 mr-1" />Letter
              </TabsTrigger>
            </TabsList>

            <TabsContent value="chat" className="p-0">
              <AIChatBox
                messages={messages}
                onSendMessage={handleSendMessage}
                isLoading={copilotMutation.isPending}
                placeholder="Ask about this deal..."
                height={height}
                suggestedPrompts={suggestedPrompts}
                emptyStateMessage="Ask AI about this deal"
              />
            </TabsContent>

            {/* ── AI Underwriting Assistant Tab ── */}
            <TabsContent value="underwriting" className="p-0">
              {uwChips.length > 0 && uwMessages.length === 0 && (
                <div className="px-4 pt-3 pb-2 border-b bg-violet-50/50 dark:bg-violet-950/20">
                  <p className="text-xs font-medium text-violet-700 dark:text-violet-300 mb-2">
                    Quick actions for this deal
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {uwChips.map((chip: any) => (
                      <button
                        key={chip.label}
                        onClick={() => handleUwSendMessage(chip.prompt)}
                        disabled={uwMutation.isPending}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-white dark:bg-gray-800 border border-violet-200 dark:border-violet-700 text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-900/40 transition-colors disabled:opacity-50"
                      >
                        {CHIP_ICONS[chip.icon] ?? <Sparkles className="w-3.5 h-3.5" />}
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <AIChatBox
                messages={uwMessages}
                onSendMessage={handleUwSendMessage}
                isLoading={uwMutation.isPending}
                placeholder="Ask the underwriting assistant about LTV, risk, conditions, or draft a letter..."
                height={height}
                suggestedPrompts={[]}
                emptyStateMessage={uwChips.length === 0 ? "Ask about LTV, risk factors, conditions, or draft an approval letter" : undefined}
              />
            </TabsContent>

            <TabsContent value="email" className="p-4">
              <div className="space-y-4">
                <div className="bg-gray-50 p-4 rounded-lg min-h-64 max-h-96 overflow-y-auto">
                  {lastResponse ? (
                    <div className="space-y-2">
                      <p className="text-sm text-gray-600">
                        To: {dealContext.borrowerEmail || 'borrower@example.com'}
                      </p>
                      <p className="text-sm font-semibold">Subject: Regarding Your Loan Application</p>
                      <p className="text-sm whitespace-pre-wrap">{lastResponse}</p>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500">
                      Ask the copilot a question to generate email content
                    </p>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleCopyResponse}
                    disabled={!lastResponse}
                  >
                    <Copy className="w-4 h-4 mr-2" />
                    Copy
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleGenerateEmail}
                    disabled={!lastResponse}
                  >
                    <Mail className="w-4 h-4 mr-2" />
                    Generate Email
                  </Button>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="letter" className="p-4">
              <div className="space-y-4">
                <div className="bg-gray-50 p-4 rounded-lg min-h-64 max-h-96 overflow-y-auto font-mono text-sm">
                  {lastResponse ? (
                    <div className="whitespace-pre-wrap">
                      {`LOAN APPROVAL LETTER\n\nDeal #${dealContext.dealId}\nBorrower: ${dealContext.borrowerName}\nLoan Number: ${dealContext.loanNumber}\n\n${lastResponse}`}
                    </div>
                  ) : (
                    <p className="text-gray-500">
                      Ask the copilot a question to generate letter content
                    </p>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleCopyResponse}
                    disabled={!lastResponse}
                  >
                    <Copy className="w-4 h-4 mr-2" />
                    Copy
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleGenerateLetter}
                    disabled={!lastResponse}
                  >
                    <FileText className="w-4 h-4 mr-2" />
                    Generate Letter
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
            placeholder="Ask about this deal..."
            height={height}
            suggestedPrompts={suggestedPrompts}
            emptyStateMessage="Ask AI about this deal"
          />
        )}
      </CardContent>
    </Card>
  );
}
