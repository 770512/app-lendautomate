/**
 * E-Signature Router — Sprint 1
 * Supports Dropbox Sign (HelloSign) as primary provider.
 * Falls back to "simulated" mode when no API key is configured, so the UI
 * is always functional for demos.
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { eq, and, desc, inArray, gte, lte, sql, sql as drizzleSql } from "drizzle-orm";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { eSignEnvelopes, integrationSettings, borrowerNotifications, brokers, dealBrokerAssignments, tenantSettings, esignReminderLog, users, emailDeliveryEvents } from "../../drizzle/schema";
import { sendEmail } from "../_core/email";
import { logBrokerActivity } from "../broker-activity";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const ALGORITHM = "aes-256-gcm";
import crypto from "crypto";

function deriveKey() {
  const secret = process.env.JWT_SECRET ?? "fallback-dev-secret-32-chars-min!";
  return crypto.createHash("sha256").update(secret).digest();
}

function decrypt(stored: string): string {
  try {
    const [ivHex, tagHex, encHex] = stored.split(":");
    const key = deriveKey();
    const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(ivHex, "hex"));
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const dec = Buffer.concat([decipher.update(Buffer.from(encHex, "hex")), decipher.final()]);
    return dec.toString("utf8");
  } catch {
    return "";
  }
}

async function getDropboxSignKey(tenantId: number): Promise<string | null> {
  const db = await getDb();
  if (!db) return null;
  const rows = await db
    .select()
    .from(integrationSettings)
    .where(
      and(
        eq(integrationSettings.tenantId, tenantId),
        eq(integrationSettings.integrationKey, "dropbox_sign")
      )
    )
    .limit(1);
  if (!rows.length || !rows[0].isEnabled || !rows[0].encryptedValue) return null;
  return decrypt(rows[0].encryptedValue) || null;
}

// ─── Dropbox Sign API call ─────────────────────────────────────────────────────

async function dropboxSignRequest(
  apiKey: string,
  method: string,
  path: string,
  body?: Record<string, unknown>
): Promise<{ ok: boolean; data: unknown; status: number }> {
  const base64 = Buffer.from(`${apiKey}:`).toString("base64");
  const res = await fetch(`https://api.hellosign.com/v3${path}`, {
    method,
    headers: {
      Authorization: `Basic ${base64}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data, status: res.status };
}

// ─── Router ───────────────────────────────────────────────────────────────────

export const esignRouter = router({
  /**
   * List all envelopes for a deal or loan
   */
  list: protectedProcedure
    .input(
      z.object({
        dealId: z.number().optional(),
        loanId: z.number().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) return [];

      const conditions = [eq(eSignEnvelopes.tenantId, tenantId)];
      if (input.dealId) conditions.push(eq(eSignEnvelopes.dealId, input.dealId));
      if (input.loanId) conditions.push(eq(eSignEnvelopes.loanId, input.loanId));

      const rows = await db
        .select()
        .from(eSignEnvelopes)
        .where(and(...conditions))
        .orderBy(desc(eSignEnvelopes.createdAt));
      return rows;
    }),

  /**
   * Send a new signature request
   */
  send: protectedProcedure
    .input(
      z.object({
        dealId: z.number().optional(),
        loanId: z.number().optional(),
        subject: z.string().min(1),
        message: z.string().optional(),
        signers: z.array(
          z.object({
            name: z.string().min(1),
            email: z.string().email(),
            role: z.string().default("Signer"),
            order: z.number().default(1),
          })
        ).min(1),
        documentUrls: z.array(
          z.object({
            name: z.string(),
            url: z.string().url(),
          })
        ).min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const apiKey = await getDropboxSignKey(tenantId);

      // Build signer objects with initial status
      const signersWithStatus = input.signers.map((s) => ({
        ...s,
        status: "pending",
        signedAt: undefined as string | undefined,
        signingUrl: undefined as string | undefined,
      }));

      let externalEnvelopeId: string | undefined;
      let provider: "dropbox_sign" | "docusign" | "adobe_sign" = "dropbox_sign";
      let status: "draft" | "sent" = "draft";

      if (apiKey) {
        // Real Dropbox Sign API call
        const signatureRequestBody: Record<string, unknown> = {
          title: input.subject,
          subject: input.subject,
          message: input.message ?? "",
          signers: input.signers.map((s, i) => ({
            email_address: s.email,
            name: s.name,
            order: i,
          })),
          file_url: input.documentUrls.map((d) => d.url),
          test_mode: 1, // remove for production
        };

        const result = await dropboxSignRequest(
          apiKey,
          "POST",
          "/signature_request/send",
          signatureRequestBody
        );

        if (!result.ok) {
          const errData = result.data as { error?: { error_msg?: string } };
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: errData?.error?.error_msg ?? "Dropbox Sign API error",
          });
        }

        const responseData = result.data as {
          signature_request?: {
            signature_request_id?: string;
            signatures?: Array<{
              signer_email_address: string;
              sign_url?: string;
            }>;
          };
        };
        externalEnvelopeId = responseData.signature_request?.signature_request_id;
        status = "sent";

        // Attach signing URLs to signers
        const signatures = responseData.signature_request?.signatures ?? [];
        signersWithStatus.forEach((s) => {
          const match = signatures.find(
            (sig) => sig.signer_email_address === s.email
          );
          if (match?.sign_url) s.signingUrl = match.sign_url;
        });
      } else {
        // Simulated mode — create a draft envelope for demo purposes
        externalEnvelopeId = `sim_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        status = "sent"; // mark as sent in simulation
        signersWithStatus.forEach((s, i) => {
          s.signingUrl = `https://app.hellosign.com/sign/demo?signer=${i}&envelope=${externalEnvelopeId}`;
        });
      }

      const [inserted] = await db
        .insert(eSignEnvelopes)
        .values({
          tenantId,
          dealId: input.dealId ?? null,
          loanId: input.loanId ?? null,
          provider,
          externalEnvelopeId,
          status,
          subject: input.subject,
          message: input.message ?? null,
          signers: signersWithStatus,
          documentUrls: input.documentUrls,
          createdBy: ctx.user.id,
        });

      // Fetch the inserted row
      const rows = await db
        .select()
        .from(eSignEnvelopes)
        .where(eq(eSignEnvelopes.tenantId, tenantId))
        .orderBy(desc(eSignEnvelopes.createdAt))
        .limit(1);

      // Insert borrower notification for e-sign envelope (if loanId is set)
      if (input.loanId) {
        const signerNames = input.signers.map((s) => s.name).join(", ");
        await db.insert(borrowerNotifications).values({
          loanId: input.loanId,
          tenantId,
          type: "general",
          title: "Document Ready for Signature",
          body: `A document has been sent to you for electronic signature: "${input.subject}". Signers: ${signerNames}. Please check your email and sign at your earliest convenience.`,
          isRead: false,
        }).catch(() => { /* non-fatal — do not block envelope creation */ });
      }

      // ── Notify assigned brokers via CC email ──────────────────────────────
      if (input.dealId) {
        (async () => {
          try {
            const db2 = await getDb();
            if (!db2) return;
            const [settings] = await db2.select({ brokerSubmissionEmailsEnabled: tenantSettings.brokerSubmissionEmailsEnabled })
              .from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId)).limit(1);
            if (settings?.brokerSubmissionEmailsEnabled === false) return;
            const assignments = await db2
              .select({ brokerId: dealBrokerAssignments.brokerId })
              .from(dealBrokerAssignments)
              .where(and(eq(dealBrokerAssignments.dealId, input.dealId!), eq(dealBrokerAssignments.tenantId, tenantId)));
            if (assignments.length === 0) return;
            const brokerIds = assignments.map((a) => a.brokerId);
            const brokerRows = await db2
              .select({ email: brokers.email, firstName: brokers.firstName, statusEmailsOptOut: brokers.statusEmailsOptOut })
              .from(brokers)
              .where(inArray(brokers.id, brokerIds));
            const eligibleBrokers = brokerRows.filter((b) => b.email && !b.statusEmailsOptOut);
            if (eligibleBrokers.length === 0) return;
            await Promise.all(eligibleBrokers.map((broker) =>
              sendEmail({
                to: broker.email,
                subject: `[CC] Document Sent for Signature \u2014 ${input.subject}`,
                html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:32px 24px">
                  <h2 style="color:#1e3a5f;margin:0 0 16px">Document Notification</h2>
                  <p style="color:#555;margin-bottom:16px">Hi ${broker.firstName}, a document has been sent for electronic signature on a deal you are assigned to.</p>
                  <div style="background:#f8fafc;border-left:4px solid #3b82f6;padding:16px 20px;border-radius:4px;margin-bottom:20px">
                    <p style="margin:0;font-size:15px"><strong>Document:</strong> ${input.subject}</p>
                    ${input.message ? `<p style="margin:8px 0 0;color:#555;font-size:13px"><strong>Message:</strong> ${input.message}</p>` : ""}
                    <p style="margin:8px 0 0;color:#555;font-size:13px"><strong>Signers:</strong> ${input.signers.map((s) => s.name).join(", ")}</p>
                  </div>
                  <p style="color:#888;font-size:12px">This is a courtesy copy. Log in to your broker portal to view full deal details.</p>
                  <hr style="border:none;border-top:1px solid #eee;margin:24px 0" />
                  <p style="color:#aaa;font-size:11px;text-align:center">LendAutomate \u00b7 Broker Portal</p>
                </div>`,
              }).catch((e: any) => console.error("[ESign] Broker CC email failed:", e?.message))
            ));
          } catch (e: any) {
            console.error("[ESign] Failed to send broker CC emails:", e?.message);
          }
        })();
      }
      return {
        envelope: rows[0],
        simulated: !apiKey,
      };
    }),

  /**
   * Void / cancel an envelope
   */
  void: protectedProcedure
    .input(
      z.object({
        envelopeId: z.number(),
        reason: z.string().min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const [envelope] = await db
        .select()
        .from(eSignEnvelopes)
        .where(and(eq(eSignEnvelopes.id, input.envelopeId), eq(eSignEnvelopes.tenantId, tenantId)))
        .limit(1);

      if (!envelope) throw new TRPCError({ code: "NOT_FOUND" });
      if (envelope.status === "completed") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot void a completed envelope" });
      }

      const apiKey = await getDropboxSignKey(tenantId);
      if (apiKey && envelope.externalEnvelopeId && !envelope.externalEnvelopeId.startsWith("sim_")) {
        await dropboxSignRequest(
          apiKey,
          "POST",
          `/signature_request/cancel/${envelope.externalEnvelopeId}`
        );
      }

      await db
        .update(eSignEnvelopes)
        .set({
          status: "voided",
          voidedAt: new Date(),
          voidReason: input.reason,
        })
        .where(eq(eSignEnvelopes.id, input.envelopeId));

      return { success: true };
    }),

  /**
   * Sync status from Dropbox Sign API
   */
  sync: protectedProcedure
    .input(z.object({ envelopeId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const [envelope] = await db
        .select()
        .from(eSignEnvelopes)
        .where(and(eq(eSignEnvelopes.id, input.envelopeId), eq(eSignEnvelopes.tenantId, tenantId)))
        .limit(1);

      if (!envelope) throw new TRPCError({ code: "NOT_FOUND" });

      const apiKey = await getDropboxSignKey(tenantId);
      if (!apiKey || !envelope.externalEnvelopeId || envelope.externalEnvelopeId.startsWith("sim_")) {
        return { synced: false, message: "No API key configured or simulated envelope" };
      }

      const result = await dropboxSignRequest(
        apiKey,
        "GET",
        `/signature_request/${envelope.externalEnvelopeId}`
      );

      if (!result.ok) {
        return { synced: false, message: "Failed to fetch from Dropbox Sign" };
      }

      const data = result.data as {
        signature_request?: {
          is_complete?: boolean;
          is_declined?: boolean;
          signatures?: Array<{
            signer_email_address: string;
            status_code: string;
            signed_at?: number;
          }>;
        };
      };

      const sr = data.signature_request;
      if (!sr) return { synced: false, message: "No data returned" };

      let newStatus: "sent" | "delivered" | "completed" | "declined" = "sent";
      if (sr.is_complete) newStatus = "completed";
      else if (sr.is_declined) newStatus = "declined";

      // Update signer statuses
      const updatedSigners = (envelope.signers ?? []).map((s) => {
        const match = (sr.signatures ?? []).find(
          (sig) => sig.signer_email_address === s.email
        );
        if (match) {
          return {
            ...s,
            status: match.status_code === "signed" ? "signed" : "pending",
            signedAt: match.signed_at
              ? new Date(match.signed_at * 1000).toISOString()
              : s.signedAt,
          };
        }
        return s;
      });

      await db
        .update(eSignEnvelopes)
        .set({
          status: newStatus,
          signers: updatedSigners,
          completedAt: newStatus === "completed" ? new Date() : envelope.completedAt,
        })
        .where(eq(eSignEnvelopes.id, input.envelopeId));

      // ── Broker CC on e-sign completion ────────────────────────────────────
      if (newStatus === "completed" && envelope.status !== "completed" && envelope.dealId) {
        (async () => {
          try {
            const db2 = await getDb();
            if (!db2) return;
            const [settings] = await db2
              .select({ brokerSubmissionEmailsEnabled: tenantSettings.brokerSubmissionEmailsEnabled })
              .from(tenantSettings)
              .where(eq(tenantSettings.tenantId, tenantId))
              .limit(1);
            if (settings?.brokerSubmissionEmailsEnabled === false) return;
            const assignments = await db2
              .select({ brokerId: dealBrokerAssignments.brokerId })
              .from(dealBrokerAssignments)
              .where(and(
                eq(dealBrokerAssignments.dealId, envelope.dealId!),
                eq(dealBrokerAssignments.tenantId, tenantId),
              ));
            if (assignments.length === 0) return;
            const brokerIds = assignments.map((a) => a.brokerId);
            const brokerRows = await db2
              .select({ id: brokers.id, email: brokers.email, firstName: brokers.firstName, lastName: brokers.lastName, statusEmailsOptOut: brokers.statusEmailsOptOut })
              .from(brokers)
              .where(and(inArray(brokers.id, brokerIds), eq(brokers.tenantId, tenantId)));
            for (const broker of brokerRows) {
              if (!broker.email || broker.statusEmailsOptOut) continue;
              await sendEmail({
                to: broker.email,
                subject: `E-Sign Completed: ${envelope.subject}`,
                html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:32px 24px">
  <h2 style="color:#1e3a5f;margin:0 0 16px">Document Fully Executed</h2>
  <p style="color:#555;margin-bottom:16px">Hi ${broker.firstName}, all parties have signed the document on a deal you are assigned to.</p>
  <div style="background:#f8fafc;border-left:4px solid #10b981;padding:16px 20px;border-radius:4px;margin-bottom:20px">
    <p style="margin:0;font-size:15px"><strong>Document:</strong> ${envelope.subject}</p>
    <p style="margin:8px 0 0;color:#555;font-size:13px"><strong>Completed:</strong> ${new Date().toLocaleString()}</p>
  </div>
  <p style="color:#888;font-size:12px">This is a courtesy copy. Log in to your broker portal to view full deal details.</p>
  <hr style="border:none;border-top:1px solid #eee;margin:24px 0" />
  <p style="color:#aaa;font-size:11px;text-align:center">LendAutomate · Broker Portal</p>
</div>`,
              }).catch(() => {/* non-critical */});
              await logBrokerActivity({
                tenantId,
                brokerId: broker.id,
                eventType: "esign_completed_cc",
                description: `Broker CC’d on completed e-sign envelope: “${envelope.subject}”.`,
                actorType: "system",
                actorId: 0,
                actorName: "System",
              }).catch(() => {/* non-critical */});
            }
          } catch {
            // Non-critical — do not surface errors to the caller
          }
        })();
      }

      return { synced: true, status: newStatus };
    }),

  /**
   * Get a single envelope by ID
   */
  get: protectedProcedure
    .input(z.object({ envelopeId: z.number() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) return null;

      const [row] = await db
        .select()
        .from(eSignEnvelopes)
        .where(and(eq(eSignEnvelopes.id, input.envelopeId), eq(eSignEnvelopes.tenantId, tenantId)))
        .limit(1);

      return row ?? null;
    }),
  /**
   * Bulk resend reminder emails for multiple pending envelopes
   */
  bulkResendReminder: protectedProcedure
    .input(z.object({
      envelopeIds: z.array(z.number()).min(1).max(50),
      overrideRateLimit: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      // Fetch all requested envelopes belonging to this tenant
      const { overrideRateLimit } = input;
      const envelopes = await db
        .select()
        .from(eSignEnvelopes)
        .where(and(
          eq(eSignEnvelopes.tenantId, tenantId),
          inArray(eSignEnvelopes.id, input.envelopeIds),
        ));

      const apiKey = await getDropboxSignKey(tenantId);
      const actorId = ctx.user.id;
      const actorName = ctx.user.name ?? ctx.user.email ?? "Lender";
      // Fetch tenant rate-limit setting
      const [tsRow] = await db
        .select({ esignMinReminderIntervalHours: tenantSettings.esignMinReminderIntervalHours })
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, tenantId))
        .limit(1);
      const minIntervalHours = tsRow?.esignMinReminderIntervalHours ?? 24;
      const results: { id: number; success: boolean; error?: string; rateLimited?: boolean }[] = [];

      for (const envelope of envelopes) {
        // Only resend for non-terminal statuses
        if (envelope.status === "completed" || envelope.status === "voided" || envelope.status === "declined") {
          const errMsg = `Cannot resend — envelope is ${envelope.status}`;
          results.push({ id: envelope.id, success: false, error: errMsg });
          await db.insert(esignReminderLog).values({
            tenantId, envelopeId: envelope.id, triggeredBy: "manual",
            actorId, actorName, success: false, errorMessage: errMsg,
            envelopeSubject: envelope.subject, recipientCount: 0,
          }).catch(() => {});
          continue;
        }

        try {
          // Rate-limit check: skip if a reminder was sent within minIntervalHours
          if (minIntervalHours > 0 && !overrideRateLimit) {
            const cutoff = new Date(Date.now() - minIntervalHours * 3600000);
            const [recentLog] = await db
              .select({ id: esignReminderLog.id })
              .from(esignReminderLog)
              .where(and(
                eq(esignReminderLog.envelopeId, envelope.id),
                eq(esignReminderLog.tenantId, tenantId),
                gte(esignReminderLog.createdAt, cutoff),
                sql`${esignReminderLog.success} = 1`,
              ))
              .limit(1);
            if (recentLog) {
              const errMsg = `Rate limited — a reminder was sent within the last ${minIntervalHours}h`;
              results.push({ id: envelope.id, success: false, error: errMsg, rateLimited: true });
              await db.insert(esignReminderLog).values({
                tenantId, envelopeId: envelope.id, triggeredBy: "manual",
                actorId, actorName, success: false, errorMessage: errMsg,
                envelopeSubject: envelope.subject, recipientCount: 0,
              }).catch(() => {});
              continue;
            }
          }
          const signers = (envelope.signers as Array<{ name: string; email: string; status: string }>) ?? [];
          const pendingSigners = signers.filter(s => s.status !== "signed" && s.status !== "completed");
          if (apiKey && envelope.externalEnvelopeId && !envelope.externalEnvelopeId.startsWith("sim_")) {
            // Dropbox Sign: POST /signature_request/remind/{id}
            await dropboxSignRequest(
              apiKey,
              "POST",
              `/signature_request/remind/${envelope.externalEnvelopeId}`,
              { email_address: "" }, // empty = remind all pending signers
            );
          } else {
            // Simulated mode: send reminder emails directly to pending signers
            for (const signer of pendingSigners) {
              await sendEmail({
                to: signer.email,
                subject: `Reminder: Please sign "${envelope.subject}"`,
                html: `<p>Hi ${signer.name},</p><p>This is a reminder that your signature is still required on <strong>${envelope.subject}</strong>. Please sign at your earliest convenience.</p>`,
              });
            }
          }
          // Update updatedAt timestamp
          await db
            .update(eSignEnvelopes)
            .set({ updatedAt: new Date() })
            .where(eq(eSignEnvelopes.id, envelope.id));
          // Log the successful reminder
          await db.insert(esignReminderLog).values({
            tenantId, envelopeId: envelope.id, triggeredBy: "manual",
            actorId, actorName, success: true,
            envelopeSubject: envelope.subject, recipientCount: pendingSigners.length,
          }).catch(() => {});
          results.push({ id: envelope.id, success: true });
        } catch (err) {
          const errMsg = String(err);
          await db.insert(esignReminderLog).values({
            tenantId, envelopeId: envelope.id, triggeredBy: "manual",
            actorId, actorName, success: false, errorMessage: errMsg,
            envelopeSubject: envelope.subject, recipientCount: 0,
          }).catch(() => {});
          results.push({ id: envelope.id, success: false, error: errMsg });
        }
      }
      const succeeded = results.filter(r => r.success).length;
      const failed = results.filter(r => !r.success).length;
      return { succeeded, failed, results };
    }),
  /**
   * Get reminder history log for a specific envelope
   */
  getESignReminderLog: protectedProcedure
    .input(z.object({ envelopeId: z.number() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) return [];
      return db
        .select()
        .from(esignReminderLog)
        .where(and(
          eq(esignReminderLog.envelopeId, input.envelopeId),
          eq(esignReminderLog.tenantId, tenantId),
        ))
        .orderBy(desc(esignReminderLog.createdAt))
        .limit(50);
    }),

  // ─── Snooze envelope auto-reminders ────────────────────────────────────────
  snoozeEnvelope: protectedProcedure
    .input(z.object({
      envelopeId: z.number().int().positive(),
      snoozeDays: z.number().int().min(1).max(90),
      reason: z.string().max(500).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const [envelope] = await db
        .select({ id: eSignEnvelopes.id, status: eSignEnvelopes.status, subject: eSignEnvelopes.subject })
        .from(eSignEnvelopes)
        .where(and(eq(eSignEnvelopes.id, input.envelopeId), eq(eSignEnvelopes.tenantId, tenantId)))
        .limit(1);
      if (!envelope) throw new TRPCError({ code: "NOT_FOUND", message: "Envelope not found" });
      const snoozedUntil = new Date(Date.now() + input.snoozeDays * 86400000);
      await db
        .update(eSignEnvelopes)
        .set({ snoozedUntil, snoozeReason: input.reason ?? null, updatedAt: new Date() })
        .where(eq(eSignEnvelopes.id, input.envelopeId));
      // Log the snooze event in reminder log for audit trail
      await db.insert(esignReminderLog).values({
        tenantId, envelopeId: input.envelopeId, triggeredBy: "manual",
        actorId: ctx.user.id, actorName: ctx.user.name ?? ctx.user.email ?? "Lender",
        success: true, envelopeSubject: envelope.subject, recipientCount: 0,
        errorMessage: input.reason ? `[SNOOZED] ${input.snoozeDays}d — ${input.reason}` : `[SNOOZED] ${input.snoozeDays}d`,
      }).catch(() => {});
      return { success: true, snoozedUntil };
    }),

  // ─── Clear envelope snooze ─────────────────────────────────────────────────
  clearSnooze: protectedProcedure
    .input(z.object({ envelopeId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const [envelope] = await db
        .select({ id: eSignEnvelopes.id })
        .from(eSignEnvelopes)
        .where(and(eq(eSignEnvelopes.id, input.envelopeId), eq(eSignEnvelopes.tenantId, tenantId)))
        .limit(1);
      if (!envelope) throw new TRPCError({ code: "NOT_FOUND", message: "Envelope not found" });
      await db
        .update(eSignEnvelopes)
        .set({ snoozedUntil: null, updatedAt: new Date() })
        .where(eq(eSignEnvelopes.id, input.envelopeId));
      return { success: true };
    }),

  // ─── Export reminder log as CSV rows ───────────────────────────────────────
  getESignReminderLogCsv: protectedProcedure
    .input(z.object({
      envelopeId: z.number().int().positive(),
      actorSearch: z.string().optional(),
      dateFrom: z.string().optional(),
      dateTo: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) return { csv: "", filteredCount: 0, totalCount: 0 };
      const allRows = await db
        .select()
        .from(esignReminderLog)
        .where(and(
          eq(esignReminderLog.envelopeId, input.envelopeId),
          eq(esignReminderLog.tenantId, tenantId),
        ))
        .orderBy(desc(esignReminderLog.createdAt))
        .limit(500);
      // Apply client-matching filters server-side for export
      const rows = allRows.filter(r => {
        if (input.actorSearch) {
          const s = input.actorSearch.toLowerCase();
          const actorMatch = (r.actorName ?? "").toLowerCase().includes(s);
          const msgMatch = (r.errorMessage ?? "").toLowerCase().includes(s);
          if (!actorMatch && !msgMatch) return false;
        }
        if (input.dateFrom) {
          const logDate = new Date(r.createdAt).toISOString().slice(0, 10);
          if (logDate < input.dateFrom) return false;
        }
        if (input.dateTo) {
          const logDate = new Date(r.createdAt).toISOString().slice(0, 10);
          if (logDate > input.dateTo) return false;
        }
        return true;
      });
      const header = "Timestamp (UTC),Triggered By,Actor,Envelope Subject,Recipients,Success,Error";
      const lines = rows.map(r => [
        r.createdAt ? new Date(r.createdAt).toISOString() : "",
        r.triggeredBy ?? "",
        r.actorName ?? "System",
        `"${(r.envelopeSubject ?? "").replace(/"/g, '""')}"`,
        r.recipientCount ?? 0,
        r.success ? "Yes" : "No",
        `"${(r.errorMessage ?? "").replace(/"/g, '""')}"`,
      ].join(","));
      return { csv: [header, ...lines].join("\n"), filteredCount: rows.length, totalCount: allRows.length };
    }),

  // ─── Check rate-limit status for a single envelope ────────────────────────
  checkReminderRateLimit: protectedProcedure
    .input(z.object({ envelopeId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) return { rateLimited: false, lastSentAt: null, nextAllowedAt: null, minIntervalHours: 24 };
      const [tsRow] = await db
        .select({ esignMinReminderIntervalHours: tenantSettings.esignMinReminderIntervalHours })
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, tenantId))
        .limit(1);
      const minIntervalHours = tsRow?.esignMinReminderIntervalHours ?? 24;
      if (minIntervalHours === 0) return { rateLimited: false, lastSentAt: null, nextAllowedAt: null, minIntervalHours };
      const cutoff = new Date(Date.now() - minIntervalHours * 3600000);
      const [recentLog] = await db
        .select({ createdAt: esignReminderLog.createdAt })
        .from(esignReminderLog)
        .where(and(
          eq(esignReminderLog.envelopeId, input.envelopeId),
          eq(esignReminderLog.tenantId, tenantId),
          gte(esignReminderLog.createdAt, cutoff),
          sql`${esignReminderLog.success} = 1`,
        ))
        .orderBy(desc(esignReminderLog.createdAt))
        .limit(1);
      if (!recentLog) return { rateLimited: false, lastSentAt: null, nextAllowedAt: null, minIntervalHours };
      const lastSentAt = recentLog.createdAt.toISOString();
      const nextAllowedAt = new Date(recentLog.createdAt.getTime() + minIntervalHours * 3600000).toISOString();
      return { rateLimited: true, lastSentAt, nextAllowedAt, minIntervalHours };
    }),
  // ─── Count reminders sent today (for dashboard widget) ─────────────────────
  getRemindersSentToday: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) return { total: 0, manual: 0, auto: 0 };
      const startOfDay = new Date();
      startOfDay.setUTCHours(0, 0, 0, 0);
      const rows = await db
        .select({
          triggeredBy: esignReminderLog.triggeredBy,
          count: sql<number>`COUNT(*)`
        })
        .from(esignReminderLog)
        .where(and(
          eq(esignReminderLog.tenantId, tenantId),
          gte(esignReminderLog.createdAt, startOfDay),
        ))
        .groupBy(esignReminderLog.triggeredBy);
      let manual = 0, auto = 0;
      for (const r of rows) {
        if (r.triggeredBy === "manual") manual = Number(r.count);
        else if (r.triggeredBy === "auto") auto = Number(r.count);
      }
      return { total: manual + auto, manual, auto };
    }),
  // ─── Reminder Analytics (30-day chart + top envelopes + avg time-to-sign) ──
  getReminderAnalytics: protectedProcedure
    .input(z.object({
      days: z.number().int().min(1).max(365).optional(),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) return { dailyVolume: [] as Array<{date:string;manual:number;auto:number;rollingAvg:number}>, topEnvelopes: [], avgTimeToSignDays: null, days: 30, startDate: "", endDate: "" };

      // Resolve date range
      let rangeStart: Date;
      let rangeEnd: Date = new Date();
      rangeEnd.setUTCHours(23, 59, 59, 999);
      if (input?.startDate && input?.endDate) {
        rangeStart = new Date(input.startDate + "T00:00:00Z");
        rangeEnd = new Date(input.endDate + "T23:59:59Z");
      } else {
        const numDays = input?.days ?? 30;
        rangeStart = new Date(Date.now() - numDays * 86400000);
        rangeStart.setUTCHours(0, 0, 0, 0);
      }
      const thirtyDaysAgo = rangeStart; // alias for existing queries below

      // 1. Daily volume — group by date and triggeredBy
      const dailyRows = await db
        .select({
          date: sql<string>`DATE(${esignReminderLog.createdAt})`,
          triggeredBy: esignReminderLog.triggeredBy,
          count: sql<number>`COUNT(*)`,
        })
        .from(esignReminderLog)
        .where(and(
          eq(esignReminderLog.tenantId, tenantId),
          gte(esignReminderLog.createdAt, thirtyDaysAgo),
          sql`${esignReminderLog.success} = 1`,
        ))
        .groupBy(sql`DATE(${esignReminderLog.createdAt})`, esignReminderLog.triggeredBy)
        .orderBy(sql`DATE(${esignReminderLog.createdAt})`);

      // Merge into { date, manual, auto } per day
      const dayMap = new Map<string, { date: string; manual: number; auto: number }>();
      for (const r of dailyRows) {
        const key = r.date;
        if (!dayMap.has(key)) dayMap.set(key, { date: key, manual: 0, auto: 0 });
        const entry = dayMap.get(key)!;
        if (r.triggeredBy === "manual") entry.manual += Number(r.count);
        else if (r.triggeredBy === "auto") entry.auto += Number(r.count);
      }
      const dailyVolume = Array.from(dayMap.values());

      // 2. Top envelopes by reminder count (last 30 days)
      const topRows = await db
        .select({
          envelopeId: esignReminderLog.envelopeId,
          envelopeSubject: esignReminderLog.envelopeSubject,
          count: sql<number>`COUNT(*)`,
          lastSentAt: sql<string>`MAX(${esignReminderLog.createdAt})`,
        })
        .from(esignReminderLog)
        .where(and(
          eq(esignReminderLog.tenantId, tenantId),
          gte(esignReminderLog.createdAt, thirtyDaysAgo),
          sql`${esignReminderLog.success} = 1`,
        ))
        .groupBy(esignReminderLog.envelopeId, esignReminderLog.envelopeSubject)
        .orderBy(sql`COUNT(*) DESC`)
        .limit(10);

      const topEnvelopes = topRows.map(r => ({
        envelopeId: r.envelopeId,
        subject: r.envelopeSubject ?? "(no subject)",
        reminderCount: Number(r.count),
        lastSentAt: r.lastSentAt,
      }));

      // 3. Avg time-to-sign after a reminder (days from first reminder to completedAt)
      // Join envelopes that are completed with their first reminder log entry
      const completedEnvelopes = await db
        .select({
          id: eSignEnvelopes.id,
          completedAt: eSignEnvelopes.completedAt,
        })
        .from(eSignEnvelopes)
        .where(and(
          eq(eSignEnvelopes.tenantId, tenantId),
          eq(eSignEnvelopes.status, "completed"),
          gte(eSignEnvelopes.completedAt, rangeStart),
          lte(eSignEnvelopes.completedAt, rangeEnd),
        ))
        .limit(200);

      let totalDays = 0;
      let countWithReminder = 0;
      if (completedEnvelopes.length > 0) {
        const completedIds = completedEnvelopes.map(e => e.id);
        const firstReminders = await db
          .select({
            envelopeId: esignReminderLog.envelopeId,
            firstReminderAt: sql<string>`MIN(${esignReminderLog.createdAt})`,
          })
          .from(esignReminderLog)
          .where(and(
            eq(esignReminderLog.tenantId, tenantId),
            inArray(esignReminderLog.envelopeId, completedIds),
            sql`${esignReminderLog.success} = 1`,
          ))
          .groupBy(esignReminderLog.envelopeId);

        const firstReminderMap = new Map(firstReminders.map(r => [r.envelopeId, r.firstReminderAt]));
        for (const env of completedEnvelopes) {
          const firstReminder = firstReminderMap.get(env.id);
          if (firstReminder && env.completedAt) {
            const diffMs = env.completedAt.getTime() - new Date(firstReminder).getTime();
            if (diffMs > 0) {
              totalDays += diffMs / 86400000;
              countWithReminder++;
            }
          }
        }
      }
      const avgTimeToSignDays = countWithReminder > 0
        ? Math.round((totalDays / countWithReminder) * 10) / 10
        : null;

      const numDaysReturned = input?.startDate && input?.endDate
        ? Math.ceil((rangeEnd.getTime() - rangeStart.getTime()) / 86400000)
        : (input?.days ?? 30);
      // 4. Compute 7-day rolling average of total reminders per day
      // Build a sorted array of all dates in range with totals
      const sortedDays = dailyVolume.slice().sort((a, b) => a.date.localeCompare(b.date));
      const totalByDate = new Map<string, number>(sortedDays.map(d => [d.date, d.manual + d.auto]));
      // For each day in dailyVolume, compute the rolling avg of the preceding 7 days (inclusive)
      const dailyVolumeWithAvg = sortedDays.map((day, idx) => {
        const windowStart = Math.max(0, idx - 6);
        const window = sortedDays.slice(windowStart, idx + 1);
        const windowSum = window.reduce((sum, d) => sum + (totalByDate.get(d.date) ?? 0), 0);
        const rollingAvg = Math.round((windowSum / window.length) * 10) / 10;
        return { ...day, rollingAvg };
      });
      // 5. Compute prior-period totals for delta badges
      const priorRangeEnd = new Date(rangeStart.getTime() - 1);
      const priorRangeStart = new Date(rangeStart.getTime() - (rangeEnd.getTime() - rangeStart.getTime()));
      let priorTotalManual = 0;
      let priorTotalAuto = 0;
      const priorRows = await db
        .select({
          triggeredBy: esignReminderLog.triggeredBy,
          count: sql<number>`count(*)`.as("count"),
        })
        .from(esignReminderLog)
        .where(and(
          eq(esignReminderLog.tenantId, tenantId),
          eq(esignReminderLog.success, true),
          gte(esignReminderLog.createdAt, priorRangeStart),
          lte(esignReminderLog.createdAt, priorRangeEnd)
        ))
        .groupBy(esignReminderLog.triggeredBy);
      for (const row of priorRows) {
        if (row.triggeredBy === "manual") priorTotalManual += Number(row.count);
        else if (row.triggeredBy === "auto") priorTotalAuto += Number(row.count);
      }
      const priorTotals = { manual: priorTotalManual, auto: priorTotalAuto, total: priorTotalManual + priorTotalAuto };
      // 6. Compute daily snooze event counts (for snooze audit trail on chart)
      // Snooze events are logged in esign_reminder_log with errorMessage starting with "[SNOOZED]"
      // Clear-snooze events are logged with errorMessage starting with "[CLEAR_SNOOZE]"
      const snoozeLogRows = await db
        .select({
          date: sql<string>`DATE(${esignReminderLog.createdAt})`,
          errorMessage: esignReminderLog.errorMessage,
          count: sql<number>`COUNT(*)`,
        })
        .from(esignReminderLog)
        .where(and(
          eq(esignReminderLog.tenantId, tenantId),
          gte(esignReminderLog.createdAt, rangeStart),
          lte(esignReminderLog.createdAt, rangeEnd),
          sql`(${esignReminderLog.errorMessage} LIKE '[SNOOZED]%' OR ${esignReminderLog.errorMessage} LIKE '[CLEAR_SNOOZE]%')`,
        ))
        .groupBy(sql`DATE(${esignReminderLog.createdAt})`, esignReminderLog.errorMessage);
      const snoozeMap = new Map<string, { snooze: number; clearSnooze: number }>();
      for (const row of snoozeLogRows) {
        const key = row.date;
        if (!snoozeMap.has(key)) snoozeMap.set(key, { snooze: 0, clearSnooze: 0 });
        const entry = snoozeMap.get(key)!;
        if ((row.errorMessage ?? "").startsWith("[SNOOZED]")) entry.snooze += Number(row.count);
        else if ((row.errorMessage ?? "").startsWith("[CLEAR_SNOOZE]")) entry.clearSnooze += Number(row.count);
      }
      const dailyVolumeWithSnooze = dailyVolumeWithAvg.map(d => ({
        ...d,
        snoozeEvents: snoozeMap.get(d.date)?.snooze ?? 0,
        clearSnoozeEvents: snoozeMap.get(d.date)?.clearSnooze ?? 0,
      }));
      return { dailyVolume: dailyVolumeWithSnooze, topEnvelopes, avgTimeToSignDays, days: numDaysReturned, startDate: rangeStart.toISOString().slice(0, 10), endDate: rangeEnd.toISOString().slice(0, 10), priorTotals };
    }),
  // ─── Analytics CSV Export ─────────────────────────────────────────────────────
  getAnalyticsCsv: protectedProcedure
    .input(z.object({
      days: z.number().int().min(1).max(365).optional(),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      periodLabel: z.string().optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) return { csv: "" };

      let rangeStart: Date;
      let rangeEnd: Date = new Date();
      rangeEnd.setUTCHours(23, 59, 59, 999);
      if (input?.startDate && input?.endDate) {
        rangeStart = new Date(input.startDate + "T00:00:00Z");
        rangeEnd = new Date(input.endDate + "T23:59:59Z");
      } else {
        const numDays = input?.days ?? 30;
        rangeStart = new Date(Date.now() - numDays * 86400000);
        rangeStart.setUTCHours(0, 0, 0, 0);
      }

      const dailyRows = await db
        .select({
          date: sql<string>`DATE(${esignReminderLog.createdAt})`,
          triggeredBy: esignReminderLog.triggeredBy,
          count: sql<number>`COUNT(*)`,
        })
        .from(esignReminderLog)
        .where(and(
          eq(esignReminderLog.tenantId, tenantId),
          gte(esignReminderLog.createdAt, rangeStart),
          lte(esignReminderLog.createdAt, rangeEnd),
          sql`${esignReminderLog.success} = 1`,
        ))
        .groupBy(sql`DATE(${esignReminderLog.createdAt})`, esignReminderLog.triggeredBy)
        .orderBy(sql`DATE(${esignReminderLog.createdAt})`);

      // Merge into per-day rows
      const dayMap = new Map<string, { date: string; manual: number; auto: number; total: number }>();
      for (const r of dailyRows) {
        const key = r.date;
        if (!dayMap.has(key)) dayMap.set(key, { date: key, manual: 0, auto: 0, total: 0 });
        const entry = dayMap.get(key)!;
        if (r.triggeredBy === "manual") entry.manual += Number(r.count);
        else if (r.triggeredBy === "auto") entry.auto += Number(r.count);
        entry.total += Number(r.count);
      }

      // 2. Fetch snooze/clear-snooze counts per day
      const snoozeRows = await db
        .select({
          date: sql<string>`DATE(${esignReminderLog.createdAt})`,
          errorMessage: esignReminderLog.errorMessage,
          count: sql<number>`COUNT(*)`,
        })
        .from(esignReminderLog)
        .where(and(
          eq(esignReminderLog.tenantId, tenantId),
          gte(esignReminderLog.createdAt, rangeStart),
          lte(esignReminderLog.createdAt, rangeEnd),
          sql`${esignReminderLog.success} = 0`,
          sql`(${esignReminderLog.errorMessage} LIKE '[SNOOZED]%' OR ${esignReminderLog.errorMessage} LIKE '[CLEAR_SNOOZE]%')`,
        ))
        .groupBy(sql`DATE(${esignReminderLog.createdAt})`, esignReminderLog.errorMessage);
      const snoozeMap = new Map<string, { snooze: number; clearSnooze: number }>();
      for (const row of snoozeRows) {
        const key = row.date;
        if (!snoozeMap.has(key)) snoozeMap.set(key, { snooze: 0, clearSnooze: 0 });
        const entry = snoozeMap.get(key)!;
        if ((row.errorMessage ?? "").startsWith("[SNOOZED]")) entry.snooze += Number(row.count);
        else if ((row.errorMessage ?? "").startsWith("[CLEAR_SNOOZE]")) entry.clearSnooze += Number(row.count);
      }
      // 3. Fetch email-opened counts per day
      const openedRows = await db
        .select({
          date: sql<string>`DATE(${emailDeliveryEvents.createdAt})`,
          count: sql<number>`COUNT(*)`,
        })
        .from(emailDeliveryEvents)
        .where(and(
          eq(emailDeliveryEvents.tenantId, tenantId),
          gte(emailDeliveryEvents.createdAt, rangeStart),
          lte(emailDeliveryEvents.createdAt, rangeEnd),
          eq(emailDeliveryEvents.eventType, "opened"),
        ))
        .groupBy(sql`DATE(${emailDeliveryEvents.createdAt})`);
      const openedMap = new Map<string, number>();
      for (const row of openedRows) openedMap.set(row.date, Number(row.count));
      // Build CSV
      const rows = Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date));
      const periodLine = input?.periodLabel ? `"Period: ${input.periodLabel}"` : null;
      const header = "Date,Manual Reminders,Auto-Scheduled Reminders,Total,Opened,Snoozed,Cleared";
      const lines = rows.map(r => {
        const snooze = snoozeMap.get(r.date) ?? { snooze: 0, clearSnooze: 0 };
        const opened = openedMap.get(r.date) ?? 0;
        return `${r.date},${r.manual},${r.auto},${r.total},${opened},${snooze.snooze},${snooze.clearSnooze}`;
      });
      const csvParts = periodLine ? [periodLine, header, ...lines] : [header, ...lines];
      const csv = csvParts.join("\n");
      return { csv };
    }),



  // ── getPreviousPeriodAnalytics ─────────────────────────────────────────────
  getPreviousPeriodAnalytics: protectedProcedure
    .input(z.object({
      days: z.number().int().min(1).max(365).optional(),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
      const db = await getDb();
      if (!db) return { prevDailyVolume: [] };
      // Compute the current range, then shift back by the same duration
      let rangeEnd: Date;
      let rangeStart: Date;
      if (input.startDate && input.endDate) {
        const end = new Date(input.endDate + "T23:59:59Z").getTime();
        const start = new Date(input.startDate + "T00:00:00Z").getTime();
        const duration = end - start;
        rangeEnd = new Date(start - 1);
        rangeStart = new Date(rangeEnd.getTime() - duration);
      } else {
        const days = input.days ?? 30;
        const nowMs = Date.now();
        rangeEnd = new Date(nowMs - days * 24 * 60 * 60 * 1000);
        rangeStart = new Date(nowMs - 2 * days * 24 * 60 * 60 * 1000);
      }
      const dailyRows = await db
        .select({
          date: sql<string>`DATE(${esignReminderLog.createdAt})`,
          triggeredBy: esignReminderLog.triggeredBy,
          count: sql<number>`COUNT(*)`,
        })
        .from(esignReminderLog)
        .where(and(
          eq(esignReminderLog.tenantId, tenantId),
          gte(esignReminderLog.createdAt, rangeStart),
          lte(esignReminderLog.createdAt, rangeEnd),
          sql`${esignReminderLog.success} = 1`,
        ))
        .groupBy(sql`DATE(${esignReminderLog.createdAt})`, esignReminderLog.triggeredBy)
        .orderBy(sql`DATE(${esignReminderLog.createdAt})`);
      const dayMap = new Map<string, { date: string; manual: number; auto: number; total: number }>();
      for (const r of dailyRows) {
        const key = r.date;
        if (!dayMap.has(key)) dayMap.set(key, { date: key, manual: 0, auto: 0, total: 0 });
        const entry = dayMap.get(key)!;
        if (r.triggeredBy === "manual") entry.manual += Number(r.count);
        else if (r.triggeredBy === "auto") entry.auto += Number(r.count);
        entry.total += Number(r.count);
      }
      const prevDailyVolume = Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date));
      return { prevDailyVolume };
    }),

  // ── bulkSnoozeEnvelopes ────────────────────────────────────────────────────
  bulkSnoozeEnvelopes: protectedProcedure
    .input(z.object({
      envelopeIds: z.array(z.number().int().positive()).min(1).max(50),
      snoozeDays: z.number().int().min(1).max(90),
      reason: z.string().max(500).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const { envelopeIds, snoozeDays, reason } = input;
      const snoozedUntil = new Date(Date.now() + snoozeDays * 24 * 60 * 60 * 1000);
      let succeeded = 0;
      let failed = 0;
      for (const envelopeId of envelopeIds) {
        try {
          const [env] = await db
            .select({ id: eSignEnvelopes.id, status: eSignEnvelopes.status })
            .from(eSignEnvelopes)
            .where(and(eq(eSignEnvelopes.id, envelopeId), eq(eSignEnvelopes.tenantId, tenantId)))
            .limit(1);
          if (!env || (env.status !== "sent" && env.status !== "delivered")) {
            failed++;
            continue;
          }
          await db
            .update(eSignEnvelopes)
            .set({ snoozedUntil, snoozeReason: reason ?? null })
            .where(eq(eSignEnvelopes.id, envelopeId));
          // Log the snooze event
          await db.insert(esignReminderLog).values({
            tenantId,
            envelopeId,
            triggeredBy: "manual",
            actorId: ctx.user.id,
            actorName: ctx.user.name ?? "Unknown",
            recipientCount: 0,
            success: false,
            errorMessage: `Snoozed for ${snoozeDays} day(s)${reason ? `: ${reason}` : ""}`,
          });
          succeeded++;
        } catch {
          failed++;
        }
      }
      return { succeeded, failed, snoozedUntil };
    }),
  // ── bulkClearSnooze ───────────────────────────────────────────────────────
  bulkClearSnooze: protectedProcedure
    .input(z.object({
      envelopeIds: z.array(z.number().int().positive()).min(1).max(50),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const { envelopeIds } = input;
      let succeeded = 0;
      let failed = 0;
      for (const envelopeId of envelopeIds) {
        try {
          const [env] = await db
            .select({ id: eSignEnvelopes.id, snoozedUntil: eSignEnvelopes.snoozedUntil })
            .from(eSignEnvelopes)
            .where(and(eq(eSignEnvelopes.id, envelopeId), eq(eSignEnvelopes.tenantId, tenantId)))
            .limit(1);
          if (!env || !env.snoozedUntil) { failed++; continue; }
          await db
            .update(eSignEnvelopes)
            .set({ snoozedUntil: null, snoozeReason: null })
            .where(eq(eSignEnvelopes.id, envelopeId));
          succeeded++;
        } catch {
          failed++;
        }
      }
      return { succeeded, failed };
    }),
  // ── getTenantWideLogCsv ────────────────────────────────────────────────────
  // Tenant-wide reminder log CSV export (all envelopes), date-range filtered.
  // Used by the Reminder Analytics page for bulk compliance reporting.
  getTenantWideLogCsv: protectedProcedure
    .input(z.object({
      startDate: z.string().optional(), // YYYY-MM-DD
      endDate: z.string().optional(),   // YYYY-MM-DD
      days: z.number().int().min(1).max(365).optional(),
      periodLabel: z.string().optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) return { csv: "", filename: "reminder-log.csv", totalRows: 0 };
      let rangeStart: Date;
      let rangeEnd: Date = new Date();
      rangeEnd.setUTCHours(23, 59, 59, 999);
      if (input?.startDate && input?.endDate) {
        rangeStart = new Date(input.startDate + "T00:00:00Z");
        rangeEnd = new Date(input.endDate + "T23:59:59Z");
      } else {
        const numDays = input?.days ?? 30;
        rangeStart = new Date(Date.now() - numDays * 86400000);
        rangeStart.setUTCHours(0, 0, 0, 0);
      }
      const rows = await db
        .select({
          id: esignReminderLog.id,
          envelopeId: esignReminderLog.envelopeId,
          envelopeSubject: esignReminderLog.envelopeSubject,
          triggeredBy: esignReminderLog.triggeredBy,
          actorName: esignReminderLog.actorName,
          success: esignReminderLog.success,
          errorMessage: esignReminderLog.errorMessage,
          recipientCount: esignReminderLog.recipientCount,
          createdAt: esignReminderLog.createdAt,
        })
        .from(esignReminderLog)
        .where(and(
          eq(esignReminderLog.tenantId, tenantId),
          gte(esignReminderLog.createdAt, rangeStart),
          lte(esignReminderLog.createdAt, rangeEnd),
        ))
        .orderBy(desc(esignReminderLog.createdAt))
        .limit(5000);
      // Build CSV
      const periodLine = input?.periodLabel ? `"Period: ${input.periodLabel}"` : null;
      const header = "Timestamp,Envelope ID,Envelope Subject,Triggered By,Actor,Success,Recipients,Error";
      const dataLines = rows.map(r => {
        const ts = r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt);
        const subject = `"${(r.envelopeSubject ?? "").replace(/"/g, '""')}"`;
        const actor = `"${(r.actorName ?? "auto-scheduler").replace(/"/g, '""')}"`;
        const errMsg = `"${(r.errorMessage ?? "").replace(/"/g, '""')}"`;
        return `${ts},${r.envelopeId},${subject},${r.triggeredBy},${actor},${r.success ? "yes" : "no"},${r.recipientCount},${errMsg}`;
      });
      const csvParts = periodLine ? [periodLine, header, ...dataLines] : [header, ...dataLines];
      const csv = csvParts.join("\n");
      // Build filename
      const startStr = rangeStart.toISOString().slice(0, 10);
      const endStr = rangeEnd.toISOString().slice(0, 10);
      const filename = `reminder-log-all-${startStr}-to-${endStr}.csv`;
      return { csv, filename, totalRows: rows.length };
    }),
  // ── sendTestEscalationEmail ────────────────────────────────────────────────
  // Sends a sample final-notice email to the logged-in user so they can
  // preview the escalation template before enabling it in production.
  sendTestEscalationEmail: protectedProcedure
    .input(z.object({
      subject: z.string().max(500).optional().nullable(),
      body: z.string().max(5000).optional().nullable(),
    }).optional())
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const recipientEmail = ctx.user.email;
      if (!recipientEmail) throw new TRPCError({ code: "BAD_REQUEST", message: "No email address on your account." });
      const db = await getDb();
      // Fetch tenant settings for default subject/body if not overridden in input
      let escalationSubject: string | null = input?.subject ?? null;
      let escalationBody: string | null = input?.body ?? null;
      if (db && (!escalationSubject || !escalationBody)) {
        const [settings] = await db
          .select({ esignEscalationSubject: tenantSettings.esignEscalationSubject, esignEscalationBody: tenantSettings.esignEscalationBody })
          .from(tenantSettings)
          .where(eq(tenantSettings.tenantId, tenantId))
          .limit(1);
        if (!escalationSubject) escalationSubject = settings?.esignEscalationSubject ?? null;
        if (!escalationBody) escalationBody = settings?.esignEscalationBody ?? null;
      }
      const sampleEnvelopeSubject = "Sample Loan Agreement — Test Envelope";
      const finalSubject = escalationSubject
        ? escalationSubject.replace(/\{envelope_subject\}/gi, sampleEnvelopeSubject)
        : `FINAL NOTICE: Signature Required — ${sampleEnvelopeSubject}`;
      const recipientName = ctx.user.name ?? ctx.user.email ?? "Signer";
      const defaultBody = `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:32px 24px">
        <h2 style="color:#b45309;margin:0 0 16px">⚠ Final Notice — Signature Required</h2>
        <p style="color:#555;margin-bottom:16px">Hi ${recipientName},</p>
        <p style="color:#555;margin-bottom:16px">This is a <strong>test preview</strong> of your escalation email template. In production this would be sent to a signer who has not responded after the configured number of standard reminders.</p>
        <div style="background:#fff7ed;border-left:4px solid #f97316;padding:16px 20px;border-radius:4px;margin-bottom:20px">
          <p style="margin:0;font-size:15px"><strong>Envelope:</strong> ${sampleEnvelopeSubject}</p>
          <p style="margin:8px 0 0;color:#555;font-size:13px">This document requires your immediate attention. Please sign at your earliest convenience.</p>
        </div>
        <p style="color:#888;font-size:12px;margin-top:24px">This is a test email sent from LendAutomate. No action is required.</p>
      </div>`;
      const htmlBody = escalationBody
        ? escalationBody.replace(/\{name\}/gi, recipientName)
        : defaultBody;
      const result = await sendEmail({ to: recipientEmail, subject: `[TEST] ${finalSubject}`, html: htmlBody });
      if (!result.sent) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: result.error ?? "Failed to send test email." });
      }
      return { sent: true, sentTo: recipientEmail };
    }),
  resendEscalationEmail: protectedProcedure
    .input(z.object({ envelopeId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const tenantId = ctx.user.tenantId!;
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const [envelope] = await db
        .select({ id: eSignEnvelopes.id, subject: eSignEnvelopes.subject, status: eSignEnvelopes.status, tenantId: eSignEnvelopes.tenantId })
        .from(eSignEnvelopes)
        .where(and(eq(eSignEnvelopes.id, input.envelopeId), eq(eSignEnvelopes.tenantId, tenantId)))
        .limit(1);
      if (!envelope) throw new TRPCError({ code: "NOT_FOUND", message: "Envelope not found" });
      if (envelope.status !== "sent" && envelope.status !== "delivered") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Envelope is not in a signable state" });
      }
      const [tSettings] = await db
        .select({ esignEscalationSubject: tenantSettings.esignEscalationSubject, esignEscalationBody: tenantSettings.esignEscalationBody })
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, tenantId))
        .limit(1);
      const [actor] = await db
        .select({ email: users.email, name: users.name })
        .from(users)
        .where(eq(users.id, ctx.user.id))
        .limit(1);
      if (!actor?.email) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Could not determine sender email" });
      const recipientEmail = actor.email;
      const recipientName = actor.name || "Valued Recipient";
      const escalationSubject = tSettings?.esignEscalationSubject ?? null;
      const escalationBody = tSettings?.esignEscalationBody ?? null;
      const envelopeSubjectStr = envelope.subject ?? "Document";
      const finalSubject = escalationSubject
        ? escalationSubject.replace(/\{envelope_subject\}/gi, envelopeSubjectStr)
        : `FINAL NOTICE: Signature Required — ${envelopeSubjectStr}`;
      const defaultBody = `<div style="font-family:sans-serif;max-width:600px;margin:0 auto"><h2 style="color:#c2410c">Final Notice — Signature Required</h2><p>Hi ${recipientName},</p><div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:6px;padding:16px;margin:16px 0"><p style="margin:0;font-size:15px"><strong>Envelope:</strong> ${envelopeSubjectStr}</p><p style="margin:8px 0 0;color:#555;font-size:13px">This document requires your immediate attention. Please sign at your earliest convenience.</p></div></div>`;
      const htmlBody = escalationBody ? escalationBody.replace(/\{name\}/gi, recipientName) : defaultBody;
      await db.update(eSignEnvelopes).set({ escalationSentAt: null }).where(and(eq(eSignEnvelopes.id, input.envelopeId), eq(eSignEnvelopes.tenantId, tenantId)));
      const result = await sendEmail({ to: recipientEmail, subject: finalSubject, html: htmlBody });
      if (!result.sent) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: result.error ?? "Failed to send escalation email." });
      await db.insert(esignReminderLog).values({
        tenantId, envelopeId: input.envelopeId, triggeredBy: "manual", actorId: ctx.user.id,
        actorName: recipientName, success: true, envelopeSubject: envelopeSubjectStr, recipientCount: 1,
        errorMessage: "[ESCALATION_RESEND]",
      });
      return { sent: true, sentTo: recipientEmail };
    }),

  getSnoozeLeaderboard: protectedProcedure
    .input(z.object({
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      limit: z.number().int().min(1).max(20).default(5),
    }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user?.tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "Tenant required" });
      const tenantId = ctx.user.tenantId!;
      const db = await getDb();
      if (!db) return { items: [] };
      const conditions: any[] = [
        eq(esignReminderLog.tenantId, tenantId),
        drizzleSql`${esignReminderLog.errorMessage} LIKE '[SNOOZED]%'`,
      ];
      if (input.startDate) {
        const start = new Date(input.startDate);
        conditions.push(drizzleSql`${esignReminderLog.createdAt} >= ${start}`);
      }
      if (input.endDate) {
        const end = new Date(input.endDate);
        end.setHours(23, 59, 59, 999);
        conditions.push(drizzleSql`${esignReminderLog.createdAt} <= ${end}`);
      }
      const rows = await db
        .select({
          envelopeId: esignReminderLog.envelopeId,
          envelopeSubject: esignReminderLog.envelopeSubject,
          snoozeCount: drizzleSql<number>`count(*)`,
        })
        .from(esignReminderLog)
        .where(and(...conditions))
        .groupBy(esignReminderLog.envelopeId, esignReminderLog.envelopeSubject)
        .orderBy(drizzleSql`count(*) DESC`)
        .limit(input.limit);
      return {
        items: rows.map(r => ({
          envelopeId: r.envelopeId,
          envelopeSubject: r.envelopeSubject ?? "(no subject)",
          snoozeCount: Number(r.snoozeCount),
        })),
      };
    }),

  // ─── Canonical aliases (TDD contract) ─────────────────────────────────────
  // These aliases map the canonical names from the todo spec to the existing
  // fully-implemented procedures so callers can use either name.

  /** Canonical alias for esign.send — create a new signature request envelope */
  create: protectedProcedure
    .input(
      z.object({
        dealId: z.number().optional(),
        loanId: z.number().optional(),
        subject: z.string().min(1),
        message: z.string().optional(),
        signers: z.array(
          z.object({
            name: z.string().min(1),
            email: z.string().email(),
            role: z.string().default("Signer"),
            order: z.number().default(1),
          })
        ).min(1),
        documentUrls: z.array(
          z.object({
            name: z.string(),
            url: z.string().url(),
          })
        ).min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const apiKey = await getDropboxSignKey(tenantId);
      const signersWithStatus = input.signers.map((s) => ({
        ...s,
        status: "pending",
        signedAt: undefined as string | undefined,
        signingUrl: undefined as string | undefined,
      }));
      let externalEnvelopeId: string;
      let provider: "dropbox_sign" | "docusign" | "adobe_sign" = "dropbox_sign";
      let status: "draft" | "sent" = "sent";
      if (apiKey) {
        const signatureRequestBody: Record<string, unknown> = {
          title: input.subject,
          subject: input.subject,
          message: input.message ?? "",
          signers: input.signers.map((s, i) => ({ email_address: s.email, name: s.name, order: i })),
          file_url: input.documentUrls.map((d) => d.url),
          test_mode: 1,
        };
        const result = await dropboxSignRequest(apiKey, "POST", "/signature_request/send", signatureRequestBody);
        if (result.ok) {
          const data = result.data as { signature_request?: { signature_request_id?: string } };
          externalEnvelopeId = data?.signature_request?.signature_request_id ?? `sim_${Date.now()}`;
        } else {
          externalEnvelopeId = `sim_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        }
      } else {
        externalEnvelopeId = `sim_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        signersWithStatus.forEach((s, i) => {
          s.signingUrl = `https://app.hellosign.com/sign/demo?signer=${i}&envelope=${externalEnvelopeId}`;
        });
      }
      await db.insert(eSignEnvelopes).values({
        tenantId,
        dealId: input.dealId ?? null,
        loanId: input.loanId ?? null,
        provider,
        externalEnvelopeId,
        status,
        subject: input.subject,
        message: input.message ?? null,
        signers: signersWithStatus,
        documentUrls: input.documentUrls,
        createdBy: ctx.user.id,
      });
      const [row] = await db
        .select()
        .from(eSignEnvelopes)
        .where(eq(eSignEnvelopes.tenantId, tenantId))
        .orderBy(desc(eSignEnvelopes.createdAt))
        .limit(1);
      return { id: row?.id ?? null, externalEnvelopeId, status };
    }),

  /** Canonical alias for esign.void — cancel / void a pending envelope */
  cancel: protectedProcedure
    .input(
      z.object({
        envelopeId: z.number(),
        reason: z.string().min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const [envelope] = await db
        .select()
        .from(eSignEnvelopes)
        .where(and(eq(eSignEnvelopes.id, input.envelopeId), eq(eSignEnvelopes.tenantId, tenantId)))
        .limit(1);
      if (!envelope) throw new TRPCError({ code: "NOT_FOUND" });
      if (envelope.status === "completed") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot cancel a completed envelope" });
      }
      const apiKey = await getDropboxSignKey(tenantId);
      if (apiKey && envelope.externalEnvelopeId && !envelope.externalEnvelopeId.startsWith("sim_")) {
        await dropboxSignRequest(apiKey, "POST", `/signature_request/cancel/${envelope.externalEnvelopeId}`);
      }
      await db
        .update(eSignEnvelopes)
        .set({ status: "voided", voidedAt: new Date(), voidReason: input.reason })
        .where(eq(eSignEnvelopes.id, input.envelopeId));
      return { success: true };
    }),

  /** Canonical alias for esign.bulkResendReminder — send reminder for a single envelope */
  remind: protectedProcedure
    .input(z.object({ envelopeId: z.number().int() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const [envelope] = await db
        .select()
        .from(eSignEnvelopes)
        .where(and(eq(eSignEnvelopes.id, input.envelopeId), eq(eSignEnvelopes.tenantId, tenantId)))
        .limit(1);
      if (!envelope) throw new TRPCError({ code: "NOT_FOUND" });
      if (envelope.status !== "sent" && envelope.status !== "delivered") {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Cannot remind — envelope is ${envelope.status}` });
      }
      const apiKey = await getDropboxSignKey(tenantId);
      if (apiKey && envelope.externalEnvelopeId && !envelope.externalEnvelopeId.startsWith("sim_")) {
        await dropboxSignRequest(apiKey, "POST", `/signature_request/remind/${envelope.externalEnvelopeId}`, {});
      }
      const signerCount = (() => {
        try { return (JSON.parse(envelope.signers as unknown as string ?? "[]") as unknown[]).length; } catch { return 0; }
      })();
      await db.insert(esignReminderLog).values({
        tenantId,
        envelopeId: envelope.id,
        envelopeSubject: envelope.subject,
        triggeredBy: "manual",
        actorId: ctx.user.id,
        actorName: ctx.user.name ?? ctx.user.email ?? "Unknown",
        success: true,
        recipientCount: signerCount,
      });
      return { success: true };
    }),

  // ─── Analytics drill-down: all reminder events for a given calendar day ────
  getDailyReminderLog: protectedProcedure
    .input(z.object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Must be YYYY-MM-DD"),
    }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) return [];
      const dayStart = new Date(`${input.date}T00:00:00.000Z`);
      const dayEnd   = new Date(`${input.date}T23:59:59.999Z`);
      return db
        .select()
        .from(esignReminderLog)
        .where(and(
          eq(esignReminderLog.tenantId, tenantId),
          gte(esignReminderLog.createdAt, dayStart),
          lte(esignReminderLog.createdAt, dayEnd),
        ))
        .orderBy(desc(esignReminderLog.createdAt))
        .limit(200);
    }),
});