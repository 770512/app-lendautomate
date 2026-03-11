import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { AIChatBox } from "./AIChatBox";

interface InvestorCopilotProps {
  investorId: number;
  showTabs?: boolean;
}

export function InvestorCopilot({ investorId, showTabs = false }: InvestorCopilotProps) {
  const { data: investor, isLoading: investorLoading } = trpc.investors.get.useQuery({ id: investorId });
  const { data: libraryPrompts } = trpc.promptLibrary.list.useQuery(
    { contextType: "investor", limit: 2 },
    { enabled: !!investorId }
  );

  const suggestedPrompts = [
    "What is this investor's investment profile and risk tolerance?",
    "What follow-up actions are needed for this investor?",
    "How can we improve our communication with this investor?",
    "What are the KYC/AML compliance status and next steps?",
    "What investment opportunities match this investor's criteria?",
  ];

  const allPrompts = [
    ...suggestedPrompts,
    ...(libraryPrompts?.map(p => p.promptText) ?? []),
  ];

  const investorContext = investor
    ? `Investor Information:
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
- Last Activity: ${investor.lastActivity ? new Date(investor.lastActivity).toLocaleDateString() : "N/A"}`
    : "";

  return (
    <AIChatBox
      context={investorContext}
      contextType="investor"
      suggestedPrompts={allPrompts}
      showTabs={showTabs}
      isLoading={investorLoading}
      onGenerateEmail={(email) => {
        // Email generation logic
        console.log("Generate email for investor:", investorId, email);
      }}
      onGenerateLetter={(letter) => {
        // Letter generation logic
        console.log("Generate letter for investor:", investorId, letter);
      }}
    />
  );
}
