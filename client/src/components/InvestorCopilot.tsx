import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { AIChatBox, type Message } from "./AIChatBox";

interface InvestorCopilotProps {
  investorId: number;
}

export function InvestorCopilot({ investorId }: InvestorCopilotProps) {
  const { data: investor, isLoading: investorLoading } = trpc.investors.get.useQuery({ id: investorId });
  const { data: libraryPrompts } = trpc.promptLibrary.list.useQuery(
    { contextType: "investor", limit: 2 },
    { enabled: !!investorId }
  );
  const chatMutation = trpc.copilot.chat.useMutation();

  const [messages, setMessages] = useState<Message[]>([]);

  // Build system message with investor context
  const systemMessage = useMemo(() => {
    if (!investor) return "";
    return `You are an AI assistant helping with investor management and communication. 
    
Current Investor Information:
- Name: ${investor.firstName} ${investor.lastName}
- Email: ${investor.email || "N/A"}
- Phone: ${investor.phone || "N/A"}
- Company: ${investor.companyName || "N/A"}
- Status: ${investor.status}
- KYC Status: ${investor.kycStatus}
- Accreditation: ${investor.accreditationStatus}
- Investment Amount: $${investor.investmentAmount || "0"}
- Preferred Fund Type: ${investor.preferredFundType || "N/A"}
- Risk Tolerance: ${investor.riskTolerance || "N/A"}
- Investment Horizon: ${investor.investmentHorizon || "N/A"}
- Notes: ${investor.notes || "None"}
- Created: ${investor.createdAt ? new Date(investor.createdAt).toLocaleDateString() : "N/A"}
- Last Activity: ${investor.lastActivity ? new Date(investor.lastActivity).toLocaleDateString() : "N/A"}

Provide helpful advice on investor communication, follow-up strategies, and investment opportunities.`;
  }, [investor]);

  // Initialize messages with system message when investor loads
  const initialMessages = useMemo(() => {
    if (systemMessage && messages.length === 0) {
      return [{ role: "system" as const, content: systemMessage }];
    }
    return messages;
  }, [systemMessage, messages]);

  const suggestedPrompts = [
    "What is this investor's investment profile and risk tolerance?",
    "What follow-up actions are needed for this investor?",
    "How can we improve our communication with this investor?",
    "What are the KYC/AML compliance status and next steps?",
    "What investment opportunities match this investor's criteria?",
    ...(libraryPrompts?.prompts?.map(p => p.promptText) ?? []),
  ];

  const handleSendMessage = (content: string) => {
    const userMessage: Message = { role: "user", content };
    const updatedMessages = [...initialMessages, userMessage];
    setMessages(updatedMessages);

    chatMutation.mutate(
      {
        messages: updatedMessages,
        contextType: "investor",
        contextId: investorId,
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
      isLoading={chatMutation.isPending || investorLoading}
      placeholder="Ask about this investor..."
      suggestedPrompts={suggestedPrompts}
      height={400}
      emptyStateMessage="Ask AI about this investor's profile, communication strategy, or investment opportunities."
    />
  );
}
