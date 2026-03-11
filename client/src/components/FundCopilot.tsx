import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { AIChatBox } from "./AIChatBox";

interface FundCopilotProps {
  fundId: number;
  showTabs?: boolean;
}

export function FundCopilot({ fundId, showTabs = false }: FundCopilotProps) {
  const { data: fund, isLoading: fundLoading } = trpc.funds.getFund.useQuery({ id: fundId });
  const { data: libraryPrompts } = trpc.promptLibrary.list.useQuery(
    { contextType: "fund", limit: 2 },
    { enabled: !!fundId }
  );

  const suggestedPrompts = [
    "What is the current capital allocation strategy for this fund?",
    "How can we optimize investor returns?",
    "What are the key performance metrics and benchmarks?",
    "What capital calls or distributions are recommended?",
    "How can we improve fund performance and investor satisfaction?",
  ];

  const allPrompts = [
    ...suggestedPrompts,
    ...(libraryPrompts?.map(p => p.promptText) ?? []),
  ];

  const fundContext = fund
    ? `Fund Information:
- Name: ${fund.name}
- Type: ${fund.fundType}
- Status: ${fund.status}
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
- Created: ${fund.createdAt ? new Date(fund.createdAt).toLocaleDateString() : "N/A"}`
    : "";

  return (
    <AIChatBox
      context={fundContext}
      contextType="fund"
      suggestedPrompts={allPrompts}
      showTabs={showTabs}
      isLoading={fundLoading}
      onGenerateEmail={(email) => {
        // Email generation logic
        console.log("Generate email for fund:", fundId, email);
      }}
      onGenerateLetter={(letter) => {
        // Letter generation logic
        console.log("Generate letter for fund:", fundId, letter);
      }}
    />
  );
}
