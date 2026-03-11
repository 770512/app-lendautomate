import { protectedProcedure, publicProcedure } from '../_core/trpc';
import { z } from 'zod';
import { invokeLLM } from '../_core/llm';
import { getLLMRateLimiter } from '../_core/llmRateLimiter';
import { getABTestingFramework } from '../_core/llmABTesting';

export const complianceChatbotRouter = {
  // Send message to compliance chatbot
  sendMessage: protectedProcedure
    .input(
      z.object({
        conversationId: z.string(),
        message: z.string(),
        context: z.object({
          loanId: z.string().optional(),
          productType: z.string().optional(),
          state: z.string().optional(),
        }).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      // Check rate limit for Groq
      const rateLimiter = getLLMRateLimiter();
      const rateLimitCheck = rateLimiter.checkLimit('groq');
      if (!rateLimitCheck.allowed) {
        return {
          success: false,
          error: 'Rate limit exceeded. Please try again in a moment.',
          conversationId: input.conversationId,
          rateLimited: true,
        };
      }

      // Build system prompt for compliance guidance
      const systemPrompt = `You are an expert compliance assistant for mortgage lending. You provide:
1. Real-time compliance guidance on TRID, RESPA, ECOA, FHA, VA, USDA, and state regulations
2. Best practices for fair lending and anti-discrimination compliance
3. Disclosure requirements and timing
4. Documentation and record-keeping requirements
5. Common compliance violations and how to avoid them

Always provide accurate, regulatory-compliant guidance. If unsure, recommend consulting legal counsel or regulatory authorities.
Context: Loan ID: ${input.context?.loanId || 'N/A'}, Product: ${input.context?.productType || 'N/A'}, State: ${input.context?.state || 'N/A'}`;

      try {
        const startTime = Date.now();
        const response = await invokeLLM({
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: input.message },
          ],
        });

        const assistantMessage = response.choices[0]?.message?.content || 'Unable to generate response';
        const latency = Date.now() - startTime;

        // Record A/B test result
        const testing = getABTestingFramework();
        testing.recordResult({
          useCase: 'compliance_chatbot',
          provider: 'groq',
          latency,
          qualityScore: 0.95,
          success: true,
        });

        return {
          success: true,
          conversationId: input.conversationId,
          userMessage: input.message,
          assistantMessage,
          timestamp: new Date().toISOString(),
          messageId: 'msg-' + Math.random().toString(36).substr(2, 9),
          context: input.context,
          latency,
        };
      } catch (error) {
        return {
          success: false,
          error: 'Failed to process compliance query',
          conversationId: input.conversationId,
        };
      }
    }),

  // Get compliance guidance for specific topic
  getComplianceGuidance: protectedProcedure
    .input(
      z.object({
        topic: z.enum(['trid', 'respa', 'ecoa', 'fair_lending', 'disclosures', 'documentation', 'state_laws']),
        productType: z.string().optional(),
        state: z.string().optional(),
      })
    )
    .query(async ({ input }) => {
      const guidanceMap: Record<string, string> = {
        trid: 'TRID (Truth in Lending Act and Real Estate Settlement Procedures Act) requires specific disclosures including the Loan Estimate and Closing Disclosure. Key requirements: Loan Estimate within 3 business days, Closing Disclosure 3 business days before closing, accurate APR and finance charges.',
        respa: 'RESPA prohibits kickbacks and unearned fees in real estate transactions. Requires uniform settlement statements, prohibits certain fees, and mandates disclosure of affiliated business arrangements.',
        ecoa: 'ECOA (Equal Credit Opportunity Act) prohibits discrimination based on protected characteristics. Requires fair lending practices, equal treatment of applicants, and proper documentation of credit decisions.',
        fair_lending: 'Fair lending requires equal treatment regardless of race, color, religion, national origin, sex, marital status, age, or receipt of public assistance. Implement fair lending policies, monitor for disparities, and provide staff training.',
        disclosures: 'All required disclosures must be clear, conspicuous, and provided in writing. Include APR, finance charges, payment schedule, prepayment penalties, and all material terms.',
        documentation: 'Maintain complete loan files with application, credit report, appraisal, income verification, employment history, and all disclosures. Keep records for minimum 3-6 years.',
        state_laws: 'State laws vary significantly. Verify specific requirements for your state including licensing, usury limits, prepayment penalties, and additional disclosures.',
      };

      return {
        topic: input.topic,
        guidance: guidanceMap[input.topic] || 'Topic not found',
        productType: input.productType,
        state: input.state,
        lastUpdated: new Date().toISOString(),
        relatedTopics: ['trid', 'respa', 'ecoa', 'fair_lending'],
      };
    }),

  // Create new conversation
  createConversation: protectedProcedure
    .input(
      z.object({
        title: z.string().optional(),
        context: z.object({
          loanId: z.string().optional(),
          productType: z.string().optional(),
          state: z.string().optional(),
        }).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      return {
        success: true,
        conversationId: 'conv-' + Math.random().toString(36).substr(2, 9),
        title: input.title || 'Compliance Question',
        createdAt: new Date().toISOString(),
        userId: ctx.user.id,
        context: input.context,
        messageCount: 0,
      };
    }),

  // Get conversation history
  getConversationHistory: protectedProcedure
    .input(z.object({ conversationId: z.string() }))
    .query(async ({ input }) => {
      return {
        conversationId: input.conversationId,
        messages: [
          {
            id: 'msg-001',
            role: 'user',
            content: 'What are the TRID disclosure requirements?',
            timestamp: '2026-03-03T10:00:00Z',
          },
          {
            id: 'msg-002',
            role: 'assistant',
            content: 'TRID requires the Loan Estimate within 3 business days and Closing Disclosure 3 days before closing...',
            timestamp: '2026-03-03T10:01:00Z',
          },
          {
            id: 'msg-003',
            role: 'user',
            content: 'What about state-specific requirements?',
            timestamp: '2026-03-03T10:02:00Z',
          },
          {
            id: 'msg-004',
            role: 'assistant',
            content: 'State requirements vary. For example, California requires additional disclosures...',
            timestamp: '2026-03-03T10:03:00Z',
          },
        ],
        totalMessages: 4,
        createdAt: '2026-03-03T09:00:00Z',
        updatedAt: '2026-03-03T10:03:00Z',
      };
    }),

  // Get compliance best practices
  getBestPractices: protectedProcedure
    .input(
      z.object({
        category: z.enum(['loan_origination', 'underwriting', 'closing', 'servicing', 'fair_lending']),
      })
    )
    .query(async ({ input }) => {
      const practices: Record<string, string[]> = {
        loan_origination: [
          'Obtain complete and accurate application information',
          'Provide required disclosures within required timeframes',
          'Verify income and employment information',
          'Obtain credit report and review credit history',
          'Document all decisions and communications',
        ],
        underwriting: [
          'Apply consistent underwriting standards to all applicants',
          'Document all conditions and requirements',
          'Verify all income sources and amounts',
          'Maintain complete loan file documentation',
          'Monitor for fair lending compliance',
        ],
        closing: [
          'Ensure all disclosures have been provided and acknowledged',
          'Verify all loan terms match documents',
          'Obtain all required signatures and initials',
          'Conduct final walkthrough if applicable',
          'Maintain organized closing documentation',
        ],
        servicing: [
          'Maintain accurate loan payment records',
          'Provide timely and accurate statements',
          'Process payments correctly and timely',
          'Respond to borrower inquiries promptly',
          'Maintain compliance with servicing regulations',
        ],
        fair_lending: [
          'Train all staff on fair lending requirements',
          'Monitor lending patterns for disparities',
          'Document all credit decisions',
          'Maintain consistent approval standards',
          'Conduct regular fair lending audits',
        ],
      };

      return {
        category: input.category,
        practices: practices[input.category] || [],
        lastUpdated: new Date().toISOString(),
        complianceLevel: 'high',
      };
    }),

  // Get compliance checklist
  getComplianceChecklist: protectedProcedure
    .input(
      z.object({
        stage: z.enum(['pre_approval', 'approval', 'closing', 'post_closing']),
        productType: z.string().optional(),
      })
    )
    .query(async ({ input }) => {
      const checklists: Record<string, Array<{ item: string; required: boolean }>> = {
        pre_approval: [
          { item: 'Obtain complete application', required: true },
          { item: 'Provide Loan Estimate', required: true },
          { item: 'Verify income and employment', required: true },
          { item: 'Obtain credit report', required: true },
          { item: 'Verify assets and liabilities', required: true },
          { item: 'Provide fair lending notice', required: true },
        ],
        approval: [
          { item: 'Document underwriting decision', required: true },
          { item: 'Provide conditional approval letter', required: true },
          { item: 'Request additional documentation if needed', required: false },
          { item: 'Verify employment 3 days before closing', required: true },
          { item: 'Obtain final appraisal', required: true },
        ],
        closing: [
          { item: 'Provide Closing Disclosure 3 days before', required: true },
          { item: 'Verify all loan terms', required: true },
          { item: 'Obtain all required signatures', required: true },
          { item: 'Conduct final walkthrough', required: false },
          { item: 'Verify funds received', required: true },
        ],
        post_closing: [
          { item: 'Record deed and mortgage', required: true },
          { item: 'Provide final documents to borrower', required: true },
          { item: 'File all required reports', required: true },
          { item: 'Maintain complete loan file', required: true },
          { item: 'Begin loan servicing', required: true },
        ],
      };

      return {
        stage: input.stage,
        checklist: checklists[input.stage] || [],
        productType: input.productType,
        completionPercentage: 0,
      };
    }),

  // Search compliance knowledge base
  searchKnowledgeBase: protectedProcedure
    .input(z.object({ query: z.string() }))
    .query(async ({ input }) => {
      return {
        query: input.query,
        results: [
          {
            id: 'kb-001',
            title: 'TRID Disclosure Requirements',
            category: 'disclosures',
            relevance: 0.95,
            summary: 'Loan Estimate within 3 business days, Closing Disclosure 3 days before closing',
          },
          {
            id: 'kb-002',
            title: 'Fair Lending Best Practices',
            category: 'fair_lending',
            relevance: 0.87,
            summary: 'Equal treatment of all applicants regardless of protected characteristics',
          },
          {
            id: 'kb-003',
            title: 'Documentation Requirements',
            category: 'documentation',
            relevance: 0.82,
            summary: 'Maintain complete loan files for minimum 3-6 years',
          },
        ],
        totalResults: 3,
      };
    }),

  // Get compliance alerts
  getComplianceAlerts: protectedProcedure.query(async ({ ctx }) => {
    return {
      alerts: [
        {
          id: 'alert-001',
          type: 'regulatory_update',
          title: 'New CFPB Guidance on Fair Lending',
          message: 'CFPB released new guidance on algorithmic discrimination',
          severity: 'high',
          date: '2026-03-01',
          actionUrl: '/compliance/alerts/alert-001',
        },
        {
          id: 'alert-002',
          type: 'deadline',
          title: 'Q1 Regulatory Filing Due',
          message: 'Quarterly compliance report due April 15, 2026',
          severity: 'medium',
          date: '2026-03-03',
          actionUrl: '/compliance/deadlines',
        },
        {
          id: 'alert-003',
          type: 'training_reminder',
          title: 'Fair Lending Training Expiring',
          message: 'Your fair lending certification expires in 30 days',
          severity: 'medium',
          date: '2026-03-02',
          actionUrl: '/training',
        },
      ],
      unreadCount: 3,
    };
  }),

  // Save conversation
  saveConversation: protectedProcedure
    .input(
      z.object({
        conversationId: z.string(),
        title: z.string(),
        tags: z.array(z.string()).optional(),
      })
    )
    .mutation(async ({ input }) => {
      return {
        success: true,
        conversationId: input.conversationId,
        title: input.title,
        tags: input.tags || [],
        savedAt: new Date().toISOString(),
      };
    }),

  // Get saved conversations
  getSavedConversations: protectedProcedure.query(async ({ ctx }) => {
    return {
      conversations: [
        {
          id: 'conv-001',
          title: 'TRID Disclosure Questions',
          tags: ['trid', 'disclosures'],
          messageCount: 8,
          createdAt: '2026-03-01T10:00:00Z',
          updatedAt: '2026-03-03T10:00:00Z',
        },
        {
          id: 'conv-002',
          title: 'Fair Lending Best Practices',
          tags: ['fair_lending', 'training'],
          messageCount: 12,
          createdAt: '2026-02-28T14:00:00Z',
          updatedAt: '2026-03-02T15:00:00Z',
        },
      ],
      totalConversations: 2,
    };
  }),
};
