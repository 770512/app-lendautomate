/**
 * Copilot Router
 * tRPC procedures for AI-powered deal analysis and loan collections
 */
import { z } from 'zod';
import { protectedProcedure, router } from '../_core/trpc';
import { sendCopilotMessage, generateSuggestedPrompts, type DealContext, type CopilotMessage } from '../services/copilotService';
import { invokeLLM } from '../_core/llm';
import { getDb } from '../db';
import { deals, loans, copilotConversations } from '../../drizzle/schema';
import { and, eq } from 'drizzle-orm';
import { TRPCError } from '@trpc/server';

export const copilotRouter = router({
  /**
   * Send message to copilot with deal context
   */
  sendMessage: protectedProcedure
    .input(
      z.object({
        dealId: z.number().int(),
        message: z.string().min(1, 'Message cannot be empty'),
        previousMessages: z.array(
          z.object({
            role: z.enum(['system', 'user', 'assistant']),
            content: z.string(),
          })
        ).optional().default([]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      try {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });

        // Get deal data
        const dealData = await db
          .select()
          .from(deals)
          .where(eq(deals.id, input.dealId))
          .limit(1);

        if (!dealData || dealData.length === 0) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Deal not found' });
        }

        const deal = dealData[0];

        // Verify tenant access
        if (deal.tenantId !== ctx.user.tenantId && ctx.user.tenantId !== ctx.user.id) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'Access denied' });
        }

        // Build deal context
        const dealContext: DealContext = {
          dealId: deal.id,
          loanNumber: deal.loanNumber || `LN-${deal.id}`,
          borrowerName: deal.borrowerName || 'Borrower',
          borrowerEmail: deal.borrowerEmail,
          loanAmount: deal.loanAmount || 0,
          loanRate: deal.loanRate || 0,
          loanTerm: deal.loanTerm || 0,
          propertyAddress: deal.propertyAddress,
          propertyValue: deal.propertyValue,
          dealStage: deal.stage || 'application',
          dealStatus: deal.status || 'active',
          creditScore: deal.creditScore,
          riskScore: deal.riskScore,
          underwritingNotes: deal.underwritingNotes,
        };

        // Send message to copilot
        const response = await sendCopilotMessage(
          input.message,
          dealContext,
          input.previousMessages as CopilotMessage[]
        );

        if (!response.success) {
          throw new TRPCError({
            code: 'INTERNAL_SERVER_ERROR',
            message: response.message,
          });
        }

        return {
          success: true,
          message: response.message,
          conversationId: response.conversationId,
          timestamp: response.timestamp,
          usage: response.usage,
        };
      } catch (error) {
        console.error('Copilot error:', error);
        if (error instanceof TRPCError) throw error;
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to process copilot message',
        });
      }
    }),

  /**
   * Get suggested prompts for a deal
   */
  getSuggestedPrompts: protectedProcedure
    .input(z.object({ dealId: z.number().int() }))
    .query(async ({ ctx, input }) => {
      try {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });

        // Get deal data
        const dealData = await db
          .select()
          .from(deals)
          .where(eq(deals.id, input.dealId))
          .limit(1);

        if (!dealData || dealData.length === 0) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Deal not found' });
        }

        const deal = dealData[0];

        // Verify tenant access
        if (deal.tenantId !== ctx.user.tenantId && ctx.user.tenantId !== ctx.user.id) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'Access denied' });
        }

        // Build deal context
        const dealContext: DealContext = {
          dealId: deal.id,
          loanNumber: deal.loanNumber || `LN-${deal.id}`,
          borrowerName: deal.borrowerName || 'Borrower',
          borrowerEmail: deal.borrowerEmail,
          loanAmount: deal.loanAmount || 0,
          loanRate: deal.loanRate || 0,
          loanTerm: deal.loanTerm || 0,
          propertyAddress: deal.propertyAddress,
          propertyValue: deal.propertyValue,
          dealStage: deal.stage || 'application',
          dealStatus: deal.status || 'active',
          creditScore: deal.creditScore,
          riskScore: deal.riskScore,
        };

        const prompts = generateSuggestedPrompts(dealContext);

        return {
          success: true,
          prompts,
        };
      } catch (error) {
        console.error('Error getting suggested prompts:', error);
        if (error instanceof TRPCError) throw error;
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get suggested prompts',
        });
      }
    }),

  /**
   * Send message to loan copilot with collections context
   */
  sendLoanMessage: protectedProcedure
    .input(
      z.object({
        loanId: z.number().int(),
        message: z.string().min(1),
        previousMessages: z.array(
          z.object({
            role: z.enum(['system', 'user', 'assistant']),
            content: z.string(),
          })
        ).optional().default([]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      try {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });

        const loanRows = await db.select().from(loans).where(eq(loans.id, input.loanId)).limit(1);
        if (!loanRows.length) throw new TRPCError({ code: 'NOT_FOUND', message: 'Loan not found' });
        const loan = loanRows[0];

        if (loan.tenantId !== ctx.user.tenantId) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'Access denied' });
        }

        const borrowerName = `${loan.borrowerFirstName ?? ''} ${loan.borrowerLastName ?? ''}`.trim() || 'Borrower';
        const systemPrompt = `You are an expert collections AI assistant for a private lending platform.
You specialise in loan collections, delinquency management, and borrower outreach.

Current Loan Context:
- Loan Number: ${loan.loanNumber}
- Borrower: ${borrowerName}
- Email: ${loan.borrowerEmail ?? 'N/A'}
- Original Principal: $${parseFloat(loan.originalPrincipal ?? '0').toLocaleString()}
- Current Principal: $${parseFloat(loan.currentPrincipal ?? '0').toLocaleString()}
- Interest Rate: ${parseFloat(loan.interestRate ?? '0')}%
- Status: ${loan.status}
- Days Delinquent: ${loan.daysDelinquent ?? 0}
- Next Payment Date: ${loan.nextPaymentDate ? new Date(loan.nextPaymentDate).toLocaleDateString() : 'N/A'}
- Next Payment Amount: $${parseFloat(loan.nextPaymentAmount ?? '0').toLocaleString()}
- Accrued Interest: $${parseFloat(loan.accruedInterest ?? '0').toLocaleString()}

Provide clear, actionable collections guidance. Consider compliance with FDCPA and state regulations.
Help draft professional borrower communications when requested.`;

        const messages = [
          { role: 'system' as const, content: systemPrompt },
          ...input.previousMessages.filter(m => m.role !== 'system'),
          { role: 'user' as const, content: input.message },
        ];

        const llmResponse = await invokeLLM({ messages });
        const rawContent = llmResponse.choices[0]?.message?.content;
        const response = typeof rawContent === 'string' ? rawContent : 'Unable to generate response';

        return { success: true, response, loanNumber: loan.loanNumber };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Failed to process loan copilot message' });
      }
    }),

  /**
   * Get suggested prompts for a loan (collections-aware)
   */
  getLoanSuggestedPrompts: protectedProcedure
    .input(z.object({ loanId: z.number().int() }))
    .query(async ({ ctx, input }) => {
      try {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });

        const loanRows = await db.select().from(loans).where(eq(loans.id, input.loanId)).limit(1);
        if (!loanRows.length) throw new TRPCError({ code: 'NOT_FOUND', message: 'Loan not found' });
        const loan = loanRows[0];

        if (loan.tenantId !== ctx.user.tenantId) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'Access denied' });
        }

        const prompts: string[] = [
          'What is the best collection strategy for this loan?',
          'Draft a professional payment reminder email.',
          'What payment plan options can I offer this borrower?',
        ];

        const dpd = loan.daysDelinquent ?? 0;
        if (dpd > 0 && dpd <= 30) {
          prompts.push('Draft a first-notice delinquency letter.');
          prompts.push('What early intervention steps should I take?');
        } else if (dpd > 30 && dpd <= 90) {
          prompts.push('Draft a formal demand letter for this borrower.');
          prompts.push('Should I escalate this to a workout agreement?');
          prompts.push('What are the loss mitigation options?');
        } else if (dpd > 90) {
          prompts.push('What are the foreclosure timeline and options?');
          prompts.push('Draft a notice of default letter.');
          prompts.push('What is the recovery strategy for a severely delinquent loan?');
        }

        if (loan.status === 'default') {
          prompts.push('Draft a settlement offer letter.');
          prompts.push('What are the charge-off implications?');
        }

        prompts.push('Summarise the current loan status and recommended next steps.');

        return { success: true, prompts };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Failed to get loan suggested prompts' });
      }
    }),

  /**
   * Save (upsert) a loan copilot conversation for the current user.
   * Creates a new record on first save; updates messages and turnCount on subsequent saves.
   */
  saveLoanConversation: protectedProcedure
    .input(
      z.object({
        loanId: z.number().int().positive(),
        messages: z.array(
          z.object({
            role: z.enum(['system', 'user', 'assistant']),
            content: z.string(),
          })
        ),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!ctx.user.tenantId) throw new TRPCError({ code: 'FORBIDDEN' });

      const turnCount = input.messages.filter(m => m.role === 'user').length;

      // Check if a conversation already exists for this user + loan
      const existing = await db
        .select({ id: copilotConversations.id })
        .from(copilotConversations)
        .where(
          and(
            eq(copilotConversations.userId, ctx.user.id),
            eq(copilotConversations.tenantId, ctx.user.tenantId),
            eq(copilotConversations.contextType, 'loan'),
            eq(copilotConversations.contextId, input.loanId)
          )
        )
        .limit(1);

      if (existing.length > 0) {
        await db
          .update(copilotConversations)
          .set({ messages: input.messages, turnCount })
          .where(eq(copilotConversations.id, existing[0].id));
        return { success: true, id: existing[0].id, action: 'updated' as const };
      } else {
        const [result] = await db.insert(copilotConversations).values({
          tenantId: ctx.user.tenantId,
          userId: ctx.user.id,
          contextType: 'loan',
          contextId: input.loanId,
          messages: input.messages,
          turnCount,
        });
        return { success: true, id: (result as any).insertId as number, action: 'created' as const };
      }
    }),

  /**
   * Load the saved copilot conversation for the current user and loan.
   * Returns null if no conversation exists yet.
   */
  getLoanConversation: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!ctx.user.tenantId) throw new TRPCError({ code: 'FORBIDDEN' });

      const rows = await db
        .select()
        .from(copilotConversations)
        .where(
          and(
            eq(copilotConversations.userId, ctx.user.id),
            eq(copilotConversations.tenantId, ctx.user.tenantId),
            eq(copilotConversations.contextType, 'loan'),
            eq(copilotConversations.contextId, input.loanId)
          )
        )
        .limit(1);

      if (!rows.length) return { conversation: null };

      const row = rows[0];
      return {
        conversation: {
          id: row.id,
          messages: row.messages as Array<{ role: string; content: string }>,
          turnCount: row.turnCount,
          updatedAt: row.updatedAt,
        },
      };
    }),

  /**
   * Get copilot status and health
   */
  getStatus: protectedProcedure.query(async ({ ctx }) => {
    return {
      success: true,
      status: 'operational',
      features: [
        'deal_analysis',
        'risk_assessment',
        'email_generation',
        'approval_letters',
        'condition_recommendations',
      ],
      timestamp: new Date(),
    };
  }),
});
