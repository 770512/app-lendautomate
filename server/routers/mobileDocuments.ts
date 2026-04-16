import { protectedProcedure, publicProcedure } from "../_core/trpc";
import { z } from "zod";
import { requireDb } from "../db";
import { storagePut, storageGet } from "../storage";
import { TRPCError } from "@trpc/server";

const DocumentUploadSchema = z.object({
  dealId: z.number(),
  documentType: z.enum([
    "appraisal",
    "insurance",
    "title",
    "inspection",
    "other",
  ]),
  fileName: z.string(),
  fileSize: z.number().max(50 * 1024 * 1024), // 50MB max
  mimeType: z.string(),
  base64Data: z.string().optional(), // For offline uploads
});

const DocumentSyncSchema = z.object({
  dealId: z.number(),
  documents: z.array(
    z.object({
      id: z.string().optional(),
      documentType: z.string(),
      fileName: z.string(),
      fileSize: z.number(),
      mimeType: z.string(),
      base64Data: z.string().optional(),
      isLocalOnly: z.boolean().default(false),
      uploadedAt: z.number(),
    })
  ),
});

export const mobileDocumentsRouter = {
  // Upload a single document
  upload: protectedProcedure
    .input(DocumentUploadSchema)
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      try {
        // Validate deal ownership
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

        // Generate unique file key
        const fileKey = `deals/${input.dealId}/documents/${Date.now()}-${input.fileName}`;

        // Upload to S3
        let uploadUrl = "";
        if (input.base64Data) {
          const buffer = Buffer.from(input.base64Data, "base64");
          const result = await storagePut(fileKey, buffer, input.mimeType);
          uploadUrl = result.url;
        }

        // Store document metadata in database
        const document = await db.insert(documents).values({
          dealId: input.dealId,
          documentType: input.documentType,
          fileName: input.fileName,
          fileSize: input.fileSize,
          mimeType: input.mimeType,
          s3Key: fileKey,
          s3Url: uploadUrl,
          uploadedBy: ctx.user.id,
          uploadedAt: new Date(),
          tenantId: ctx.user.tenantId!,
        });

        return {
          success: true,
          documentId: document.insertId,
          s3Url: uploadUrl,
          s3Key: fileKey,
        };
      } catch (error) {
        console.error("Document upload error:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to upload document",
        });
      }
    }),

  // Sync offline documents
  syncOfflineDocuments: protectedProcedure
    .input(DocumentSyncSchema)
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      try {
        const syncResults = [];

        for (const doc of input.documents) {
          try {
            // Check for conflicts
            const existingDoc = doc.id
              ? await (db.query as any).documents.findFirst({
                  where: (docs: any, { eq }) => eq(docs.id, parseInt(doc.id!)),
                })
              : null;

            if (existingDoc && existingDoc.updatedAt > new Date(doc.uploadedAt)) {
              // Conflict detected
              syncResults.push({
                documentId: doc.id,
                status: "conflict",
                message: "Document was modified on server",
                serverVersion: {
                  fileName: existingDoc.fileName,
                  uploadedAt: existingDoc.uploadedAt,
                },
                localVersion: {
                  fileName: doc.fileName,
                  uploadedAt: new Date(doc.uploadedAt),
                },
              });
              continue;
            }

            // Upload document if it has base64 data
            let s3Url = "";
            let s3Key = "";
            if (doc.base64Data) {
              const fileKey = `deals/${input.dealId}/documents/${Date.now()}-${doc.fileName}`;
              const buffer = Buffer.from(doc.base64Data, "base64");
              const result = await storagePut(fileKey, buffer, doc.mimeType);
              s3Url = result.url;
              s3Key = fileKey;
            }

            // Create or update document
            if (doc.id) {
              await db
                .update(documents)
                .set({
                  s3Url,
                  s3Key,
                  syncedAt: new Date(),
                  isLocalOnly: false,
                })
                .where(eq(documents.id, parseInt(doc.id)));
            } else {
              await db.insert(documents).values({
                dealId: input.dealId,
                documentType: doc.documentType,
                fileName: doc.fileName,
                fileSize: doc.fileSize,
                mimeType: doc.mimeType,
                s3Key,
                s3Url,
                uploadedBy: ctx.user.id,
                uploadedAt: new Date(doc.uploadedAt),
                tenantId: ctx.user.tenantId!,
                isLocalOnly: false,
              });
            }

            syncResults.push({
              documentId: doc.id,
              status: "synced",
              s3Url,
              s3Key,
            });
          } catch (error) {
            syncResults.push({
              documentId: doc.id,
              status: "failed",
              error: String(error),
            });
          }
        }

        return {
          success: true,
          results: syncResults,
          syncedAt: new Date(),
        };
      } catch (error) {
        console.error("Document sync error:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to sync documents",
        });
      }
    }),

  // Get documents by deal ID
  getByDealId: protectedProcedure
    .input(z.object({ dealId: z.number(), limit: z.number().default(50) }))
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

        const documents = await (db.query as any).documents.findMany({
          where: (docs: any, { eq }) => eq(docs.dealId, input.dealId),
          limit: input.limit,
          orderBy: (docs: any, { desc }) => desc(docs.uploadedAt),
        });

        return {
          documents: documents.map((doc: any) => ({
            id: doc.id,
            dealId: doc.dealId,
            documentType: doc.documentType,
            fileName: doc.fileName,
            fileSize: doc.fileSize,
            mimeType: doc.mimeType,
            s3Url: doc.s3Url,
            uploadedBy: doc.uploadedBy,
            uploadedAt: doc.uploadedAt,
            isLocalOnly: doc.isLocalOnly,
          })),
        };
      } catch (error) {
        console.error("Get documents error:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to fetch documents",
        });
      }
    }),

  // Get presigned URL for document download
  getPresignedUrl: protectedProcedure
    .input(z.object({ documentId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      try {
        const document = await (db.query as any).documents.findFirst({
          where: (docs: any, { eq }) => eq(docs.id, input.documentId),
        });

        if (!document) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Document not found",
          });
        }

        // Verify deal ownership
        const deal = await db.query.deals.findFirst({
          where: (deals: any, { eq, and }) =>
            and(
              eq(deals.id, document.dealId),
              eq(deals.tenantId, Number(ctx.user.tenantId!))
            ),
        });

        if (!deal) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "Access denied",
          });
        }

        const presignedUrl = await storageGet(document.s3Key, 3600); // 1 hour expiry

        return {
          documentId: input.documentId,
          fileName: document.fileName,
          presignedUrl: presignedUrl.url,
          expiresIn: 3600,
        };
      } catch (error) {
        console.error("Get presigned URL error:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to generate presigned URL",
        });
      }
    }),

  // Delete a document
  delete: protectedProcedure
    .input(z.object({ documentId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      try {
        const document = await (db.query as any).documents.findFirst({
          where: (docs: any, { eq }) => eq(docs.id, input.documentId),
        });

        if (!document) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Document not found",
          });
        }

        // Verify deal ownership
        const deal = await db.query.deals.findFirst({
          where: (deals: any, { eq, and }) =>
            and(
              eq(deals.id, document.dealId),
              eq(deals.tenantId, Number(ctx.user.tenantId!))
            ),
        });

        if (!deal) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "Access denied",
          });
        }

        await db
          .delete(documents)
          .where(eq(documents.id, input.documentId));

        return {
          success: true,
          documentId: input.documentId,
        };
      } catch (error) {
        console.error("Delete document error:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to delete document",
        });
      }
    }),
};
