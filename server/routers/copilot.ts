/**
 * Copilot Router
 * tRPC procedures for AI-powered deal analysis
 */

import { z } from 'zod';
import { protectedProcedure, router } from '../_core/trpc';
import { sendCopilotMessage, generateSuggestedPrompts, type DealContext, type CopilotMessage } from '../services/copilotService';
import { sendLoanCopilotMessage, generateCollectionsPrompts, type LoanContext } from '../services/loanCopilotService';
import { getDb } from '../db';
import { deals, loans } from '../../drizzle/schema';
import { eq } from 'drizzle-orm';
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
   * Send message to copilot with loan context (for collections)
   */
  sendLoanMessage: protectedProcedure
    .input(
      z.object({
        loanId: z.number().int(),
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

        const loanData = await db
          .select()
          .from(loans)
          .where(eq(loans.id, input.loanId))
          .limit(1);

        if (!loanData || loanData.length === 0) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Loan not found' });
        }

        const loan = loanData[0];

        const loanContext: LoanContext = {
          loanId: loan.id,
          loanNumber: loan.loanNumber || `LN-${loan.id}`,
          borrowerName: loan.borrowerName || 'Borrower',
          borrowerEmail: loan.borrowerEmail,
          currentDpd: loan.currentDpd || 0,
          totalOwed: loan.totalOwed || 0,
          totalCollected: loan.totalCollected || 0,
          currentStage: loan.currentStage || 'soft_reminder',
          status: loan.status || 'open',
        };

        const response = await sendLoanCopilotMessage(
          loanContext,
          input.message,
          input.previousMessages
        );

        return {
          success: true,
          response,
          loanContext,
        };
      } catch (error) {
        console.error('Error sending loan copilot message:', error);
        if (error instanceof TRPCError) throw error;
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to process loan copilot message',
        });
      }
    }),

  /**
   * Get suggested prompts for a loan (collections)
   */
  getLoanSuggestedPrompts: protectedProcedure
    .input(z.object({ loanId: z.number().int() }))
    .query(async ({ ctx, input }) => {
      try {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });

        const loanData = await db
          .select()
          .from(loans)
          .where(eq(loans.id, input.loanId))
          .limit(1);

        if (!loanData || loanData.length === 0) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Loan not found' });
        }

        const loan = loanData[0];

        const loanContext: LoanContext = {
          loanId: loan.id,
          loanNumber: loan.loanNumber || `LN-${loan.id}`,
          borrowerName: loan.borrowerName || 'Borrower',
          borrowerEmail: loan.borrowerEmail,
          currentDpd: loan.currentDpd || 0,
          totalOwed: loan.totalOwed || 0,
          totalCollected: loan.totalCollected || 0,
          currentStage: loan.currentStage || 'soft_reminder',
          status: loan.status || 'open',
        };

        const prompts = generateCollectionsPrompts(loanContext);

        return {
          success: true,
          prompts,
        };
      } catch (error) {
        console.error('Error getting loan suggested prompts:', error);
        if (error instanceof TRPCError) throw error;
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get loan suggested prompts',
        });
      }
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
