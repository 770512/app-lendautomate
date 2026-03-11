import { useState, useCallback, useMemo, useEffect } from 'react';
import { AIChatBox, type Message } from './AIChatBox';
import { useLoanContext } from '@/hooks/useLoanContext';
import { trpc } from '@/lib/trpc';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Sparkles, Copy, Mail, FileText, BookOpen } from 'lucide-react';
import { toast } from 'sonner';

export interface LoanCopilotProps {
  loanId: number;
  className?: string;
  height?: string | number;
  showTabs?: boolean;
  pendingMessage?: string | null;
}

export function LoanCopilot({
  loanId,
  className,
  height = '600px',
  showTabs = true,
  pendingMessage = null,
}: LoanCopilotProps) {
  const { loanContext, isLoading: contextLoading } = useLoanContext(loanId);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'system',
      content: `You are an expert collections AI assistant. You're helping manage Loan #${loanId}.`,
    },
  ]);
  const [lastResponse, setLastResponse] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'chat' | 'email' | 'letter'>('chat');

  const { data: promptsData } = trpc.copilot.getLoanSuggestedPrompts.useQuery(
    { loanId },
    { enabled: loanId > 0 }
  );

  // Fetch prompts from the Prompt Library for loan context
  const { data: libraryPromptsData } = trpc.promptLibrary.list.useQuery(
    {
      contextType: 'loan',
      isPublic: true,
      limit: 5,
    },
    { enabled: loanId > 0 }
  );

  const copilotMutation = trpc.copilot.sendLoanMessage.useMutation({
    onSuccess: (response) => {
      const assistantMessage: Message = {
        role: 'assistant',
        content: response.response,
      };
      setMessages((prev) => [...prev, assistantMessage]);
      setLastResponse(response.response);
    },
    onError: (error) => {
      toast.error(`Error: ${error.message}`);
    },
  });

  const handleSendMessage = useCallback(
    (content: string) => {
      const userMessage: Message = {
        role: 'user',
        content,
      };
      setMessages((prev) => [...prev, userMessage]);

      copilotMutation.mutate({
        loanId,
        message: content,
        previousMessages: messages,
      });
    },
    [loanId, messages, copilotMutation]
  );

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
  }, [lastResponse, loanContext?.loanNumber, loanContext?.borrowerName, loanContext?.currentDpd, loanContext?.totalOwed]);

  const suggestedPrompts = useMemo(() => {
    const backendPrompts = promptsData?.prompts || [
      'What is the best collection strategy for this loan?',
      'Draft a collection letter for this borrower',
      'What payment plan would work for this situation?',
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
              <p className="text-sm text-gray-600">Loading loan context...</p>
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
          </div>
          <div className="text-xs text-gray-500">
            Loan #{loanContext.loanNumber} • {loanContext.borrowerName}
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
                      <p className="text-sm text-gray-600">
                        To: {loanContext.borrowerEmail || 'borrower@example.com'}
                      </p>
                      <p className="text-sm font-semibold">Subject: Collection Notice</p>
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
                      {`COLLECTION LETTER\n\nLoan #${loanContext.loanNumber}\nBorrower: ${loanContext.borrowerName}\nDPD: ${loanContext.currentDpd}\nTotal Owed: $${loanContext.totalOwed}\n\n${lastResponse}`}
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
