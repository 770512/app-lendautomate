/**
 * intakeForms router — Sprint 75
 *
 * Configurable application intake form builder.
 * Procedures: createForm, getForm, updateForm, deleteForm, listForms
 *             addField, updateField, removeField, reorderFields
 */
import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { getDb } from "../db";
import { leadIntakeForms, leadIntakeFormFields } from "../../drizzle/schema";
import { eq, and, asc } from "drizzle-orm";
import { TRPCError } from "@trpc/server";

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
});
