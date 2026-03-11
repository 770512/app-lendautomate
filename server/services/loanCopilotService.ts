/**
 * Loan Copilot Service
 * Provides collections-specific AI assistance for delinquent loans
 */

import { invokeLLM } from '../_core/llm';

export interface LoanContext {
  loanId: number;
  loanNumber: string;
  borrowerName: string;
  borrowerEmail?: string;
  currentDpd: number;
  totalOwed: number;
  totalCollected: number;
  currentStage: string;
  status: string;
  lastPaymentDate?: string;
  nextActionDate?: string;
  assigneeName?: string;
  notes?: string;
}

export function buildLoanSystemPrompt(context: LoanContext): string {
  return `You are an expert collections and loan servicing AI assistant. You're helping manage collections for Loan #${context.loanNumber}.

**Borrower Information:**
- Name: ${context.borrowerName}
- Email: ${context.borrowerEmail || 'Not provided'}

**Loan Status:**
- Days Past Due (DPD): ${context.currentDpd}
- Total Owed: $${context.totalOwed.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
- Total Collected: $${context.totalCollected.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
- Current Stage: ${context.currentStage.replace(/_/g, ' ')}
- Status: ${context.status.replace(/_/g, ' ')}
- Last Payment: ${context.lastPaymentDate || 'No recent payments'}
- Next Action: ${context.nextActionDate || 'To be determined'}
- Assigned To: ${context.assigneeName || 'Unassigned'}

**Your Role:**
Provide expert guidance on collections strategies, borrower communication, payment recovery options, and compliance.`;
}

export function generateCollectionsPrompts(context: LoanContext): string[] {
  return [
    'What payment recovery strategy should I use?',
    'How should I communicate with this borrower?',
    'What are the next recommended actions?',
    'Is this loan ready for legal referral?',
    'Generate a borrower outreach letter.',
    'What settlement options should I offer?',
  ];
}

export async function sendLoanCopilotMessage(
  context: LoanContext,
  message: string,
  previousMessages?: Array<{ role: string; content: string }>
): Promise<string> {
  const systemPrompt = buildLoanSystemPrompt(context);

  const messages = [
    { role: 'system', content: systemPrompt },
    ...(previousMessages || []),
    { role: 'user', content: message },
  ];

  const response = await invokeLLM({
    messages: messages as any,
  });

  return response.choices[0].message.content || 'No response generated';
}
