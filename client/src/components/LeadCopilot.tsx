import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { AIChatBox, type Message } from "./AIChatBox";

interface LeadCopilotProps {
  leadId: number;
}

export function LeadCopilot({ leadId }: LeadCopilotProps) {
  const { data: leadData, isLoading: leadLoading } = trpc.leads.get.useQuery({ id: leadId });
  const lead = leadData as any;
  const { data: libraryPrompts } = trpc.promptLibrary.list.useQuery(
    { contextType: "lead", limit: 2 },
    { enabled: !!leadId }
  );
  const chatMutation = (trpc as any).copilot.chat.useMutation();

  const [messages, setMessages] = useState<Message[]>([]);

  // Build system message with lead context
  const systemMessage = useMemo(() => {
    if (!lead) return "";
    return `You are an AI assistant helping with lead qualification, follow-up, and loan origination.

Current Lead Information:
- Name: ${lead.firstName} ${lead.lastName}
- Email: ${lead.email || "N/A"}
- Phone: ${lead.phone || "N/A"}
- Company: ${lead.companyName || "N/A"}
- Status: ${lead.status}
- Priority: ${lead.priority || "N/A"}
- Loan Amount: $${lead.loanAmount || "0"}
- Property: ${lead.propertyAddress || "N/A"}
- Property Type: ${lead.propertyType || "N/A"}
- Loan Purpose: ${lead.loanPurpose || "N/A"}
- Credit Score: ${lead.creditScore || "N/A"}
- Debt-to-Income: ${lead.debtToIncomeRatio || "N/A"}%
- Notes: ${lead.notes || "None"}
- Created: ${lead.createdAt ? new Date(lead.createdAt).toLocaleDateString() : "N/A"}
- Last Contact: ${lead.lastContact ? new Date(lead.lastContact).toLocaleDateString() : "N/A"}

Provide guidance on lead qualification, next steps, and loan structuring recommendations.`;
  }, [lead]);

  // Initialize messages with system message when lead loads
  const initialMessages = useMemo(() => {
    if (systemMessage && messages.length === 0) {
      return [{ role: "system" as const, content: systemMessage }];
    }
    return messages;
  }, [systemMessage, messages]);

  const suggestedPrompts = [
    "Is this lead a good fit for our lending criteria?",
    "What follow-up actions should we take with this lead?",
    "What loan structure would work best for this borrower?",
    "What are the key risks and mitigations for this deal?",
    "How should we approach the next conversation with this lead?",
    ...(libraryPrompts?.prompts?.map(p => p.promptText) ?? []),
  ];

  const handleSendMessage = (content: string) => {
    const userMessage: Message = { role: "user", content };
    const updatedMessages = [...initialMessages, userMessage];
    setMessages(updatedMessages);

    chatMutation.mutate(
      {
        messages: updatedMessages,
        contextType: "lead",
        contextId: leadId,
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
      isLoading={chatMutation.isPending || leadLoading}
      placeholder="Ask about this lead..."
      suggestedPrompts={suggestedPrompts}
      height={400}
      emptyStateMessage="Ask AI about lead qualification, loan structure, or next steps."
    />
  );
}
