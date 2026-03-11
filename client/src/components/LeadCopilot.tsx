import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { AIChatBox } from "./AIChatBox";
import { useLoanContext } from "@/hooks/useLoanContext";

interface LeadCopilotProps {
  leadId: number;
  showTabs?: boolean;
}

export function LeadCopilot({ leadId, showTabs = false }: LeadCopilotProps) {
  const { data: lead, isLoading: leadLoading } = trpc.leads.get.useQuery({ id: leadId });
  const { data: libraryPrompts } = trpc.promptLibrary.list.useQuery(
    { contextType: "lead", limit: 2 },
    { enabled: !!leadId }
  );

  const suggestedPrompts = [
    "What are the key qualification factors for this lead?",
    "What follow-up actions should I take with this lead?",
    "How can I improve the proposal for this lead?",
    "What is the risk assessment for this lead?",
    "What are the next steps in the sales process?",
  ];

  const allPrompts = [
    ...suggestedPrompts,
    ...(libraryPrompts?.map(p => p.promptText) ?? []),
  ];

  const leadContext = lead
    ? `Lead Information:
- Name: ${lead.firstName} ${lead.lastName}
- Company: ${lead.companyName || "N/A"}
- Email: ${lead.email || "N/A"}
- Phone: ${lead.phone || "N/A"}
- Status: ${lead.status}
- Priority: ${lead.priority}
- Requested Amount: $${lead.requestedAmount || "0"}
- Property Type: ${lead.propertyType || "N/A"}
- Property Address: ${lead.propertyAddress || "N/A"}
- Loan Purpose: ${lead.loanPurpose || "N/A"}
- Timeline: ${lead.timeline || "N/A"}
- Source: ${lead.source || "N/A"}
- Notes: ${lead.notes || "None"}
- Created: ${lead.createdAt ? new Date(lead.createdAt).toLocaleDateString() : "N/A"}
- Last Activity: ${lead.lastActivity ? new Date(lead.lastActivity).toLocaleDateString() : "N/A"}`
    : "";

  return (
    <AIChatBox
      context={leadContext}
      contextType="lead"
      suggestedPrompts={allPrompts}
      showTabs={showTabs}
      isLoading={leadLoading}
      onGenerateEmail={(email) => {
        // Email generation logic
        console.log("Generate email for lead:", leadId, email);
      }}
      onGenerateLetter={(letter) => {
        // Letter generation logic
        console.log("Generate letter for lead:", leadId, letter);
      }}
    />
  );
}
