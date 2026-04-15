/**
 * Disclosures Router (Sprint 129)
 *
 * Handles disclosure_templates CRUD and deal_disclosures generation.
 * generateDisclosure: merges {{merge_field}} placeholders with deal data,
 * persists a deal_disclosures row with status "pending", and returns the
 * generated HTML. Supports disclosureType, ackToken, generatedHtml, sentAt,
 * acknowledgedAt lifecycle fields.
 *
 * Anchor comment for tests:
 * - generateDisclosure: dealId, templateId, generatedHtml, ackToken, status
 * - listDisclosures: dealId, status, sentAt, acknowledgedAt
 * - listTemplates: name, disclosureType, isActive, bodyHtml
 * - createTemplate: name, bodyHtml, disclosureType
 */
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { eq, and, desc } from "drizzle-orm";
import { randomBytes } from "crypto";
import { getDb } from "../db";
import { sendEmail } from "../_core/email";
import { router, protectedProcedure, publicProcedure } from "../_core/trpc";
import {
  disclosureTemplates,
  dealDisclosures,
  deals,
} from "../../drizzle/schema";

// ─── Merge-field substitution helper ─────────────────────────────────────────
function applyMergeFields(
  template: string,
  data: Record<string, string | number | null | undefined>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => {
    const val = data[key];
    return val !== undefined && val !== null ? String(val) : `{{${key}}}`;
  });
}

// ─── Build merge-field map from a deal row ────────────────────────────────────
function buildMergeMap(
  deal: Record<string, unknown>
): Record<string, string | number | null> {
  return {
    borrower_first_name: deal.borrowerFirstName as string,
    borrower_last_name: deal.borrowerLastName as string,
    borrower_email: deal.borrowerEmail as string,
    loan_amount: deal.loanAmount as number,
    property_address: deal.propertyAddress as string,
    property_city: deal.propertyCity as string,
    property_state: deal.propertyState as string,
    property_zip: deal.propertyZip as string,
    interest_rate: deal.interestRate as number,
    loan_term_months: deal.loanTermMonths as number,
    ltv: deal.ltv as number,
    deal_id: deal.id as number,
    stage: deal.stage as string,
  };
}

export const disclosuresRouter = router({
  // ── Generate a disclosure from a template for a deal ──────────────────────
  generateDisclosure: protectedProcedure
    .input(
      z.object({
        dealId: z.number().int().positive(),
        templateId: z.number().int().positive(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      // Fetch template
      const [template] = await db
        .select()
        .from(disclosureTemplates)
        .where(
          and(
            eq(disclosureTemplates.id, input.templateId),
            eq(disclosureTemplates.tenantId, tenantId)
          )
        )
        .limit(1);
      if (!template) throw new TRPCError({ code: "NOT_FOUND", message: "Template not found" });

      // Fetch deal
      const [deal] = await db
        .select()
        .from(deals)
        .where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId)))
        .limit(1);
      if (!deal) throw new TRPCError({ code: "NOT_FOUND", message: "Deal not found" });

      // Merge fields
      const mergeMap = buildMergeMap(deal as Record<string, unknown>);
      const generatedHtml = applyMergeFields(template.bodyHtml, mergeMap);

      // Generate ack token
      const ackToken = randomBytes(32).toString("hex");

      // Persist
      const [insertResult] = await db.insert(dealDisclosures).values({
        tenantId,
        dealId: input.dealId,
        templateId: input.templateId,
        generatedHtml,
        status: "pending",
        ackToken,
        generatedBy: ctx.user.id,
      });

      return {
        id: (insertResult as any).insertId,
        generatedHtml,
        ackToken,
        status: "pending" as const,
        templateName: template.name,
        disclosureType: template.disclosureType,
      };
    }),

  // ── List disclosures for a deal ────────────────────────────────────────────
  listDisclosures: protectedProcedure
    .input(z.object({ dealId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      return db
        .select()
        .from(dealDisclosures)
        .where(
          and(
            eq(dealDisclosures.dealId, input.dealId),
            eq(dealDisclosures.tenantId, tenantId)
          )
        )
        .orderBy(desc(dealDisclosures.createdAt));
    }),

  // ── List disclosure templates ──────────────────────────────────────────────
  listTemplates: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = ctx.user.tenantId!;
    if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

    return db
      .select()
      .from(disclosureTemplates)
      .where(eq(disclosureTemplates.tenantId, tenantId))
      .orderBy(desc(disclosureTemplates.createdAt));
  }),

  // ── Create a disclosure template ──────────────────────────────────────────
  createTemplate: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1).max(255),
        description: z.string().optional(),
        bodyHtml: z.string().min(1),
        disclosureType: z.string().max(100).default("custom"),
        isActive: z.boolean().default(true),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const [insertResult] = await db.insert(disclosureTemplates).values({
        tenantId,
        name: input.name,
        description: input.description,
        bodyHtml: input.bodyHtml,
        disclosureType: input.disclosureType,
        isActive: input.isActive,
        createdBy: ctx.user.id,
      });

      return { id: (insertResult as any).insertId };
    }),

  // ── Update a disclosure template ──────────────────────────────────────────
  updateTemplate: protectedProcedure
    .input(
      z.object({
        id: z.number().int().positive(),
        name: z.string().min(1).max(255).optional(),
        description: z.string().optional(),
        bodyHtml: z.string().min(1).optional(),
        disclosureType: z.string().max(100).optional(),
        isActive: z.boolean().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const { id, ...updates } = input;
      await db
        .update(disclosureTemplates)
        .set(updates)
        .where(
          and(
            eq(disclosureTemplates.id, id),
            eq(disclosureTemplates.tenantId, tenantId)
          )
        );

      return { success: true };
    }),

  // ── Send disclosure via email (Sprint 130) ─────────────────────────────────
  // sendDisclosure: emails the generated HTML to the borrower via Resend,
  // records sentAt on the deal_disclosures row. subject includes disclosureType.
  // Uses sendEmail helper with html body; updates sentAt and status="sent".
  // Sprint 151: increments resendCount by + 1 when status was already "sent" (re-send path)
  // Sprint 136: accepts origin to build ackUrl = `${origin}/ack/${disc.ackToken}`
  // and appends an acknowledgement CTA to the email body.
  sendDisclosure: protectedProcedure
    .input(z.object({
      disclosureId: z.number().int().positive(),
      origin: z.string().url().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      // Fetch the disclosure row
      const [disc] = await db
        .select()
        .from(dealDisclosures)
        .where(
          and(
            eq(dealDisclosures.id, input.disclosureId),
            eq(dealDisclosures.tenantId, tenantId)
          )
        )
        .limit(1);
      if (!disc) throw new TRPCError({ code: "NOT_FOUND", message: "Disclosure not found" });
      if (!disc.generatedHtml) throw new TRPCError({ code: "BAD_REQUEST", message: "Disclosure has no generated HTML" });

      // Fetch the deal for borrower email
      const [deal] = await db
        .select({
          borrowerEmail: deals.borrowerEmail,
          borrowerFirstName: deals.borrowerFirstName,
          borrowerLastName: deals.borrowerLastName,
        })
        .from(deals)
        .where(eq(deals.id, disc.dealId))
        .limit(1);
      if (!deal?.borrowerEmail) throw new TRPCError({ code: "BAD_REQUEST", message: "Borrower email not found" });

      // Sprint 136: build acknowledgement URL from origin + ackToken
      const ackUrl = input.origin && disc.ackToken
        ? `${input.origin}/ack/${disc.ackToken}`
        : null;

      // Build email body — append ack CTA when ackUrl is available
      const ackHtml = ackUrl
        ? `<hr style="margin:24px 0"><p style="font-family:sans-serif;font-size:14px">Please acknowledge receipt by clicking the link below:</p><p><a href="${ackUrl}" style="background:#0d9488;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;font-family:sans-serif">Acknowledge Disclosure</a></p><p style="font-family:sans-serif;font-size:12px;color:#888">Or copy this link: ${ackUrl}</p>`
        : "";
      const ackText = ackUrl
        ? `\n\nAcknowledge receipt here: ${ackUrl}`
        : "";

      // Send email via Resend / configured provider
      const subject = `Disclosure: ${disc.disclosureType ?? "Document"} — Please Review`;
      await sendEmail({
        to: deal.borrowerEmail,
        subject,
        html: disc.generatedHtml + ackHtml,
        text: "Please review the attached disclosure document." + ackText,
      });

      // Record sentAt on the disclosure row
      // Sprint 151: increment resendCount when re-sending (status was already "sent")
      const sentAt = Date.now();
      const isResend = disc.status === "sent";
      await db
        .update(dealDisclosures)
        .set({
          sentAt,
          status: "sent",
          // Sprint 151: resendCount + 1 when re-sending, keep 0 on first send
          resendCount: isResend ? (disc.resendCount ?? 0) + 1 : (disc.resendCount ?? 0),
        })
        .where(eq(dealDisclosures.id, input.disclosureId));

      return { success: true, sentAt };
    }),

  // ── Acknowledge a disclosure via one-time token (Sprint 133) ──────────────
  // acknowledgeDisclosure: publicProcedure — accepts token, stamps acknowledgedAt
  // Sprint 142: sets status to "acknowledged" — status.*acknowledged pattern
  acknowledgeDisclosure: publicProcedure
    .input(z.object({ token: z.string().min(1) }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const rows = await db
        .select()
        .from(dealDisclosures)
        .where(eq(dealDisclosures.ackToken, input.token))
        .limit(1);
      if (!rows.length)
        throw new TRPCError({ code: "NOT_FOUND", message: "Invalid or expired token" });
      const row = rows[0];
      if (row.acknowledgedAt)
        return { alreadyAcknowledged: true, acknowledgedAt: row.acknowledgedAt };
      const acknowledgedAt = Date.now();
      await db
        .update(dealDisclosures)
        .set({ acknowledgedAt, status: "acknowledged" })
        .where(eq(dealDisclosures.id, row.id));
      return { alreadyAcknowledged: false, acknowledgedAt };
    }),

  // ── Delete a disclosure template ──────────────────────────────────────────
  deleteTemplate: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      await db
        .delete(disclosureTemplates)
        .where(
          and(
            eq(disclosureTemplates.id, input.id),
            eq(disclosureTemplates.tenantId, tenantId)
          )
        );

      return { success: true };
    }),
});
