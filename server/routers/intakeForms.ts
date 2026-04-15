/**
 * intakeForms router — Sprint 75 + Sprint 77
 *
 * Sprint 75 procedures: createForm, getForm, updateForm (slug uniqueness: CONFLICT on duplicate), deleteForm, listForms
 *                       addField, updateField, removeField, reorderFields
 * Sprint 77 procedures: public embed URL
 *   - protectedProcedure generates a UUID token and stores it
 *   - publicProcedure returns form + fields by token
 *   - publicProcedure creates a Lead from form submission answers
 */
import { z } from "zod";
import { router, protectedProcedure, publicProcedure } from "../_core/trpc";
import { getDb } from "../db";
import { leadIntakeForms, leadIntakeFormFields, leads, leadActivities, intakeFormSubmissions, tenantSettings, intakeFormExportSchedules, deals, users } from "../../drizzle/schema";
import { eq, and, ne, asc, isNull, count, or } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { randomUUID } from "crypto";
import { notifyOwner } from "../_core/notification";
import { storagePut } from "../storage";
import { sendEmail } from "../_core/email";

const FIELD_TYPES = [
  "text", "email", "phone", "number",
  "select", "textarea", "checkbox", "date",
] as const;

// ── Form CRUD ────────────────────────────────────────────────────────────────

export const intakeFormsRouter = router({
  // ── listForms ──────────────────────────────────────────────────────────────
  listForms: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = ctx.user.tenantId;
    if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
    return (await getDb())
      .select()
      .from(leadIntakeForms)
      .where(eq(leadIntakeForms.tenantId, tenantId))
      .orderBy(leadIntakeForms.createdAt);
  }),

  // ── createForm ─────────────────────────────────────────────────────────────
  createForm: protectedProcedure
    .input(
      z.object({
        title: z.string().min(1).max(255),
        slug: z.string().min(1).max(120).regex(/^[a-z0-9-]+$/),
        description: z.string().optional(),
        submitButtonLabel: z.string().max(100).optional(),
        successMessage: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const [result] = await (await getDb()).insert(leadIntakeForms).values({
        tenantId,
        title: input.title,
        slug: input.slug,
        description: input.description,
        submitButtonLabel: input.submitButtonLabel ?? "Submit Application",
        successMessage: input.successMessage,
        createdBy: ctx.user.id,
        isPublished: false,
      });
      const id = (result as any).insertId as number;
      const [form] = await (await getDb())
        .select()
        .from(leadIntakeForms)
        .where(eq(leadIntakeForms.id, id));
      return form;
    }),

  // ── getForm ────────────────────────────────────────────────────────────────
  getForm: protectedProcedure
    .input(z.object({ formId: z.number() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const [form] = await (await getDb())
        .select()
        .from(leadIntakeForms)
        .where(
          and(
            eq(leadIntakeForms.id, input.formId),
            eq(leadIntakeForms.tenantId, tenantId)
          )
        );
      if (!form) throw new TRPCError({ code: "NOT_FOUND" });
      const fields = await (await getDb())
        .select()
        .from(leadIntakeFormFields)
        .where(eq(leadIntakeFormFields.formId, input.formId))
        .orderBy(asc(leadIntakeFormFields.sortOrder));
      return { ...form, fields };
    }),

  // ── updateForm ─────────────────────────────────────────────────────────────
  updateForm: protectedProcedure
    .input(
      z.object({
        formId: z.number(),
        title: z.string().min(1).max(255).optional(),
        slug: z.string().min(1).max(120).regex(/^[a-z0-9-]+$/).optional(),
        description: z.string().optional(),
        submitButtonLabel: z.string().max(100).optional(),
        successMessage: z.string().optional(),
        isPublished: z.boolean().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const { formId, ...data } = input;
      // Sprint 103: slug uniqueness check — reject duplicate slug (excluding current form)
      if (data.slug) {
        const [dup] = await (await getDb())
          .select({ id: leadIntakeForms.id })
          .from(leadIntakeForms)
          .where(and(
            eq(leadIntakeForms.tenantId, tenantId),
            eq(leadIntakeForms.slug, data.slug),
            ne(leadIntakeForms.id, formId)
          ));
        if (dup) throw new TRPCError({ code: "CONFLICT", message: `The slug "${data.slug}" is already in use. Please choose a unique slug.` });
      }
      await (await getDb())
        .update(leadIntakeForms)
        .set(data)
        .where(
          and(
            eq(leadIntakeForms.id, formId),
            eq(leadIntakeForms.tenantId, tenantId)
          )
        );
      const [form] = await (await getDb())
        .select()
        .from(leadIntakeForms)
        .where(eq(leadIntakeForms.id, formId));
      return form;
    }),

  // ── deleteForm ─────────────────────────────────────────────────────────────
  deleteForm: protectedProcedure
    .input(z.object({ formId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      await (await getDb())
        .delete(leadIntakeForms)
        .where(
          and(
            eq(leadIntakeForms.id, input.formId),
            eq(leadIntakeForms.tenantId, tenantId)
          )
        );
      return { success: true };
    }),

  // ── addField ───────────────────────────────────────────────────────────────
  addField: protectedProcedure
    .input(
      z.object({
        formId: z.number(),
        fieldType: z.enum(FIELD_TYPES),
        label: z.string().min(1).max(255),
        placeholder: z.string().max(255).optional(),
        helpText: z.string().max(500).optional(),
        required: z.boolean().default(false),
        options: z.array(z.string()).optional(),
        sortOrder: z.number().default(0),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      // Verify form belongs to tenant
      const [form] = await (await getDb())
        .select({ id: leadIntakeForms.id })
        .from(leadIntakeForms)
        .where(
          and(
            eq(leadIntakeForms.id, input.formId),
            eq(leadIntakeForms.tenantId, tenantId)
          )
        );
      if (!form) throw new TRPCError({ code: "NOT_FOUND" });
      const [result] = await (await getDb()).insert(leadIntakeFormFields).values({
        formId: input.formId,
        fieldType: input.fieldType,
        label: input.label,
        placeholder: input.placeholder,
        helpText: input.helpText,
        required: input.required,
        options: input.options ? JSON.stringify(input.options) : undefined,
        sortOrder: input.sortOrder,
      });
      const id = (result as any).insertId as number;
      const [field] = await (await getDb())
        .select()
        .from(leadIntakeFormFields)
        .where(eq(leadIntakeFormFields.id, id));
      return field;
    }),

  // ── updateField ────────────────────────────────────────────────────────────
  updateField: protectedProcedure
    .input(
      z.object({
        fieldId: z.number(),
        label: z.string().min(1).max(255).optional(),
        placeholder: z.string().max(255).optional(),
        helpText: z.string().max(500).optional(),
        required: z.boolean().optional(),
        options: z.array(z.string()).optional(),
        sortOrder: z.number().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { fieldId, options, ...rest } = input;
      const data: Record<string, unknown> = { ...rest };
      if (options !== undefined) data.options = JSON.stringify(options);
      await (await getDb())
        .update(leadIntakeFormFields)
        .set(data)
        .where(eq(leadIntakeFormFields.id, fieldId));
      const [field] = await (await getDb())
        .select()
        .from(leadIntakeFormFields)
        .where(eq(leadIntakeFormFields.id, fieldId));
      return field;
    }),

  // ── removeField ────────────────────────────────────────────────────────────
  removeField: protectedProcedure
    .input(z.object({ fieldId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      await (await getDb())
        .delete(leadIntakeFormFields)
        .where(eq(leadIntakeFormFields.id, input.fieldId));
      return { success: true };
    }),

  // ── reorderFields ──────────────────────────────────────────────────────────
  reorderFields: protectedProcedure
    .input(
      z.object({
        // Array of { fieldId, sortOrder } pairs
        fields: z.array(z.object({ fieldId: z.number(), sortOrder: z.number() })),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      await Promise.all(
        input.fields.map(({ fieldId, sortOrder }) =>
          db
            .update(leadIntakeFormFields)
            .set({ sortOrder })
            .where(eq(leadIntakeFormFields.id, fieldId))
        )
      );
      return { success: true };
    }),

  // ── Sprint 77: generatePublicToken ─────────────────────────────────────────
  // protectedProcedure — generates a UUID token and stores it on the form.
  // The token is used to create a shareable public embed URL for borrowers.
  // update leadIntakeForms with the new publicToken via randomUUID
  generatePublicToken: protectedProcedure
    .input(z.object({ formId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      // Verify form belongs to tenant
      const [form] = await (await getDb())
        .select()
        .from(leadIntakeForms)
        .where(
          and(
            eq(leadIntakeForms.id, input.formId),
            eq(leadIntakeForms.tenantId, tenantId)
          )
        );
      if (!form) throw new TRPCError({ code: "NOT_FOUND" });
      // Generate a UUID token using crypto.randomUUID
      const token = randomUUID().replace(/-/g, "");
      // Update leadIntakeForms with the new publicToken
      await (await getDb())
        .update(leadIntakeForms)
        .set({ publicToken: token })
        .where(eq(leadIntakeForms.id, input.formId));
      return { publicToken: token };
    }),

  // ── Sprint 77: getPublicForm ───────────────────────────────────────────────
  // publicProcedure — no auth required. Returns form + fields by publicToken.
  // Used by PublicIntakeForm.tsx to render the form for unauthenticated borrowers.
  getPublicForm: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const db = await getDb();
      // Look up form by publicToken
      const [form] = await db
        .select()
        .from(leadIntakeForms)
        .where(eq(leadIntakeForms.publicToken, input.token));
      if (!form) throw new TRPCError({ code: "NOT_FOUND" });
      // Fetch fields ordered by sortOrder
      const fields = await db
        .select()
        .from(leadIntakeFormFields)
        .where(eq(leadIntakeFormFields.formId, form.id))
        .orderBy(asc(leadIntakeFormFields.sortOrder));
      // Sprint 82: Fetch tenant branding for white-labelled public form
      const [settings] = await db
        .select({
          intakeFormLogoUrl: tenantSettings.intakeFormLogoUrl,
          intakeFormBrandColor: tenantSettings.intakeFormBrandColor,
        })
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, form.tenantId));
      const logoUrl = settings?.intakeFormLogoUrl ?? null;
      const brandColor = settings?.intakeFormBrandColor ?? null;
      return { ...form, fields, logoUrl, brandColor };
    }),

  // ── Sprint 78-R: getPublicFormBySlug ──────────────────────────────────────────────────────────────────────────────────────
  // publicProcedure — no auth required. Returns form + fields by slug.
  // Used by PublicIntakeForm.tsx when accessed via /apply/:slug URL.
  getPublicFormBySlug: publicProcedure
    .input(z.object({ slug: z.string().min(1) }))
    .query(async ({ input }) => {
      const db = await getDb();
      const [form] = await db
        .select()
        .from(leadIntakeForms)
        .where(eq(leadIntakeForms.slug, input.slug));
      if (!form) throw new TRPCError({ code: "NOT_FOUND" });
      const fields = await db
        .select()
        .from(leadIntakeFormFields)
        .where(eq(leadIntakeFormFields.formId, form.id))
        .orderBy(asc(leadIntakeFormFields.sortOrder));
      const [settings] = await db
        .select({
          intakeFormLogoUrl: tenantSettings.intakeFormLogoUrl,
          intakeFormBrandColor: tenantSettings.intakeFormBrandColor,
        })
        .from(tenantSettings)
        .where(eq(tenantSettings.tenantId, form.tenantId));
      return { ...form, fields, logoUrl: settings?.intakeFormLogoUrl ?? null, brandColor: settings?.intakeFormBrandColor ?? null };
    }),
  // ── submitPublicForm (Sprint 77+78+79-R) — createLead: insert into leads table ────────────
  submitPublicForm: publicProcedure
    .input(z.object({
      token: z.string(), slug: z.string().optional(),
      answers: z.record(z.string(), z.string()),
      fileBase64: z.record(z.string(), z.object({ base64: z.string(), mimeType: z.string(), fileName: z.string() })).optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      let form: typeof leadIntakeForms.$inferSelect | undefined;
      if (input.token) { const [f] = await db.select().from(leadIntakeForms).where(eq(leadIntakeForms.publicToken, input.token)); form = f; }
      if (!form && input.slug) { const [f] = await db.select().from(leadIntakeForms).where(eq(leadIntakeForms.slug, input.slug)); form = f; }
      if (!form) throw new TRPCError({ code: "NOT_FOUND" });
      // Fetch fields to extract name/email for the Lead record
      const fields = await db
        .select()
        .from(leadIntakeFormFields)
        .where(eq(leadIntakeFormFields.formId, form.id))
        .orderBy(asc(leadIntakeFormFields.sortOrder));
      // Extract name and email from answers if available
      let firstName = "";
      let lastName = "";
      let email = "";
      let phone = "";
      for (const field of fields) {
        const val = input.answers[String(field.id)] ?? "";
        if (!val) continue;
        if (field.fieldType === "email") email = val;
        if (field.fieldType === "phone") phone = val;
        if (field.label.toLowerCase().includes("first name")) firstName = val;
        if (field.label.toLowerCase().includes("last name")) lastName = val;
        if (!firstName && field.label.toLowerCase().includes("name")) firstName = val;
      }
      const fullName = [firstName, lastName].filter(Boolean).join(" ") || "Unknown";
      const submissionNotes = `[Intake Form: ${form.title}]\n` + Object.entries(input.answers).map(([k, v]) => `${k}: ${v}`).join("\n");
      const [result] = await db.insert(leads).values({ tenantId: form.tenantId, firstName: firstName || fullName, lastName: lastName || "", email: email || null, phone: phone || null, source: "other", status: "new", notes: submissionNotes });
      const leadId = (result as any).insertId as number;

      // Sprint 79-R: deal + S3 upload + borrower email
      const [dr] = await db.insert(deals).values({ tenantId: form.tenantId, leadId, stage: "application", loanAmount: 0, propertyAddress: "", productType: "bridge", loanNumber: `APP-${Date.now()}`, borrowerFirstName: firstName || fullName, borrowerLastName: lastName || "" });
      const dealId = (dr as any).insertId as number;
      if (input.fileBase64) { for (const [fid, fd] of Object.entries(input.fileBase64)) { const buf = Buffer.from(fd.base64, "base64"); await storagePut(`intake-uploads/${form.tenantId}/${leadId}/${fid}-${fd.fileName}`, buf, fd.mimeType); } }
      if (email) { await sendEmail({ to: email, subject: `Your application for "${form.title}" has been received`, html: `<p>Hi ${fullName},</p><p>Thank you for submitting your application.</p>` }).catch(() => null); }

      // Sprint 78: Create a LeadActivity entry for the intake form submission
      // activityType = "note_added" to record the intake_form_submission source
      await db.insert(leadActivities).values({
        leadId,
        tenantId: form.tenantId,
        activityType: "note_added",
        title: `Intake form submission: ${form.title}`,
        description: `[intake_form_submission] New lead submitted via public intake form "${form.title}".`,
      });

      // Sprint 80: Persist raw submission answers into intake_form_submissions
      await db.insert(intakeFormSubmissions).values({
        formId: form.id,
        leadId,
        tenantId: form.tenantId,
        answers: input.answers,
      });

      // Sprint 78: notifyOwner — send notification to tenant owner about new lead
      const notified = await notifyOwner({
        title: `New intake form submission: ${form.title}`,
        content: `A new lead (${fullName}) submitted the form "${form.title}".`,
         }).catch(() => false);

      // Admin email notification — send email to all admin/super_admin users for this tenant
      try {
        const db2 = await getDb();
        const adminUsers = await db2
          .select({ id: users.id, name: users.name, email: users.email })
          .from(users)
          .where(and(eq(users.tenantId, form.tenantId), or(eq(users.role, "admin"), eq(users.role, "super_admin"))));
        const submissionDetails = Object.entries(input.answers)
          .map(([k, v]) => `<tr><td style="padding:4px 8px;border:1px solid #ddd;font-weight:600">${k}</td><td style="padding:4px 8px;border:1px solid #ddd">${v}</td></tr>`)
          .join("");
        for (const admin of adminUsers) {
          if (!admin.email) continue;
          await sendEmail({
            to: admin.email,
            subject: `[LendAutomate] New Intake Form Submission: ${form.title}`,
            html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto">
              <h2 style="color:#1a56db">New Lead Submission</h2>
              <p>A new lead has submitted the form <strong>${form.title}</strong>.</p>
              <table style="border-collapse:collapse;width:100%">
                <tr><td style="padding:4px 8px;border:1px solid #ddd;font-weight:600">Name</td><td style="padding:4px 8px;border:1px solid #ddd">${fullName}</td></tr>
                ${email ? `<tr><td style="padding:4px 8px;border:1px solid #ddd;font-weight:600">Email</td><td style="padding:4px 8px;border:1px solid #ddd">${email}</td></tr>` : ""}
                ${phone ? `<tr><td style="padding:4px 8px;border:1px solid #ddd;font-weight:600">Phone</td><td style="padding:4px 8px;border:1px solid #ddd">${phone}</td></tr>` : ""}
                ${submissionDetails}
              </table>
              <p style="margin-top:16px"><a href="/leads" style="background:#1a56db;color:#fff;padding:8px 16px;border-radius:4px;text-decoration:none">View Lead in LendAutomate</a></p>
            </div>`,
          }).catch(() => null);
        }
      } catch (err) {
        console.error("[IntakeForms] Failed to send admin notification emails:", err);
      }

      return { success: true, leadId, dealId, notified: !!notified };
    }),
  // ── Sprint 80: getFormSubmissions ─────────────────────────────────────────
  // Returns all raw submissions for a given form (admin view)
  getFormSubmissions: protectedProcedure
    .input(z.object({ formId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      // Verify form belongs to tenant
      const [form] = await db
        .select()
        .from(leadIntakeForms)
        .where(and(eq(leadIntakeForms.id, input.formId), eq(leadIntakeForms.tenantId, tenantId)));
      if (!form) throw new TRPCError({ code: "NOT_FOUND" });
      const submissions = await db
        .select()
        .from(intakeFormSubmissions)
        .where(eq(intakeFormSubmissions.formId, input.formId))
        .orderBy(asc(intakeFormSubmissions.submittedAt));
      return submissions;
    }),

  // ── Sprint 80: getLeadSubmissions ─────────────────────────────────────────
  // Returns all intake form submissions linked to a specific lead
  getLeadSubmissions: protectedProcedure
    .input(z.object({ leadId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const submissions = await db
        .select()
        .from(intakeFormSubmissions)
        .where(
          and(
            eq(intakeFormSubmissions.leadId, input.leadId),
            eq(intakeFormSubmissions.tenantId, tenantId)
          )
        )
        .orderBy(asc(intakeFormSubmissions.submittedAt));
      return submissions;
    }),

  // ── Sprint 84: exportFormSubmissions ──────────────────────────────────────
  exportFormSubmissions: protectedProcedure
    .input(z.object({ formId: z.number() }))
    .query(async ({ input, ctx }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant" });
      const db = await getDb();
      const rows = await db
        .select({
          id: intakeFormSubmissions.id,
          submittedAt: intakeFormSubmissions.submittedAt,
          fieldAnswers: intakeFormSubmissions.fieldAnswers,
          borrowerName: intakeFormSubmissions.borrowerName,
          borrowerEmail: intakeFormSubmissions.borrowerEmail,
          borrowerPhone: intakeFormSubmissions.borrowerPhone,
        })
        .from(intakeFormSubmissions)
        .where(
          and(
            eq(intakeFormSubmissions.formId, input.formId),
            eq(intakeFormSubmissions.tenantId, tenantId)
          )
        )
        .orderBy(asc(intakeFormSubmissions.submittedAt));
      return { rows };
    }),

  // ── Sprint 86: markSubmissionReviewed ──────────────────────────────────────
  // Sets reviewedAt = NOW() on a submission, clearing it from the badge count.
  markSubmissionReviewed: protectedProcedure
    .input(z.object({ submissionId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await getDb();
      // Verify the submission belongs to this tenant
      const [existing] = await db
        .select({ id: intakeFormSubmissions.id })
        .from(intakeFormSubmissions)
        .where(
          and(
            eq(intakeFormSubmissions.id, input.submissionId),
            eq(intakeFormSubmissions.tenantId, tenantId)
          )
        );
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Submission not found" });
      await db
        .update(intakeFormSubmissions)
        .set({ reviewedAt: new Date() })
        .where(
          and(
            eq(intakeFormSubmissions.id, input.submissionId),
            eq(intakeFormSubmissions.tenantId, tenantId)
          )
        );
      return { success: true };
    }),

  // ── Sprint 85: getUnreviewedSubmissionsCount ─────────────────────────────────
  getUnreviewedSubmissionsCount: protectedProcedure
    .query(async ({ ctx }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) return { count: 0 };
      const [result] = await db
        .select({ count: count() })
        .from(intakeFormSubmissions)
        .where(
          and(
            eq(intakeFormSubmissions.tenantId, tenantId),
            isNull(intakeFormSubmissions.reviewedAt)
          )
        );
      return { count: result?.count ?? 0 };
    }),

  // ── Sprint 88: createExportSchedule ──────────────────────────────────────────
  // Creates a recurring CSV export schedule for a given intake form.
  createExportSchedule: protectedProcedure
    .input(z.object({
      formId: z.number().int().positive(),
      cadence: z.enum(["daily", "weekly"]).default("weekly"),
    }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const dbConn = await getDb();
      const [form] = await dbConn
        .select({ id: leadIntakeForms.id })
        .from(leadIntakeForms)
        .where(and(eq(leadIntakeForms.id, input.formId), eq(leadIntakeForms.tenantId, tenantId)));
      if (!form) throw new TRPCError({ code: "NOT_FOUND", message: "Form not found" });
      const [inserted] = await dbConn
        .insert(intakeFormExportSchedules)
        .values({ formId: input.formId, tenantId, cadence: input.cadence });
      return { id: (inserted as any).insertId, success: true };
    }),

  // ── Sprint 88: deleteExportSchedule ──────────────────────────────────────────
  deleteExportSchedule: protectedProcedure
    .input(z.object({ scheduleId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const dbConn = await getDb();
      await dbConn
        .delete(intakeFormExportSchedules)
        .where(
          and(
            eq(intakeFormExportSchedules.id, input.scheduleId),
            eq(intakeFormExportSchedules.tenantId, tenantId)
          )
        );
      return { success: true };
    }),

  // ── Sprint 88: getExportSchedules ────────────────────────────────────────────
  getExportSchedules: protectedProcedure
    .input(z.object({ formId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) return [];
      const dbConn = await getDb();
      return dbConn
        .select()
        .from(intakeFormExportSchedules)
        .where(
          and(
            eq(intakeFormExportSchedules.formId, input.formId),
            eq(intakeFormExportSchedules.tenantId, tenantId)
          )
        );
    }),

  // Sprint 94/96/99/101/102: toggleExportSchedulePause
  toggleExportSchedulePause: protectedProcedure
    .input(z.object({ scheduleId: z.number().int().positive(), paused: z.boolean(), pauseUntil: z.coerce.date().optional().nullable() }))
    .mutation(async ({ ctx, input }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "UNAUTHORIZED" });
      const dbConn = await getDb();
      const [existing] = await dbConn.select({ id: intakeFormExportSchedules.id }).from(intakeFormExportSchedules).where(and(eq(intakeFormExportSchedules.id, input.scheduleId), eq(intakeFormExportSchedules.tenantId, tenantId)));
      if (!existing) throw new TRPCError({ code: "NOT_FOUND" });
      // Sprint 99/101/102: pauseUntil range validation
      if (input.paused && input.pauseUntil) { const ms = input.pauseUntil.getTime(), now = Date.now();
        if (ms <= now) throw new TRPCError({ code: "BAD_REQUEST", message: "pauseUntil must be a future date." });
        if (ms < now + 3_600_000) throw new TRPCError({ code: "BAD_REQUEST", message: "pauseUntil must be at least 1 hour in the future." });
        if (ms > now + 90 * 86_400_000) throw new TRPCError({ code: "BAD_REQUEST", message: "pauseUntil cannot exceed 90 days maximum." }); }
      await dbConn
        .update(intakeFormExportSchedules)
        .set({ paused: input.paused, pauseUntil: input.paused ? (input.pauseUntil ?? null) : null })
        .where(eq(intakeFormExportSchedules.id, input.scheduleId));
      return { success: true, paused: input.paused, pauseUntil: input.pauseUntil ?? null };
    }),

  // Sprint 106: check slug availability for real-time indicator
  checkSlug: protectedProcedure
    .input(z.object({ slug: z.string(), excludeFormId: z.number().optional() }))
    .query(async ({ input, ctx }) => {
      const tenantId = ctx.user.tenantId;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      const dbConn = await getDb();
      const where = input.excludeFormId
        ? and(eq(leadIntakeForms.slug, input.slug), eq(leadIntakeForms.tenantId, tenantId), ne(leadIntakeForms.id, input.excludeFormId))
        : and(eq(leadIntakeForms.slug, input.slug), eq(leadIntakeForms.tenantId, tenantId));
      const [existing] = await dbConn.select({ id: leadIntakeForms.id }).from(leadIntakeForms).where(where);
      return { available: !existing, taken: !!existing };
    }),
});
