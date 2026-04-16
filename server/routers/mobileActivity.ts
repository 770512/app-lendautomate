import { protectedProcedure } from "../_core/trpc";
import { z } from "zod";
import { requireDb } from "../db";
import { TRPCError } from "@trpc/server";

const ActivityFilterSchema = z.object({
  dealId: z.number(),
  types: z
    .array(z.enum(["note", "document", "status", "condition", "comment"]))
    .optional(),
  limit: z.number().default(50),
  offset: z.number().default(0),
});

export const mobileActivityRouter = {
  // Get activity feed for a deal
  getActivityFeed: protectedProcedure
    .input(ActivityFilterSchema)
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      try {
        // Verify deal ownership
        const deal = await db.query.deals.findFirst({
          where: (deals: any, { eq, and }) =>
            and(
              eq(deals.id, input.dealId),
              eq(deals.tenantId, Number(ctx.user.tenantId!))
            ),
        });

        if (!deal) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Deal not found",
          });
        }

        // Build activity feed from multiple sources
        const activities = [];

        // Get notes
        const notes = await db.query.dealNotes.findMany({
          where: (notes: any, { eq }) => eq(notes.dealId, input.dealId),
          orderBy: (notes: any, { desc }) => desc(notes.createdAt),
          limit: input.limit,
          offset: input.offset,
        });

        notes.forEach((note: any) => {
          if (!input.types || input.types.includes("note")) {
            activities.push({
              id: `note-${note.id}`,
              type: "note",
              dealId: input.dealId,
              title: "Note Added",
              description: note.content,
              metadata: {
                noteId: note.id,
                hasPhotos: note.photoUrls && note.photoUrls.length > 0,
              },
              createdBy: note.createdBy,
              createdAt: note.createdAt,
              timestamp: note.createdAt.getTime(),
            });
          }
        });

        // Get documents
        const documents = await (db.query as any).documents.findMany({
          where: (docs: any, { eq }) => eq(docs.dealId, input.dealId),
          orderBy: (docs: any, { desc }) => desc(docs.uploadedAt),
          limit: input.limit,
          offset: input.offset,
        });

        documents.forEach((doc: any) => {
          if (!input.types || input.types.includes("document")) {
            activities.push({
              id: `doc-${doc.id}`,
              type: "document",
              dealId: input.dealId,
              title: "Document Uploaded",
              description: `${doc.documentType}: ${doc.fileName}`,
              metadata: {
                documentId: doc.id,
                documentType: doc.documentType,
                fileSize: doc.fileSize,
              },
              createdBy: doc.uploadedBy,
              createdAt: doc.uploadedAt,
              timestamp: doc.uploadedAt.getTime(),
            });
          }
        });

        // Get status changes
        const statusChanges = await (db.query as any).dealStatusHistory.findMany({
          where: (history: any, { eq }) => eq(history.dealId, input.dealId),
          orderBy: (history: any, { desc }) => desc(history.changedAt),
          limit: input.limit,
          offset: input.offset,
        });

        statusChanges.forEach((change: any) => {
          if (!input.types || input.types.includes("status")) {
            activities.push({
              id: `status-${change.id}`,
              type: "status",
              dealId: input.dealId,
              title: "Status Changed",
              description: `Status changed from ${change.previousStatus} to ${change.newStatus}`,
              metadata: {
                previousStatus: change.previousStatus,
                newStatus: change.newStatus,
              },
              createdBy: change.changedBy,
              createdAt: change.changedAt,
              timestamp: change.changedAt.getTime(),
            });
          }
        });

        // Get condition updates
        const conditionUpdates = await (db.query as any).dealConditionHistory.findMany({
          where: (history: any, { eq }) => eq(history.dealId, input.dealId),
          orderBy: (history: any, { desc }) => desc(history.updatedAt),
          limit: input.limit,
          offset: input.offset,
        });

        conditionUpdates.forEach((update: any) => {
          if (!input.types || input.types.includes("condition")) {
            activities.push({
              id: `condition-${update.id}`,
              type: "condition",
              dealId: input.dealId,
              title: "Condition Updated",
              description: `${update.conditionName}: ${update.previousStatus} → ${update.newStatus}`,
              metadata: {
                conditionId: update.conditionId,
                previousStatus: update.previousStatus,
                newStatus: update.newStatus,
              },
              createdBy: update.updatedBy,
              createdAt: update.updatedAt,
              timestamp: update.updatedAt.getTime(),
            });
          }
        });

        // Sort by timestamp descending
        activities.sort((a, b) => b.timestamp - a.timestamp);

        return {
          activities: activities.slice(0, input.limit),
          total: activities.length,
          hasMore: activities.length > input.limit,
        };
      } catch (error) {
        console.error("Get activity feed error:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to fetch activity feed",
        });
      }
    }),

  // Get activity summary for dashboard
  getActivitySummary: protectedProcedure
    .input(z.object({ dealId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      try {
        // Verify deal ownership
        const deal = await db.query.deals.findFirst({
          where: (deals: any, { eq, and }) =>
            and(
              eq(deals.id, input.dealId),
              eq(deals.tenantId, Number(ctx.user.tenantId!))
            ),
        });

        if (!deal) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Deal not found",
          });
        }

        // Get counts for each activity type
        const notesCount = await db.query.dealNotes.findMany({
          where: (notes: any, { eq }) => eq(notes.dealId, input.dealId),
        });

        const documentsCount = await (db.query as any).documents.findMany({
          where: (docs: any, { eq }) => eq(docs.dealId, input.dealId),
        });

        const statusChangesCount = await (db.query as any).dealStatusHistory.findMany({
          where: (history: any, { eq }) => eq(history.dealId, input.dealId),
        });

        const conditionUpdatesCount =
          await (db.query as any).dealConditionHistory.findMany({
            where: (history: any, { eq }) => eq(history.dealId, input.dealId),
          });

        // Get most recent activity
        const recentActivities = [];

        if (notesCount.length > 0) {
          recentActivities.push({
            type: "note",
            count: notesCount.length,
            lastUpdated: notesCount[0].createdAt,
          });
        }

        if (documentsCount.length > 0) {
          recentActivities.push({
            type: "document",
            count: documentsCount.length,
            lastUpdated: documentsCount[0].uploadedAt,
          });
        }

        if (statusChangesCount.length > 0) {
          recentActivities.push({
            type: "status",
            count: statusChangesCount.length,
            lastUpdated: statusChangesCount[0].changedAt,
          });
        }

        if (conditionUpdatesCount.length > 0) {
          recentActivities.push({
            type: "condition",
            count: conditionUpdatesCount.length,
            lastUpdated: conditionUpdatesCount[0].updatedAt,
          });
        }

        return {
          dealId: input.dealId,
          summary: {
            totalNotes: notesCount.length,
            totalDocuments: documentsCount.length,
            totalStatusChanges: statusChangesCount.length,
            totalConditionUpdates: conditionUpdatesCount.length,
            totalActivities:
              notesCount.length +
              documentsCount.length +
              statusChangesCount.length +
              conditionUpdatesCount.length,
          },
          recentActivities: recentActivities.sort(
            (a, b) =>
              new Date(b.lastUpdated).getTime() -
              new Date(a.lastUpdated).getTime()
          ),
        };
      } catch (error) {
        console.error("Get activity summary error:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to fetch activity summary",
        });
      }
    }),
};
