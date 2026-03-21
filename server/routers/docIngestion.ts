/**
 * AI Document Ingestion Router — Phase 1
 * Sprints 268-274, 297-298
 */
import { z } from "zod";
import { eq, desc, and, asc } from "drizzle-orm";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import {
  docIngestionJob,
  docIngestionField,
  loans,
  deals,
  documentAnnotation,
} from "../../drizzle/schema";
import { invokeLLM } from "../_core/llm";

// ─── Sprint 268: submitJob ────────────────────────────────────────────────────
// Sprint 268: submit a document for AI ingestion. Creates a job with status='queued'.
const submitJob = protectedProcedure
  .input(
    z.object({
      fileUrl: z.string().url(),
      fileName: z.string().min(1),
      mimeType: z.string().min(1),
      loanId: z.number().optional(),
      dealId: z.number().optional(),
    })
  )
  .mutation(async ({ ctx, input }) => {
    const tenantId = ctx.user.tenantId!;
    const db = await getDb();
    if (!db) throw new Error("DB unavailable");
    await db.insert(docIngestionJob).values({
      tenantId,
      loanId: input.loanId ?? null,
      dealId: input.dealId ?? null,
      fileUrl: input.fileUrl,
      fileName: input.fileName,
      mimeType: input.mimeType,
      status: "queued",
      createdBy: ctx.user.id,
    });
    return { success: true };
  });

// ─── Sprint 269: processJob ───────────────────────────────────────────────────
// Sprint 269: process a queued job by calling invokeLLM to extract structured data.
// Updates the job with status='completed' and extractedData.
const processJob = protectedProcedure
  .input(z.object({ jobId: z.number() }))
  .mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new Error("DB unavailable");

    const [job] = await db
      .select()
      .from(docIngestionJob)
      .where(eq(docIngestionJob.id, input.jobId))
      .limit(1);
    if (!job) throw new Error("Job not found");

    // Mark as processing
    await db
      .update(docIngestionJob)
      .set({ status: "processing", updatedAt: new Date() })
      .where(eq(docIngestionJob.id, input.jobId));

    let extractedData: Record<string, unknown> = {};
    let confidence = 0.85;

    try {
      // Call invokeLLM with the document URL to extract structured fields
      const response = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `You are a mortgage document extraction assistant. Extract all relevant fields from the provided document and return structured JSON. Include a confidence score (0-1) and bounding box coordinates (page, x, y, w, h as fractions 0-1) for each extracted field.`,
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Please extract all relevant mortgage fields from this document: ${job.fileName}. Document URL: ${job.fileUrl}`,
              },
            ],
          },
        ],
        // Sprint 297: LLM JSON schema now includes boundingBox (page, x, y, w, h) per extracted field
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "document_extraction",
            strict: true,
            schema: {
              type: "object",
              properties: {
                fields: {
                  type: "array",
                  description: "Extracted fields with values, confidence, and bounding boxes",
                  items: {
                    type: "object",
                    properties: {
                      fieldName: { type: "string", description: "Field name" },
                      fieldValue: { type: "string", description: "Extracted value" },
                      confidence: { type: "number", description: "Confidence 0-1" },
                      boundingBox: {
                        type: "object",
                        description: "Location on PDF page (fractions 0-1)",
                        properties: {
                          page: { type: "number" },
                          x: { type: "number" },
                          y: { type: "number" },
                          w: { type: "number" },
                          h: { type: "number" },
                        },
                        required: ["page", "x", "y", "w", "h"],
                        additionalProperties: false,
                      },
                    },
                    required: ["fieldName", "fieldValue", "confidence", "boundingBox"],
                    additionalProperties: false,
                  },
                },
                overallConfidence: {
                  type: "number",
                  description: "Overall extraction confidence 0-1",
                },
              },
              required: ["fields", "overallConfidence"],
              additionalProperties: false,
            },
          },
        },
      });

      const content = response?.choices?.[0]?.message?.content ?? "{}";
      const parsed = JSON.parse(typeof content === "string" ? content : JSON.stringify(content));
      confidence = parsed.overallConfidence ?? 0.85;

      // Sprint 297: insert per-field rows with boundingBox from LLM response
      const fieldArray = parsed.fields ?? [];
      const fieldEntries = Array.isArray(fieldArray)
        ? fieldArray
        : Object.entries(extractedData).map(([k, v]) => ({ fieldName: k, fieldValue: String(v), confidence, boundingBox: null }));

      if (fieldEntries.length > 0) {
        for (const field of fieldEntries) {
          extractedData[field.fieldName ?? ""] = field.fieldValue ?? "";
          await db.insert(docIngestionField).values({
            jobId: input.jobId,
            tenantId: job.tenantId,
            fieldName: field.fieldName ?? "",
            fieldValue: String(field.fieldValue ?? ""),
            confidence: String(field.confidence ?? confidence),
            boundingBox: field.boundingBox ?? null,
          });
        }
      }

      // Mark as completed
      await db
        .update(docIngestionJob)
        .set({
          status: "completed",
          extractedData,
          confidence: String(confidence),
          updatedAt: new Date(),
        })
        .where(eq(docIngestionJob.id, input.jobId));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await db
        .update(docIngestionJob)
        .set({ status: "failed", errorMessage: msg, updatedAt: new Date() })
        .where(eq(docIngestionJob.id, input.jobId));
      throw err;
    }

    return { success: true, extractedData, confidence };
  });

// ─── Sprint 270: getJob ───────────────────────────────────────────────────────
// Sprint 270: return a single ingestion job by jobId with its extracted fields.
const getJob = protectedProcedure
  .input(z.object({ jobId: z.number() }))
  .query(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) return null;
    const [job] = await db
      .select()
      .from(docIngestionJob)
      .where(eq(docIngestionJob.id, input.jobId))
      .limit(1);
    if (!job) return null;
    const fields = await db
      .select()
      .from(docIngestionField)
      .where(eq(docIngestionField.jobId, input.jobId));
    return { ...job, fields };
  });

// ─── Sprint 271: listJobs ─────────────────────────────────────────────────────
// Sprint 271: return all ingestion jobs for the tenant, ordered by createdAt desc.
// Supports optional loanId/dealId filter.
const listJobs = protectedProcedure
  .input(
    z.object({
      loanId: z.number().optional(),
      dealId: z.number().optional(),
    }).optional()
  )
  .query(async ({ ctx, input }) => {
    const tenantId = ctx.user.tenantId!;
    const db = await getDb();
    if (!db) return [];
    const conditions = [eq(docIngestionJob.tenantId, tenantId)];
    if (input?.loanId) conditions.push(eq(docIngestionJob.loanId, input.loanId));
    if (input?.dealId) conditions.push(eq(docIngestionJob.dealId, input.dealId));
    return db
      .select()
      .from(docIngestionJob)
      .where(and(...conditions))
      .orderBy(desc(docIngestionJob.createdAt));
  });

// ─── Sprint 272: applyToLoan ──────────────────────────────────────────────────
// Sprint 272: apply selected extracted fields from a job to a loan record.
const applyToLoan = protectedProcedure
  .input(
    z.object({
      jobId: z.number(),
      loanId: z.number(),
      fields: z.record(z.string()),
    })
  )
  .mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new Error("DB unavailable");
    // Apply only known loan fields to prevent injection
    const allowedFields = ["notes", "interestRate", "termMonths", "loanAmount"];
    const updates: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(input.fields)) {
      if (allowedFields.includes(key)) updates[key] = val;
    }
    if (Object.keys(updates).length > 0) {
      await db.update(loans).set(updates).where(eq(loans.id, input.loanId));
    }
    // Link job to loan
    await db
      .update(docIngestionJob)
      .set({ loanId: input.loanId, updatedAt: new Date() })
      .where(eq(docIngestionJob.id, input.jobId));
    return { success: true, appliedFields: Object.keys(updates) };
  });

// ─── Sprint 273: applyToDeal ──────────────────────────────────────────────────
// Sprint 273: apply selected extracted fields from a job to a deal record.
const applyToDeal = protectedProcedure
  .input(
    z.object({
      jobId: z.number(),
      dealId: z.number(),
      fields: z.record(z.string()),
    })
  )
  .mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new Error("DB unavailable");
    // Apply only known deal fields to prevent injection
    const allowedFields = ["notes", "loanAmount", "interestRate", "propertyAddress"];
    const updates: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(input.fields)) {
      if (allowedFields.includes(key)) updates[key] = val;
    }
    if (Object.keys(updates).length > 0) {
      await db.update(deals).set(updates).where(eq(deals.id, input.dealId));
    }
    // Link job to deal
    await db
      .update(docIngestionJob)
      .set({ dealId: input.dealId, updatedAt: new Date() })
      .where(eq(docIngestionJob.id, input.jobId));
    return { success: true, appliedFields: Object.keys(updates) };
  });

// ─── Sprint 274: rejectJob ────────────────────────────────────────────────────
// Sprint 274: reject an ingestion job by setting status='failed' with a reason.
const rejectJob = protectedProcedure
  .input(z.object({ jobId: z.number(), reason: z.string().optional() }))
  .mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new Error("DB unavailable");
    await db
      .update(docIngestionJob)
      .set({
        status: "failed",
        errorMessage: input.reason ?? "Rejected by user",
        updatedAt: new Date(),
      })
      .where(eq(docIngestionJob.id, input.jobId));
    return { success: true };
  });

// ─── Sprint 298: getFieldsWithBoundingBox ────────────────────────────────────
// Sprint 298: return all docIngestionField rows for a job, including boundingBox data.
const getFieldsWithBoundingBox = protectedProcedure
  .input(z.object({ jobId: z.number() }))
  .query(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new Error("DB unavailable");
    const fields = await db
      .select()
      .from(docIngestionField)
      .where(eq(docIngestionField.jobId, input.jobId));
    // Sprint 298: return fields with boundingBox for PDF overlay highlighting
    return fields.map((f) => ({
      ...f,
      boundingBox: f.boundingBox as { page: number; x: number; y: number; w: number; h: number } | null,
    }));
  });

// Sprint 508: addAnnotation — insert highlight/comment annotation into documentAnnotation table.
// Sprint 509: accepts jobId, pageNumber, x, y, w, h, type, text, comment.
const addAnnotation = protectedProcedure
  .input(
    z.object({
      jobId: z.number(),
      pageNumber: z.number().int().min(1).default(1),
      x: z.number().default(0),
      y: z.number().default(0),
      w: z.number().default(0.1),
      h: z.number().default(0.04),
      type: z.enum(["highlight", "comment"]).default("highlight"),
      text: z.string().optional(),
      comment: z.string().optional(),
    })
  )
  .mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new Error("DB unavailable");
    const tenantId = ctx.user.tenantId!;
    await db.insert(documentAnnotation).values({
      jobId: input.jobId,
      tenantId,
      createdBy: ctx.user.id,
      annotationType: input.type,
      page: input.pageNumber,
      position: { x: input.x, y: input.y, width: input.w, height: input.h },
      selectedText: input.text ?? null,
      comment: input.comment ?? null,
    });
    return { success: true };
  });

// ─── Sprint 509: listAnnotations ────────────────────────────────────────────
// Sprint 509: listAnnotations — return all annotations for a given jobId, ordered by pageNumber asc.
const listAnnotations = protectedProcedure
  .input(z.object({ jobId: z.number() }))
  .query(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) return [];
    const tenantId = ctx.user.tenantId!;
    return db
      .select()
      .from(documentAnnotation)
      .where(
        and(
          eq(documentAnnotation.jobId, input.jobId),
          eq(documentAnnotation.tenantId, tenantId)
        )
      )
      .orderBy(asc(documentAnnotation.page), asc(documentAnnotation.createdAt));
  });

export const docIngestionRouter = router({
  submitJob,
  processJob,
  getJob,
  listJobs,
  applyToLoan,
  applyToDeal,
  rejectJob,
  getFieldsWithBoundingBox,
  // Sprint 508-510: annotation procedures
  addAnnotation,
  listAnnotations,
});
