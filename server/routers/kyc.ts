import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { getDb } from "../db";
import { kycVerifications, kycDocuments, auditLog } from "../../drizzle/schema";
import { eq, and, desc, count, sql, gte, lte } from "drizzle-orm";
import { getIntegrationValue } from "./integrations";
import { storagePut } from "../storage";

// ─── Simulation helpers ───────────────────────────────────────────────────────

function simulatePersonaInquiry(name: string): {
  inquiryId: string;
  sessionToken: string;
  checks: Array<{ name: string; status: "passed" | "failed" | "pending"; detail: string }>;
  riskLevel: "low" | "medium" | "high";
  watchlistHit: boolean;
  idVerified: boolean;
  selfieVerified: boolean;
  addressVerified: boolean;
  status: "approved" | "declined" | "needs_review";
} {
  // Deterministic simulation based on name length
  const seed = name.length % 5;
  const scenarios = [
    {
      riskLevel: "low" as const, watchlistHit: false, idVerified: true, selfieVerified: true, addressVerified: true,
      status: "approved" as const,
      checks: [
        { name: "Government ID", status: "passed" as const, detail: "ID document verified successfully" },
        { name: "Selfie Match", status: "passed" as const, detail: "Biometric match confirmed (98.2% confidence)" },
        { name: "Address Verification", status: "passed" as const, detail: "Address matches ID document" },
        { name: "Watchlist Screening", status: "passed" as const, detail: "No matches found on OFAC, PEP, or adverse media lists" },
        { name: "Document Authenticity", status: "passed" as const, detail: "Document security features verified" },
      ],
    },
    {
      riskLevel: "medium" as const, watchlistHit: false, idVerified: true, selfieVerified: true, addressVerified: false,
      status: "needs_review" as const,
      checks: [
        { name: "Government ID", status: "passed" as const, detail: "ID document verified successfully" },
        { name: "Selfie Match", status: "passed" as const, detail: "Biometric match confirmed (91.4% confidence)" },
        { name: "Address Verification", status: "failed" as const, detail: "Address on ID does not match provided address" },
        { name: "Watchlist Screening", status: "passed" as const, detail: "No matches found" },
        { name: "Document Authenticity", status: "passed" as const, detail: "Document security features verified" },
      ],
    },
    {
      riskLevel: "low" as const, watchlistHit: false, idVerified: true, selfieVerified: true, addressVerified: true,
      status: "approved" as const,
      checks: [
        { name: "Government ID", status: "passed" as const, detail: "Passport verified successfully" },
        { name: "Selfie Match", status: "passed" as const, detail: "Biometric match confirmed (99.1% confidence)" },
        { name: "Address Verification", status: "passed" as const, detail: "Address verified via utility records" },
        { name: "Watchlist Screening", status: "passed" as const, detail: "No matches found on OFAC, PEP, or adverse media lists" },
        { name: "Document Authenticity", status: "passed" as const, detail: "All security features present" },
      ],
    },
    {
      riskLevel: "high" as const, watchlistHit: true, idVerified: false, selfieVerified: false, addressVerified: false,
      status: "declined" as const,
      checks: [
        { name: "Government ID", status: "failed" as const, detail: "Document appears to be altered or fraudulent" },
        { name: "Selfie Match", status: "failed" as const, detail: "Biometric match failed (43.2% confidence — below 70% threshold)" },
        { name: "Address Verification", status: "failed" as const, detail: "Address could not be verified" },
        { name: "Watchlist Screening", status: "failed" as const, detail: "Potential match found on OFAC SDN list — requires manual review" },
        { name: "Document Authenticity", status: "failed" as const, detail: "Missing security features detected" },
      ],
    },
    {
      riskLevel: "medium" as const, watchlistHit: false, idVerified: true, selfieVerified: false, addressVerified: true,
      status: "needs_review" as const,
      checks: [
        { name: "Government ID", status: "passed" as const, detail: "Driver's license verified" },
        { name: "Selfie Match", status: "failed" as const, detail: "Biometric match inconclusive (68.9% confidence)" },
        { name: "Address Verification", status: "passed" as const, detail: "Address verified" },
        { name: "Watchlist Screening", status: "passed" as const, detail: "No matches found" },
        { name: "Document Authenticity", status: "passed" as const, detail: "Document appears authentic" },
      ],
    },
  ];
  const s = scenarios[seed];
  return {
    inquiryId: `inq_sim_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    sessionToken: `st_sim_${Math.random().toString(36).slice(2, 20)}`,
    ...s,
  };
}

// ─── Router ───────────────────────────────────────────────────────────────────

export const kycRouter = router({
  // Initiate a new KYC verification
  initiate: protectedProcedure
    .input(z.object({
      dealId: z.number().int().optional(),
      loanId: z.number().int().optional(),
      subjectType: z.enum(["borrower", "co_borrower", "guarantor", "entity"]).default("borrower"),
      subjectName: z.string().min(2),
      subjectEmail: z.string().optional(),
      subjectPhone: z.string().optional(),
      subjectDob: z.string().optional(),
      subjectSsnLast4: z.string().refine(v => !v || v.length === 4, { message: "Must be 4 digits" }).optional(),
      subjectAddress: z.string().optional(),
      provider: z.enum(["persona", "manual", "jumio", "onfido"]).default("persona"),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      // Check if Persona API key is configured
      const personaApiKey = await getIntegrationValue(tenantId, "persona", "apiKey");
      const isSimulation = !personaApiKey;

      let providerInquiryId: string | undefined;
      let providerSessionToken: string | undefined;
      let checksDetail: string | undefined;
      let status: "pending" | "in_progress" | "approved" | "declined" | "needs_review" | "expired" = "pending";
      let riskLevel: "low" | "medium" | "high" | "unknown" = "unknown";
      let watchlistHit = false;
      let idVerified = false;
      let selfieVerified = false;
      let addressVerified = false;
      let completedAt: Date | undefined;

      if (isSimulation) {
        // Simulate Persona inquiry
        const sim = simulatePersonaInquiry(input.subjectName);
        providerInquiryId = sim.inquiryId;
        providerSessionToken = sim.sessionToken;
        checksDetail = JSON.stringify(sim.checks);
        status = sim.status;
        riskLevel = sim.riskLevel;
        watchlistHit = sim.watchlistHit;
        idVerified = sim.idVerified;
        selfieVerified = sim.selfieVerified;
        addressVerified = sim.addressVerified;
        completedAt = new Date();
      } else {
        // Live Persona API call
        try {
          const resp = await fetch("https://withpersona.com/api/v1/inquiries", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${personaApiKey}`,
              "Content-Type": "application/json",
              "Persona-Version": "2023-01-05",
            },
            body: JSON.stringify({
              data: {
                attributes: {
                  "inquiry-template-id": await getIntegrationValue(tenantId, "persona", "templateId") ?? "itmpl_default",
                  "reference-id": `deal-${input.dealId ?? "na"}-${Date.now()}`,
                  fields: {
                    "name-first": input.subjectName.split(" ")[0],
                    "name-last": input.subjectName.split(" ").slice(1).join(" "),
                    "email-address": input.subjectEmail,
                    "phone-number": input.subjectPhone,
                    "birthdate": input.subjectDob,
                    "address-street-1": input.subjectAddress,
                  },
                },
              },
            }),
          });
          if (!resp.ok) throw new Error(`Persona API error: ${resp.status}`);
          const data = await resp.json();
          providerInquiryId = data.data?.id;
          providerSessionToken = data.data?.attributes?.["session-token"];
          status = "in_progress";
        } catch (err) {
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: `Persona API failed: ${(err as Error).message}` });
        }
      }

      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days

      const [result] = await db.insert(kycVerifications).values({
        tenantId,
        dealId: input.dealId,
        loanId: input.loanId,
        subjectType: input.subjectType,
        subjectName: input.subjectName,
        subjectEmail: input.subjectEmail,
        subjectPhone: input.subjectPhone,
        subjectDob: input.subjectDob,
        subjectSsnLast4: input.subjectSsnLast4,
        subjectAddress: input.subjectAddress,
        provider: input.provider,
        providerInquiryId,
        providerSessionToken,
        status,
        riskLevel,
        watchlistHit,
        idVerified,
        selfieVerified,
        addressVerified,
        checksDetail,
        initiatedBy: ctx.user.id,
        expiresAt,
        completedAt,
      });

      return {
        id: Number(result.insertId),
        isSimulation,
        status,
        riskLevel,
        sessionToken: providerSessionToken,
        inquiryId: providerInquiryId,
      };
    }),

  // List verifications for a deal or loan
  list: protectedProcedure
    .input(z.object({
      dealId: z.number().int().optional(),
      loanId: z.number().int().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      const conditions = [eq(kycVerifications.tenantId, tenantId)];
      if (input.dealId) conditions.push(eq(kycVerifications.dealId, input.dealId));
      if (input.loanId) conditions.push(eq(kycVerifications.loanId, input.loanId));

      const rows = await db
        .select()
        .from(kycVerifications)
        .where(and(...conditions))
        .orderBy(desc(kycVerifications.createdAt));

      return rows.map((r) => ({
        ...r,
        checksDetail: r.checksDetail ? JSON.parse(r.checksDetail) : [],
        declineReasons: r.declineReasons ? JSON.parse(r.declineReasons) : [],
      }));
    }),

  // Get a single verification
  get: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      const [row] = await db
        .select()
        .from(kycVerifications)
        .where(and(eq(kycVerifications.id, input.id), eq(kycVerifications.tenantId, tenantId)));

      if (!row) throw new TRPCError({ code: "NOT_FOUND" });

      return {
        ...row,
        checksDetail: row.checksDetail ? JSON.parse(row.checksDetail) : [],
        declineReasons: row.declineReasons ? JSON.parse(row.declineReasons) : [],
      };
    }),

  // Manual review override
  updateStatus: protectedProcedure
    .input(z.object({
      id: z.number().int(),
      status: z.enum(["approved", "declined", "needs_review"]),
      reviewNotes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      const [existing] = await db
        .select()
        .from(kycVerifications)
        .where(and(eq(kycVerifications.id, input.id), eq(kycVerifications.tenantId, tenantId)));
      if (!existing) throw new TRPCError({ code: "NOT_FOUND" });

      await db.update(kycVerifications)
        .set({
          status: input.status,
          reviewNotes: input.reviewNotes,
          reviewedBy: ctx.user.id,
          completedAt: new Date(),
        })
        .where(eq(kycVerifications.id, input.id));

      return { success: true };
    }),

  // Upload an ID document (front/back/passport/selfie) for a verification
  uploadDocument: protectedProcedure
    .input(z.object({
      verificationId: z.number().int(),
      documentType: z.enum(["id_front", "id_back", "passport", "drivers_license", "selfie", "liveness_video", "proof_of_address", "other"]),
      fileUrl: z.string().url(),
      fileKey: z.string().min(1),
      fileName: z.string().optional(),
      mimeType: z.string().optional(),
      fileSizeBytes: z.number().int().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      // Verify the verification belongs to this tenant
      const [verification] = await db
        .select({ id: kycVerifications.id, status: kycVerifications.status })
        .from(kycVerifications)
        .where(and(eq(kycVerifications.id, input.verificationId), eq(kycVerifications.tenantId, tenantId)));
      if (!verification) throw new TRPCError({ code: "NOT_FOUND", message: "Verification not found" });

      // Simulate document analysis (deterministic based on doc type + name length)
      const isSelfie = input.documentType === "selfie" || input.documentType === "liveness_video";
      const seed = (input.fileKey.length + input.documentType.length) % 4;
      const simResults = [
        { status: "passed" as const, confidenceScore: 97, livenessScore: isSelfie ? 98 : null, extractedData: isSelfie ? null : JSON.stringify({ name: "John Smith", dob: "1985-03-15", expiry: "2028-06-30", documentNumber: "DL-9234567" }) },
        { status: "passed" as const, confidenceScore: 91, livenessScore: isSelfie ? 94 : null, extractedData: isSelfie ? null : JSON.stringify({ name: "Jane Doe", dob: "1990-11-22", expiry: "2027-09-14", documentNumber: "P-AB123456" }) },
        { status: "review" as const, confidenceScore: 72, livenessScore: isSelfie ? 68 : null, extractedData: null, failureReason: isSelfie ? "Liveness confidence below threshold (68% < 70%)" : "Document edges partially obscured — please re-upload" },
        { status: "failed" as const, confidenceScore: 41, livenessScore: isSelfie ? 38 : null, extractedData: null, failureReason: isSelfie ? "Liveness check failed — face not detected" : "Document appears to be a photocopy or screen capture" },
      ];
      let sim = simResults[seed];
      const livenessCheckId = isSelfie ? `lc_sim_${Date.now()}_${Math.random().toString(36).slice(2, 8)}` : undefined;

      // ── minConfidence threshold: auto-flag as failed if below configured threshold ──
      const minConfRaw = await getIntegrationValue(tenantId, "kyc", "minConfidence");
      const minConfidence = minConfRaw ? parseFloat(String(minConfRaw)) : 0.85; // default 85%
      const minConfidencePct = Math.round(minConfidence * 100); // e.g. 0.85 → 85
      if (
        sim.status !== "failed" &&
        sim.confidenceScore < minConfidencePct
      ) {
        sim = {
          ...sim,
          status: "failed" as const,
          failureReason: `Confidence score ${sim.confidenceScore}% is below the configured minimum threshold of ${minConfidencePct}% — document auto-rejected`,
        };
      }

      const [result] = await db.insert(kycDocuments).values({
        tenantId,
        verificationId: input.verificationId,
        documentType: input.documentType,
        fileKey: input.fileKey,
        fileUrl: input.fileUrl,
        fileName: input.fileName,
        mimeType: input.mimeType,
        fileSizeBytes: input.fileSizeBytes,
        status: sim.status,
        confidenceScore: sim.confidenceScore,
        extractedData: sim.extractedData ?? undefined,
        failureReason: (sim as any).failureReason ?? undefined,
        livenessScore: sim.livenessScore ?? undefined,
        livenessCheckId,
        uploadedBy: ctx.user.id,
      });

      // If selfie passed, update the parent verification's selfieVerified flag
      if (isSelfie && sim.status === "passed") {
        await db.update(kycVerifications)
          .set({ selfieVerified: true })
          .where(eq(kycVerifications.id, input.verificationId));
      }
      // If ID doc passed, update idVerified
      if (!isSelfie && sim.status === "passed") {
        await db.update(kycVerifications)
          .set({ idVerified: true })
          .where(eq(kycVerifications.id, input.verificationId));
      }

      return {
        id: Number(result.insertId),
        status: sim.status,
        confidenceScore: sim.confidenceScore,
        livenessScore: sim.livenessScore,
        livenessCheckId,
        extractedData: sim.extractedData ? JSON.parse(sim.extractedData) : null,
        failureReason: (sim as any).failureReason ?? null,
      };
    }),

  // List documents for a verification
  listDocuments: protectedProcedure
    .input(z.object({ verificationId: z.number().int() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      // Verify ownership
      const [verification] = await db
        .select({ id: kycVerifications.id })
        .from(kycVerifications)
        .where(and(eq(kycVerifications.id, input.verificationId), eq(kycVerifications.tenantId, tenantId)));
      if (!verification) throw new TRPCError({ code: "NOT_FOUND" });

      const docs = await db
        .select()
        .from(kycDocuments)
        .where(and(eq(kycDocuments.verificationId, input.verificationId), eq(kycDocuments.tenantId, tenantId)))
        .orderBy(desc(kycDocuments.createdAt));

      return docs.map((d) => ({
        ...d,
        extractedData: d.extractedData ? JSON.parse(d.extractedData) : null,
      }));
    }),

  // Delete a document (only pending/review status)
  deleteDocument: protectedProcedure
    .input(z.object({ documentId: z.number().int() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      const [doc] = await db
        .select()
        .from(kycDocuments)
        .where(and(eq(kycDocuments.id, input.documentId), eq(kycDocuments.tenantId, tenantId)));
      if (!doc) throw new TRPCError({ code: "NOT_FOUND" });
      if (doc.status === "passed") throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot delete a passed document" });

      await db.delete(kycDocuments).where(eq(kycDocuments.id, input.documentId));
      return { success: true };
    }),

  // Stats for a deal or overall
  getStats: protectedProcedure
    .input(z.object({ dealId: z.number().int().optional() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      const conditions = [eq(kycVerifications.tenantId, tenantId)];
      if (input.dealId) conditions.push(eq(kycVerifications.dealId, input.dealId));

      const rows = await db
        .select({
          status: kycVerifications.status,
          cnt: count(),
        })
        .from(kycVerifications)
        .where(and(...conditions))
        .groupBy(kycVerifications.status);

      const stats = { total: 0, approved: 0, declined: 0, needs_review: 0, pending: 0, in_progress: 0 };
      for (const r of rows) {
        const n = Number(r.cnt);
        stats.total += n;
        if (r.status in stats) (stats as Record<string, number>)[r.status] = n;
      }
      return stats;
    }),

  // ─── S3 Upload ────────────────────────────────────────────────────────────────
  // Accepts a base64-encoded file from the frontend, uploads it to S3 via
  // storagePut, and returns the resulting fileKey and fileUrl.
  // The frontend then passes these to uploadDocument to complete the flow.
  uploadToS3: protectedProcedure
    .input(z.object({
      verificationId: z.number().int().positive(),
      documentType: z.enum(["id_front", "id_back", "passport", "drivers_license", "selfie", "liveness_video", "proof_of_address", "other"]),
      fileBase64: z.string().min(1, "File data is required"),
      mimeType: z.string().min(1, "MIME type is required"),
      originalFilename: z.string().min(1, "Filename is required"),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      // Verify the verification belongs to this tenant
      const [verification] = await db
        .select({ id: kycVerifications.id })
        .from(kycVerifications)
        .where(and(eq(kycVerifications.id, input.verificationId), eq(kycVerifications.tenantId, tenantId)))
        .limit(1);
      if (!verification) throw new TRPCError({ code: "NOT_FOUND", message: "Verification not found" });

      // Decode base64 to buffer (strip data URL prefix if present)
      const base64Data = input.fileBase64.replace(/^data:[^;]+;base64,/, "");
      const fileBuffer = Buffer.from(base64Data, "base64");

      // Enforce 15 MB limit server-side
      const MAX_BYTES = 15 * 1024 * 1024;
      if (fileBuffer.byteLength > MAX_BYTES) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "File exceeds 15 MB limit" });
      }

      // Build a unique, non-enumerable S3 key
      const ext = input.originalFilename.split(".").pop() ?? "bin";
      const randomSuffix = Math.random().toString(36).slice(2, 10);
      const fileKey = `kyc-docs/tenant-${tenantId}/verification-${input.verificationId}/${input.documentType}-${randomSuffix}.${ext}`;

      const { url: fileUrl } = await storagePut(fileKey, fileBuffer, input.mimeType);

      return { fileKey, fileUrl };
    }),

  // ─── KYC Override Audit Report ────────────────────────────────────────────────
  getKycOverrides: protectedProcedure
    .input(z.object({
      tenantId: z.number().int().positive(),
      page: z.number().int().min(1).default(1),
      limit: z.number().int().min(1).max(100).default(25),
      fromDate: z.string().optional(),
      toDate: z.string().optional(),
      adminUserId: z.number().int().positive().optional(),
    }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return { data: [], total: 0, page: input.page, limit: input.limit };
      const offset = (input.page - 1) * input.limit;
      const conditions: ReturnType<typeof eq>[] = [
        eq(auditLog.tenantId, input.tenantId),
        eq(auditLog.action, "kyc_gate_override"),
        eq(auditLog.entityType, "deal"),
      ];
      if (input.fromDate) conditions.push(gte(auditLog.createdAt, new Date(input.fromDate)) as any);
      if (input.toDate) {
        const to = new Date(input.toDate);
        to.setHours(23, 59, 59, 999);
        conditions.push(lte(auditLog.createdAt, to) as any);
      }
      if (input.adminUserId) conditions.push(eq(auditLog.userId, input.adminUserId) as any);
      const [rows, [{ total }]] = await Promise.all([
        db.select({
          id: auditLog.id,
          dealId: auditLog.entityId,
          adminUserId: auditLog.userId,
          adminEmail: auditLog.userEmail,
          after: auditLog.after,
          metadata: auditLog.metadata,
          ipAddress: auditLog.ipAddress,
          createdAt: auditLog.createdAt,
        })
          .from(auditLog)
          .where(and(...conditions))
          .orderBy(desc(auditLog.createdAt))
          .limit(input.limit)
          .offset(offset),
        db.select({ total: count() }).from(auditLog).where(and(...conditions)),
      ]);
      return { data: rows, total: total ?? 0, page: input.page, limit: input.limit };
    }),

  // ─── Bulk KYC Initiation ──────────────────────────────────────────────────────
  bulkInitiateKyc: protectedProcedure
    .input(z.object({
      tenantId: z.number().int().positive(),
      dealIds: z.array(z.number().int().positive()).min(1).max(50),
      subjectName: z.string().min(1).max(200).optional(),
      subjectEmail: z.string().email().optional(),
      subjectDob: z.string().optional(),
      verificationType: z.enum(["identity", "address", "enhanced"]).default("identity"),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
      const tenantId = input.tenantId;
      const results: Array<{ dealId: number; status: "initiated" | "skipped" | "failed"; verificationId?: number; reason?: string }> = [];
      for (const dealId of input.dealIds) {
        try {
          // Skip deals that already have a pending/in_progress/approved verification
          const [existing] = await db
            .select({ id: kycVerifications.id, status: kycVerifications.status })
            .from(kycVerifications)
            .where(and(
              eq(kycVerifications.dealId, dealId),
              eq(kycVerifications.tenantId, tenantId),
              sql`${kycVerifications.status} IN ('pending', 'in_progress', 'approved')`,
            ))
            .limit(1);
          if (existing) {
            results.push({ dealId, status: "skipped", reason: `Already has ${existing.status} verification (ID ${existing.id})` });
            continue;
          }
          const sim = simulatePersonaInquiry(input.subjectName ?? `Deal #${dealId}`);
          const [inserted] = await db.insert(kycVerifications).values({
            tenantId,
            dealId,
            subjectType: "borrower",
            subjectName: input.subjectName ?? `Deal #${dealId} Borrower`,
            subjectEmail: input.subjectEmail ?? null,
            subjectDob: input.subjectDob ?? null,
            provider: "persona",
            status: "pending",
            providerInquiryId: sim.inquiryId,
            providerSessionToken: sim.sessionToken,
            riskLevel: sim.riskLevel,
            watchlistHit: sim.watchlistHit,
            idVerified: false,
            selfieVerified: false,
            addressVerified: false,
            checksDetail: JSON.stringify(sim.checks.map(c => ({ ...c, status: "pending" }))),
            expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          });
          results.push({ dealId, status: "initiated", verificationId: (inserted as any).insertId });
        } catch (err) {
          results.push({ dealId, status: "failed", reason: err instanceof Error ? err.message : "Unknown error" });
        }
      }
      const initiated = results.filter(r => r.status === "initiated").length;
      const skipped = results.filter(r => r.status === "skipped").length;
      const failed = results.filter(r => r.status === "failed").length;
      return { initiated, skipped, failed, results };
    }),
});
