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
import { Sparkles, Copy, Mail, FileText, BookOpen } from 'lucide-react';
import { toast } from 'sonner';

export interface DealCopilotProps {
  dealId: number;
  className?: string;
  height?: string | number;
  showTabs?: boolean;
  pendingMessage?: string | null;
}

export function DealCopilot({
  dealId,
  className,
  height = '600px',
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
  const [activeTab, setActiveTab] = useState<'chat' | 'email' | 'letter'>('chat');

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

  // Copilot mutation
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
      // Add user message to display
      const userMessage: Message = {
        role: 'user',
        content,
      };
      setMessages((prev) => [...prev, userMessage]);

      // Send to copilot
      copilotMutation.mutate({
        dealId,
        message: content,
        previousMessages: messages,
      });
    },
    [dealId, messages, copilotMutation]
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

    // Add library prompts to suggestions
    const libraryPrompts = (libraryPromptsData?.prompts || [])
      .map((p: any) => p.promptText)
      .slice(0, 2); // Limit to 2 library prompts to avoid clutter

    return [...backendPrompts, ...libraryPrompts];
  }, [promptsData, libraryPromptsData]);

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
            <CardTitle className="text-lg">Deal Copilot</CardTitle>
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
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'chat' | 'email' | 'letter')}>
            <TabsList className="w-full rounded-none border-b">
              <TabsTrigger value="chat" className="flex-1">
                Chat
              </TabsTrigger>
              <TabsTrigger value="email" className="flex-1">
                <Mail className="w-4 h-4 mr-2" />
                Email
              </TabsTrigger>
              <TabsTrigger value="letter" className="flex-1">
                <FileText className="w-4 h-4 mr-2" />
                Letter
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
