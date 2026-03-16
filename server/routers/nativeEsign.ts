/**
 * Native E-Signature Router — Sprint 1
 *
 * Procedures:
 *  - createEnvelope    (protected) — create a new native envelope with signers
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
  deals,
  loans,
  tenants,
} from "../../drizzle/schema";
import { eq, and, desc, inArray } from "drizzle-orm";
import { sendEmail } from "../_core/email";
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
      signers: z.array(z.object({
        name: z.string().min(1),
        email: z.string().email(),
        role: z.string().default("signer"),
        signingOrder: z.number().int().min(1).default(1),
      })).min(1),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId ?? ctx.user.id;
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
        signingToken,
        documentUrls: input.documentUrls,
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
      const tenantId = ctx.user.tenantId ?? ctx.user.id;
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
      const tenantId = ctx.user.tenantId ?? ctx.user.id;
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
      const tenantId = ctx.user.tenantId ?? ctx.user.id;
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
        .set({ status: "sent" })
        .where(eq(nativeEnvelopes.id, input.id));

      // Update all signers to "sent"
      await db
        .update(nativeSigners)
        .set({ status: "sent" })
        .where(eq(nativeSigners.envelopeId, input.id));

      // Email each signer
      for (const signer of signers) {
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
      const tenantId = ctx.user.tenantId ?? ctx.user.id;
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
});
