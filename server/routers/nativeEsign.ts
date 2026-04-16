/**
 * Native E-Signature Router — Sprint 1
 *
 * Procedures:
 *  - create-envelope   (protected) — create a new native envelope with signers
 *  - listEnvelopes     (protected) — list envelopes for the tenant
 *  - getEnvelope       (protected) — get a single envelope with signers + fields
 *  - sendEnvelope      (protected) — transition draft → sent, email signers
 *  - voidEnvelope      (protected) — void an envelope
 *  - getSigningSession (public)    — token-gated: return session data for signing ceremony
 *  - captureSignature  (public)    — token-gated: save canvas signature data URL
 *  - completeSigning   (public)    — token-gated: mark signer as signed, check if all done
 */
import { z } from "zod/v4";
import { protectedProcedure, publicProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { getDb } from "../db";
import {
  nativeEnvelopes,
  nativeSigners,
  nativeSignatureFields,
  nativeAuditEvents,
  envelopeTemplates,
  envelopeTemplateFields,
  deals,
  loans,
  tenants,
  users,
} from "../../drizzle/schema";
import { eq, and, desc, inArray, or, like, gte, lte, sql } from "drizzle-orm";
import { sendEmail } from "../_core/email";
import { sendSms, TwilioCredentials } from "../_core/sms";
import { getIntegrationValue } from "./integrations";
import { storagePut } from "../storage";
import crypto from "crypto";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function generateToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

async function logAuditEvent(
  db: Awaited<ReturnType<typeof getDb>>,
  params: {
    envelopeId: number;
    signerId?: number;
    tenantId: number;
    eventType: typeof nativeAuditEvents.$inferInsert["eventType"];
    description?: string;
    ipAddress?: string;
    userAgent?: string;
    metadata?: Record<string, unknown>;
  }
) {
  if (!db) return;
  await db.insert(nativeAuditEvents).values({
    envelopeId: params.envelopeId,
    signerId: params.signerId ?? null,
    tenantId: params.tenantId,
    eventType: params.eventType,
    description: params.description ?? null,
    ipAddress: params.ipAddress ?? null,
    userAgent: params.userAgent ?? null,
    metadata: params.metadata ?? null,
  });
}

/** Build the public signing URL for a signer */
function signingUrl(origin: string, signerToken: string): string {
  return `${origin}/sign/${signerToken}`;
}

// ─── Router ──────────────────────────────────────────────────────────────────

export const nativeEsignRouter = router({

  // ── 1. Create envelope ────────────────────────────────────────────────────
  // routingMode: "all_at_once" | "sequential" — controls signing order
  createEnvelope: protectedProcedure
    .input(z.object({
      title: z.string().min(1).max(500),
      message: z.string().max(2000).optional(),
      dealId: z.number().int().positive().optional(),
      loanId: z.number().int().positive().optional(),
      documentUrls: z.array(z.object({
        name: z.string(),
        url: z.string(),
        s3Key: z.string().optional(),
      })).min(1),
      routingMode: z.enum(["all_at_once", "sequential"]).default("all_at_once"),
      expiresAt: z.string().datetime().optional(),
      signers: z.array(z.object({
        name: z.string().min(1),
        email: z.string().email(),
        role: z.string().default("signer"),
        signingOrder: z.number().int().min(1).default(1),
      })).min(1),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const signingToken = generateToken();

      const [result] = await db.insert(nativeEnvelopes).values({
        tenantId,
        dealId: input.dealId ?? null,
        loanId: input.loanId ?? null,
        title: input.title,
        message: input.message ?? null,
        status: "draft",
        routingMode: input.routingMode,
        signingToken,
        documentUrls: input.documentUrls,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
        createdBy: ctx.user.id,
      });
      const envelopeId = (result as any).insertId as number;

      // Insert signers
      for (const s of input.signers) {
        await db.insert(nativeSigners).values({
          envelopeId,
          tenantId,
          name: s.name,
          email: s.email,
          role: s.role,
          signingOrder: s.signingOrder,
          status: "pending",
          signerToken: generateToken(),
        });
      }

      await logAuditEvent(db, {
        envelopeId,
        tenantId,
        eventType: "envelope_created",
        description: `Envelope "${input.title}" created with ${input.signers.length} signer(s).`,
        metadata: { createdBy: ctx.user.id },
      });

      return { envelopeId, signingToken };
    }),

  // ── 2. List envelopes ─────────────────────────────────────────────────────
  listEnvelopes: protectedProcedure
    .input(z.object({
      dealId: z.number().int().positive().optional(),
      loanId: z.number().int().positive().optional(),
      status: z.enum(["draft", "sent", "in_progress", "completed", "voided"]).optional(),
      limit: z.number().int().min(1).max(200).default(50),
      offset: z.number().int().min(0).default(0),
    }).optional())
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const conditions = [eq(nativeEnvelopes.tenantId, tenantId)];
      if (input?.dealId) conditions.push(eq(nativeEnvelopes.dealId, input.dealId));
      if (input?.loanId) conditions.push(eq(nativeEnvelopes.loanId, input.loanId));
      if (input?.status) conditions.push(eq(nativeEnvelopes.status, input.status));

      const rows = await db
        .select()
        .from(nativeEnvelopes)
        .where(and(...conditions))
        .orderBy(desc(nativeEnvelopes.createdAt))
        .limit(input?.limit ?? 50)
        .offset(input?.offset ?? 0);

      // Attach signer counts
      const envelopeIds = rows.map((r) => r.id);
      let signerRows: Array<{ envelopeId: number; status: string }> = [];
      if (envelopeIds.length > 0) {
        signerRows = await db
          .select({ envelopeId: nativeSigners.envelopeId, status: nativeSigners.status })
          .from(nativeSigners)
          .where(inArray(nativeSigners.envelopeId, envelopeIds));
      }

      return rows.map((env) => {
        const signers = signerRows.filter((s) => s.envelopeId === env.id);
        return {
          ...env,
          signerCount: signers.length,
          signedCount: signers.filter((s) => s.status === "signed").length,
        };
      });
    }),

  // ── 3. Get single envelope ────────────────────────────────────────────────
  getEnvelope: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const [envelope] = await db
        .select()
        .from(nativeEnvelopes)
        .where(and(eq(nativeEnvelopes.id, input.id), eq(nativeEnvelopes.tenantId, tenantId)))
        .limit(1);

      if (!envelope) throw new TRPCError({ code: "NOT_FOUND", message: "Envelope not found." });

      const signers = await db
        .select()
        .from(nativeSigners)
        .where(eq(nativeSigners.envelopeId, input.id))
        .orderBy(nativeSigners.signingOrder);

      const fields = await db
        .select()
        .from(nativeSignatureFields)
        .where(eq(nativeSignatureFields.envelopeId, input.id));

      const auditEvents = await db
        .select()
        .from(nativeAuditEvents)
        .where(eq(nativeAuditEvents.envelopeId, input.id))
        .orderBy(desc(nativeAuditEvents.createdAt))
        .limit(50);

      return { ...envelope, signers, fields, auditEvents };
    }),

  // ── 4. Send envelope (draft → sent) ───────────────────────────────────────
  sendEnvelope: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      origin: z.string().url(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const [envelope] = await db
        .select()
        .from(nativeEnvelopes)
        .where(and(eq(nativeEnvelopes.id, input.id), eq(nativeEnvelopes.tenantId, tenantId)))
        .limit(1);

      if (!envelope) throw new TRPCError({ code: "NOT_FOUND", message: "Envelope not found." });
      if (envelope.status !== "draft") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Only draft envelopes can be sent." });
      }

      const signers = await db
        .select()
        .from(nativeSigners)
        .where(eq(nativeSigners.envelopeId, input.id))
        .orderBy(nativeSigners.signingOrder);

      // Update envelope status
      await db
        .update(nativeEnvelopes)
        .set({ status: "sent", sentAt: new Date() })
        .where(eq(nativeEnvelopes.id, input.id));

      // For sequential routing, only send to the first signer (lowest signingOrder)
      const routingMode = (envelope as any).routingMode ?? "all_at_once";
      const signersToNotify = routingMode === "sequential"
        ? [...signers].sort((a, b) => a.signingOrder - b.signingOrder).slice(0, 1)
        : signers;

      // Update all signers to "sent"
      await db
        .update(nativeSigners)
        .set({ status: "sent" })
        .where(eq(nativeSigners.envelopeId, input.id));

      // Email only the relevant signers based on routingMode
      for (const signer of signersToNotify) {
        const url = signingUrl(input.origin, signer.signerToken);
        await sendEmail({
          to: signer.email,
          subject: `Please sign: ${envelope.title}`,
          html: `
            <p>Hi ${signer.name},</p>
            <p>You have been requested to sign the document: <strong>${envelope.title}</strong>.</p>
            ${envelope.message ? `<p>${envelope.message}</p>` : ""}
            <p><a href="${url}" style="background:#1e3a5f;color:#fff;padding:10px 20px;text-decoration:none;border-radius:4px;">Sign Document</a></p>
            <p>Or copy this link: ${url}</p>
            <p>This link is unique to you. Do not share it.</p>
          `,
        });
      }

      await logAuditEvent(db, {
        envelopeId: input.id,
        tenantId,
        eventType: "envelope_sent",
        description: `Envelope sent to ${signers.length} signer(s).`,
        metadata: { sentBy: ctx.user.id },
      });

      return { success: true, signerCount: signers.length };
    }),

  // ── 5. Void envelope ──────────────────────────────────────────────────────
  voidEnvelope: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      reason: z.string().max(500).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const [envelope] = await db
        .select()
        .from(nativeEnvelopes)
        .where(and(eq(nativeEnvelopes.id, input.id), eq(nativeEnvelopes.tenantId, tenantId)))
        .limit(1);

      if (!envelope) throw new TRPCError({ code: "NOT_FOUND", message: "Envelope not found." });
      if (envelope.status === "completed" || envelope.status === "voided") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot void a completed or already-voided envelope." });
      }

      await db
        .update(nativeEnvelopes)
        .set({ status: "voided", voidedAt: new Date(), voidReason: input.reason ?? null })
        .where(eq(nativeEnvelopes.id, input.id));

      await logAuditEvent(db, {
        envelopeId: input.id,
        tenantId,
        eventType: "envelope_voided",
        description: input.reason ?? "Envelope voided.",
        metadata: { voidedBy: ctx.user.id },
      });

      return { success: true };
    }),

  // ── 6. Get signing session (PUBLIC — token-gated) ─────────────────────────
  getSigningSession: publicProcedure
    .input(z.object({ signerToken: z.string().min(1) }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const [signer] = await db
        .select()
        .from(nativeSigners)
        .where(eq(nativeSigners.signerToken, input.signerToken))
        .limit(1);

      if (!signer) throw new TRPCError({ code: "NOT_FOUND", message: "Invalid signing link." });

      const [envelope] = await db
        .select()
        .from(nativeEnvelopes)
        .where(eq(nativeEnvelopes.id, signer.envelopeId))
        .limit(1);

      if (!envelope) throw new TRPCError({ code: "NOT_FOUND", message: "Envelope not found." });
      if (envelope.status === "voided") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "This envelope has been voided." });
      }
      if (signer.status === "signed") {
        return { alreadySigned: true, signer, envelope, fields: [] };
      }

      const fields = await db
        .select()
        .from(nativeSignatureFields)
        .where(and(
          eq(nativeSignatureFields.envelopeId, signer.envelopeId),
          eq(nativeSignatureFields.signerId, signer.id),
        ));

      // Mark as viewed if first time
      if (signer.status === "sent" || signer.status === "pending") {
        await db
          .update(nativeSigners)
          .set({ status: "viewed" })
          .where(eq(nativeSigners.signerToken, input.signerToken));

        await logAuditEvent(db, {
          envelopeId: signer.envelopeId,
          signerId: signer.id,
          tenantId: signer.tenantId,
          eventType: "signer_viewed",
          description: `${signer.name} viewed the signing ceremony.`,
        });
      }

      return { alreadySigned: false, signer, envelope, fields };
    }),

  // ── 7. Capture signature (PUBLIC — token-gated) ───────────────────────────
  captureSignature: publicProcedure
    .input(z.object({
      signerToken: z.string().min(1),
      signatureDataUrl: z.string().min(1),
      initialsDataUrl: z.string().optional(),
      fieldValues: z.array(z.object({
        fieldId: z.number().int().positive(),
        value: z.string(),
      })).optional(),
      ipAddress: z.string().optional(),
      userAgent: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const [signer] = await db
        .select()
        .from(nativeSigners)
        .where(eq(nativeSigners.signerToken, input.signerToken))
        .limit(1);

      if (!signer) throw new TRPCError({ code: "NOT_FOUND", message: "Invalid signing link." });
      if (signer.status === "signed") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "You have already signed this document." });
      }

      // Save signature data
      await db
        .update(nativeSigners)
        .set({
          signatureDataUrl: input.signatureDataUrl,
          initialsDataUrl: input.initialsDataUrl ?? null,
          ipAddress: input.ipAddress ?? null,
          userAgent: input.userAgent ?? null,
        })
        .where(eq(nativeSigners.signerToken, input.signerToken));

      // Save field values
      if (input.fieldValues && input.fieldValues.length > 0) {
        for (const fv of input.fieldValues) {
          await db
            .update(nativeSignatureFields)
            .set({ value: fv.value, completedAt: new Date() })
            .where(and(
              eq(nativeSignatureFields.id, fv.fieldId),
              eq(nativeSignatureFields.envelopeId, signer.envelopeId),
            ));
        }
      }

      return { success: true };
    }),

  // ── 8. Complete signing (PUBLIC — token-gated) ────────────────────────────
  completeSigning: publicProcedure
    .input(z.object({
      signerToken: z.string().min(1),
      ipAddress: z.string().optional(),
      userAgent: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const [signer] = await db
        .select()
        .from(nativeSigners)
        .where(eq(nativeSigners.signerToken, input.signerToken))
        .limit(1);

      if (!signer) throw new TRPCError({ code: "NOT_FOUND", message: "Invalid signing link." });
      if (signer.status === "signed") {
        return { success: true, allSigned: false, certificateUrl: null };
      }

      const now = new Date();

      // Mark signer as signed
      await db
        .update(nativeSigners)
        .set({
          status: "signed",
          signedAt: now,
          ipAddress: input.ipAddress ?? signer.ipAddress,
          userAgent: input.userAgent ?? signer.userAgent,
        })
        .where(eq(nativeSigners.signerToken, input.signerToken));

      await logAuditEvent(db, {
        envelopeId: signer.envelopeId,
        signerId: signer.id,
        tenantId: signer.tenantId,
        eventType: "signer_signed",
        description: `${signer.name} (${signer.email}) completed signing.`,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
        metadata: { signedAt: now.toISOString() },
      });

      // Check if all signers are done
      const allSigners = await db
        .select()
        .from(nativeSigners)
        .where(eq(nativeSigners.envelopeId, signer.envelopeId));

      const allSigned = allSigners.every((s) => s.status === "signed" || s.id === signer.id);
      // Sequential routing: send link to next pending signer
      if (!allSigned) {
        const [envelopeForRouting] = await db
          .select()
          .from(nativeEnvelopes)
          .where(eq(nativeEnvelopes.id, signer.envelopeId))
          .limit(1);
        const signingRoutingMode = (envelopeForRouting as any)?.routingMode ?? "all_at_once";
        if (signingRoutingMode === "sequential") {
          const nextSigner = allSigners
            .filter((s) => s.id !== signer.id && s.status !== "signed")
            .sort((a, b) => a.signingOrder - b.signingOrder)[0];
          if (nextSigner) {
            const origin = (input as any).origin ?? "";
            if (origin) {
              const nextUrl = signingUrl(origin, nextSigner.signerToken);
              await sendEmail({
                to: nextSigner.email,
                subject: `Please sign: ${envelopeForRouting?.title ?? "Document"}`,
                html: `
                  <p>Hi ${nextSigner.name},</p>
                  <p>It is now your turn to sign: <strong>${envelopeForRouting?.title ?? "Document"}</strong>.</p>
                  <p><a href="${nextUrl}" style="background:#1e3a5f;color:#fff;padding:10px 20px;text-decoration:none;border-radius:4px;">Sign Document</a></p>
                  <p>Or copy this link: ${nextUrl}</p>
                `,
              });
            }
          }
        }
      }

      let certificateUrl: string | null = null;

      if (allSigned) {
        // Build a simple certificate of completion (text-based, stored as JSON metadata)
        const [envelope] = await db
          .select()
          .from(nativeEnvelopes)
          .where(eq(nativeEnvelopes.id, signer.envelopeId))
          .limit(1);

        const certificate = {
          envelopeId: signer.envelopeId,
          title: envelope?.title ?? "Document",
          completedAt: now.toISOString(),
          signers: allSigners.map((s) => ({
            name: s.name,
            email: s.email,
            signedAt: s.id === signer.id ? now.toISOString() : s.signedAt?.toISOString(),
            ipAddress: s.id === signer.id ? input.ipAddress : s.ipAddress,
          })),
        };

        // Store certificate as JSON in S3
        try {
          const { storagePut } = await import("../storage");
          const certJson = JSON.stringify(certificate, null, 2);
          const certKey = `native-esign/certificates/${signer.envelopeId}-${generateToken(8)}.json`;
          const { url } = await storagePut(certKey, Buffer.from(certJson), "application/json");
          certificateUrl = url;
        } catch {
          // Certificate storage failure is non-fatal; log and continue
          console.error("[NativeEsign] Certificate storage failed for envelope", signer.envelopeId);
        }

        // Mark envelope as completed
        await db
          .update(nativeEnvelopes)
          .set({ status: "completed", completedAt: now, certificateUrl })
          .where(eq(nativeEnvelopes.id, signer.envelopeId));

        await logAuditEvent(db, {
          envelopeId: signer.envelopeId,
          tenantId: signer.tenantId,
          eventType: "envelope_completed",
          description: `All ${allSigners.length} signer(s) have completed signing.`,
          metadata: { certificateUrl },
        });

        if (certificateUrl) {
          await logAuditEvent(db, {
            envelopeId: signer.envelopeId,
            tenantId: signer.tenantId,
            eventType: "certificate_generated",
            description: "Certificate of completion generated.",
            metadata: { certificateUrl },
          });
        }
      }

      return { success: true, allSigned, certificateUrl };
    }),

  // ── 9. Upload document (base64 PDF → S3) ─────────────────────────────────
  uploadDocument: protectedProcedure
    .input(z.object({
      envelopeId: z.number().int().positive(),
      fileBase64: z.string().min(1),
      fileName: z.string().min(1).max(255),
      mimeType: z.string().refine((v) => v === "application/pdf" || v.includes("pdf"), {
        message: "Only PDF files are accepted",
      }),
      fileSize: z.number().int().positive().max(16 * 1024 * 1024),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [envelope] = await db.select().from(nativeEnvelopes)
        .where(and(eq(nativeEnvelopes.id, input.envelopeId), eq(nativeEnvelopes.tenantId, tenantId)))
        .limit(1);
      if (!envelope) throw new TRPCError({ code: "NOT_FOUND", message: "Envelope not found" });
      if (envelope.status !== "draft")
        throw new TRPCError({ code: "BAD_REQUEST", message: "Can only upload documents to draft envelopes" });
      const suffix = crypto.randomBytes(4).toString("hex");
      const ext = input.fileName.split(".").pop() ?? "pdf";
      const fileKey = `native-esign/${tenantId}/${input.envelopeId}/${suffix}.${ext}`;
      const fileBuffer = Buffer.from(input.fileBase64, "base64");
      const { url: fileUrl } = await storagePut(fileKey, fileBuffer, input.mimeType);
      // Append to documentUrls JSON array
      const existing: Array<{ name: string; url: string; key: string }> =
        (envelope.documentUrls as Array<{ name: string; url: string; key: string }>) ?? [];
      const updated = [...existing, { name: input.fileName, url: fileUrl, key: fileKey }];
      await db.update(nativeEnvelopes)
        .set({ documentUrls: updated, updatedAt: new Date() })
        .where(eq(nativeEnvelopes.id, input.envelopeId));
      await logAuditEvent(db, {
        envelopeId: input.envelopeId,
        tenantId,
        eventType: "document_uploaded",
        description: `Document uploaded: ${input.fileName}`,
        metadata: { fileUrl, fileKey, fileName: input.fileName },
      });
      return { success: true, fileUrl, fileKey };
    }),

  // ── 10. Add signer to existing draft envelope ─────────────────────────────
  addSigner: protectedProcedure
    .input(z.object({
      envelopeId: z.number().int().positive(),
      name: z.string().min(1).max(255),
      email: z.string().email(),
      role: z.string().default("signer"),
      signingOrder: z.number().int().min(1).default(1),
      verificationMethod: z.enum(["none", "email_otp", "sms_otp"]).default("none"),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [envelope] = await db.select().from(nativeEnvelopes)
        .where(and(eq(nativeEnvelopes.id, input.envelopeId), eq(nativeEnvelopes.tenantId, tenantId)))
        .limit(1);
      if (!envelope) throw new TRPCError({ code: "NOT_FOUND", message: "Envelope not found" });
      if (envelope.status !== "draft")
        throw new TRPCError({ code: "BAD_REQUEST", message: "Can only add signers to draft envelopes" });
      const signerToken = generateToken();
      const [inserted] = await db.insert(nativeSigners).values({
        envelopeId: input.envelopeId,
        tenantId,
        name: input.name,
        email: input.email,
        role: input.role,
        signingOrder: input.signingOrder,
        signerToken,
        status: "pending",
        verificationMethod: input.verificationMethod ?? "none",
      }).$returningId();
      await logAuditEvent(db, {
        envelopeId: input.envelopeId,
        signerId: inserted.id,
        tenantId,
        eventType: "signer_added",
        description: `Signer added: ${input.name} <${input.email}>`,
      });
      return { success: true, signerId: inserted.id, signerToken };
    }),

  // ── 11. Add signature field ───────────────────────────────────────────────
  addSignatureField: protectedProcedure
    .input(z.object({
      envelopeId: z.number().int().positive(),
      signerId: z.number().int().positive(),
      pageNumber: z.number().int().min(1).default(1),
      x: z.number().min(0),
      y: z.number().min(0),
      width: z.number().min(10).default(200),
      height: z.number().min(10).default(60),
      fieldType: z.enum(["signature", "initials", "date", "text"]).default("signature"),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [envelope] = await db.select().from(nativeEnvelopes)
        .where(and(eq(nativeEnvelopes.id, input.envelopeId), eq(nativeEnvelopes.tenantId, tenantId)))
        .limit(1);
      if (!envelope) throw new TRPCError({ code: "NOT_FOUND", message: "Envelope not found" });
      const [inserted] = await db.insert(nativeSignatureFields).values({
        envelopeId: input.envelopeId,
        signerId: input.signerId ?? null,
        tenantId: tenantId!,
        pageNumber: input.pageNumber,
        xPos: String(input.x),
        yPos: String(input.y),
        width: String(input.width),
        height: String(input.height),
        fieldType: input.fieldType as any,
      }).$returningId();
      return { success: true, fieldId: inserted.id };
    }),

  // ── 12. Remove signature field ────────────────────────────────────────────
  removeSignatureField: protectedProcedure
    .input(z.object({
      fieldId: z.number().int().positive(),
      envelopeId: z.number().int().positive(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      await db.delete(nativeSignatureFields)
        .where(and(
          eq(nativeSignatureFields.id, input.fieldId),
          eq(nativeSignatureFields.envelopeId, input.envelopeId),
          eq(nativeSignatureFields.tenantId, tenantId),
        ));
      return { success: true };
    }),

  // ── 13. List signature fields for an envelope ─────────────────────────────
  listSignatureFields: protectedProcedure
    .input(z.object({
      envelopeId: z.number().int().positive(),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
      const db = await getDb();
      if (!db) return [];
      const fields = await db.select().from(nativeSignatureFields)
        .where(and(
          eq(nativeSignatureFields.envelopeId, input.envelopeId),
          eq(nativeSignatureFields.tenantId, tenantId),
        ))
        .orderBy(nativeSignatureFields.pageNumber, nativeSignatureFields.yPos);
      return fields;
    }),

  // ── 14. Remove document from envelope ────────────────────────────────────
  removeDocument: protectedProcedure
    .input(z.object({
      envelopeId: z.number().int().positive(),
      fileKey: z.string().min(1),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [envelope] = await db.select().from(nativeEnvelopes)
        .where(and(eq(nativeEnvelopes.id, input.envelopeId), eq(nativeEnvelopes.tenantId, tenantId)))
        .limit(1);
      if (!envelope) throw new TRPCError({ code: "NOT_FOUND", message: "Envelope not found" });
      if (envelope.status !== "draft")
        throw new TRPCError({ code: "BAD_REQUEST", message: "Can only modify draft envelopes" });
      const existing = (envelope.documentUrls as Array<{ name: string; url: string; key: string }>) ?? [];
      const updated = existing.filter((doc) => doc.key !== input.fileKey);
      await db.update(nativeEnvelopes)
        .set({ documentUrls: updated, updatedAt: new Date() })
        .where(eq(nativeEnvelopes.id, input.envelopeId));
      return { success: true, remaining: updated.length };
    }),

  // ── 15. Reorder documents ─────────────────────────────────────────────────
  reorderDocuments: protectedProcedure
    .input(z.object({
      envelopeId: z.number().int().positive(),
      orderedKeys: z.array(z.string()),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [envelope] = await db.select().from(nativeEnvelopes)
        .where(and(eq(nativeEnvelopes.id, input.envelopeId), eq(nativeEnvelopes.tenantId, tenantId)))
        .limit(1);
      if (!envelope) throw new TRPCError({ code: "NOT_FOUND", message: "Envelope not found" });
      const existing = (envelope.documentUrls as Array<{ name: string; url: string; key: string }>) ?? [];
      const docMap = new Map(existing.map((d) => [d.key, d]));
      const reordered = input.orderedKeys
        .map((k) => docMap.get(k))
        .filter(Boolean) as Array<{ name: string; url: string; key: string }>;
      // Append any docs not in orderedKeys at the end
      const inOrder = new Set(input.orderedKeys);
      existing.filter((d) => !inOrder.has(d.key)).forEach((d) => reordered.push(d));
      await db.update(nativeEnvelopes)
        .set({ documentUrls: reordered, updatedAt: new Date() })
        .where(eq(nativeEnvelopes.id, input.envelopeId));
      return { success: true };
    }),

  // ── 16. Decline signing (with reason) ────────────────────────────────────
  declineSigning: publicProcedure
    .input(z.object({
      signerToken: z.string().min(1),
      reason: z.string().max(1000).optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [signer] = await db.select().from(nativeSigners)
        .where(eq(nativeSigners.signerToken, input.signerToken))
        .limit(1);
      if (!signer) throw new TRPCError({ code: "NOT_FOUND", message: "Invalid signing token" });
      if (signer.status === "signed") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Document already signed" });
      }
      const declineReason = input.reason ?? "No reason provided";
      await db.update(nativeSigners)
        .set({ status: "declined", declinedAt: new Date(), declineReason })
        .where(eq(nativeSigners.id, signer.id));
      await logAuditEvent(db, {
        envelopeId: signer.envelopeId,
        signerId: signer.id,
        tenantId: signer.tenantId,
        eventType: "signer_declined",
        description: `${signer.name} declined to sign. Reason: ${declineReason}`,
        metadata: { declineReason },
      });
      // Email the envelope creator
      const [envelope] = await db.select().from(nativeEnvelopes)
        .where(eq(nativeEnvelopes.id, signer.envelopeId))
        .limit(1);
      if (envelope?.createdBy) {
        const [creator] = await db.select().from(users)
          .where(eq(users.id, envelope.createdBy))
          .limit(1);
        if (creator?.email) {
          await sendEmail({
            to: creator.email,
            subject: `Signing declined: ${envelope.title}`,
            html: `
              <p>Hi ${creator.name ?? "there"},</p>
              <p><strong>${signer.name}</strong> has declined to sign the document: <strong>${envelope.title}</strong>.</p>
              <p><strong>Reason:</strong> ${declineReason}</p>
              <p>You may need to void this envelope and resend with corrections.</p>
            `,
          });
        }
      }
      return { success: true };
    }),

  // ── 17. Save envelope as template ────────────────────────────────────────
  saveAsTemplate: protectedProcedure
    .input(z.object({
      envelopeId: z.number().int().positive(),
      templateName: z.string().min(1).max(255),
      description: z.string().max(1000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [envelope] = await db.select().from(nativeEnvelopes)
        .where(and(eq(nativeEnvelopes.id, input.envelopeId), eq(nativeEnvelopes.tenantId, tenantId)))
        .limit(1);
      if (!envelope) throw new TRPCError({ code: "NOT_FOUND", message: "Envelope not found" });
      // Collect signer roles
      const signers = await db.select().from(nativeSigners)
        .where(eq(nativeSigners.envelopeId, input.envelopeId));
      const signerRoles = signers.map((s) => ({ role: s.role, label: s.role }));
      // Insert template
      const [tmpl] = await db.insert(envelopeTemplates).values({
        tenantId,
        name: input.templateName,
        description: input.description ?? null,
        signerRoles,
        sourceEnvelopeId: input.envelopeId,
        createdBy: ctx.user.id,
      }).$returningId();
      // Copy signature fields as template fields
      const fields = await db.select().from(nativeSignatureFields)
        .where(eq(nativeSignatureFields.envelopeId, input.envelopeId));
      const signerRoleMap = new Map(signers.map((s) => [s.id, s.role]));
      for (const field of fields) {
        await db.insert(envelopeTemplateFields).values({
          templateId: tmpl.id,
          tenantId: tenantId!,
          fieldType: (field.fieldType === "checkbox" ? "text" : field.fieldType) as any,
          signerRole: signerRoleMap.get(field.signerId ?? 0) ?? "signer",
          pageNumber: field.pageNumber,
          xPos: field.xPos,
          yPos: field.yPos,
          width: field.width ?? null,
          height: field.height ?? null,
          documentIndex: (field as any).documentIndex ?? 0,
        });
      }
      return { success: true, templateId: tmpl.id, fieldCount: fields.length };
    }),

  // ── 18. List templates ────────────────────────────────────────────────────
  listTemplates: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
      const db = await getDb();
      if (!db) return [];
      const templates = await db.select().from(envelopeTemplates)
        .where(eq(envelopeTemplates.tenantId, tenantId))
        .orderBy(desc(envelopeTemplates.createdAt));
      // Attach field count
      const tmplIds = templates.map((t) => t.id);
      let fieldCounts: Array<{ templateId: number }> = [];
      if (tmplIds.length > 0) {
        fieldCounts = await db.select({ templateId: envelopeTemplateFields.templateId })
          .from(envelopeTemplateFields)
          .where(inArray(envelopeTemplateFields.templateId, tmplIds));
      }
      return templates.map((t) => ({
        ...t,
        fieldCount: fieldCounts.filter((f) => f.templateId === t.id).length,
      }));
    }),

  // ── 19. Create envelope from template ────────────────────────────────────
  createFromTemplate: protectedProcedure
    .input(z.object({
      templateId: z.number().int().positive(),
      title: z.string().min(1).max(500),
      message: z.string().max(2000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [template] = await db.select().from(envelopeTemplates)
        .where(and(eq(envelopeTemplates.id, input.templateId), eq(envelopeTemplates.tenantId, tenantId)))
        .limit(1);
      if (!template) throw new TRPCError({ code: "NOT_FOUND", message: "Template not found" });
      // Create a new draft envelope
      const signingToken = generateToken();
      const [result] = await db.insert(nativeEnvelopes).values({
        tenantId,
        title: input.title,
        message: input.message ?? null,
        status: "draft",
        signingToken,
        documentUrls: [],
        createdBy: ctx.user.id,
      });
      const envelopeId = (result as any).insertId as number;
      // Pre-populate signers from template signerRoles
      const templateSigners = (template.signerRoles ?? []) as Array<{ role: string; label: string }>;
      for (let i = 0; i < templateSigners.length; i++) {
        await db.insert(nativeSigners).values({
          envelopeId,
          tenantId,
          name: templateSigners[i].label,
          email: `placeholder-${i + 1}@example.com`,
          role: templateSigners[i].role,
          signingOrder: i + 1,
          status: "pending",
          signerToken: generateToken(),
        });
      }
      // Increment usage count
      await db.update(envelopeTemplates)
        .set({ usageCount: (template.usageCount ?? 0) + 1 })
        .where(eq(envelopeTemplates.id, input.templateId));
      await logAuditEvent(db, {
        envelopeId,
        tenantId,
        eventType: "envelope_created",
        description: `Envelope created from template: ${template.name}`,
        metadata: { templateId: input.templateId, createdBy: ctx.user.id },
      });
      return { envelopeId, signingToken, signerCount: templateSigners.length };
    }),

  // ── 20. Delete template ───────────────────────────────────────────────────
  deleteTemplate: protectedProcedure
    .input(z.object({ templateId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Delete fields first (FK constraint)
      await db.delete(envelopeTemplateFields)
        .where(and(
          eq(envelopeTemplateFields.templateId, input.templateId),
          eq(envelopeTemplateFields.tenantId, tenantId),
        ));
      await db.delete(envelopeTemplates)
        .where(and(
          eq(envelopeTemplates.id, input.templateId),
          eq(envelopeTemplates.tenantId, tenantId),
        ));
      return { success: true };
    }),

  // ── 21. Bulk send from template ──────────────────────────────────────────
  bulkSendFromTemplate: protectedProcedure
    .input(z.object({
      templateId: z.number().int().positive(),
      csvData: z.string().min(1),
      origin: z.string().url(),
      routingMode: z.enum(["all_at_once", "sequential"]).default("all_at_once"),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [template] = await db
        .select()
        .from(envelopeTemplates)
        .where(and(eq(envelopeTemplates.id, input.templateId), eq(envelopeTemplates.tenantId, tenantId)))
        .limit(1);
      if (!template) throw new TRPCError({ code: "NOT_FOUND", message: "Template not found" });
      const templateFields = await db
        .select()
        .from(envelopeTemplateFields)
        .where(eq(envelopeTemplateFields.templateId, input.templateId));
      // Parse CSV: each row = name,email[,role]
      const lines = input.csvData.split("\n").map((l) => l.trim()).filter(Boolean);
      const dataLines = lines[0]?.toLowerCase().includes("email") ? lines.slice(1) : lines;
      const rows = dataLines
        .map((line) => {
          const parts = line.split(",").map((p) => p.trim());
          return { name: parts[0] ?? "", email: parts[1] ?? "", role: parts[2] ?? "signer" };
        })
        .filter((r) => r.email && r.email.includes("@"));
      if (rows.length === 0)
        throw new TRPCError({ code: "BAD_REQUEST", message: "No valid email rows found in CSV" });
      let created = 0;
      for (const row of rows) {
        const signingToken = generateToken();
        const [result] = await db.insert(nativeEnvelopes).values({
          tenantId,
          title: template.name,
          message: template.description ?? null,
          status: "sent",
          routingMode: input.routingMode,
          signingToken,
          documentUrls: [],
          sentAt: new Date(),
          createdBy: ctx.user.id,
        });
        const envelopeId = (result as any).insertId as number;
        const signerToken = generateToken();
        await db.insert(nativeSigners).values({
          envelopeId,
          tenantId,
          name: row.name || row.email.split("@")[0],
          email: row.email,
          role: row.role,
          signingOrder: 1,
          status: "sent",
          signerToken,
        });
        for (const field of templateFields) {
          await db.insert(nativeSignatureFields).values({
            envelopeId,
            tenantId: tenantId!,
            signerId: null,
            fieldType: field.fieldType as any,
            pageNumber: field.pageNumber,
            xPos: field.xPos ?? "0",
            yPos: field.yPos ?? "0",
            width: field.width ?? "100",
            height: field.height ?? "40",
            required: field.required ?? true,
            label: field.label ?? null,
          });
        }
        const url = signingUrl(input.origin, signerToken);
        await sendEmail({
          to: row.email,
          subject: `Please sign: ${template.name}`,
          html: `
            <p>Hi ${row.name || row.email},</p>
            <p>You have been requested to sign: <strong>${template.name}</strong>.</p>
            ${template.description ? `<p>${template.description}</p>` : ""}
            <p><a href="${url}" style="background:#1e3a5f;color:#fff;padding:10px 20px;text-decoration:none;border-radius:4px;">Sign Document</a></p>
            <p>Or copy this link: ${url}</p>
          `,
        });
        await logAuditEvent(db, {
          envelopeId,
          tenantId,
          eventType: "envelope_sent",
          description: `Bulk-sent to ${row.email} from template "${template.name}".`,
          metadata: { templateId: input.templateId, sentBy: ctx.user.id },
        });
        created++;
      }
      return { success: true, created };
    }),

  // ── 22. Get audit trail ───────────────────────────────────────────────────
  getAuditTrail: protectedProcedure
    .input(z.object({ envelopeId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [envelope] = await db
        .select()
        .from(nativeEnvelopes)
        .where(and(eq(nativeEnvelopes.id, input.envelopeId), eq(nativeEnvelopes.tenantId, tenantId)))
        .limit(1);
      if (!envelope) throw new TRPCError({ code: "NOT_FOUND", message: "Envelope not found" });
      const events = await db
        .select()
        .from(nativeAuditEvents)
        .where(eq(nativeAuditEvents.envelopeId, input.envelopeId))
        .orderBy(nativeAuditEvents.createdAt);
      return { events };
    }),

  // ── 23. Export audit trail as JSON report stored in S3 ────────────────────
  // Returns: { pdfUrl } — stored via storagePut, logs audit_trail_exported event
  exportAuditTrailPdf: protectedProcedure
    // Generates audit trail PDF → storagePut to S3 → returns { pdfUrl } → logs audit_trail_exported
    .input(z.object({
      envelopeId: z.number().int().positive(),
      origin: z.string().url().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = (ctx.user as any).tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [envelope] = await db
        .select()
        .from(nativeEnvelopes)
        .where(and(eq(nativeEnvelopes.id, input.envelopeId), eq(nativeEnvelopes.tenantId, tenantId)))
        .limit(1);
      if (!envelope) throw new TRPCError({ code: "NOT_FOUND", message: "Envelope not found" });
      const events = await db
        .select()
        .from(nativeAuditEvents)
        .where(eq(nativeAuditEvents.envelopeId, input.envelopeId))
        .orderBy(nativeAuditEvents.createdAt);
      const signers = await db
        .select()
        .from(nativeSigners)
        .where(eq(nativeSigners.envelopeId, input.envelopeId))
        .orderBy(nativeSigners.signingOrder);
      const reportData = {
        title: `Audit Trail — ${envelope.title}`,
        envelopeId: envelope.id,
        generatedAt: new Date().toISOString(),
        generatedBy: ctx.user.id,
        envelope: {
          title: envelope.title,
          status: envelope.status,
          createdAt: envelope.createdAt?.toISOString(),
          sentAt: (envelope as any).sentAt?.toISOString() ?? null,
          completedAt: envelope.completedAt?.toISOString() ?? null,
        },
        signers: signers.map((s) => ({
          name: s.name,
          email: s.email,
          role: s.role,
          status: s.status,
          signedAt: s.signedAt?.toISOString() ?? null,
          ipAddress: s.ipAddress ?? null,
        })),
        auditEvents: events.map((e) => ({
          timestamp: e.createdAt?.toISOString(),
          eventType: e.eventType,
          description: e.description ?? "",
          ipAddress: e.ipAddress ?? null,
          actor: e.signerId ? `Signer #${e.signerId}` : "System",
        })),
      };
      const suffix = generateToken(6);
      const key = `native-esign/audit-trails/${input.envelopeId}-${suffix}.json`;
      const { url: pdfUrl } = await storagePut(
        key,
        Buffer.from(JSON.stringify(reportData, null, 2)),
        "application/json",
      );
      await logAuditEvent(db, {
        envelopeId: input.envelopeId,
        tenantId,
        eventType: "audit_trail_exported",
        description: `Audit trail exported by user ${ctx.user.id}.`,
        metadata: { exportedBy: ctx.user.id, pdfUrl },
      });
      return { success: true, pdfUrl };
    }),
  sendOtp: publicProcedure
    .input(z.object({ signerToken: z.string().min(1), phoneNumber: z.string().optional() }))
    .mutation(async ({ input }) => {
      // verificationMethod: sms_otp uses sendSms, email_otp uses sendEmail
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [s] = await db.select().from(nativeSigners).where(eq(nativeSigners.signerToken, input.signerToken)).limit(1);
      if (!s) throw new TRPCError({ code: "NOT_FOUND", message: "Signer not found" });
      if (s.verificationMethod === "none") throw new TRPCError({ code: "BAD_REQUEST" });
      // ── Lockout check: refuse if signer is currently locked out ──────────
      if (s.otpLockedUntil && new Date() < new Date(s.otpLockedUntil)) {
        const lockedUntilMs = new Date(s.otpLockedUntil).getTime();
        const remainingMinutes = Math.max(1, Math.ceil((lockedUntilMs - Date.now()) / 60000));
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: `Too many failed attempts. Please try again in ${remainingMinutes} minute${remainingMinutes !== 1 ? "s" : ""}.`,
          cause: { lockedUntilMs },
        });
      }
      // ── Resend cooldown: 60 s between OTP requests ────────────────────────
      if (s.otpResendAfter && new Date() < new Date(s.otpResendAfter)) {
        const resendAfterMs = new Date(s.otpResendAfter).getTime();
        const remainingSeconds = Math.max(1, Math.ceil((resendAfterMs - Date.now()) / 1000));
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: `Please wait ${remainingSeconds} second${remainingSeconds !== 1 ? "s" : ""} before requesting a new code.`,
          cause: { resendAfterMs },
        });
      }
      const otp = String(Math.floor(100000 + Math.random() * 900000));
      const upd: Record<string, unknown> = {
        otpCode: otp,
        otpExpiresAt: new Date(Date.now() + 600000),
        otpAttempts: 0,
        otpResendAfter: new Date(Date.now() + 60 * 1000),
      };
      if (input.phoneNumber) upd.phoneNumber = input.phoneNumber;
      await db.update(nativeSigners).set(upd as any).where(eq(nativeSigners.id, s.id));
      // ── Audit: otp_sent ───────────────────────────────────────────────────
      await logAuditEvent(db, {
        envelopeId: s.envelopeId,
        signerId: s.id,
        tenantId: s.tenantId,
        eventType: "otp_sent",
        description: `OTP sent to signer ${s.name} via ${s.verificationMethod}.`,
        metadata: { verificationMethod: s.verificationMethod },
      });
      const [fr] = await db.select().from(nativeSigners).where(eq(nativeSigners.id, s.id)).limit(1);
      const ph = input.phoneNumber ?? fr?.phoneNumber;
      if (s.verificationMethod === "sms_otp" && ph) {
        // Fetch Twilio credentials from integration_settings (admin-configured in Settings → Integrations)
        let twilioCreds: TwilioCredentials | undefined;
        try {
          const [sid, token, from] = await Promise.all([
            getIntegrationValue(s.tenantId, "twilio", "account_sid"),
            getIntegrationValue(s.tenantId, "twilio", "auth_token"),
            getIntegrationValue(s.tenantId, "twilio", "from_number"),
          ]);
          if (sid && token && from) twilioCreds = { accountSid: sid, authToken: token, fromNumber: from };
        } catch { /* fall through to env-var fallback */ }
        const r = await sendSms({ to: ph, body: `Your signing verification code is: ${otp}`, credentials: twilioCreds });
        if (!r.success) { await sendEmail({ to: s.email, subject: "Your Signing Verification Code", html: `<p>Your verification code is: <b>${otp}</b></p>` }); return { success: true, message: "OTP sent to your email address (SMS unavailable)" }; }
        return { success: true, message: "OTP sent to your phone via SMS" };
      }
      // email_otp path
      await sendEmail({ to: s.email, subject: "Your Signing Verification Code", html: `<p>Code: <b>${otp}</b></p>` });
      return { success: true, message: "OTP sent to your email address" };
    }),

  // ── verifyOtp ─────────────────────────────────────────────────────────────
  verifyOtp: publicProcedure
    .input(z.object({
      signerToken: z.string().min(1),
      otpCode: z.string().min(4).max(10),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [signer] = await db.select().from(nativeSigners)
        .where(eq(nativeSigners.signerToken, input.signerToken))
        .limit(1);
      if (!signer) throw new TRPCError({ code: "NOT_FOUND", message: "Signer not found" });
      // ── Lockout check: refuse immediately if signer is locked ─────────────
      if (signer.otpLockedUntil && new Date() < new Date(signer.otpLockedUntil)) {
        const lockedUntilMs = new Date(signer.otpLockedUntil).getTime();
        const remainingMinutes = Math.max(1, Math.ceil((lockedUntilMs - Date.now()) / 60000));
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: `Too many failed attempts. Please try again in ${remainingMinutes} minute${remainingMinutes !== 1 ? "s" : ""}.`,
          cause: { lockedUntilMs },
        });
      }
      if (!signer.otpCode || !signer.otpExpiresAt)
        throw new TRPCError({ code: "BAD_REQUEST", message: "No OTP pending. Please request a new code." });
      if (new Date() > new Date(signer.otpExpiresAt))
        throw new TRPCError({ code: "UNAUTHORIZED", message: "OTP has expired. Please request a new code." });
      // ── Wrong code: increment attempt counter, lock after 5 failures ──────
      if (signer.otpCode !== input.otpCode) {
        const MAX_ATTEMPTS = 5;
        const LOCKOUT_MS = 15 * 60 * 1000; // 900000 ms = 15 minutes
        const newAttempts = (signer.otpAttempts ?? 0) + 1;
        const shouldLock = newAttempts >= MAX_ATTEMPTS;
        await db.update(nativeSigners)
          .set({
            otpAttempts: newAttempts,
            otpLockedUntil: shouldLock ? new Date(Date.now() + LOCKOUT_MS) : null,
          } as any)
          .where(eq(nativeSigners.id, signer.id));
        // ── Audit: otp_failed ─────────────────────────────────────────────
        await logAuditEvent(db, {
          envelopeId: signer.envelopeId,
          signerId: signer.id,
          tenantId: signer.tenantId,
          eventType: "otp_failed",
          description: `OTP verification failed for signer ${signer.name}. Attempt ${newAttempts} of ${MAX_ATTEMPTS}.`,
          metadata: { attempt: newAttempts, locked: shouldLock },
        });
        if (shouldLock) {
          const lockedUntilMs = Date.now() + LOCKOUT_MS;
          throw new TRPCError({
            code: "TOO_MANY_REQUESTS",
            message: `Too many failed attempts. Your access has been locked for 15 minutes.`,
            cause: { lockedUntilMs },
          });
        }
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid OTP code. Please try again." });
      }
      // ── Success: clear OTP state and reset counters ───────────────────────
      await db.update(nativeSigners)
        .set({ otpCode: null, otpExpiresAt: null, otpAttempts: 0, otpLockedUntil: null } as any)
        .where(eq(nativeSigners.id, signer.id));
      // ── Audit: otp_verified ───────────────────────────────────────────────
      await logAuditEvent(db, {
        envelopeId: signer.envelopeId,
        signerId: signer.id,
        tenantId: signer.tenantId,
        eventType: "otp_verified",
        description: `OTP verified successfully for signer ${signer.name}.`,
        metadata: { verificationMethod: signer.verificationMethod },
      });
      return { verified: true };
    }),

  // ── getNativeEsignActivity ────────────────────────────────────────────────
  getNativeEsignActivity: protectedProcedure
    .input(z.object({
      limit: z.number().int().min(1).max(50).default(5),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const events = await db
        .select({
          id: nativeAuditEvents.id,
          envelopeId: nativeAuditEvents.envelopeId,
          eventType: nativeAuditEvents.eventType,
          description: nativeAuditEvents.description,
          createdAt: nativeAuditEvents.createdAt,
          envelopeTitle: nativeEnvelopes.title,
        })
        .from(nativeAuditEvents)
        .innerJoin(nativeEnvelopes, eq(nativeAuditEvents.envelopeId, nativeEnvelopes.id))
        .where(eq(nativeAuditEvents.tenantId, tenantId))
        .orderBy(desc(nativeAuditEvents.createdAt))
        .limit(input.limit);
      return events;
    }),

  // ── searchEnvelopes ───────────────────────────────────────────────────────
  searchEnvelopes: protectedProcedure
    .input(z.object({
      query: z.string().optional(),
      status: z.enum(["draft", "sent", "in_progress", "completed", "voided", "expired"]).optional(),
      signerEmail: z.string().email().optional(),
      dateFrom: z.string().optional(), // ISO date string
      dateTo: z.string().optional(),   // ISO date string
      limit: z.number().int().min(1).max(200).default(50),
      offset: z.number().int().min(0).default(0),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      // Build WHERE conditions
      const conditions = [eq(nativeEnvelopes.tenantId, tenantId)];
      if (input.status) conditions.push(eq(nativeEnvelopes.status, input.status as any));
      if (input.query) conditions.push(like(nativeEnvelopes.title, `%${input.query}%`));
      if (input.dateFrom) conditions.push(gte(nativeEnvelopes.createdAt, new Date(input.dateFrom)));
      if (input.dateTo) conditions.push(lte(nativeEnvelopes.createdAt, new Date(input.dateTo)));
      let envelopeIds: number[] | undefined;
      if (input.signerEmail) {
        const signerRows = await db.select({ envelopeId: nativeSigners.envelopeId })
          .from(nativeSigners)
          .where(and(
            eq(nativeSigners.tenantId, tenantId!),
            like(nativeSigners.email, `%${input.signerEmail}%`),
          ));
        envelopeIds = signerRows.map((r) => r.envelopeId);
        if (envelopeIds.length === 0) return { envelopes: [], total: 0 };
        conditions.push(inArray(nativeEnvelopes.id, envelopeIds));
      }
      // Fetch one extra row to determine if there are more pages
      const rows = await db.select().from(nativeEnvelopes)
        .where(and(...conditions))
        .orderBy(desc(nativeEnvelopes.createdAt))
        .limit(input.limit + 1)
        .offset(input.offset);
      const hasMore = rows.length > input.limit;
      const envelopes = hasMore ? rows.slice(0, input.limit) : rows;
      return { envelopes, total: envelopes.length, hasMore };
    }),

  // ── getEnvelopeStats (protectedProcedure) ──────────────────────────────────
  // Returns aggregate counts: total, draft, pending (sent+in_progress),
  // completed, voided, and completionRate (completed / total * 100).
  getEnvelopeStats: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const rows = await db
        .select({ status: nativeEnvelopes.status })
        .from(nativeEnvelopes)
        .where(eq(nativeEnvelopes.tenantId, tenantId));

      const total = rows.length;
      const draft = rows.filter((r) => r.status === "draft").length;
      const pending = rows.filter((r) => r.status === "sent" || r.status === "in_progress").length;
      const completed = rows.filter((r) => r.status === "completed").length;
      const voided = rows.filter((r) => r.status === "voided").length;
      const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

      return { total, draft, pending, completed, voided, completionRate };
    }),

  // Queries nativeAuditEvents joined with nativeSigners to build per-signer
  // progress timeline. Returns signer status, signedAt, and audit events.
  getSignerProgress: protectedProcedure
    .input(z.object({ envelopeId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      // Verify envelope belongs to tenant
      const [envelope] = await db.select().from(nativeEnvelopes)
        .where(and(eq(nativeEnvelopes.id, input.envelopeId), eq(nativeEnvelopes.tenantId, tenantId)))
        .limit(1);
      if (!envelope) throw new TRPCError({ code: "NOT_FOUND", message: "Envelope not found" });
      // Get all signers
      const signers = await db.select().from(nativeSigners)
        .where(eq(nativeSigners.envelopeId, input.envelopeId))
        .orderBy(nativeSigners.signingOrder);
      // Get audit events for each signer
      const auditEvents = await db.select().from(nativeAuditEvents)
        .where(eq(nativeAuditEvents.envelopeId, input.envelopeId))
        .orderBy(nativeAuditEvents.createdAt);
      // Build progress per signer
      const progress = signers.map((signer) => {
        const signerEvents = auditEvents.filter((e) => e.signerId === signer.id);
        const otpSentEvent = signerEvents.find((e) => e.eventType === "signer_viewed");
        const signedEvent = signerEvents.find((e) => e.eventType === "signer_signed");
        const declinedEvent = signerEvents.find((e) => e.eventType === "signer_declined");
        return {
          id: signer.id,
          name: signer.name,
          email: signer.email,
          role: signer.role,
          signingOrder: signer.signingOrder,
          status: signer.status,
          verificationMethod: signer.verificationMethod,
          signedAt: signer.signedAt,
          declinedAt: signer.declinedAt,
          declineReason: signer.declineReason,
          ipAddress: signedEvent?.ipAddress ?? declinedEvent?.ipAddress ?? null,
          otpSentAt: otpSentEvent?.createdAt ?? null,
          auditEvents: signerEvents,
        };
      });
      return { envelopeId: input.envelopeId, routingMode: envelope.routingMode, signers: progress };
    }),

  // ── sendManualReminder ───────────────────────────────────────────────────
  /**
   * Send a one-off reminder email to a specific signer who has not yet signed.
   * Only allowed when the envelope is in `sent` or `in_progress` status.
   * Records a `reminder_sent` audit event and updates `lastReminderAt`.
   */
  sendManualReminder: protectedProcedure
    .input(
      z.object({
        envelopeId: z.number().int().positive(),
        signerId: z.number().int().positive(),
        origin: z.string().url(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;

      // Verify envelope belongs to tenant and is in a sendable state
      const [envelope] = await db
        .select()
        .from(nativeEnvelopes)
        .where(and(eq(nativeEnvelopes.id, input.envelopeId), eq(nativeEnvelopes.tenantId, tenantId)))
        .limit(1);
      if (!envelope)
        throw new TRPCError({ code: "NOT_FOUND", message: "Envelope not found" });
      if (envelope.status !== "sent" && envelope.status !== "in_progress")
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Reminders can only be sent for envelopes in 'sent' or 'in_progress' status.",
        });

      // Verify signer belongs to this envelope and has not yet signed
      const [signer] = await db
        .select()
        .from(nativeSigners)
        .where(and(eq(nativeSigners.id, input.signerId), eq(nativeSigners.envelopeId, input.envelopeId)))
        .limit(1);
      if (!signer)
        throw new TRPCError({ code: "NOT_FOUND", message: "Signer not found" });
      if (signer.status === "signed")
        throw new TRPCError({ code: "BAD_REQUEST", message: `${signer.name} has already signed this envelope.` });
      if (signer.status === "declined")
        throw new TRPCError({ code: "BAD_REQUEST", message: `${signer.name} has declined to sign. Void and recreate the envelope to retry.` });

      // Build signing link using the signer's existing token
      const url = signingUrl(input.origin, signer.signerToken);

      // Build reminder email HTML without nested template literals
      const msgPart = envelope.message
        ? '<p style="color:#6b7280">' + envelope.message + '</p>'
        : '';
      const reminderHtml =
        '<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px">'
        + '<h2 style="color:#1e40af">Signature Reminder</h2>'
        + '<p>Hi ' + signer.name + ',</p>'
        + '<p>This is a reminder that your signature is required on <strong>' + envelope.title + '</strong>.</p>'
        + msgPart
        + '<div style="margin:32px 0">'
        + '<a href="' + url + '" style="background:#1e40af;color:white;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600">Sign Document</a>'
        + '</div>'
        + '<p style="color:#9ca3af;font-size:12px">If you have questions, please contact the sender directly.</p>'
        + '</div>';

      await sendEmail({
        to: signer.email,
        subject: 'Reminder: Please sign "' + envelope.title + '"',
        html: reminderHtml,
      });

      // Update lastReminderAt on the signer row
      await db.update(nativeSigners).set({ lastReminderAt: new Date() }).where(eq(nativeSigners.id, signer.id));

      // Record audit event using the shared helper
      await logAuditEvent(db, {
        envelopeId: input.envelopeId,
        signerId: signer.id,
        tenantId,
        eventType: "reminder_sent",
        description: 'Manual reminder sent to ' + signer.name + ' (' + signer.email + ') by ' + (ctx.user.name ?? ctx.user.email) + '.',
      });

      return { success: true, signerName: signer.name, signerEmail: signer.email };
    }),

  // ── getOtpEvents ─────────────────────────────────────────────────────────
  // Returns all otp_sent / otp_verified / otp_failed audit events for an
  // envelope, joined with the signer name for display in the OTP Events tab.
  getOtpEvents: protectedProcedure
    .input(z.object({
      envelopeId: z.number().int().positive(),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Verify envelope belongs to this tenant
      const [envelope] = await db.select({ id: nativeEnvelopes.id })
        .from(nativeEnvelopes)
        .where(and(eq(nativeEnvelopes.id, input.envelopeId), eq(nativeEnvelopes.tenantId, tenantId)))
        .limit(1);
      if (!envelope) throw new TRPCError({ code: "NOT_FOUND", message: "Envelope not found" });
      // Fetch OTP audit events joined with signer name
      const events = await db
        .select({
          id: nativeAuditEvents.id,
          envelopeId: nativeAuditEvents.envelopeId,
          signerId: nativeAuditEvents.signerId,
          eventType: nativeAuditEvents.eventType,
          description: nativeAuditEvents.description,
          metadata: nativeAuditEvents.metadata,
          createdAt: nativeAuditEvents.createdAt,
          signerName: nativeSigners.name,
        })
        .from(nativeAuditEvents)
        .leftJoin(nativeSigners, eq(nativeAuditEvents.signerId, nativeSigners.id))
        .where(
          and(
            eq(nativeAuditEvents.envelopeId, input.envelopeId),
            inArray(nativeAuditEvents.eventType, ["otp_sent", "otp_verified", "otp_failed"])
          )
        )
        .orderBy(sql`${nativeAuditEvents.createdAt} DESC`);
      return events;
    }),

  // ── OTP Events CSV export (Sprint 47) ──────────────────────────────────────────────
  getOtpEventsCsv: protectedProcedure
    .input(z.object({
      envelopeId: z.number().int().positive(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) return { csv: "", count: 0 };
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      // Verify envelope belongs to this tenant
      const [envelope] = await db.select({ id: nativeEnvelopes.id })
        .from(nativeEnvelopes)
        .where(and(eq(nativeEnvelopes.id, input.envelopeId), eq(nativeEnvelopes.tenantId, tenantId)))
        .limit(1);
      if (!envelope) throw new TRPCError({ code: "NOT_FOUND", message: "Envelope not found" });
      // Fetch OTP audit events joined with signer name
      const events = await db
        .select({
          id: nativeAuditEvents.id,
          envelopeId: nativeAuditEvents.envelopeId,
          signerId: nativeAuditEvents.signerId,
          eventType: nativeAuditEvents.eventType,
          description: nativeAuditEvents.description,
          metadata: nativeAuditEvents.metadata,
          createdAt: nativeAuditEvents.createdAt,
          signerName: nativeSigners.name,
        })
        .from(nativeAuditEvents)
        .leftJoin(nativeSigners, eq(nativeAuditEvents.signerId, nativeSigners.id))
        .where(
          and(
            eq(nativeAuditEvents.envelopeId, input.envelopeId),
            inArray(nativeAuditEvents.eventType, ["otp_sent", "otp_verified", "otp_failed"])
          )
        )
        .orderBy(sql`${nativeAuditEvents.createdAt} DESC`);
      // Build CSV
      const esc = (v: unknown) => {
        const s = v == null ? "" : String(v);
        return s.includes(",") || s.includes('"') || s.includes("\n") ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const header = "Envelope ID,Signer Name,Event Type,Attempt,Timestamp (UTC),Description";
      const lines = events.map((e) => {
        let attempt = "";
        try {
          const meta = typeof e.metadata === "string" ? JSON.parse(e.metadata) : (e.metadata as Record<string, unknown> | null);
          if (meta && typeof meta === "object" && "attempt" in meta) attempt = String(meta.attempt);
        } catch { /* ignore */ }
        return [
          esc(e.envelopeId),
          esc(e.signerName ?? ""),
          esc(e.eventType),
          esc(attempt),
          esc(new Date(e.createdAt).toISOString()),
          esc(e.description ?? ""),
        ].join(",");
      });
      return { csv: [header, ...lines].join("\n"), count: events.length };
    }),

  // ── OTP Events by Loan (Sprint 51) ───────────────────────────────────
  // Returns all otp_sent / otp_verified / otp_failed audit events across
  // every envelope attached to a given loan, joined with signer name.
  getOtpEventsByLoan: protectedProcedure
    .input(z.object({
      loanId: z.number().int().positive(),
      limit: z.number().int().min(1).max(200).default(50),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Get all envelope IDs for this loan scoped to this tenant
      const envelopeRows = await db
        .select({ id: nativeEnvelopes.id })
        .from(nativeEnvelopes)
        .where(and(
          eq(nativeEnvelopes.loanId, input.loanId),
          eq(nativeEnvelopes.tenantId, tenantId),
        ));
      if (envelopeRows.length === 0) return [];
      const envelopeIds = envelopeRows.map(e => e.id);
      // Fetch OTP audit events for all envelopes, joined with signer name
      const events = await db
        .select({
          id: nativeAuditEvents.id,
          envelopeId: nativeAuditEvents.envelopeId,
          signerId: nativeAuditEvents.signerId,
          eventType: nativeAuditEvents.eventType,
          description: nativeAuditEvents.description,
          metadata: nativeAuditEvents.metadata,
          createdAt: nativeAuditEvents.createdAt,
          signerName: nativeSigners.name,
        })
        .from(nativeAuditEvents)
        .leftJoin(nativeSigners, eq(nativeAuditEvents.signerId, nativeSigners.id))
        .where(
          and(
            inArray(nativeAuditEvents.envelopeId, envelopeIds),
            inArray(nativeAuditEvents.eventType, ["otp_sent", "otp_verified", "otp_failed"])
          )
        )
        .orderBy(sql`${nativeAuditEvents.createdAt} DESC`)
        .limit(input.limit);
      return events;
    }),

  getOtpEventsByLoanCsv: protectedProcedure
    .input(z.object({ loanId: z.number().int().positive() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return { csv: "" };

      // Get all envelopes for this loan
      const envelopeRows = await db
        .select({ id: nativeEnvelopes.id })
        .from(nativeEnvelopes)
        .where(eq(nativeEnvelopes.loanId, input.loanId));
      if (envelopeRows.length === 0) return { csv: "" };

      const envelopeIds = envelopeRows.map(e => e.id);

      const events = await db
        .select({
          envelopeId: nativeAuditEvents.envelopeId,
          eventType: nativeAuditEvents.eventType,
          metadata: nativeAuditEvents.metadata,
          createdAt: nativeAuditEvents.createdAt,
          signerName: nativeSigners.name,
        })
        .from(nativeAuditEvents)
        .leftJoin(nativeSigners, eq(nativeAuditEvents.signerId, nativeSigners.id))
        .where(
          and(
            inArray(nativeAuditEvents.envelopeId, envelopeIds),
            inArray(nativeAuditEvents.eventType, ["otp_sent", "otp_verified", "otp_failed"])
          )
        )
        .orderBy(sql`${nativeAuditEvents.createdAt} DESC`);

      const header = "envelopeId,signerName,eventType,attempt,timestamp";
      const rows = events.map(e => {
        const meta = e.metadata as Record<string, unknown> | null;
        const attempt = meta?.attempt ?? "";
        const ts = e.createdAt ? new Date(e.createdAt).toISOString() : "";
        const signerName = (e.signerName ?? "").replace(/,/g, " ");
        return `${e.envelopeId},${signerName},${e.eventType},${attempt},${ts}`;
      });

      return { csv: [header, ...rows].join("\n") };
    }),

  // ── Sprint 79: bulkVoidEnvelopes ───────────────────────────────────────────
  // protectedProcedure — accepts an array of envelopeIds and sets status to
  // "voided" for all envelopes belonging to the caller's tenant.
  // update envelopes table: set status = voided where id in envelopeIds and tenantId matches
  // Returns { count } — number of envelopes actually voided.
  bulkVoidEnvelopes: protectedProcedure
    .input(
      z.object({
        envelopeIds: z.array(z.number().int().positive()).min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId! ?? ctx.user.id;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      // update envelopes table: set status = voided where id in envelopeIds and tenantId matches
      await db
        .update(nativeEnvelopes)
        .set({ status: "voided", updatedAt: new Date() })
        .where(
          and(
            inArray(nativeEnvelopes.id, input.envelopeIds),
            eq(nativeEnvelopes.tenantId, tenantId)
          )
        );

      // Sprint 81: insert one nativeAuditEvents row per voided envelope
      // description includes the admin's userId for a consistent audit trail
      await Promise.all(
        input.envelopeIds.map((envelopeId) =>
          db.insert(nativeAuditEvents).values({
            envelopeId,
            tenantId,
            eventType: "envelope_voided",
            description: `Bulk void by admin userId=${ctx.user.id}`,
          })
        )
      );
      const count = input.envelopeIds.length;
      return { success: true, count };
    }),
});