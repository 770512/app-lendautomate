/**
 * Prompt Library Router
 * tRPC procedures for managing custom AI prompts
 */

import { z } from 'zod';
import { protectedProcedure, router } from '../_core/trpc';
import { getDb } from '../db';
import { customPromptLibrary } from '../../drizzle/schema';
import { eq, and, or, like, desc } from 'drizzle-orm';
import { TRPCError } from '@trpc/server';

export const promptLibraryRouter = router({
  /**
   * List all prompts for the current tenant
   */
  list: protectedProcedure
    .input(
      z.object({
        category: z.string().optional(),
        contextType: z.enum(['loan', 'deal', 'lead', 'collection', 'bulk']).optional(),
        search: z.string().optional(),
        isPublic: z.boolean().optional(),
        page: z.number().int().positive().default(1),
        limit: z.number().int().positive().max(100).default(20),
      })
    )
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!db || !ctx.user.tenantId!) throw new TRPCError({ code: 'UNAUTHORIZED' });

      const offset = (input.page - 1) * input.limit;
      const conditions = [eq(customPromptLibrary.tenantId, Number(ctx.user.tenantId!))];

      if (input.category) {
        conditions.push(eq(customPromptLibrary.category, input.category));
      }

      if (input.contextType) {
        conditions.push(eq(customPromptLibrary.contextType, input.contextType));
      }

      if (input.search) {
        conditions.push(
          or(
            like(customPromptLibrary.title, `%${input.search}%`),
            like(customPromptLibrary.description, `%${input.search}%`),
            like(customPromptLibrary.promptText, `%${input.search}%`)
          )
        );
      }

      if (input.isPublic !== undefined) {
        conditions.push(eq(customPromptLibrary.isPublic, input.isPublic));
      }

      const prompts = await db
        .select()
        .from(customPromptLibrary)
        .where(and(...conditions))
        .orderBy(desc(customPromptLibrary.createdAt))
        .limit(input.limit)
        .offset(offset);

      const countResult = await db
        .select({ count: customPromptLibrary.id })
        .from(customPromptLibrary)
        .where(and(...conditions));

      return {
        prompts,
        total: countResult.length,
        page: input.page,
        limit: input.limit,
        pages: Math.ceil(countResult.length / input.limit),
      };
    }),

  /**
   * Get a single prompt by ID
   */
  get: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!db || !ctx.user.tenantId!) throw new TRPCError({ code: 'UNAUTHORIZED' });

      const prompt = await db
        .select()
        .from(customPromptLibrary)
        .where(
          and(
            eq(customPromptLibrary.id, input.id),
            eq(customPromptLibrary.tenantId, Number(ctx.user.tenantId!))
          )
        )
        .limit(1);

      if (!prompt || prompt.length === 0) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Prompt not found' });
      }

      return prompt[0];
    }),

  /**
   * Create a new custom prompt
   */
  create: protectedProcedure
    .input(
      z.object({
        title: z.string().min(1).max(255),
        description: z.string().optional(),
        promptText: z.string().min(1),
        category: z.string().min(1).max(100),
        contextType: z.enum(['loan', 'deal', 'lead', 'collection', 'bulk']),
        isPublic: z.boolean().default(false),
        tags: z.array(z.string()).default([]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!db || !ctx.user.tenantId!) throw new TRPCError({ code: 'UNAUTHORIZED' });

      const result = await db.insert(customPromptLibrary).values({
        tenantId: ctx.user.tenantId!,
        createdBy: ctx.user.id,
        title: input.title,
        description: input.description,
        promptText: input.promptText,
        category: input.category,
        contextType: input.contextType,
        isPublic: input.isPublic,
        tags: input.tags,
        usageCount: 0,
        averageRating: 0,
      });

      const insertedId = (result as any).insertId;
      return { id: insertedId, ...input };
    }),

  /**
   * Update an existing prompt
   */
  update: protectedProcedure
    .input(
      z.object({
        id: z.number().int(),
        title: z.string().min(1).max(255).optional(),
        description: z.string().optional(),
        promptText: z.string().min(1).optional(),
        category: z.string().min(1).max(100).optional(),
        contextType: z.enum(['loan', 'deal', 'lead', 'collection', 'bulk']).optional(),
        isPublic: z.boolean().optional(),
        tags: z.array(z.string()).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!db || !ctx.user.tenantId!) throw new TRPCError({ code: 'UNAUTHORIZED' });

      // Verify ownership
      const existing = await db
        .select()
        .from(customPromptLibrary)
        .where(
          and(
            eq(customPromptLibrary.id, input.id),
            eq(customPromptLibrary.tenantId, Number(ctx.user.tenantId!))
          )
        )
        .limit(1);

      if (!existing || existing.length === 0) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Prompt not found' });
      }

      const updateData: any = {};
      if (input.title !== undefined) updateData.title = input.title;
      if (input.description !== undefined) updateData.description = input.description;
      if (input.promptText !== undefined) updateData.promptText = input.promptText;
      if (input.category !== undefined) updateData.category = input.category;
      if (input.contextType !== undefined) updateData.contextType = input.contextType;
      if (input.isPublic !== undefined) updateData.isPublic = input.isPublic;
      if (input.tags !== undefined) updateData.tags = input.tags;
      updateData.updatedAt = new Date();

      await db
        .update(customPromptLibrary)
        .set(updateData)
        .where(eq(customPromptLibrary.id, input.id));

      return { success: true };
    }),

  /**
   * Delete a prompt
   */
  delete: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!db || !ctx.user.tenantId!) throw new TRPCError({ code: 'UNAUTHORIZED' });

      // Verify ownership
      const existing = await db
        .select()
        .from(customPromptLibrary)
        .where(
          and(
            eq(customPromptLibrary.id, input.id),
            eq(customPromptLibrary.tenantId, Number(ctx.user.tenantId!))
          )
        )
        .limit(1);

      if (!existing || existing.length === 0) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Prompt not found' });
      }

      await db.delete(customPromptLibrary).where(eq(customPromptLibrary.id, input.id));

      return { success: true };
    }),

  /**
   * Increment usage count for a prompt
   */
  incrementUsage: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!db || !ctx.user.tenantId!) throw new TRPCError({ code: 'UNAUTHORIZED' });

      const prompt = await db
        .select()
        .from(customPromptLibrary)
        .where(eq(customPromptLibrary.id, input.id))
        .limit(1);

      if (!prompt || prompt.length === 0) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Prompt not found' });
      }

      const newUsageCount = (prompt[0].usageCount || 0) + 1;

      await db
        .update(customPromptLibrary)
        .set({ usageCount: newUsageCount })
        .where(eq(customPromptLibrary.id, input.id));

      return { usageCount: newUsageCount };
    }),

  /**
   * Rate a prompt and update average rating
   */
  ratePrompt: protectedProcedure
    .input(
      z.object({
        id: z.number().int(),
        rating: z.number().int().min(1).max(5),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!db || !ctx.user.tenantId!) throw new TRPCError({ code: 'UNAUTHORIZED' });

      const prompt = await db
        .select()
        .from(customPromptLibrary)
        .where(eq(customPromptLibrary.id, input.id))
        .limit(1);

      if (!prompt || prompt.length === 0) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Prompt not found' });
      }

      // Simple rating update (in production, you'd track individual ratings)
      const currentRating = parseFloat(prompt[0].averageRating?.toString() || '0');
      const currentUsage = prompt[0].usageCount || 0;
      const newAverage =
        currentUsage === 0
          ? input.rating
          : (currentRating * currentUsage + input.rating) / (currentUsage + 1);

      await db
        .update(customPromptLibrary)
        .set({ averageRating: newAverage })
        .where(eq(customPromptLibrary.id, input.id));

      return { averageRating: newAverage };
    }),

  /**
   * Get popular prompts (most used, highest rated)
   */
  getPopular: protectedProcedure
    .input(
      z.object({
        limit: z.number().int().positive().max(50).default(10),
        contextType: z.enum(['loan', 'deal', 'lead', 'collection', 'bulk']).optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      if (!db || !ctx.user.tenantId!) throw new TRPCError({ code: 'UNAUTHORIZED' });

      const conditions = [
        eq(customPromptLibrary.tenantId, Number(ctx.user.tenantId!)),
        eq(customPromptLibrary.isPublic, true),
      ];

      if (input.contextType) {
        conditions.push(eq(customPromptLibrary.contextType, input.contextType));
      }

      const prompts = await db
        .select()
        .from(customPromptLibrary)
        .where(and(...conditions))
        .orderBy(desc(customPromptLibrary.usageCount))
        .limit(input.limit);

      return prompts;
    }),

  /**
   * Get categories for filtering
   */
  getCategories: protectedProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
    if (!db || !ctx.user.tenantId!) throw new TRPCError({ code: 'UNAUTHORIZED' });

    // Return predefined categories
    return [
      { value: 'collection', label: 'Collection' },
      { value: 'underwriting', label: 'Underwriting' },
      { value: 'risk', label: 'Risk Assessment' },
      { value: 'communication', label: 'Communication' },
      { value: 'analysis', label: 'Analysis' },
      { value: 'custom', label: 'Custom' },
    ];
  }),
});
