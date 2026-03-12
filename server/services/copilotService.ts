/**
 * Copilot Service
 * Handles AI-powered deal analysis and recommendations
 */

import { invokeLLM } from '../_core/llm';
import type { Message } from '../_core/llm';

export interface DealContext {
  dealId: number;
  loanNumber: string;
  borrowerName: string;
  borrowerEmail?: string;
  loanAmount: number;
  loanRate: number;
  loanTerm: number;
  propertyAddress?: string;
  propertyValue?: number;
  dealStage: string;
  dealStatus: string;
  creditScore?: number;
  riskScore?: number;
  conditions?: Array<{
    title: string;
    description: string;
    status: string;
  }>;
  documents?: Array<{
    name: string;
    type: string;
    status: string;
  }>;
  underwritingNotes?: string;
  timeline?: Array<{
    event: string;
    date: string;
    user: string;
  }>;
}

export interface CopilotMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface CopilotResponse {
  success: boolean;
  message: string;
  conversationId: string;
  timestamp: Date;
  usage?: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
}

/**
 * Build system prompt for deal analysis
 */
export function buildDealSystemPrompt(context: DealContext): string {
  return `You are an expert mortgage underwriting AI assistant for a private lending platform. 
You have deep knowledge of:
- Mortgage underwriting and risk assessment
- Deal structuring and optimization
- Compliance (TRID, RESPA, ECOA, FHA, VA, USDA)
- Loan servicing and collections
- Portfolio management

You are helping underwriters, loan officers, and managers analyze deals and make better decisions.

Current Deal Context:
- Deal ID: ${context.dealId}
- Loan Number: ${context.loanNumber}
- Borrower: ${context.borrowerName}
- Loan Amount: $${context.loanAmount.toLocaleString()}
- Interest Rate: ${context.loanRate}%
- Term: ${context.loanTerm} months
- Property Address: ${context.propertyAddress || 'N/A'}
- Property Value: ${context.propertyValue ? '$' + context.propertyValue.toLocaleString() : 'N/A'}
- Deal Stage: ${context.dealStage}
- Deal Status: ${context.dealStatus}
- Credit Score: ${context.creditScore || 'N/A'}
- Risk Score: ${context.riskScore || 'N/A'}%

${context.conditions && context.conditions.length > 0 ? `
Conditions:
${context.conditions.map(c => `- ${c.title} (${c.status}): ${c.description}`).join('\n')}
` : ''}

${context.documents && context.documents.length > 0 ? `
Documents:
${context.documents.map(d => `- ${d.name} (${d.type}): ${d.status}`).join('\n')}
` : ''}

${context.underwritingNotes ? `
Underwriting Notes:
${context.underwritingNotes}
` : ''}

Provide clear, actionable guidance. When asked about specific deal aspects, reference the context above.
Always consider compliance implications and risk factors.`;
}

/**
 * Send message to copilot with deal context
 */
export async function sendCopilotMessage(
  userMessage: string,
  dealContext: DealContext,
  previousMessages: CopilotMessage[] = []
): Promise<CopilotResponse> {
  try {
    const systemPrompt = buildDealSystemPrompt(dealContext);

    // Build message array with system prompt and previous messages
    const messages: Message[] = [
      { role: 'system', content: systemPrompt },
      ...previousMessages.filter(m => m.role !== 'system'),
      { role: 'user', content: userMessage },
    ];

    // Call LLM
    const response = await invokeLLM({
      messages,
    });

    const rawContent = response.choices[0]?.message?.content;
    const assistantMessage = typeof rawContent === 'string' ? rawContent : 'Unable to generate response';

    const rawUsage = response.usage as { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number; inputTokens?: number; outputTokens?: number; totalTokens?: number; } | undefined;
    const usage = rawUsage ? {
      inputTokens: rawUsage.inputTokens ?? rawUsage.prompt_tokens ?? 0,
      outputTokens: rawUsage.outputTokens ?? rawUsage.completion_tokens ?? 0,
      totalTokens: rawUsage.totalTokens ?? rawUsage.total_tokens ?? 0,
    } : undefined;

    return {
      success: true,
      message: assistantMessage,
      conversationId: `conv-${dealContext.dealId}-${Date.now()}`,
      timestamp: new Date(),
      usage,
    };
  } catch (error) {
    console.error('Copilot error:', error);
    return {
      success: false,
      message: 'Failed to process your request. Please try again.',
      conversationId: '',
      timestamp: new Date(),
    };
  }
}

/**
 * Generate suggested prompts based on deal context
 */
export function generateSuggestedPrompts(dealContext: DealContext): string[] {
  const prompts: string[] = [
    'Why is this deal high risk?',
    'Summarize the underwriting notes.',
    'What conditions need to be satisfied?',
  ];

  // Add stage-specific prompts
  if (dealContext.dealStage === 'underwriting') {
    prompts.push('What are the key risk factors?');
    prompts.push('Should we approve this deal?');
    prompts.push('What conditions should we require?');
  }

  if (dealContext.dealStage === 'conditional_approval') {
    prompts.push('Generate a conditional approval letter.');
    prompts.push('What conditions are outstanding?');
    prompts.push('Draft a follow-up email to the borrower.');
  }

  if (dealContext.dealStage === 'approved' || dealContext.dealStage === 'clear_to_close') {
    prompts.push('Generate a clear to close email.');
    prompts.push('What are the next steps?');
    prompts.push('Draft closing instructions.');
  }

  if (dealContext.riskScore && dealContext.riskScore > 70) {
    prompts.push('What are the mitigation strategies?');
    prompts.push('Should we request additional documentation?');
  }

  if (dealContext.conditions && dealContext.conditions.some(c => c.status === 'outstanding')) {
    prompts.push('Which conditions are still outstanding?');
    prompts.push('Draft a reminder email for outstanding conditions.');
  }

  // Add comparison prompt
  prompts.push('Compare this deal to similar deals.');

  return prompts;
}

/**
 * Generate email from copilot response
 */
export function generateEmailFromResponse(
  copilotResponse: string,
  emailType: 'decline' | 'approval' | 'conditional' | 'followup' = 'followup',
  borrowerEmail?: string
): { subject: string; body: string; to: string } {
  const borrowerName = 'Borrower'; // Would come from context

  let subject = '';
  let body = '';

  switch (emailType) {
    case 'decline':
      subject = 'Loan Application Decision';
      body = `Dear ${borrowerName},\n\nThank you for applying for a loan with us. After careful review, we have made a decision regarding your application:\n\n${copilotResponse}\n\nIf you have any questions, please don't hesitate to contact us.\n\nBest regards,\nLending Team`;
      break;

    case 'approval':
      subject = 'Loan Application Approved';
      body = `Dear ${borrowerName},\n\nWe are pleased to inform you that your loan application has been approved!\n\n${copilotResponse}\n\nPlease contact us to schedule your closing.\n\nBest regards,\nLending Team`;
      break;

    case 'conditional':
      subject = 'Loan Application - Conditional Approval';
      body = `Dear ${borrowerName},\n\nYour loan application has been conditionally approved. To proceed, please provide the following:\n\n${copilotResponse}\n\nPlease submit these items within 5 business days.\n\nBest regards,\nLending Team`;
      break;

    case 'followup':
      subject = 'Follow-up on Your Loan Application';
      body = `Dear ${borrowerName},\n\n${copilotResponse}\n\nPlease let us know if you have any questions.\n\nBest regards,\nLending Team`;
      break;
  }

  return {
    subject,
    body,
    to: borrowerEmail || '',
  };
}

/**
 * Generate approval letter from copilot response
 */
export function generateApprovalLetter(
  copilotResponse: string,
  dealContext: DealContext
): string {
  const today = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return `LOAN APPROVAL LETTER

Date: ${today}

To: ${dealContext.borrowerName}
Re: Loan Application - Loan Number ${dealContext.loanNumber}

Dear ${dealContext.borrowerName},

We are pleased to inform you that your loan application has been approved.

LOAN DETAILS:
- Loan Amount: $${dealContext.loanAmount.toLocaleString()}
- Interest Rate: ${dealContext.loanRate}%
- Loan Term: ${dealContext.loanTerm} months
- Property Address: ${dealContext.propertyAddress || 'N/A'}

APPROVAL CONDITIONS:
${copilotResponse}

This approval is contingent upon:
1. Satisfactory completion of all conditions listed above
2. No material adverse change in your financial condition
3. Clear title to the property
4. Satisfactory appraisal of the property

Please contact us to schedule your closing appointment.

Best regards,

Lending Team
Lend Automate`;
}
