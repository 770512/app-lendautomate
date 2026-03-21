/**
 * AI Document Ingestion Router — Phase 1
 * Sprints 268-274
 */
import { z } from "zod";
import { eq, desc, and } from "drizzle-orm";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import {
  docIngestionJob,
  docIngestionField,
  loans,
  deals,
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
            content: `You are a mortgage document extraction assistant. Extract all relevant fields from the provided document and return a JSON object with field names as keys and extracted values as values. Include a 'confidence' field (0-1) for each extracted value.`,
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
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "document_extraction",
            strict: true,
            schema: {
              type: "object",
              properties: {
                fields: {
                  type: "object",
                  description: "Extracted field key-value pairs",
                  additionalProperties: { type: "string" },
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
      extractedData = parsed.fields ?? {};
      confidence = parsed.overallConfidence ?? 0.85;

      // Insert per-field rows
      const fieldEntries = Object.entries(extractedData);
      if (fieldEntries.length > 0) {
        for (const [fieldName, fieldValue] of fieldEntries) {
          await db.insert(docIngestionField).values({
            jobId: input.jobId,
            tenantId: job.tenantId,
            fieldName,
            fieldValue: String(fieldValue ?? ""),
            confidence: String(confidence),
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

export const docIngestionRouter = router({
  submitJob,
  processJob,
  getJob,
  listJobs,
  applyToLoan,
  applyToDeal,
  rejectJob,
});
