import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { AIChatBox, type Message } from "./AIChatBox";

interface FundCopilotProps {
  fundId: number;
}

export function FundCopilot({ fundId }: FundCopilotProps) {
  const { data: fundData, isLoading: fundLoading } = trpc.funds.getFund.useQuery({ id: fundId });
  const fund = fundData as any;
  const { data: libraryPrompts } = trpc.promptLibrary.list.useQuery(
    { contextType: "fund", limit: 2 },
    { enabled: !!fundId }
  );
  const chatMutation = (trpc as any).copilot.chat.useMutation();

  const [messages, setMessages] = useState<Message[]>([]);

  // Build system message with fund context
  const systemMessage = useMemo(() => {
    if (!fund) return "";
    return `You are an AI assistant helping with fund management, investor relations, and capital allocation.

Current Fund Information:
- Name: ${fund.name}
- Type: ${fund.fundType}
- Status: ${fund.stats}
- Target Size: $${fund.targetSize || "0"}
- Current AUM: $${fund.currentAUM || "0"}
- Number of Investors: ${fund.investorCount || "0"}
- Inception Date: ${fund.inceptionDate ? new Date(fund.inceptionDate).toLocaleDateString() : "N/A"}
- Currency: ${fund.currency}
- Jurisdiction: ${fund.jurisdiction}
- Manager: ${fund.managerName || "N/A"}
- Performance YTD: ${fund.performanceYTD || "N/A"}%
- Distribution Frequency: ${fund.distributionFrequency || "N/A"}
- Minimum Investment: $${fund.minimumInvestment || "0"}
- Description: ${fund.description || "None"}
- Created: ${fund.createdAt ? new Date(fund.createdAt).toLocaleDateString() : "N/A"}

Provide strategic advice on fund performance, capital allocation, investor communication, and fund optimization.`;
  }, [fund]);

  // Initialize messages with system message when fund loads
  const initialMessages = useMemo(() => {
    if (systemMessage && messages.length === 0) {
      return [{ role: "system" as const, content: systemMessage }];
    }
    return messages;
  }, [systemMessage, messages]);

  const suggestedPrompts = [
    "What is the current capital allocation strategy for this fund?",
    "How can we optimize investor returns?",
    "What are the key performance metrics and benchmarks?",
    "What capital calls or distributions are recommended?",
    "How can we improve fund performance and investor satisfaction?",
    ...(libraryPrompts?.prompts?.map(p => p.promptText) ?? []),
  ];

  const handleSendMessage = (content: string) => {
    const userMessage: Message = { role: "user", content };
    const updatedMessages = [...initialMessages, userMessage];
    setMessages(updatedMessages);

    chatMutation.mutate(
      {
        messages: updatedMessages,
        contextType: "fund",
        contextId: fundId,
      },
      {
        onSuccess: (response: any) => {
          const assistantMessage: Message = { role: "assistant", content: response };
          setMessages([...updatedMessages, assistantMessage]);
        },
        onError: (error: any) => {
          console.error("Chat error:", error);
        },
      }
    );
  };

  return (
    <AIChatBox
      messages={initialMessages}
      onSendMessage={handleSendMessage}
      isLoading={chatMutation.isPending || fundLoading}
      placeholder="Ask about this fund..."
      suggestedPrompts={suggestedPrompts}
      height={400}
      emptyStateMessage="Ask AI about fund performance, capital allocation, or investor strategy."
    />
  );
}
