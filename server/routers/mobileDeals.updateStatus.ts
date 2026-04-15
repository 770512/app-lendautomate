import { z } from 'zod';
import { protectedProcedure } from '../_core/trpc';
import { requireDb } from "../db";
import { eq, and } from 'drizzle-orm';
import { deals } from '../../drizzle/schema';

const updateStatusSchema = z.object({
  dealId: z.number(),
  status: z.string(),
  notes: z.string().optional(),
});

export const updateStatusProcedure = protectedProcedure
  .input(updateStatusSchema)
  .mutation(async ({ ctx, input }) => {
    const db = await requireDb();
    try {
      const { dealId, status, notes } = input;
      const userId = ctx.user.id;
      const tenantId = ctx.user.tenantId!;

      // Verify deal belongs to user's tenant
      const deal = await db.query.deals.findFirst({
        where: and(
          eq(deals.id, dealId),
          eq(deals.tenantId, tenantId)
        ),
      });

      if (!deal) {
        throw new Error('Deal not found or access denied');
      }

      // Update deal status
      const updatedDeal = await db
        .update(deals)
        .set({
          status,
          updatedAt: new Date(),
        })
        .where(eq(deals.id, dealId))
        .returning();

      // Log activity if notes provided
      if (notes) {
        // TODO: Add to deal activity log
        console.log(`Deal ${dealId} status updated to ${status}: ${notes}`);
      }

      return {
        success: true,
        deal: updatedDeal[0],
      };
    } catch (error) {
      console.error('Error updating deal status:', error);
      throw error;
    }
  });
