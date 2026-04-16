/**
 * Copilot Router
 * tRPC procedures for AI-powered deal analysis and loan collections
 */
import { z } from 'zod';
import { publicProcedure, protectedProcedure, router } from '../_core/trpc';
import { jwtVerify } from 'jose';
import { ENV } from '../_core/env';
import { sendCopilotMessage, generateSuggestedPrompts, type DealContext, type CopilotMessage } from '../services/copilotService';
import { invokeLLM } from '../_core/llm';
import { getDb, requireDb } from '../db';
import { deals, loans, dealConditions, copilotConversations, copilotExportLogs, users, copilotSearchQueryLog, copilotClickEvent, platformConfig, tenantSettings, dealMemos, loanRiskHistory, leads, lenderNotifications } from '../../drizzle/schema';
import { getTenantSettings } from '../db';
import { and, desc, eq, gte, lte, like, or, sql, inArray, count } from 'drizzle-orm';
import { TRPCError } from '@trpc/server';
import { requireModule } from '../_core/moduleGuard';
import PDFDocument from 'pdfkit';
import { storagePut } from '../storage';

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
      await requireModule(ctx, 'copilotAccess');
      try {
        const db = await requireDb();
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
        if (deal.tenantId !== ctx.user.tenantId! && ctx.user.tenantId! !== ctx.user.id) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'Access denied' });
        }

        // Build deal context
        const dealContext = {
          dealId: deal.id,
          loanNumber: deal.loanNumber || `LN-${deal.id}`,
          borrowerName: `${deal.borrowerFirstName ?? ''} ${deal.borrowerLastName ?? ''}`.trim() || 'Borrower',
          borrowerEmail: deal.borrowerEmail,
          loanAmount: deal.loanAmount || 0,
          loanRate: deal.interestRate || 0,
          loanTerm: deal.termMonths || 0,
          propertyAddress: deal.propertyAddress,
          propertyValue: deal.propertyValue,
          dealStage: deal.stage || 'application',
          dealStatus: deal.status || 'active',
          creditScore: deal.creditScore,
          riskScore: deal.aiRiskScore,
          underwritingNotes: deal.uwNotes,
        } as DealContext;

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
        const db = await requireDb();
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
        if (deal.tenantId !== ctx.user.tenantId! && ctx.user.tenantId! !== ctx.user.id) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'Access denied' });
        }

        // Build deal context
        const dealContext = {
          dealId: deal.id,
          loanNumber: deal.loanNumber || `LN-${deal.id}`,
          borrowerName: `${deal.borrowerFirstName ?? ''} ${deal.borrowerLastName ?? ''}`.trim() || 'Borrower',
          borrowerEmail: deal.borrowerEmail,
          loanAmount: deal.loanAmount || 0,
          loanRate: deal.interestRate || 0,
          loanTerm: deal.termMonths || 0,
          propertyAddress: deal.propertyAddress,
          propertyValue: deal.propertyValue,
          dealStage: deal.stage || 'application',
          dealStatus: deal.status || 'active',
          creditScore: deal.creditScore,
          riskScore: deal.aiRiskScore,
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
        const db = await requireDb();
        if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });

        const loanRows = await db.select().from(loans).where(eq(loans.id, input.loanId)).limit(1);
        if (!loanRows.length) throw new TRPCError({ code: 'NOT_FOUND', message: 'Loan not found' });
        const loan = loanRows[0];

        if (loan.tenantId !== ctx.user.tenantId!) {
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
        const db = await requireDb();
        if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });

        const loanRows = await db.select().from(loans).where(eq(loans.id, input.loanId)).limit(1);
        if (!loanRows.length) throw new TRPCError({ code: 'NOT_FOUND', message: 'Loan not found' });
        const loan = loanRows[0];

        if (loan.tenantId !== ctx.user.tenantId!) {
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
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!ctx.user.tenantId!) throw new TRPCError({ code: 'FORBIDDEN' });

      const turnCount = input.messages.filter(m => m.role === 'user').length;

      // Check if a conversation already exists for this user + loan
      const existing = await db
        .select({ id: copilotConversations.id })
        .from(copilotConversations)
        .where(
          and(
            eq(copilotConversations.userId, Number(ctx.user.id)),
            eq(copilotConversations.tenantId, Number(ctx.user.tenantId!)),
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
          tenantId: ctx.user.tenantId!,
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
    // Returns: { conversation: { id, messages, turnCount, sharedWithTenant, tags, updatedAt, sharedUntil, isPinned }, assignedLoEmail }
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!ctx.user.tenantId!) throw new TRPCError({ code: 'FORBIDDEN' });
      const rows = await db
        .select()
        .from(copilotConversations)
        .where(
          and(
            eq(copilotConversations.userId, Number(ctx.user.id)),
            eq(copilotConversations.tenantId, Number(ctx.user.tenantId!)),
            eq(copilotConversations.contextType, 'loan'),
            eq(copilotConversations.contextId, input.loanId)
          )
        )
        .limit(1);
      if (!rows.length) return { conversation: null, assignedLoEmail: null };
      const row = rows[0];
      // Resolve assignedLoEmail via loan → deal → assignedLO → users.email for the LO email preview hintnt
      let assignedLoEmail: string | null = null;
      try {
        const [ln] = await db.select({ dealId: loans.dealId }).from(loans).where(eq(loans.id, input.loanId)).limit(1);
        if (ln?.dealId) {
          const [dr] = await db.select({ assignedLO: deals.assignedLO }).from(deals).where(eq(deals.id, ln.dealId)).limit(1);
          if (dr?.assignedLO) {
            const [ur] = await db.select({ email: users.email }).from(users).where(eq(users.id, dr.assignedLO)).limit(1);
            if (ur) assignedLoEmail = ur.email;
          }
        }
      } catch { /* non-fatal */ }
      return {
        conversation: {
          id: row.id,
          messages: row.messages as Array<{ role: string; content: string }>,
          turnCount: row.turnCount,
          sharedWithTenant: row.sharedWithTenant,
          tags: (row.tags as string[] | null) ?? [],
          updatedAt: row.updatedAt,
          sharedUntil: row.sharedUntil ?? null,
          isPinned: row.isPinned ?? false,
        },
        assignedLoEmail,
      };
    }),
  /**
   * Toggle sharedWithTenant on a conversation.
   * Only the owner of the conversation can share/unshare it.
   */
  toggleShareConversation: protectedProcedure // verifies userId === ctx.user.id ownership, then toggles sharedWithTenant
    .input(z.object({
      conversationId: z.number().int().positive(),
      /** expiryDays: sets sharedUntil = new Date().setDate(+N days); ignored when unsharing */
      expiryDays: z.number().int().min(1).max(365).optional(),
      /** notifyRecipient: when true, email the assignedLoEmail on share (ignored on unshare) */
      notifyRecipient: z.boolean().optional().default(false),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!ctx.user.tenantId!) throw new TRPCError({ code: 'FORBIDDEN' });

      const rows = await db
        .select()
        .from(copilotConversations)
        .where(
          and(
            eq(copilotConversations.id, input.conversationId),
            eq(copilotConversations.userId, Number(ctx.user.id)),
            eq(copilotConversations.tenantId, Number(ctx.user.tenantId!))
          )
        )
        .limit(1);

      if (!rows.length) throw new TRPCError({ code: 'NOT_FOUND', message: 'Conversation not found' });
      const current = rows[0];
      const newShared = !current.sharedWithTenant;

      // Compute sharedUntil if expiryDays provided and we are sharing ON
      let sharedUntil: Date | null = null;
      if (newShared && input.expiryDays) {
        sharedUntil = new Date();
        sharedUntil.setDate(sharedUntil.getDate() + input.expiryDays);
      }
      await db
        .update(copilotConversations)
        .set({
          sharedWithTenant: newShared,
          sharedByUserId: newShared ? ctx.user.id : null,
          sharedAt: newShared ? new Date() : null,
          sharedUntil: newShared ? sharedUntil : null,
        })
        .where(eq(copilotConversations.id, input.conversationId));

      // When sharing is turned ON, fire an owner notification (non-fatal)
      if (newShared) {
        try {
          const sharerName = ctx.user.name ?? ctx.user.email ?? 'A colleague';
          const contextLabel = current.contextType === 'loan' ? 'Loan' : 'Deal';
          const contextRef = `${contextLabel} #${current.contextId}`;
          // Resolve assignedLO: for deal context query deals.assignedLO; for loan context resolve via loans.dealId
          let assignedLoEmail: string | null = null;
          if (current.contextType === 'deal') {
            const [dr] = await db.select({ assignedLO: deals.assignedLO }).from(deals).where(eq(deals.id, current.contextId)).limit(1);
            if (dr?.assignedLO) { const [lr] = await db.select({ email: users.email }).from(users).where(eq(users.id, dr.assignedLO)).limit(1); if (lr) assignedLoEmail = lr.email; }
          } else {
            const [ln] = await db.select({ dealId: loans.dealId }).from(loans).where(eq(loans.id, current.contextId)).limit(1);
            if (ln?.dealId) { const [dr] = await db.select({ assignedLO: deals.assignedLO }).from(deals).where(eq(deals.id, ln.dealId)).limit(1); if (dr?.assignedLO) { const [lr] = await db.select({ email: users.email }).from(users).where(eq(users.id, dr.assignedLO)).limit(1); if (lr) assignedLoEmail = lr.email; } }
          }
          const { notifyOwner } = await import('../_core/notification');
          await notifyOwner({
            title: `Copilot Conversation Shared — ${contextRef}`,
            content: `${sharerName} shared a Copilot conversation on ${contextRef}.${assignedLoEmail ? ` LO: ${assignedLoEmail}.` : ''} ID: ${current.id}.`,
          });
          // Send email to assigned LO if notifyRecipient is true
          if (input.notifyRecipient && assignedLoEmail) { try { const { sendEmail } = await import('../_core/email'); await sendEmail({ to: assignedLoEmail, subject: `Shared — ${contextRef}`, html: `${sharerName} shared on ${contextRef}.` }); } catch (e) { /* non-fatal */ } }
        } catch (notifyErr) {
          // Non-fatal — sharing succeeded even if notification fails
          console.warn('[toggleShareConversation] Notification failed:', notifyErr);
        }
      }

      return { success: true, sharedWithTenant: newShared };
    }),

  /**
   * Get all conversations shared with the current user's tenant for a given loan.
   * Returns conversations from all team members who have shared their chat.
   */
  getSharedConversations: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!ctx.user.tenantId!) throw new TRPCError({ code: 'FORBIDDEN' });

      const rows = await db
        .select({
          id: copilotConversations.id,
          userId: copilotConversations.userId,
          messages: copilotConversations.messages,
          turnCount: copilotConversations.turnCount,
          sharedAt: copilotConversations.sharedAt,
          updatedAt: copilotConversations.updatedAt,
          sharedByName: users.name,
          isPinned: copilotConversations.isPinned,
        })
        .from(copilotConversations)
        .innerJoin(users, eq(copilotConversations.sharedByUserId, users.id))
        .where(
          and(
            eq(copilotConversations.tenantId, Number(ctx.user.tenantId!)),
            eq(copilotConversations.contextType, 'loan'),
            eq(copilotConversations.contextId, input.loanId),
            eq(copilotConversations.sharedWithTenant, true)
          )
        )
        .orderBy(copilotConversations.sharedAt);

      return {
        conversations: rows.map((r) => ({
          id: r.id,
          userId: r.userId,
          sharedByName: r.sharedByName ?? 'Team Member',
          messages: r.messages as Array<{ role: string; content: string }>,
          turnCount: r.turnCount,
          sharedAt: r.sharedAt,
          updatedAt: r.updatedAt,
          isPinned: r.isPinned ?? false,
        })),
      };
    }),
  /**
   * Export a conversation as a formatted PDF..
   * Returns a base64-encoded PDF string for the client to download.
   */
  exportConversationPdf: protectedProcedure
    .input(
      z.object({
        conversationId: z.number().int().positive(),
        loanNumber: z.string().optional(),
        borrowerName: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!ctx.user.tenantId!) throw new TRPCError({ code: 'FORBIDDEN' });

      // Fetch conversation — allow owner or any tenant member if shared
      const rows = await db
        .select()
        .from(copilotConversations)
        .where(
          and(
            eq(copilotConversations.id, input.conversationId),
            eq(copilotConversations.tenantId, Number(ctx.user.tenantId!))
          )
        )
        .limit(1);

      if (!rows.length) throw new TRPCError({ code: 'NOT_FOUND', message: 'Conversation not found' });
      const conv = rows[0];

      // Only owner or tenant members can export shared conversations
      if (conv.userId !== ctx.user.id && !conv.sharedWithTenant) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Conversation is not shared' });
      }

      const messages = conv.messages as Array<{ role: string; content: string }>;
      const exportedAt = new Date().toLocaleString();
      const loanRef = input.loanNumber ? `Loan #${input.loanNumber}` : `Loan ID ${conv.contextId}`;
      const borrowerRef = input.borrowerName || 'Borrower';

      // Build markdown content for PDF
      const lines: string[] = [
        `# Copilot Conversation Export`,
        ``,
        `**${loanRef}** · ${borrowerRef}`,
        `Exported: ${exportedAt}`,
        `Total turns: ${conv.turnCount}`,
        ``,
        `---`,
        ``,
      ];

      messages
        .filter((m) => m.role !== 'system')
        .forEach((m) => {
          const label = m.role === 'user' ? '**Loan Officer**' : '**AI Copilot**';
          lines.push(`### ${label}`);
          lines.push(m.content);
          lines.push('');
        });

      lines.push('---');
      lines.push(`*Generated by LendAutomate Copilot*`);

      const markdownContent = lines.join('\n');

      // Write markdown to temp file and convert to PDF using manus-md-to-pdf
      const { execSync } = await import('child_process');
      const { writeFileSync, readFileSync, unlinkSync } = await import('fs');
      const { join } = await import('path');
      const { tmpdir } = await import('os');

      const tmpMd = join(tmpdir(), `copilot-${conv.id}-${Date.now()}.md`);
      const tmpPdf = tmpMd.replace('.md', '.pdf');

      try {
        writeFileSync(tmpMd, markdownContent, 'utf8');
        execSync(`manus-md-to-pdf "${tmpMd}" "${tmpPdf}"`, { timeout: 30000 });
        const pdfBuffer = readFileSync(tmpPdf);
        const base64Pdf = pdfBuffer.toString('base64');
        const filename = `copilot-${loanRef.replace(/[^a-z0-9]/gi, '-').toLowerCase()}-${Date.now()}.pdf`;

        // Record the export in the audit log
        try {
          await db.insert(copilotExportLogs).values({
            tenantId: ctx.user.tenantId!,
            userId: ctx.user.id,
            conversationId: conv.id,
            contextId: conv.contextId,
            contextType: conv.contextType,
            filename,
            turnCount: conv.turnCount,
          });
        } catch (logErr) {
          // Non-fatal: log failure should not block the PDF download
          console.error('[CopilotExport] Failed to write audit log:', logErr);
        }

        return { success: true, base64Pdf, filename };
      } finally {
        try { unlinkSync(tmpMd); } catch {}
        try { unlinkSync(tmpPdf); } catch {}
      }
    }),

  /**
   * Return paginated PDF export audit log for the current tenant.
   * Super admins see all exports; regular users see only their own.
   */
  getExportAuditLog: protectedProcedure
    .input(z.object({
      page: z.number().int().min(1).optional().default(1),
      limit: z.number().int().min(1).max(100).optional().default(25),
      userId: z.number().int().optional(),
      userSearch: z.string().optional(),
      startDate: z.string().optional(), // ISO date YYYY-MM-DD
      endDate: z.string().optional(),   // ISO date YYYY-MM-DD
    }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!ctx.user.tenantId!) throw new TRPCError({ code: 'FORBIDDEN' });

      const isAdmin = ctx.user.role === 'admin';
      const offset = (input.page - 1) * input.limit;

      const conditions: any[] = [
        eq(copilotExportLogs.tenantId, Number(ctx.user.tenantId!)),
        ...(!isAdmin ? [eq(copilotExportLogs.userId, Number(ctx.user.id))] : []),
        ...(input.userId ? [eq(copilotExportLogs.userId, input.userId)] : []),
        ...(input.startDate ? [gte(copilotExportLogs.exportedAt, new Date(input.startDate).getTime())] : []),
        ...(input.endDate ? [lte(copilotExportLogs.exportedAt, new Date(input.endDate + 'T23:59:59').getTime())] : []),
      ];

      // If userSearch is provided, filter by joining users table
      const userSearchTerm = input.userSearch?.trim();
      const userCondition = userSearchTerm
        ? or(like(users.name, `%${userSearchTerm}%`), like(users.email, `%${userSearchTerm}%`))
        : undefined;

      const rows = await db
        .select({
          id: copilotExportLogs.id,
          userId: copilotExportLogs.userId,
          userName: users.name,
          userEmail: users.email,
          conversationId: copilotExportLogs.conversationId,
          contextId: copilotExportLogs.contextId,
          contextType: copilotExportLogs.contextType,
          filename: copilotExportLogs.filename,
          turnCount: copilotExportLogs.turnCount,
          exportedAt: copilotExportLogs.exportedAt,
        })
        .from(copilotExportLogs)
        .innerJoin(users, eq(users.id, copilotExportLogs.userId))
        .where(userCondition ? and(...conditions, userCondition) : and(...conditions))
        .orderBy(desc(copilotExportLogs.exportedAt))
        .limit(input.limit)
        .offset(offset);

      const [{ total }] = await db
        .select({ total: sql<number>`count(*)` })
        .from(copilotExportLogs)
        .innerJoin(users, eq(users.id, copilotExportLogs.userId))
        .where(userCondition ? and(...conditions, userCondition) : and(...conditions));

      return { logs: rows, total, page: input.page, limit: input.limit };
    }),

  /**
   * Full-text search across all copilot conversations for the current tenant.
   * Searches the messages JSON column for the given query string.
   */
  searchConversations: protectedProcedure
    .input(
      z.object({
        query: z.string().min(2).max(200),
        contextType: z.enum(['loan', 'deal']).optional().default('loan'),
        limit: z.number().int().min(1).max(50).optional().default(20),
        tags: z.array(z.string().max(30)).max(3).optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!ctx.user.tenantId!) throw new TRPCError({ code: 'FORBIDDEN' });

      // MySQL JSON_SEARCH for full-text match inside the messages array
      // We use a raw SQL fragment for the JSON search
      const { sql } = await import('drizzle-orm');

      // Build tag filter conditions (all requested tags must appear in the JSON tags array)
      const tagConditions = (input.tags && input.tags.length > 0)
        ? input.tags.map((tag) =>
            sql`JSON_SEARCH(${copilotConversations.tags}, 'one', ${tag}) IS NOT NULL`
          )
        : [];

      const rows = await db
        .select({
          id: copilotConversations.id,
          userId: copilotConversations.userId,
          contextType: copilotConversations.contextType,
          contextId: copilotConversations.contextId,
          messages: copilotConversations.messages,
          turnCount: copilotConversations.turnCount,
          sharedWithTenant: copilotConversations.sharedWithTenant,
          tags: copilotConversations.tags,
          title: copilotConversations.title,
          updatedAt: copilotConversations.updatedAt,
          ownerName: users.name,
          isPinned: copilotConversations.isPinned,
        })
        .from(copilotConversations)
        .innerJoin(users, eq(copilotConversations.userId, users.id))
        .where(
          and(
            eq(copilotConversations.tenantId, Number(ctx.user.tenantId!)),
            eq(copilotConversations.contextType, input.contextType),
            // Only own conversations OR shared ones
            sql`(${copilotConversations.userId} = ${ctx.user.id} OR ${copilotConversations.sharedWithTenant} = TRUE)`,
            // JSON_SEARCH: case-insensitive substring match inside messages array
            sql`JSON_SEARCH(LOWER(JSON_EXTRACT(${copilotConversations.messages}, '$[*].content')), 'one', ${`%${input.query.toLowerCase()}%`}) IS NOT NULL`,
            // Tag filter: all requested tags must appear in the JSON tags column
            ...tagConditions
          )
        )
        .orderBy(copilotConversations.updatedAt)
        .limit(input.limit);

      return {
        results: rows.map((r) => {
          const msgs = r.messages as Array<{ role: string; content: string }>;
          // Find the first message snippet that contains the query
          const queryLower = input.query.toLowerCase();
          const matchingMsg = msgs.find(
            (m) => m.role !== 'system' && m.content.toLowerCase().includes(queryLower)
          );
          const snippet = matchingMsg
            ? matchingMsg.content.slice(0, 200) + (matchingMsg.content.length > 200 ? '…' : '')
            : '';

          return {
            id: r.id,
            contextId: r.contextId,
            contextType: r.contextType,
            turnCount: r.turnCount,
            sharedWithTenant: r.sharedWithTenant,
            tags: (r.tags as string[] | null) ?? [],
            title: (r.title as string | null) ?? 'Untitled Conversation',
            updatedAt: r.updatedAt,
            ownerName: r.ownerName ?? 'Team Member',
            isOwn: r.userId === ctx.user.id,
            isPinned: r.isPinned ?? false,
            snippet,
          };
        }),
        total: rows.length,
      };
    }),

  /**
   * Update tags on a conversation (max 3 tags, each max 30 chars).
   * Only the owner of the conversation can update tags.
   */
  updateConversationTags: protectedProcedure
    .input(z.object({
      conversationId: z.number().int(),
      tags: z.array(z.string().max(30)).max(3),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      const [row] = await db
        .select({ userId: copilotConversations.userId })
        .from(copilotConversations)
        .where(eq(copilotConversations.id, input.conversationId))
        .limit(1);
      if (!row) throw new TRPCError({ code: 'NOT_FOUND' });
      if (row.userId !== ctx.user.id) throw new TRPCError({ code: 'FORBIDDEN' });
      await db
        .update(copilotConversations)
        .set({ tags: input.tags })
        .where(eq(copilotConversations.id, input.conversationId));
      return { success: true, tags: input.tags };
    }),
  /**
   * Return the set of loanIds (contextId) that have at least one shared conversation
   * from a team member (not the current user) within the same tenant.
   * Used by the Collections table to show the "Shared with Me" badge.
   */
  // getSharedConversationLoanIds: filters by tenantId, sharedWithTenant, excludes own (userId != ctx.user.id)
  getSharedConversationLoanIds: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
    if (!ctx.user.tenantId!) return { loanIds: [] as number[], expiryMap: {} as Record<number, string | null>, conversationIdMap: {} as Record<number, number> };
    const rows = await db
      .select({
        id: copilotConversations.id,
        contextId: copilotConversations.contextId,
        sharedUntil: copilotConversations.sharedUntil,
      })
      .from(copilotConversations)
      .where(
        and(
          eq(copilotConversations.tenantId, Number(ctx.user.tenantId!)),
          eq(copilotConversations.contextType, 'loan'),
          eq(copilotConversations.sharedWithTenant, true),
          // exclude own conversations — badge is for team-shared ones
          sql`${copilotConversations.userId} != ${ctx.user.id}`,
        )
      )
      .groupBy(copilotConversations.id, copilotConversations.contextId, copilotConversations.sharedUntil);
    // Build a map of loanId -> earliest sharedUntil (null means no expiry)
    // Also build conversationIdMap: loanId -> conversationId (for Extend 7 days button)
    const expiryMap: Record<number, string | null> = {};
    const conversationIdMap: Record<number, number> = {};
    const loanIds: number[] = [];
    for (const row of rows) {
      if (!loanIds.includes(row.contextId)) loanIds.push(row.contextId);
      const existing = expiryMap[row.contextId];
      if (row.sharedUntil) {
        const ts = row.sharedUntil instanceof Date ? row.sharedUntil.toISOString() : String(row.sharedUntil);
        // Keep the earliest expiry for the loan
        if (!existing || ts < existing) { expiryMap[row.contextId] = ts; conversationIdMap[row.contextId] = row.id; }
      } else if (!(row.contextId in expiryMap)) {
        expiryMap[row.contextId] = null;
        conversationIdMap[row.contextId] = row.id;
      }
    }
    return { loanIds, expiryMap, conversationIdMap };
  }),
  /**
   * Return the top N most-used tags across the current tenant's conversations.
   * Used to power autocomplete chips in the LoanCopilot tag editor.
   */
  getPopularTags: protectedProcedure
    .input(z.object({ limit: z.number().int().min(1).max(30).optional().default(10) }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!ctx.user.tenantId!) throw new TRPCError({ code: 'FORBIDDEN' });

      // Explode the JSON tags array into individual rows and count frequency
      const rows = await db.execute(
        sql`
          SELECT tag, COUNT(*) AS freq
          FROM (
            SELECT JSON_UNQUOTE(JSON_EXTRACT(tags, CONCAT('$[', idx, ']'))) AS tag
            FROM ${copilotConversations}
            JOIN (
              SELECT 0 AS idx UNION SELECT 1 UNION SELECT 2
            ) indices
            WHERE ${copilotConversations.tenantId} = ${ctx.user.tenantId!}
              AND tags IS NOT NULL
              AND JSON_LENGTH(tags) > idx
          ) exploded
          WHERE tag IS NOT NULL AND tag != ''
          GROUP BY tag
          ORDER BY freq DESC
          LIMIT ${input.limit}
        `
      );

      const tags = (rows as any[]).map((r: any) => ({
        tag: String(r.tag),
        count: Number(r.freq),
      }));
      return { tags };
    }),

  /**
   * Apply a set of tags to the saved conversations for multiple loans at once.
   * Creates a new conversation record for loans that don't have one yet.
   * Used by the bulk tag action on the Collections table.
   */
  bulkTagLoans: protectedProcedure
    .input(z.object({
      loanIds: z.array(z.number().int().positive()).min(1).max(100),
      tags: z.array(z.string().max(30)).min(1).max(3),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!ctx.user.tenantId!) throw new TRPCError({ code: 'FORBIDDEN' });

      let updated = 0;
      let created = 0;

      for (const loanId of input.loanIds) {
        // Find existing conversation for this user + loan
        const existing = await db
          .select({ id: copilotConversations.id, tags: copilotConversations.tags })
          .from(copilotConversations)
          .where(
            and(
              eq(copilotConversations.tenantId, Number(ctx.user.tenantId!)),
              eq(copilotConversations.userId, Number(ctx.user.id)),
              eq(copilotConversations.contextType, 'loan'),
              eq(copilotConversations.contextId, loanId),
            )
          )
          .limit(1);

        if (existing.length > 0) {
          // Merge new tags with existing ones, respecting the 3-tag max
          const existingTags: string[] = (existing[0].tags as string[] | null) ?? [];
          const merged = Array.from(new Set([...existingTags, ...input.tags])).slice(0, 3);
          await db
            .update(copilotConversations)
            .set({ tags: merged })
            .where(eq(copilotConversations.id, existing[0].id));
          updated++;
        } else {
          // Create a minimal conversation record just to hold the tags
          await db.insert(copilotConversations).values({
            tenantId: ctx.user.tenantId!,
            userId: ctx.user.id,
            contextType: 'loan',
            contextId: loanId,
            messages: [],
            turnCount: 0,
            tags: input.tags,
          });
          created++;
        }
      }

      return { success: true, updated, created, total: input.loanIds.length };
    }),

  // ── Tag Management (Super Admin) ────────────────────────────────────────
  /**
   * Get all distinct tags used across copilot_conversations for the caller's tenant,
   * with usage counts.
   */
  getAllTags: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'DB unavailable' });
    const tenantId = ctx.user.tenantId!;
    if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN' });
    const rows = await db
      .select({ tags: copilotConversations.tags })
      .from(copilotConversations)
      .where(eq(copilotConversations.tenantId, tenantId));
    const counts: Record<string, number> = {};
    for (const row of rows) {
      const tags: string[] = (row.tags as string[] | null) ?? [];
      for (const t of tags) {
        if (t) counts[t] = (counts[t] ?? 0) + 1;
      }
    }
    return Object.entries(counts)
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count);
  }),

  /**
   * Rename a tag across all conversations in the caller's tenant.
   */
  renameTag: protectedProcedure
    .input(z.object({ oldTag: z.string().min(1).max(50), newTag: z.string().min(1).max(50) }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN' });
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'DB unavailable' });
      const rows = await db
        .select({ id: copilotConversations.id, tags: copilotConversations.tags })
        .from(copilotConversations)
        .where(
          and(
            eq(copilotConversations.tenantId, tenantId),
            sql`JSON_SEARCH(${copilotConversations.tags}, 'one', ${input.oldTag}) IS NOT NULL`
          )
        );
      let updated = 0;
      for (const row of rows) {
        const tags: string[] = (row.tags as string[] | null) ?? [];
        const newTags = tags.map(t => t === input.oldTag ? input.newTag : t);
        await db
          .update(copilotConversations)
          .set({ tags: newTags })
          .where(eq(copilotConversations.id, row.id));
        updated++;
      }
      return { success: true, updated };
    }),

  /**
   * Delete a tag from all conversations in the caller's tenant.
   */
  deleteTag: protectedProcedure
    .input(z.object({ tag: z.string().min(1).max(50) }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN' });
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'DB unavailable' });
      const rows = await db
        .select({ id: copilotConversations.id, tags: copilotConversations.tags })
        .from(copilotConversations)
        .where(
          and(
            eq(copilotConversations.tenantId, tenantId),
            sql`JSON_SEARCH(${copilotConversations.tags}, 'one', ${input.tag}) IS NOT NULL`
          )
        );
      let updated = 0;
      for (const row of rows) {
        const tags: string[] = (row.tags as string[] | null) ?? [];
        const newTags = tags.filter(t => t !== input.tag);
        await db
          .update(copilotConversations)
          .set({ tags: newTags })
          .where(eq(copilotConversations.id, row.id));
        updated++;
      }
      return { success: true, updated };
    }),

  /**
   * Bulk rename tags from a CSV import (array of {oldTag, newTag} pairs)
   * Processes all renames in a single request, returns per-pair results.
   */
  bulkRenameTags: protectedProcedure
    .input(z.object({
      renames: z.array(z.object({
        oldTag: z.string().min(1).max(50),
        newTag: z.string().min(1).max(50),
      })).min(1).max(200),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN', message: 'No tenant' });
      const db = await requireDb();
      const results: { oldTag: string; newTag: string; updated: number; skipped: boolean }[] = [];
      for (const { oldTag, newTag } of input.renames) {
        if (oldTag === newTag) {
          results.push({ oldTag, newTag, updated: 0, skipped: true });
          continue;
        }
        // Find all conversations for this tenant that contain oldTag
        const rows = await db.select({
          id: copilotConversations.id,
          tags: copilotConversations.tags,
        })
          .from(copilotConversations)
          .where(and(
            eq(copilotConversations.tenantId, tenantId),
            sql`JSON_SEARCH(${copilotConversations.tags}, 'one', ${oldTag}) IS NOT NULL`,
          ));
        let updated = 0;
        for (const row of rows) {
          const currentTags: string[] = Array.isArray(row.tags) ? row.tags as string[] : [];
          const newTags = currentTags.map((t) => (t === oldTag ? newTag : t));
          await db.update(copilotConversations)
            .set({ tags: JSON.stringify(newTags) })
            .where(eq(copilotConversations.id, row.id));
          updated++;
        }
        results.push({ oldTag, newTag, updated, skipped: false });
      }
      const totalUpdated = results.reduce((s, r) => s + r.updated, 0);
      return { results, totalUpdated };
    }),

  /**
   * Merge one tag into another: rename sourceTag → targetTag across all conversations,
   * then remove sourceTag from the tag inventory entirely.
   */
  mergeTag: protectedProcedure
    .input(z.object({
      sourceTag: z.string().min(1).max(50),
      targetTag: z.string().min(1).max(50),
    }))
    .mutation(async ({ ctx, input }) => {
      if (input.sourceTag === input.targetTag) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Source and target tags must be different' });
      }
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      // Find all conversations in this tenant that have the sourceTag
      const rows = await db
        .select({ id: copilotConversations.id, tags: copilotConversations.tags })
        .from(copilotConversations)
        .where(
          and(
            eq(copilotConversations.tenantId, Number(ctx.user.tenantId!)),
            sql`JSON_SEARCH(${copilotConversations.tags}, 'one', ${input.sourceTag}) IS NOT NULL`
          )
        );
      let totalUpdated = 0;
      for (const row of rows) {
        let tags: string[] = [];
        try { tags = JSON.parse(row.tags ?? '[]'); } catch { tags = []; }
        // Replace sourceTag with targetTag (deduplicate)
        const merged = Array.from(new Set(tags.map((t: string) => t === input.sourceTag ? input.targetTag : t)));
        await db
          .update(copilotConversations)
          .set({ tags: JSON.stringify(merged) })
          .where(eq(copilotConversations.id, row.id));
        totalUpdated++;
      }
      return { totalUpdated, sourceTag: input.sourceTag, targetTag: input.targetTag };
    }),

  /**
   * Bulk delete multiple tags from all conversations in the caller's tenant.
   * Accepts an array of tag strings and removes each from all matching conversations.
   */
  bulkDeleteTags: protectedProcedure
    .input(z.object({ tags: z.array(z.string().min(1).max(50)).min(1).max(100) }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN' });
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'DB unavailable' });
      const tagsToDelete = new Set(input.tags);
      // Find all conversations in this tenant that have at least one of the tags
      const rows = await db
        .select({ id: copilotConversations.id, tags: copilotConversations.tags })
        .from(copilotConversations)
        .where(eq(copilotConversations.tenantId, tenantId));
      let updatedConversations = 0;
      for (const row of rows) {
        let existingTags: string[] = [];
        try { existingTags = JSON.parse((row.tags as any) ?? '[]'); } catch { existingTags = []; }
        const filtered = existingTags.filter((t: string) => !tagsToDelete.has(t));
        if (filtered.length !== existingTags.length) {
          await db
            .update(copilotConversations)
            .set({ tags: JSON.stringify(filtered) })
            .where(eq(copilotConversations.id, row.id));
          updatedConversations++;
        }
      }
      return { success: true, deletedTags: input.tags.length, updatedConversations };
    }),

  /**
   * Bulk-update tags on multiple conversations at once.
   * Replaces (not merges) the tags on every conversation in the list.
   * Only the owner of each conversation (within the same tenant) may bulk-tag it.
   */
  bulkUpdateConversationTags: protectedProcedure
    .input(
      z.object({
        conversationIds: z.array(z.number().int().positive()).min(1).max(100),
        tags: z
          .array(z.string().min(1).max(30))
          .max(3, 'Maximum 3 tags per conversation'),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!ctx.user.tenantId!) throw new TRPCError({ code: 'FORBIDDEN' });

      const tagsJson = JSON.stringify(input.tags);
      let updated = 0;
      let skipped = 0;

      for (const convId of input.conversationIds) {
        const rows = await db
          .select({ id: copilotConversations.id, userId: copilotConversations.userId })
          .from(copilotConversations)
          .where(
            and(
              eq(copilotConversations.id, convId),
              eq(copilotConversations.tenantId, Number(ctx.user.tenantId!))
            )
          )
          .limit(1);

        if (!rows.length || rows[0].userId !== ctx.user.id) {
          skipped++;
          continue;
        }

        await db
          .update(copilotConversations)
          .set({ tags: tagsJson, updatedAt: new Date() })
          .where(eq(copilotConversations.id, convId));
        updated++;
      }

      return { updated, skipped, total: input.conversationIds.length };
    }),

  /**
   * Bulk share or unshare multiple conversations with the tenant
   */
  bulkShareConversations: protectedProcedure
    .input(
      z.object({
        tenantId: z.string(),
        /** Explicit list of conversation IDs to share/unshare. Required unless contextId is provided. */
        conversationIds: z.array(z.number()).max(50).optional().default([]),
        sharedWithTenant: z.boolean(),
        /** Optional: unshare ALL conversations for a specific context (loan/deal) */
        contextId: z.number().int().optional(),
        contextType: z.enum(['loan', 'deal']).optional(),
        /** Optional: number of days until the share auto-expires (1-365). Only applies when sharedWithTenant=true. */
        expiryDays: z.number().int().min(1).max(365).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      let updated = 0;
      let skipped = 0;

      // Compute sharedUntil if expiryDays provided
      let sharedUntil: Date | null = null;
      if (input.sharedWithTenant && input.expiryDays) {
        sharedUntil = new Date();
        sharedUntil.setDate(sharedUntil.getDate() + input.expiryDays);
      }

      // Resolve conversation IDs: either explicit list or all for a context
      let convIds = input.conversationIds ?? [];
      if (convIds.length === 0 && input.contextId != null && input.contextType != null) {
        const contextRows = await db
          .select({ id: copilotConversations.id })
          .from(copilotConversations)
          .where(
            and(
              eq(copilotConversations.tenantId, Number(ctx.user.tenantId!)),
              eq(copilotConversations.contextType, input.contextType),
              eq(copilotConversations.contextId, input.contextId)
            )
          )
          .limit(50);
        convIds = contextRows.map((r) => r.id);
      }

      for (const convId of convIds) {
        const rows = await db
          .select()
          .from(copilotConversations)
          .where(
            and(
              eq(copilotConversations.id, convId),
              eq(copilotConversations.tenantId, input.tenantId)
            )
          )
          .limit(1);
        if (!rows.length || rows[0].userId !== ctx.user.id) {
          skipped++;
          continue;
        }
        const wasShared = rows[0].sharedWithTenant;
        await db
          .update(copilotConversations)
          .set({
            sharedWithTenant: input.sharedWithTenant,
            // Set sharedUntil when sharing with expiry; clear it when unsharing
            sharedUntil: input.sharedWithTenant ? sharedUntil : null,
            updatedAt: new Date(),
          })
          .where(eq(copilotConversations.id, convId));
        // Notify when newly sharing
        if (input.sharedWithTenant && !wasShared) {
          try {
            const { notifyOwner } = await import('../_core/notification');
            await notifyOwner({
              title: 'Copilot Conversation Shared',
              content: `${ctx.user.name ?? ctx.user.email} shared Copilot conversation #${convId} with the tenant.${
                sharedUntil ? ` Expires on ${sharedUntil.toDateString()}.` : ''
              }`,
            });
          } catch (_) {
            // non-fatal
          }
        }
        updated++;
      }
      return { updated, skipped, total: convIds.length };
    }),

  /**
   * Auto-generate a concise title for a conversation using the LLM
   */
  autoGenerateTitle: protectedProcedure
    .input(
      z.object({
        conversationId: z.number().int(),
        firstMessage: z.string().min(1).max(2000),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const rows = await db
        .select({ id: copilotConversations.id, userId: copilotConversations.userId, tenantId: copilotConversations.tenantId })
        .from(copilotConversations)
        .where(eq(copilotConversations.id, input.conversationId))
        .limit(1);
      if (!rows.length) throw new TRPCError({ code: 'NOT_FOUND', message: 'Conversation not found' });
      if (rows[0].tenantId !== ctx.user.tenantId!) throw new TRPCError({ code: 'FORBIDDEN' });
      // Call LLM to generate a 5-word title
      let title = 'Untitled Conversation';
      try {
        const llmResp = await invokeLLM({
          messages: [
            { role: 'system', content: 'You are a concise title generator. Respond with ONLY a 3-6 word title, no punctuation, no quotes.' },
            { role: 'user', content: `Generate a short title for this message: ${input.firstMessage.slice(0, 500)}` },
          ],
        });
        const raw = llmResp.choices?.[0]?.message?.content;
        if (typeof raw === 'string' && raw.trim().length > 0) {
          title = raw.trim().slice(0, 80);
        }
      } catch (_) {
        // non-fatal — keep default title
      }
      await db
        .update(copilotConversations)
        .set({ title, updatedAt: new Date() })
        .where(eq(copilotConversations.id, input.conversationId));
      return { title, conversationId: input.conversationId };
    }),

  /**
   * Manually update the title of a conversation (in-place edit)
   */
  updateConversationTitle: protectedProcedure
    .input(z.object({
      conversationId: z.string(),
      title: z.string().min(1).max(120),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      const conv = await db
        .select({ id: copilotConversations.id, userId: copilotConversations.userId })
        .from(copilotConversations)
        .where(
          and(
            eq(copilotConversations.id, input.conversationId),
            eq(copilotConversations.tenantId, Number(ctx.user.tenantId!)),
          )
        )
        .limit(1);
      if (!conv.length) throw new TRPCError({ code: 'NOT_FOUND', message: 'Conversation not found' });
      if (conv[0].userId !== ctx.user.id) throw new TRPCError({ code: 'FORBIDDEN', message: 'Only the conversation owner can rename it' });
      const trimmed = input.title.trim();
      await db
        .update(copilotConversations)
        .set({ title: trimmed, updatedAt: new Date() })
        .where(eq(copilotConversations.id, input.conversationId));
      return { conversationId: input.conversationId, title: trimmed };
    }),

  /**
   * Extend the sharedUntil timestamp on a shared conversation by N days.
   * Useful for quick renewal from the Loans list "Extend 7 days" button.
   */
  extendShareExpiry: protectedProcedure // update sharedUntil by adding N days; set newSharedUntil on copilotConversations
    .input(z.object({
      conversationId: z.number().int().positive(),
      /** days: number of days to add to sharedUntil (or from now if sharedUntil is null) */
      days: z.number().int().min(1).max(365).default(7),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!ctx.user.tenantId!) throw new TRPCError({ code: 'FORBIDDEN' });
      const rows = await db
        .select({ id: copilotConversations.id, sharedUntil: copilotConversations.sharedUntil, sharedWithTenant: copilotConversations.sharedWithTenant })
        .from(copilotConversations)
        .where(
          and(
            eq(copilotConversations.id, input.conversationId),
            eq(copilotConversations.tenantId, Number(ctx.user.tenantId!)),
          )
        )
        .limit(1);
      if (!rows.length) throw new TRPCError({ code: 'NOT_FOUND', message: 'Conversation not found' });
      const conv = rows[0];
      // Compute new sharedUntil: extend from current value or from now
      const base = conv.sharedUntil ? new Date(conv.sharedUntil) : new Date();
      const newSharedUntil = new Date(base);
      newSharedUntil.setDate(newSharedUntil.getDate() + input.days);
      await db
        .update(copilotConversations)
        .set({ sharedUntil: newSharedUntil, updatedAt: new Date() })
        .where(eq(copilotConversations.id, input.conversationId));
      return { conversationId: input.conversationId, sharedUntil: newSharedUntil.toISOString() };
    }),

  /**
   * getAssignedLoEmailForLoan: resolve LO email for a loan via loan → deal → assignedLO → users.email
   * Used by LoanCopilot to show the LO email preview hint before any conversation is saved.
   */
  getAssignedLoEmailForLoan: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) return { email: null };
      if (!ctx.user.tenantId!) return { email: null };
      // loan → dealId → deal.assignedLO → users.email
      const rows = await db
        .select({ email: users.email })
        .from(loans)
        .innerJoin(deals, eq(loans.dealId, deals.id))
        .innerJoin(users, eq(deals.assignedLO, users.id))
        .where(
          and(
            eq(loans.id, input.loanId),
            eq(loans.tenantId, Number(ctx.user.tenantId!)),
          )
        )
        .limit(1);
      return { email: rows[0]?.email ?? null };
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

  /**
   * Toggle isPinned on a conversation owned by the current user.
   * Pinned conversations appear at the top of the LoanCopilot list.
   */
  renewShareFromToken: publicProcedure
    .input(z.object({ token: z.string().min(1) }))
    .mutation(async ({ input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      let conversationId: number;
      let days: number;
      try {
        const secret = new TextEncoder().encode(ENV.cookieSecret);
        const { payload } = await jwtVerify(input.token, secret);
        conversationId = Number(payload.conversationId);
        days = Number(payload.days ?? 7);
        if (!conversationId || isNaN(conversationId)) throw new Error('bad payload');
      } catch {
        throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Invalid or expired renew token' });
      }
      const rows = await db
        .select({ id: copilotConversations.id, sharedUntil: copilotConversations.sharedUntil })
        .from(copilotConversations)
        .where(eq(copilotConversations.id, conversationId))
        .limit(1);
      if (!rows.length) throw new TRPCError({ code: 'NOT_FOUND' });
      const base = rows[0].sharedUntil ? new Date(rows[0].sharedUntil) : new Date();
      const newSharedUntil = new Date(base);
      newSharedUntil.setDate(newSharedUntil.getDate() + days);
      await db
        .update(copilotConversations)
        .set({ sharedUntil: newSharedUntil, updatedAt: new Date() })
        .where(eq(copilotConversations.id, conversationId));
      return { success: true, sharedUntil: newSharedUntil.toISOString() };
    }),

  /**
   * bulkPinConversations: pins or unpins multiple conversations at once.
   * Accepts conversationIds array and a pin boolean.
   */
  bulkPinConversations: protectedProcedure
    .input(z.object({
      conversationIds: z.array(z.number().int().positive()).min(1).max(100),
      pin: z.boolean(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!ctx.user.tenantId!) throw new TRPCError({ code: 'FORBIDDEN' });
      // Update isPinned on all specified conversations belonging to this user
      await db
        .update(copilotConversations)
        .set({ isPinned: input.pin, updatedAt: new Date() })
        .where(
          and(
            inArray(copilotConversations.id, input.conversationIds),
            eq(copilotConversations.userId, Number(ctx.user.id)),
            eq(copilotConversations.tenantId, Number(ctx.user.tenantId!))
          )
        );
      return { success: true, pinned: input.pin, count: input.conversationIds.length };
    }),

  togglePinConversation: protectedProcedure
    .input(z.object({
      conversationId: z.number().int().positive(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!ctx.user.tenantId!) throw new TRPCError({ code: 'FORBIDDEN' });
      // Only the owner can pin/unpin their conversation
      const rows = await db
        .select({ id: copilotConversations.id, isPinned: copilotConversations.isPinned })
        .from(copilotConversations)
        .where(
          and(
            eq(copilotConversations.id, input.conversationId),
            eq(copilotConversations.userId, Number(ctx.user.id)),
            eq(copilotConversations.tenantId, Number(ctx.user.tenantId!))
          )
        )
        .limit(1);
      if (!rows.length) throw new TRPCError({ code: 'NOT_FOUND', message: 'Conversation not found' });
      const newPinned = !rows[0].isPinned;
      await db
        .update(copilotConversations)
        .set({ isPinned: newPinned })
        .where(eq(copilotConversations.id, input.conversationId));
      return { isPinned: newPinned };
    }),

  // getPinnedCount: returns the number of pinned conversations for the current user
  getPinnedCount: protectedProcedure
    .query(async ({ ctx }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!ctx.user.tenantId!) return { pinnedCount: 0 };
      const rows = await db
        .select({ id: copilotConversations.id })
        .from(copilotConversations)
        .where(
          and(
            eq(copilotConversations.userId, Number(ctx.user.id)),
            eq(copilotConversations.tenantId, Number(ctx.user.tenantId!)),
            eq(copilotConversations.isPinned, true)
          )
        );
      return { pinnedCount: rows.length };
    }),

  // ─── Search Analytics ───────────────────────────────────────────────────────
  // logSearchQuery: records a search query and result count for analytics
  logSearchQuery: protectedProcedure
    .input(z.object({
      query: z.string().min(1),
      resultCount: z.number().int().min(0).default(0),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!ctx.user.tenantId!) return { queryLogId: null };
      const [result] = await db.insert(copilotSearchQueryLog).values({
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        query: input.query,
        resultCount: input.resultCount,
      });
      return { queryLogId: (result as any)?.insertId ?? null };
    }),

  // logClickEvent: records when a user clicks on a search result
  logClickEvent: protectedProcedure
    .input(z.object({
      queryLogId: z.number().int().optional(),
      query: z.string().min(1),
      resultType: z.string().min(1),
      resultId: z.number().int(),
      resultTitle: z.string().min(1),
      resultUrl: z.string().min(1),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!ctx.user.tenantId!) return { success: false };
      await db.insert(copilotClickEvent).values({
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        queryLogId: input.queryLogId ?? null,
        query: input.query,
        resultType: input.resultType,
        resultId: input.resultId,
        resultTitle: input.resultTitle,
        resultUrl: input.resultUrl,
      });
      return { success: true };
    }),

  // getTopClickedResults: returns the top clicked search results for analytics
  getTopClickedResults: protectedProcedure
    .input(z.object({
      days: z.number().int().min(1).max(365).default(30),
      limit: z.number().int().min(1).max(100).default(20),
    }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!ctx.user.tenantId!) return { results: [], totalClicks: 0 };
      const since = new Date(Date.now() - input.days * 24 * 60 * 60 * 1000);
      const results = await db
        .select({
          resultType: copilotClickEvent.resultType,
          resultId: copilotClickEvent.resultId,
          resultTitle: copilotClickEvent.resultTitle,
          resultUrl: copilotClickEvent.resultUrl,
          clickCount: count(copilotClickEvent.id),
        })
        .from(copilotClickEvent)
        .where(and(
          eq(copilotClickEvent.tenantId, Number(ctx.user.tenantId!)),
          gte(copilotClickEvent.clickedAt, since)
        ))
        .groupBy(
          copilotClickEvent.resultType,
          copilotClickEvent.resultId,
          copilotClickEvent.resultTitle,
          copilotClickEvent.resultUrl
        )
        .orderBy(desc(count(copilotClickEvent.id)))
        .limit(input.limit);

      const [{ totalClicks }] = await db
        .select({ totalClicks: count(copilotClickEvent.id) })
        .from(copilotClickEvent)
        .where(and(
          eq(copilotClickEvent.tenantId, Number(ctx.user.tenantId!)),
          gte(copilotClickEvent.clickedAt, since)
        ));

      return { results, totalClicks: totalClicks ?? 0 };
    }),

  // getTopSearchQueries: returns the most frequent search queries
  getTopSearchQueries: protectedProcedure
    .input(z.object({
      days: z.number().int().min(1).max(365).default(30),
      limit: z.number().int().min(1).max(100).default(20),
    }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!ctx.user.tenantId!) return { queries: [], totalSearches: 0 };
      const since = new Date(Date.now() - input.days * 24 * 60 * 60 * 1000);
      const queries = await db
        .select({
          query: copilotSearchQueryLog.query,
          searchCount: count(copilotSearchQueryLog.id),
          avgResultCount: sql<number>`AVG(${copilotSearchQueryLog.resultCount})`,
        })
        .from(copilotSearchQueryLog)
        .where(and(
          eq(copilotSearchQueryLog.tenantId, Number(ctx.user.tenantId!)),
          gte(copilotSearchQueryLog.createdAt, since)
        ))
        .groupBy(copilotSearchQueryLog.query)
        .orderBy(desc(count(copilotSearchQueryLog.id)))
        .limit(input.limit);

      const [{ totalSearches }] = await db
        .select({ totalSearches: count(copilotSearchQueryLog.id) })
        .from(copilotSearchQueryLog)
        .where(and(
          eq(copilotSearchQueryLog.tenantId, Number(ctx.user.tenantId!)),
          gte(copilotSearchQueryLog.createdAt, since)
        ));

      return { queries, totalSearches: totalSearches ?? 0 };
    }),

  // getZeroResultAlerts: returns queries that returned 0 results >= threshold times in the last N days
  // Threshold is read from platformConfig (category=copilot, key=zero_result_min_occurrences), default 5
  getZeroResultAlerts: protectedProcedure
    .input(z.object({
      days: z.number().min(1).max(365).default(7),
    }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      // Check per-tenant override first, then fall back to global platformConfig, then default 5
      let minOccurrences = 5;
      if (ctx.user?.tenantId) {
        const [tenantRow] = await db
          .select({ copilotZeroResultThreshold: tenantSettings.copilotZeroResultThreshold })
          .from(tenantSettings)
          .where(eq(tenantSettings.tenantId, Number(ctx.user.tenantId!)))
          .limit(1);
        if (tenantRow?.copilotZeroResultThreshold != null) {
          minOccurrences = tenantRow.copilotZeroResultThreshold;
        } else {
          // Fall back to global platform config
          const [configRow] = await db
            .select()
            .from(platformConfig)
            .where(and(eq(platformConfig.category, 'copilot'), eq(platformConfig.configKey, 'zero_result_min_occurrences')))
            .limit(1);
          minOccurrences = configRow ? parseInt(configRow.configValue ?? '5', 10) : 5;
        }
      } else {
        // Super admin / no tenant context: use global platform config
        const [configRow] = await db
          .select()
          .from(platformConfig)
          .where(and(eq(platformConfig.category, 'copilot'), eq(platformConfig.configKey, 'zero_result_min_occurrences')))
          .limit(1);
        minOccurrences = configRow ? parseInt(configRow.configValue ?? '5', 10) : 5;
      }
      const since = new Date(Date.now() - input.days * 24 * 60 * 60 * 1000);

      const alerts = await db
        .select({
          queryText: copilotSearchQueryLog.query,
          occurrences: count(copilotSearchQueryLog.id),
          lastSeen: sql<string>`MAX(${copilotSearchQueryLog.createdAt})`,
        })
        .from(copilotSearchQueryLog)
        .where(
          and(
            eq(copilotSearchQueryLog.resultCount, 0),
            gte(copilotSearchQueryLog.createdAt, since)
          )
        )
        .groupBy(copilotSearchQueryLog.query)
        .having(sql`COUNT(${copilotSearchQueryLog.id}) >= ${minOccurrences}`)
        .orderBy(desc(sql`COUNT(${copilotSearchQueryLog.id})`));

      return {
        alerts: alerts.map(a => ({
          queryText: a.query,
          occurrences: Number(a.occurrences),
          lastSeen: a.lastSeen,
        })),
        totalAlerts: alerts.length,
        threshold: minOccurrences,
      };
    }),

  // getSearchHealthSummary: compact 7-day summary for the Super Admin Dashboard widget
  getSearchHealthSummary: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'DB unavailable' });

    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    // Total searches in last 7 days
    const [{ total }] = await db
      .select({ total: count() })
      .from(copilotSearchQueryLog)
      .where(gte(copilotSearchQueryLog.createdAt, since));

    // Zero-result searches in last 7 days
    const [{ zeroCount }] = await db
      .select({ zeroCount: count() })
      .from(copilotSearchQueryLog)
      .where(and(eq(copilotSearchQueryLog.resultCount, 0), gte(copilotSearchQueryLog.createdAt, since)));

    // Top knowledge gap (most frequent zero-result query)
    const topGap = await db
      .select({
        queryText: copilotSearchQueryLog.query,
        occurrences: sql<number>`COUNT(${copilotSearchQueryLog.id})`,
      })
      .from(copilotSearchQueryLog)
      .where(and(eq(copilotSearchQueryLog.resultCount, 0), gte(copilotSearchQueryLog.createdAt, since)))
      .groupBy(copilotSearchQueryLog.query)
      .orderBy(desc(sql`COUNT(${copilotSearchQueryLog.id})`))
      .limit(1);

    const totalNum = Number(total);
    const zeroNum = Number(zeroCount);
    const zeroResultRate = totalNum > 0 ? Math.round((zeroNum / totalNum) * 100) : 0;

    return {
      totalSearches: totalNum,
      zeroResultCount: zeroNum,
      zeroResultRate,
      topGapQuery: topGap[0]?.queryText ?? null,
      topGapOccurrences: topGap[0] ? Number(topGap[0].occurrences) : 0,
    };
  }),

  // Daily trend for the zero-result rate sparkline on the dashboard (configurable window: 7/14/30 days)
  getSearchHealthTrend: protectedProcedure
    .input(z.object({ days: z.number().int().min(1).max(90).optional().default(7) }).optional())
    .query(async ({ input }) => {
    const db = await requireDb();
    const windowDays = input?.days ?? 7;
    const days: { date: string; rate: number; total: number; zeros: number }[] = [];
    const now = new Date();
    for (let i = windowDays - 1; i >= 0; i--) {
      const dayStart = new Date(now);
      dayStart.setUTCDate(dayStart.getUTCDate() - i);
      dayStart.setUTCHours(0, 0, 0, 0);
      const dayEnd = new Date(dayStart);
      dayEnd.setUTCHours(23, 59, 59, 999);
      const [{ total }] = await db
        .select({ total: count() })
        .from(copilotSearchQueryLog)
        .where(and(
          gte(copilotSearchQueryLog.createdAt, dayStart),
          lte(copilotSearchQueryLog.createdAt, dayEnd),
        ));
      const [{ zeros }] = await db
        .select({ zeros: count() })
        .from(copilotSearchQueryLog)
        .where(and(
          eq(copilotSearchQueryLog.resultCount, 0),
          gte(copilotSearchQueryLog.createdAt, dayStart),
          lte(copilotSearchQueryLog.createdAt, dayEnd),
        ));
      const totalNum = Number(total);
      const zerosNum = Number(zeros);
      days.push({
        date: dayStart.toISOString().slice(0, 10),
        total: totalNum,
        zeros: zerosNum,
        rate: totalNum > 0 ? Math.round((zerosNum / totalNum) * 100) : 0,
      });
    }
    // Fetch the global zero-result rate alert threshold from platformConfig (default 20%)
    // Used by the Super Admin Dashboard sparkline to draw a ReferenceLine.
    let alertThresholdPercent = 20;
    try {
      const thresholdRows = await db
        .select({ configValue: platformConfig.configValue })
        .from(platformConfig)
        .where(and(
          eq(platformConfig.category, 'copilot'),
          eq(platformConfig.configKey, 'zero_result_rate_threshold')
        ))
        .limit(1);
      if (thresholdRows.length > 0 && thresholdRows[0].configValue) {
        const parsed = Number(thresholdRows[0].configValue);
        if (!isNaN(parsed) && parsed > 0 && parsed <= 100) alertThresholdPercent = parsed;
      }
    } catch { /* use default if config lookup fails */ }
    return { days, alertThresholdPercent };
  }),

  /**
   * AI Underwriting Assistant — context-aware copilot for Deal detail pages.
   * Assembles rich underwriting context (LTV, ARV, conditions, comparable deals)
   * and invokes the LLM with a specialist underwriting prompt.
   */
  sendUnderwritingMessage: protectedProcedure
    .input(
      z.object({
        dealId: z.number().int(),
        message: z.string().min(1),
        previousMessages: z.array(
          z.object({
            role: z.enum(['system', 'user', 'assistant']),
            content: z.string(),
          })
        ).optional().default([]),
        /** Pass the existing conversation ID to update it; omit to create a new one */
        conversationId: z.number().int().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await requireModule(ctx, 'copilotAccess');
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });

      // 1. Load the deal
      const [deal] = await db.select().from(deals)
        .where(and(eq(deals.id, input.dealId), eq(deals.tenantId, Number(ctx.user.tenantId!))))
        .limit(1);
      if (!deal) throw new TRPCError({ code: 'NOT_FOUND', message: 'Deal not found' });

      // 2. Load conditions
      const conditions = await db.select({
        title: dealConditions.title,
        status: dealConditions.status,
        conditionType: dealConditions.conditionType,
        category: dealConditions.category,
        priority: dealConditions.priority,
      }).from(dealConditions)
        .where(and(eq(dealConditions.dealId, input.dealId), eq(dealConditions.tenantId, Number(ctx.user.tenantId!))))
        .limit(30);

      // 3. Load comparable funded deals (same tenant, same product type)
      const comparables = await db.select({
        loanNumber: deals.loanNumber,
        loanAmount: deals.loanAmount,
        interestRate: deals.interestRate,
        termMonths: deals.termMonths,
        ltv: deals.ltv,
        arvLtv: deals.arvLtv,
        propertyType: deals.propertyType,
        loanPurpose: deals.loanPurpose,
        creditScore: deals.creditScore,
        stage: deals.stage,
        fundedDate: deals.fundedDate,
      }).from(deals)
        .where(and(
          eq(deals.tenantId, Number(ctx.user.tenantId!)),
          eq(deals.productType, deal.productType ?? 'bridge'),
          inArray(deals.stage, ['funded', 'approved', 'clear_to_close'])
        ))
        .orderBy(desc(deals.fundedDate))
        .limit(5);

      // 4. Compute derived metrics
      const loanAmt = parseFloat(deal.loanAmount?.toString() ?? '0');
      const propVal = parseFloat(deal.propertyValue?.toString() ?? '0');
      const arv = parseFloat(deal.arv?.toString() ?? '0');
      const computedLtv = deal.ltv
        ? parseFloat(deal.ltv.toString())
        : propVal > 0 ? Math.round((loanAmt / propVal) * 10000) / 100 : null;
      const computedArvLtv = deal.arvLtv
        ? parseFloat(deal.arvLtv.toString())
        : arv > 0 ? Math.round((loanAmt / arv) * 10000) / 100 : null;

      // 5. Build the system prompt
      const borrowerName = `${deal.borrowerFirstName} ${deal.borrowerLastName}`.trim();
      const outstandingConditions = conditions.filter(c => c.status === 'outstanding');
      const satisfiedConditions = conditions.filter(c => c.status === 'satisfied');

      const systemPrompt = `You are an expert AI Underwriting Assistant for a private lending platform.
You specialise in bridge loans, fix-and-flip, construction, and commercial real estate lending.
Your role is to help underwriters, loan officers, and credit analysts make faster, better-informed decisions.

You have access to the following live deal data:

## DEAL OVERVIEW
- Loan Number: ${deal.loanNumber ?? `DEAL-${deal.id}`}
- Borrower: ${borrowerName}${deal.borrowerCompany ? ` (${deal.borrowerCompany})` : ''}
- Product Type: ${deal.productType ?? 'N/A'}
- Loan Purpose: ${deal.loanPurpose ?? 'N/A'}
- Deal Stage: ${deal.stage}
- AI Risk Score: ${deal.aiRiskScore != null ? `${deal.aiRiskScore}/100 (${deal.aiRiskRating ?? 'unrated'})` : 'Not scored'}
- AI Approval Probability: ${deal.aiApprovalProbability != null ? `${deal.aiApprovalProbability}%` : 'Not scored'}

## LOAN TERMS
- Loan Amount: $${loanAmt.toLocaleString()}
- Interest Rate: ${deal.interestRate ? parseFloat(deal.interestRate.toString()).toFixed(2) + '%' : 'N/A'}
- Term: ${deal.termMonths ? deal.termMonths + ' months' : 'N/A'}
- Payment Type: ${deal.paymentType ?? 'N/A'}
- Origination Fee: ${deal.originationFeePercent ? parseFloat(deal.originationFeePercent.toString()).toFixed(2) + '%' : deal.originationFee ? '$' + parseFloat(deal.originationFee.toString()).toLocaleString() : 'N/A'}
- Prepayment Penalty: ${deal.prepaymentPenalty ? `Yes (${deal.prepaymentMonths ?? '?'} months)` : 'No'}

## PROPERTY & COLLATERAL
- Property Address: ${deal.propertyAddress ?? 'N/A'}${deal.propertyCity ? `, ${deal.propertyCity}` : ''}${deal.propertyState ? `, ${deal.propertyState}` : ''}
- Property Type: ${deal.propertyType ?? 'N/A'}
- As-Is Value (Appraisal): ${propVal > 0 ? '$' + propVal.toLocaleString() : 'N/A'}
- After Repair Value (ARV): ${arv > 0 ? '$' + arv.toLocaleString() : 'N/A'}
- LTV: ${computedLtv != null ? computedLtv.toFixed(1) + '%' : 'N/A'}
- ARV-LTV: ${computedArvLtv != null ? computedArvLtv.toFixed(1) + '%' : 'N/A'}
${deal.constructionBudget ? `- Construction Budget: $${parseFloat(deal.constructionBudget.toString()).toLocaleString()}
` : ''}${deal.rehabBudget ? `- Rehab Budget: $${parseFloat(deal.rehabBudget.toString()).toLocaleString()}
` : ''}
## BORROWER PROFILE
- Credit Score: ${deal.creditScore ?? 'N/A'}
- DSCR: ${deal.dscr ? parseFloat(deal.dscr.toString()).toFixed(2) : 'N/A'}
${deal.coBorrowerName ? `- Co-Borrower: ${deal.coBorrowerName}
` : ''}
## CONDITIONS (${conditions.length} total)
${outstandingConditions.length > 0
  ? `Outstanding (${outstandingConditions.length}):
${outstandingConditions.map(c => `  - [${(c.priority ?? 'medium').toUpperCase()}] ${c.title} (${c.conditionType?.toUpperCase() ?? 'PTD'})`).join('\n')}`
  : 'No outstanding conditions.'}
${satisfiedConditions.length > 0
  ? `\nSatisfied (${satisfiedConditions.length}):\n${satisfiedConditions.map(c => `  - ${c.title}`).join('\n')}`
  : ''}

## UNDERWRITING NOTES
${deal.uwNotes ?? 'No underwriting notes recorded.'}

## COMPARABLE FUNDED DEALS (same product type, same tenant)
${comparables.length > 0
  ? comparables.map(c =>
      `  - ${c.loanNumber ?? 'N/A'}: $${parseFloat(c.loanAmount?.toString() ?? '0').toLocaleString()}, ${c.propertyType ?? 'N/A'}, LTV ${c.ltv ? parseFloat(c.ltv.toString()).toFixed(1) + '%' : 'N/A'}, Rate ${c.interestRate ? parseFloat(c.interestRate.toString()).toFixed(2) + '%' : 'N/A'}, Credit ${c.creditScore ?? 'N/A'}, Stage: ${c.stage}`
    ).join('\n')
  : 'No comparable funded deals available.'}

Guidelines:
- Be concise, specific, and actionable. Reference actual numbers from the context above.
- When drafting letters, use professional language appropriate for private lending.
- Flag red flags (LTV > 75%, credit < 650, no ARV on fix-and-flip, missing conditions) proactively.
- When comparing to comps, note differences in rate, LTV, and credit score.
- Do NOT fabricate data not present in the context above.`;

      const messages = [
        { role: 'system' as const, content: systemPrompt },
        ...input.previousMessages.filter(m => m.role !== 'system'),
        { role: 'user' as const, content: input.message },
      ];

      const llmResponse = await invokeLLM({ messages });
      const rawContent = llmResponse.choices[0]?.message?.content;
      const response = typeof rawContent === 'string' ? rawContent : 'Unable to generate response.';
      // ── Audit log persistence ──────────────────────────────────────────────
      // Persist the full conversation to copilot_conversations with
      // contextType='underwriting' for compliance audit trail.
      let savedConversationId: number | undefined;
      try {
        const allMessages = [
          ...input.previousMessages.filter(m => m.role !== 'system'),
          { role: 'user' as const, content: input.message },
          { role: 'assistant' as const, content: response },
        ];
        const turnCount = allMessages.filter(m => m.role === 'user').length;
        const title = `Underwriting: ${deal.loanNumber ?? `DEAL-${deal.id}`} — ${borrowerName}`;
        if (input.conversationId) {
          await db.update(copilotConversations)
            .set({ messages: allMessages, turnCount, updatedAt: new Date() })
            .where(and(
              eq(copilotConversations.id, input.conversationId),
              eq(copilotConversations.tenantId, Number(ctx.user.tenantId!)),
            ));
          savedConversationId = input.conversationId;
        } else {
          const [inserted] = await db.insert(copilotConversations).values({
            tenantId: ctx.user.tenantId!,
            userId: ctx.user.id,
            contextType: 'underwriting',
            contextId: deal.id,
            messages: allMessages,
            turnCount,
            title,
            tags: ['underwriting'],
          });
          savedConversationId = (inserted as any)?.insertId;
        }
      } catch (auditErr) {
        // Non-fatal: log but do not block the response
        console.error('[Underwriting Copilot] Audit log persistence failed:', auditErr);
      }
      return {
        success: true,
        response,
        dealId: deal.id,
        loanNumber: deal.loanNumber ?? `DEAL-${deal.id}`,
        borrowerName,
        stage: deal.stage,
        conversationId: savedConversationId,
      };
    }),
  /**
   * Get stage-aware quick-action prompt chips for the Underwriting Assistant.t.
   */
  getUnderwritingPrompts: protectedProcedure
    .input(z.object({ dealId: z.number().int() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      const [deal] = await db.select({
        stage: deals.stage,
        productType: deals.productType,
        loanPurpose: deals.loanPurpose,
        ltv: deals.ltv,
        creditScore: deals.creditScore,
        aiRiskScore: deals.aiRiskScore,
        uwNotes: deals.uwNotes,
      }).from(deals)
        .where(and(eq(deals.id, input.dealId), eq(deals.tenantId, Number(ctx.user.tenantId!))))
        .limit(1);
      if (!deal) throw new TRPCError({ code: 'NOT_FOUND' });

      const chips: Array<{ label: string; prompt: string; icon: string }> = [];

      // Universal chips
      chips.push({ label: 'Analyze Risk', prompt: 'Analyze the key risk factors for this deal and rate each as low, medium, or high. Include LTV risk, borrower credit risk, property type risk, and any red flags.', icon: 'shield' });
      chips.push({ label: 'Compare to Comps', prompt: 'Compare this deal to the comparable funded deals. Is the rate competitive? Is the LTV in line with similar deals? What stands out positively or negatively?', icon: 'bar-chart' });

      if (['underwriting', 'review', 'processing'].includes(deal.stage)) {
        chips.push({ label: 'Suggest Conditions', prompt: 'Based on the deal profile (LTV, credit score, property type, loan purpose), what PTD and PTC conditions should we require? List them by category.', icon: 'list-checks' });
        chips.push({ label: 'Approval Recommendation', prompt: 'Based on all available data, should we approve, conditionally approve, or decline this deal? Provide a structured recommendation with supporting rationale.', icon: 'check-circle' });
      }
      if (deal.stage === 'conditional_approval') {
        chips.push({ label: 'Draft Conditional Approval', prompt: 'Draft a professional conditional approval letter for the borrower. Include the approved loan terms and list all outstanding conditions that must be satisfied before closing.', icon: 'file-text' });
        chips.push({ label: 'Outstanding Conditions', prompt: 'Summarize all outstanding conditions in plain language. Which are highest priority and what documentation is needed for each?', icon: 'clipboard-list' });
      }
      if (['approved', 'clear_to_close'].includes(deal.stage)) {
        chips.push({ label: 'Draft Approval Letter', prompt: 'Draft a formal loan approval letter for the borrower with all approved terms, closing instructions, and next steps.', icon: 'file-check' });
        chips.push({ label: 'Closing Checklist', prompt: 'What items need to be completed before we can close this loan? List them in priority order.', icon: 'check-square' });
      }
      if (deal.stage === 'application') {
        chips.push({ label: 'Initial Screening', prompt: 'Perform an initial screening of this deal. Does it meet standard underwriting criteria? What additional information do we need before moving to processing?', icon: 'search' });
      }
      if (deal.loanPurpose === 'fix_and_flip' || deal.productType === 'fix_and_flip') {
        chips.push({ label: 'ARV Analysis', prompt: 'Analyze the ARV and ARV-LTV for this fix-and-flip deal. Is the rehab budget reasonable relative to the ARV? What is the maximum loan amount we should consider?', icon: 'trending-up' });
      }
      if (deal.loanPurpose === 'construction' || deal.productType === 'construction') {
        chips.push({ label: 'Draw Schedule Review', prompt: 'Review the construction budget and suggest a draw schedule structure. What milestones should trigger each draw release?', icon: 'layers' });
      }

      return { chips, stage: deal.stage };
    }),

  /**
   * Generate a full investment memo PDF for a deal.
   * Uses the LLM to produce structured memo content, then renders it with
   * pdfkit and uploads the PDF to S3, returning a public URL.
   */
  generateDealMemo: protectedProcedure
    .input(z.object({ dealId: z.number().int() }))
    .mutation(async ({ ctx, input }) => {
      await requireModule(ctx, 'copilotAccess');
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      // 1. Load deal
      const [deal] = await db.select().from(deals)
        .where(and(eq(deals.id, input.dealId), eq(deals.tenantId, Number(ctx.user.tenantId!))))
        .limit(1);
      if (!deal) throw new TRPCError({ code: 'NOT_FOUND', message: 'Deal not found' });
      // 2. Load conditions
      const conditions = await db.select({
        title: dealConditions.title,
        status: dealConditions.status,
        conditionType: dealConditions.conditionType,
        category: dealConditions.category,
      }).from(dealConditions)
        .where(and(eq(dealConditions.dealId, input.dealId), eq(dealConditions.tenantId, Number(ctx.user.tenantId!))))
        .limit(30);
      // 3. Load comparables
      const comparables = await db.select({
        loanNumber: deals.loanNumber,
        loanAmount: deals.loanAmount,
        interestRate: deals.interestRate,
        termMonths: deals.termMonths,
        ltv: deals.ltv,
        propertyType: deals.propertyType,
        loanPurpose: deals.loanPurpose,
        creditScore: deals.creditScore,
        fundedDate: deals.fundedDate,
      }).from(deals)
        .where(and(
          eq(deals.tenantId, Number(ctx.user.tenantId!)),
          eq(deals.productType, deal.productType ?? 'bridge'),
          inArray(deals.stage, ['funded', 'approved', 'clear_to_close'])
        ))
        .orderBy(desc(deals.fundedDate))
        .limit(5);
      // 4. Compute metrics
      const loanAmt = parseFloat(deal.loanAmount?.toString() ?? '0');
      const propVal = parseFloat(deal.propertyValue?.toString() ?? '0');
      const arv = parseFloat(deal.arv?.toString() ?? '0');
      const computedLtv = deal.ltv ? parseFloat(deal.ltv.toString())
        : propVal > 0 ? Math.round((loanAmt / propVal) * 10000) / 100 : null;
      const computedArvLtv = deal.arvLtv ? parseFloat(deal.arvLtv.toString())
        : arv > 0 ? Math.round((loanAmt / arv) * 10000) / 100 : null;
      const borrowerName = `${deal.borrowerFirstName ?? ''} ${deal.borrowerLastName ?? ''}`.trim() || 'Borrower';
      const loanNumber = deal.loanNumber ?? `DEAL-${deal.id}`;
      // 5. Ask LLM to generate structured memo content
      const memoPrompt = `You are an expert private lending investment memo writer.
Generate a comprehensive investment memo for the following deal. Return ONLY a JSON object with this exact structure:
{
  "executiveSummary": "2-3 sentence summary of the deal",
  "borrowerProfile": "3-4 sentences about borrower strength, experience, and creditworthiness",
  "propertyAnalysis": "3-4 sentences about the property, location, and collateral quality",
  "riskFactors": ["risk 1", "risk 2", "risk 3"],
  "mitigants": ["mitigant 1", "mitigant 2", "mitigant 3"],
  "comparableTransactions": "2-3 sentences comparing to similar funded deals",
  "recommendedTerms": "2-3 sentences on recommended loan terms and any conditions",
  "recommendation": "APPROVE | CONDITIONAL APPROVE | DECLINE",
  "recommendationRationale": "1-2 sentences justifying the recommendation"
}

DEAL DATA:
- Loan: ${loanNumber} | Borrower: ${borrowerName}${deal.borrowerCompany ? ` (${deal.borrowerCompany})` : ''}
- Product: ${deal.productType ?? 'N/A'} | Purpose: ${deal.loanPurpose ?? 'N/A'} | Stage: ${deal.stage}
- Amount: $${loanAmt.toLocaleString()} | Rate: ${deal.interestRate ? parseFloat(deal.interestRate.toString()).toFixed(2) + '%' : 'N/A'} | Term: ${deal.termMonths ?? 'N/A'} months
- Property: ${deal.propertyAddress ?? 'N/A'}${deal.propertyCity ? ', ' + deal.propertyCity : ''}${deal.propertyState ? ', ' + deal.propertyState : ''}
- Property Type: ${deal.propertyType ?? 'N/A'} | As-Is Value: ${propVal > 0 ? '$' + propVal.toLocaleString() : 'N/A'} | ARV: ${arv > 0 ? '$' + arv.toLocaleString() : 'N/A'}
- LTV: ${computedLtv != null ? computedLtv.toFixed(1) + '%' : 'N/A'} | ARV-LTV: ${computedArvLtv != null ? computedArvLtv.toFixed(1) + '%' : 'N/A'}
- Credit Score: ${deal.creditScore ?? 'N/A'} | DSCR: ${deal.dscr ? parseFloat(deal.dscr.toString()).toFixed(2) : 'N/A'}
- Conditions: ${conditions.length} total (${conditions.filter(c => c.status === 'outstanding').length} outstanding)
- Comparables: ${comparables.length} similar funded deals in portfolio
- UW Notes: ${deal.uwNotes ?? 'None'}`;
      const llmResp = await invokeLLM({
        messages: [
          { role: 'system', content: 'You are a private lending investment memo writer. Always respond with valid JSON only.' },
          { role: 'user', content: memoPrompt },
        ],
        response_format: { type: 'json_schema', json_schema: {
          name: 'deal_memo',
          strict: true,
          schema: {
            type: 'object',
            properties: {
              executiveSummary: { type: 'string' },
              borrowerProfile: { type: 'string' },
              propertyAnalysis: { type: 'string' },
              riskFactors: { type: 'array', items: { type: 'string' } },
              mitigants: { type: 'array', items: { type: 'string' } },
              comparableTransactions: { type: 'string' },
              recommendedTerms: { type: 'string' },
              recommendation: { type: 'string' },
              recommendationRationale: { type: 'string' },
            },
            required: ['executiveSummary','borrowerProfile','propertyAnalysis','riskFactors','mitigants','comparableTransactions','recommendedTerms','recommendation','recommendationRationale'],
            additionalProperties: false,
          },
        }},
      });
      const rawContent = llmResp.choices[0]?.message?.content ?? '{}';
      let memo: Record<string, any>;
      try { memo = JSON.parse(rawContent); } catch { memo = { executiveSummary: rawContent }; }
      // 6. Render PDF with pdfkit
      const generatedDate = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
      const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
        const doc = new PDFDocument({ margin: 55, size: 'LETTER' });
        const chunks: Buffer[] = [];
        doc.on('data', (c: Buffer) => chunks.push(c));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);
        const W = doc.page.width - 110; // usable width
        const navy = '#1e3a5f';
        const gold = '#c9a84c';
        const gray = '#6b7280';
        const lightGray = '#f3f4f6';
        // Header band
        doc.rect(0, 0, doc.page.width, 72).fill(navy);
        doc.fillColor('white').fontSize(20).font('Helvetica-Bold').text('INVESTMENT MEMO', 55, 14, { width: W });
        doc.fontSize(10).font('Helvetica').text(`${loanNumber}  ·  ${borrowerName}  ·  ${generatedDate}`, 55, 42, { width: W });
        let y = 90;
        const sectionHeader = (title: string) => {
          if (y > 680) { doc.addPage(); y = 55; }
          doc.rect(55, y, W, 20).fill(navy);
          doc.fillColor('white').fontSize(10).font('Helvetica-Bold').text(title.toUpperCase(), 60, y + 5, { width: W - 10 });
          y += 28;
        };
        const bodyText = (text: string) => {
          if (y > 680) { doc.addPage(); y = 55; }
          doc.fillColor('#1a1a1a').fontSize(9).font('Helvetica').text(text, 55, y, { width: W, lineGap: 2 });
          y += doc.heightOfString(text, { width: W, lineGap: 2 }) + 10;
        };
        const bulletList = (items: string[]) => {
          for (const item of items) {
            if (y > 680) { doc.addPage(); y = 55; }
            doc.fillColor(gold).fontSize(9).font('Helvetica-Bold').text('▸', 55, y, { width: 12 });
            doc.fillColor('#1a1a1a').font('Helvetica').text(item, 72, y, { width: W - 17, lineGap: 2 });
            y += doc.heightOfString(item, { width: W - 17, lineGap: 2 }) + 6;
          }
        };
        const kv = (label: string, value: string, x2 = 200) => {
          if (y > 680) { doc.addPage(); y = 55; }
          doc.fillColor(gray).fontSize(8).font('Helvetica-Bold').text(label, 55, y, { width: x2 - 55 });
          doc.fillColor('#1a1a1a').fontSize(9).font('Helvetica').text(value, x2, y, { width: W - (x2 - 55) });
          y += 15;
        };
        // Deal Summary table
        sectionHeader('Deal Summary');
        kv('Loan Number', loanNumber);
        kv('Borrower', borrowerName + (deal.borrowerCompany ? ` — ${deal.borrowerCompany}` : ''));
        kv('Product / Purpose', `${deal.productType ?? '—'} / ${deal.loanPurpose ?? '—'}`);
        kv('Loan Amount', `$${loanAmt.toLocaleString()}`);
        kv('Interest Rate', deal.interestRate ? `${parseFloat(deal.interestRate.toString()).toFixed(2)}%` : '—');
        kv('Term', deal.termMonths ? `${deal.termMonths} months` : '—');
        kv('Property', `${deal.propertyAddress ?? '—'}${deal.propertyCity ? ', ' + deal.propertyCity : ''}${deal.propertyState ? ', ' + deal.propertyState : ''}`);
        kv('Property Type', deal.propertyType ?? '—');
        kv('As-Is Value / ARV', `${propVal > 0 ? '$' + propVal.toLocaleString() : '—'} / ${arv > 0 ? '$' + arv.toLocaleString() : '—'}`);
        kv('LTV / ARV-LTV', `${computedLtv != null ? computedLtv.toFixed(1) + '%' : '—'} / ${computedArvLtv != null ? computedArvLtv.toFixed(1) + '%' : '—'}`);
        kv('Credit Score', deal.creditScore?.toString() ?? '—');
        kv('Stage', deal.stage.replace(/_/g, ' ').toUpperCase());
        y += 6;
        // Executive Summary
        sectionHeader('Executive Summary');
        bodyText(memo.executiveSummary ?? '');
        // Borrower Profile
        sectionHeader('Borrower Profile');
        bodyText(memo.borrowerProfile ?? '');
        // Property & Collateral
        sectionHeader('Property & Collateral Analysis');
        bodyText(memo.propertyAnalysis ?? '');
        // Risk Factors & Mitigants
        sectionHeader('Risk Factors');
        bulletList(Array.isArray(memo.riskFactors) ? memo.riskFactors : []);
        sectionHeader('Risk Mitigants');
        bulletList(Array.isArray(memo.mitigants) ? memo.mitigants : []);
        // Comparable Transactions
        if (comparables.length > 0) {
          sectionHeader('Comparable Transactions');
          bodyText(memo.comparableTransactions ?? '');
          // Mini table of comps
          const colW = Math.floor(W / 5);
          const headers = ['Loan #', 'Amount', 'Rate', 'LTV', 'Type'];
          doc.rect(55, y, W, 16).fill(lightGray);
          headers.forEach((h, i) => {
            doc.fillColor(navy).fontSize(7.5).font('Helvetica-Bold')
              .text(h, 55 + i * colW, y + 4, { width: colW });
          });
          y += 18;
          for (const c of comparables) {
            if (y > 700) { doc.addPage(); y = 55; }
            const row = [
              c.loanNumber ?? '—',
              c.loanAmount ? `$${parseFloat(c.loanAmount.toString()).toLocaleString()}` : '—',
              c.interestRate ? `${parseFloat(c.interestRate.toString()).toFixed(2)}%` : '—',
              c.ltv ? `${parseFloat(c.ltv.toString()).toFixed(1)}%` : '—',
              c.propertyType ?? '—',
            ];
            row.forEach((v, i) => {
              doc.fillColor('#1a1a1a').fontSize(8).font('Helvetica')
                .text(v, 55 + i * colW, y, { width: colW });
            });
            y += 14;
          }
          y += 8;
        }
        // Recommended Terms
        sectionHeader('Recommended Terms & Conditions');
        bodyText(memo.recommendedTerms ?? '');
        // Recommendation box
        y += 4;
        if (y > 640) { doc.addPage(); y = 55; }
        const recColor = (memo.recommendation ?? '').includes('DECLINE') ? '#dc2626'
          : (memo.recommendation ?? '').includes('CONDITIONAL') ? '#d97706' : '#16a34a';
        doc.rect(55, y, W, 50).fill(recColor);
        doc.fillColor('white').fontSize(14).font('Helvetica-Bold')
          .text(memo.recommendation ?? 'PENDING REVIEW', 65, y + 8, { width: W - 20 });
        doc.fontSize(8.5).font('Helvetica')
          .text(memo.recommendationRationale ?? '', 65, y + 28, { width: W - 20 });
        y += 62;
        // Footer
        doc.fillColor(gray).fontSize(7).font('Helvetica')
          .text(`CONFIDENTIAL — Generated by LendAutomate AI  ·  ${generatedDate}  ·  For internal use only`, 55, doc.page.height - 35, { width: W, align: 'center' });
        doc.end();
      });
      // 7. Upload to S3
      const suffix = Date.now().toString(36);
      const fileKey = `deal-memos/${ctx.user.tenantId!}/${loanNumber.replace(/[^a-zA-Z0-9-]/g, '-')}-memo-${suffix}.pdf`;
      const { url } = await storagePut(fileKey, pdfBuffer, 'application/pdf');
      // 8. Persist memo record to deal_memos table
      try {
        const db2 = await getDb();
        if (db2) {
          await db2.insert(dealMemos).values({
            dealId: input.dealId,
            tenantId: ctx.user.tenantId!,
            generatedBy: ctx.user.id,
            memoUrl: url,
            dealStage: deal.stage,
            loanAmount: deal.loanAmount?.toString() ?? null,
          });
        }
      } catch (e) {
        console.error('[generateDealMemo] Failed to save memo record:', e);
      }
      return { success: true, url, loanNumber, borrowerName };
    }),

  getDealMemos: protectedProcedure
    .input(z.object({ dealId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      const memos = await db
        .select()
        .from(dealMemos)
        .where(and(eq(dealMemos.dealId, input.dealId), eq(dealMemos.tenantId, Number(ctx.user.tenantId!))))
        .orderBy(desc(dealMemos.createdAt))
        .limit(20);
      return memos;
    }),

  /**
   * Draft a collections demand notice for a delinquent loan using AI
   * Roadmap Item #4: Collections Email Drafting
   */
  draftCollectionsNotice: protectedProcedure
    .input(z.object({
      loanId: z.number().int(),
      noticeType: z.enum(['first_notice', 'second_notice', 'final_demand', 'workout_proposal']),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });

      // Fetch loan
      const loanRows = await db.select().from(loans).where(
        and(eq(loans.id, input.loanId), eq(loans.tenantId, Number(ctx.user.tenantId!)))
      ).limit(1);
      if (!loanRows.length) throw new TRPCError({ code: 'NOT_FOUND', message: 'Loan not found' });
      const loan = loanRows[0];

      const borrowerName = `${loan.borrowerFirstName ?? ''} ${loan.borrowerLastName ?? ''}`.trim() || 'Borrower';
      const principal = parseFloat(loan.currentPrincipal ?? loan.originalPrincipal ?? '0');
      const dpd = loan.daysDelinquent ?? 0;
      const nextPayAmt = parseFloat(loan.nextPaymentAmount ?? '0');
      const accruedInterest = parseFloat(loan.accruedInterest ?? '0');
      const totalOwed = nextPayAmt + accruedInterest;

      const noticeLabels: Record<string, string> = {
        first_notice: 'First Notice of Delinquency',
        second_notice: 'Second Notice of Delinquency',
        final_demand: 'Final Demand Letter',
        workout_proposal: 'Workout / Forbearance Proposal',
      };
      const noticeLabel = noticeLabels[input.noticeType];
      const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

      const systemPrompt = `You are an expert private lending collections attorney drafting formal borrower notices.
Always write in a professional, firm, yet respectful tone. Include all key financial details.
Return ONLY the letter body — no JSON, no markdown, no preamble.`;

      const userPrompt = `Draft a "${noticeLabel}" for the following delinquent loan.

Date: ${today}
Borrower: ${borrowerName}
Loan Number: ${loan.loanNumber ?? `LOAN-${loan.id}`}
Property Address: ${loan.propertyAddress ?? 'N/A'}
Original Principal: $${parseFloat(loan.originalPrincipal ?? '0').toLocaleString()}
Current Outstanding Balance: $${principal.toLocaleString()}
Days Past Due: ${dpd}
Total Amount Now Due: $${totalOwed.toLocaleString()}
Next Payment Amount: $${nextPayAmt.toLocaleString()}
Accrued Interest: $${accruedInterest.toLocaleString()}
Loan Status: ${loan.status}

The letter should:
- Open with the notice type and date
- State the delinquency facts clearly
- Specify the exact amount due and deadline to cure (10 business days for first/second notice, 5 for final demand)
- For workout_proposal: propose a 6-month forbearance with catch-up schedule
- Include a professional closing with contact information placeholder [CONTACT_INFO]
- End with a signature block for [LENDER_NAME], Private Lending`;

      const llmResp = await invokeLLM({
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      });

      const draftText = llmResp.choices[0]?.message?.content ?? 'Unable to generate draft.';
      return {
        success: true,
        draftText,
        noticeType: input.noticeType,
        noticeLabel,
        borrowerName,
        loanNumber: loan.loanNumber ?? `LOAN-${loan.id}`,
      };
    }),

  // ─── Risk Score History (sparkline) ────────────────────────────────────────
  getLoanRiskHistory: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN' });
      const db = await requireDb();
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const history = await db
        .select({
          id: loanRiskHistory.id,
          riskScore: loanRiskHistory.riskScore,
          scoredAt: loanRiskHistory.scoredAt,
        })
        .from(loanRiskHistory)
        .where(
          and(
            eq(loanRiskHistory.loanId, input.loanId),
            eq(loanRiskHistory.tenantId, tenantId),
            gte(loanRiskHistory.scoredAt, thirtyDaysAgo)
          )
        )
        .orderBy(loanRiskHistory.scoredAt);
      return history;
    }),

  // ─── Lead Qualification Re-score (on-demand) ────────────────────────────────
  rescoreLeadQualification: protectedProcedure
    .input(z.object({ leadId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN' });
      const db = await requireDb();

      const [lead] = await db
        .select()
        .from(leads)
        .where(and(eq(leads.id, input.leadId), eq(leads.tenantId, tenantId)))
        .limit(1);
      if (!lead) throw new TRPCError({ code: 'NOT_FOUND', message: 'Lead not found' });

      // Rule-based scoring (same algorithm as nightly cron)
      let score = 5;
      if (lead.priority === 'urgent') score += 2;
      else if (lead.priority === 'high') score += 1;
      else if (lead.priority === 'low') score -= 1;

      const ltvNum = parseFloat(String(lead.ltv ?? 0));
      if (ltvNum > 0) {
        if (ltvNum <= 60) score += 1.5;
        else if (ltvNum <= 70) score += 1;
        else if (ltvNum > 80 && ltvNum <= 90) score -= 1;
        else if (ltvNum > 90) score -= 2;
      }

      const creditNum = lead.creditScore ?? 0;
      if (creditNum >= 720) score += 1;
      else if (creditNum >= 680) score += 0.5;
      else if (creditNum > 0 && creditNum < 600) score -= 1;

      const amountNum = parseFloat(String(lead.requestedAmount ?? 0));
      if (amountNum >= 100000 && amountNum <= 10000000) score += 0.5;

      // Completeness bonus
      let completeness = 0;
      if (lead.requestedAmount) completeness++;
      if (lead.propertyValue) completeness++;
      if (lead.ltv) completeness++;
      if (lead.creditScore) completeness++;
      if (lead.email) completeness++;
      if (lead.phone) completeness++;
      if (lead.propertyType) completeness++;
      if (lead.loanPurpose) completeness++;
      if (completeness >= 7) score += 1;
      else if (completeness <= 2) score -= 1;

      const finalScore = Math.min(10, Math.max(1, Math.round(score)));
      const now = new Date();
      await db.update(leads).set({ qualScore: finalScore, qualScoredAt: now }).where(eq(leads.id, lead.id));
      // Threshold alert: notify assigned loan officer if score is below per-tenant threshold
      const settings = await getTenantSettings(tenantId);
      const qualThreshold = settings?.leadQualScoreAlertThreshold ?? 4;
      if (finalScore < qualThreshold && lead.assignedTo) {
        const borrowerName = `${lead.firstName} ${lead.lastName}`;
        await db.insert(lenderNotifications).values({
          tenantId,
          userId: lead.assignedTo,
          type: 'lead_qual_score_alert',
          title: `Low Qualification Score: ${borrowerName}`,
          body: `Lead "${borrowerName}" received a qualification score of ${finalScore}/10, which is below your alert threshold of ${qualThreshold}. Review this lead to determine next steps.`,
          url: `/leads/${lead.id}`,
          priority: finalScore <= 2 ? 'high' : 'normal',
        }).catch(() => { /* non-fatal */ });
        // Also send email to assigned loan officer
        const { sendEmail } = await import('../_core/email');
        const [officer] = await db.select({ email: users.email, name: users.name }).from(users).where(eq(users.id, lead.assignedTo)).limit(1);
        if (officer?.email) {
          await sendEmail({
            to: officer.email,
            subject: `⚠️ Low Lead Score Alert: ${borrowerName} (${finalScore}/10)`,
            html: `<p>Hi ${officer.name ?? 'there'},</p><p>Lead <strong>${borrowerName}</strong> received an AI qualification score of <strong>${finalScore}/10</strong>, which is below your alert threshold of ${qualThreshold}.</p><p><a href="${process.env.VITE_FRONTEND_FORGE_API_URL ?? ''}/leads/${lead.id}">Review this lead →</a></p><p style="color:#888;font-size:12px">This alert was sent by LendAutomate AI Scoring Engine.</p>`,
          }).catch(() => { /* non-fatal */ });
        }
      }
      return { qualScore: finalScore, qualScoredAt: now };
    }),

  // ─── Bulk AI Draft Notices (all 14+ DPD cases) ─────────────────────────────
  bulkDraftCollectionsNotices: protectedProcedure
    .input(z.object({
      loanIds: z.array(z.number().int().positive()),
      noticeType: z.enum(['first_notice', 'second_notice', 'final_demand', 'workout_proposal']).default('first_notice'),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN' });
      const db = await requireDb();

      const results: Array<{ loanId: number; loanNumber: string; borrowerName: string; draftText: string; success: boolean; error?: string }> = [];

      for (const loanId of input.loanIds) {
        try {
          const [loan] = await db
            .select({
              id: loans.id,
              loanNumber: loans.loanNumber,
              borrowerFirstName: loans.borrowerFirstName,
              borrowerLastName: loans.borrowerLastName,
              currentPrincipal: loans.currentPrincipal,
              daysDelinquent: loans.daysDelinquent,
              status: loans.status,
              interestRate: loans.interestRate,
            })
            .from(loans)
            .where(and(eq(loans.id, loanId), eq(loans.tenantId, tenantId)))
            .limit(1);

          if (!loan) {
            results.push({ loanId, loanNumber: '', borrowerName: '', draftText: '', success: false, error: 'Loan not found' });
            continue;
          }

          const borrowerName = `${loan.borrowerFirstName} ${loan.borrowerLastName}`;
          const outstanding = parseFloat(String(loan.currentPrincipal ?? 0));
          const dpd = loan.daysDelinquent ?? 0;
          const rate = parseFloat(String(loan.interestRate ?? 0));
          const monthlyInterest = (outstanding * (rate / 100)) / 12;

          const noticeLabels: Record<string, string> = {
            first_notice: 'First Notice of Default',
            second_notice: 'Second Notice of Default',
            final_demand: 'Final Demand Letter',
            workout_proposal: 'Workout Proposal',
          };
          const noticeLabel = noticeLabels[input.noticeType] ?? 'Notice of Default';

          const systemPrompt = `You are a collections specialist at a private lending firm. Draft a professional, legally-appropriate ${noticeLabel} for a delinquent borrower. Be firm but professional. Do not include actual legal advice.`;
          const userPrompt = `Draft a ${noticeLabel} for:
- Borrower: ${borrowerName}
- Loan Number: ${loan.loanNumber}
- Outstanding Balance: $${outstanding.toLocaleString('en-US', { minimumFractionDigits: 2 })}
- Days Past Due: ${dpd}
- Monthly Interest Accruing: ~$${monthlyInterest.toLocaleString('en-US', { minimumFractionDigits: 2 })}/month
- Loan Status: ${loan.status}

Write a complete, ready-to-send letter. Include date placeholder [DATE], reference number [REF], and contact info placeholder [CONTACT_INFO].`;

          const llmResp = await invokeLLM({
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
          });

          const draftText = llmResp.choices[0]?.message?.content ?? 'Unable to generate draft.';
          results.push({ loanId, loanNumber: loan.loanNumber, borrowerName, draftText, success: true });
        } catch (err: any) {
          results.push({ loanId, loanNumber: '', borrowerName: '', draftText: '', success: false, error: err?.message ?? 'Unknown error' });
        }
      }

      return {
        total: input.loanIds.length,
        succeeded: results.filter(r => r.success).length,
        failed: results.filter(r => !r.success).length,
        results,
      };
    }),

  // ─── Bulk Re-score Leads (all unscored/active leads for current tenant) ────────
  bulkRescoreLeads: protectedProcedure
    .mutation(async ({ ctx }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN' });
      const { runLeadQualificationScoringCronForTenant } = await import('../lead-qualification-scoring-cron');
      const result = await runLeadQualificationScoringCronForTenant(tenantId);
      return { scored: result.scored, alerted: result.alerted };
    }),

  // ─── Get Risk History CSV (90-day history for a loan) ─────────────────────────
  getRiskHistoryCSV: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: 'FORBIDDEN' });
      const db = await requireDb();
      const ninetyDaysAgo = new Date();
      ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
      const history = await db
        .select({
          riskScore: loanRiskHistory.riskScore,
          scoredAt: loanRiskHistory.scoredAt,
        })
        .from(loanRiskHistory)
        .where(
          and(
            eq(loanRiskHistory.loanId, input.loanId),
            eq(loanRiskHistory.tenantId, tenantId),
            gte(loanRiskHistory.scoredAt, ninetyDaysAgo)
          )
        )
        .orderBy(loanRiskHistory.scoredAt);
      // Get loan number for filename
      const [loan] = await db
        .select({ loanNumber: loans.loanNumber })
        .from(loans)
        .where(and(eq(loans.id, input.loanId), eq(loans.tenantId, tenantId)))
        .limit(1);
      if (!loan) throw new TRPCError({ code: 'NOT_FOUND' });
      // Build CSV string
      const rows = ['Date,Risk Score'];
      for (const h of history) {
        const date = new Date(h.scoredAt).toISOString().split('T')[0];
        rows.push(`${date},${h.riskScore}`);
      }
      return {
        csv: rows.join('\n'),
        filename: `risk-history-${loan.loanNumber}.csv`,
        rowCount: history.length,
      };
    }),
});
