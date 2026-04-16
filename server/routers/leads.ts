import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { and, desc, eq, inArray } from "drizzle-orm";
import { protectedProcedure, router } from "../_core/trpc";
import { createAuditLog, getDb } from "../db";
import { deals, leadImportLogs, leads, users } from "../../drizzle/schema";
import {
  addLeadActivity,
  addLeadNote,
  countLeadsByStatus,
  createLead,
  deleteLead,
  deleteLeadNote,
  getExistingEmailsForTenant,
  getImportLogById,
  getLeadById,
  isValidStatusTransition,
  listLeadActivities,
  listLeadNotes,
  listLeads,
  restoreLead,
  updateImportLog,
  updateLead,
  updateLeadNote,
} from "../leads.db";

// ─────────────────────────────────────────────
// SHARED SCHEMAS
// ─────────────────────────────────────────────

const leadStatusEnum = z.enum(["new", "contacted", "qualified", "proposal_sent", "negotiating", "converted", "lost", "duplicate"]);
const leadPriorityEnum = z.enum(["low", "medium", "high", "urgent"]);
const leadSourceEnum = z.enum(["website", "referral", "broker", "direct", "social", "email_campaign", "phone", "other"]);
const productTypeEnum = z.enum(["bridge", "construction", "rehab", "commercial"]);

const createLeadSchema = z.object({
  firstName: z.string().min(1, "First name is required").max(100),
  lastName: z.string().min(1, "Last name is required").max(100),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  phone: z.string().max(30).optional(),
  companyName: z.string().max(200).optional(),
  loanPurpose: z.string().max(100).optional(),
  productType: productTypeEnum.optional(),
  requestedAmount: z.number().positive().optional(),
  propertyAddress: z.string().optional(),
  propertyType: z.string().max(100).optional(),
  propertyValue: z.number().positive().optional(),
  creditScore: z.number().int().min(300).max(850).optional(),
  source: leadSourceEnum.default("website"),
  referredBy: z.string().max(200).optional(),
  priority: leadPriorityEnum.default("medium"),
  tags: z.array(z.string()).optional(),
  notes: z.string().optional(),
  followUpAt: z.string().datetime().optional(), // ISO string
  assignedTo: z.number().int().positive().optional(),
});

const updateLeadSchema = createLeadSchema.partial();

// ─────────────────────────────────────────────
// LEADS ROUTER
// ─────────────────────────────────────────────

export const leadsRouter = router({
  // Create a new lead
  create: protectedProcedure
    .input(createLeadSchema)
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });

      const leadId = await createLead({
        tenantId: ctx.user.tenantId!,
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email || null,
        phone: input.phone || null,
        companyName: input.companyName || null,
        loanPurpose: input.loanPurpose || null,
        productType: input.productType || null,
        requestedAmount: input.requestedAmount?.toString() || null,
        propertyAddress: input.propertyAddress || null,
        propertyType: input.propertyType || null,
        propertyValue: input.propertyValue?.toString() || null,
        creditScore: input.creditScore || null,
        source: input.source,
        referredBy: input.referredBy || null,
        priority: input.priority,
        tags: input.tags || null,
        notes: input.notes || null,
        followUpAt: input.followUpAt ? new Date(input.followUpAt) : null,
        assignedTo: input.assignedTo || null,
        status: "new",
      });

      // Log the creation activity
      await addLeadActivity({
        leadId,
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        userEmail: ctx.user.email || undefined,
        userName: ctx.user.name || undefined,
        activityType: "system",
        title: "Lead created",
        description: `Lead created by ${ctx.user.name || ctx.user.email}`,
        metadata: { source: input.source },
      });

      // Audit log
      await createAuditLog({
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        userEmail: ctx.user.email || undefined,
        entityType: "lead",
        entityId: String(leadId),
        action: "created",
        after: { firstName: input.firstName, lastName: input.lastName, status: "new" },
        ipAddress: ctx.req.headers["x-forwarded-for"] as string || ctx.req.socket?.remoteAddress,
      });

      return { success: true, leadId };
    }),

  // List leads with filters
  list: protectedProcedure
    .input(z.object({
      status: leadStatusEnum.optional(),
      assignedTo: z.number().int().optional(),
      productType: productTypeEnum.optional(),
      priority: leadPriorityEnum.optional(),
      source: leadSourceEnum.optional(),
      search: z.string().max(100).optional(),
      page: z.number().int().min(1).default(1),
      limit: z.number().int().min(1).max(100).default(20),
      sortBy: z.enum(["createdAt", "name", "amount", "priority"]).default("createdAt"),
      sortDir: z.enum(["asc", "desc"]).default("desc"),
    }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      return listLeads(ctx.user.tenantId!, input);
    }),

  // Get a single lead with full details
  get: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });

      const lead = await getLeadById(input.id, ctx.user.tenantId!);
      if (!lead) throw new TRPCError({ code: "NOT_FOUND", message: "Lead not found" });

      const [activities, notes] = await Promise.all([
        listLeadActivities(input.id, ctx.user.tenantId!),
        listLeadNotes(input.id, ctx.user.tenantId!),
      ]);

      return { ...lead, activities, notes };
    }),

  // Update lead details
  update: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      data: updateLeadSchema,
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });

      const existing = await getLeadById(input.id, ctx.user.tenantId!);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Lead not found" });

      await updateLead(input.id, ctx.user.tenantId!, {
        ...input.data,
        requestedAmount: input.data.requestedAmount?.toString(),
        propertyValue: input.data.propertyValue?.toString(),
        followUpAt: input.data.followUpAt ? new Date(input.data.followUpAt) : undefined,
      } as any);

      await addLeadActivity({
        leadId: input.id,
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        userEmail: ctx.user.email || undefined,
        userName: ctx.user.name || undefined,
        activityType: "system",
        title: "Lead updated",
        description: `Lead details updated by ${ctx.user.name || ctx.user.email}`,
      });

      await createAuditLog({
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        userEmail: ctx.user.email || undefined,
        entityType: "lead",
        entityId: String(input.id),
        action: "updated",
        before: existing.lead as any,
        after: input.data as any,
      });

      return { success: true };
    }),

  // Update lead status with transition validation
  updateStatus: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      status: leadStatusEnum,
      lostReason: z.string().max(255).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });

      const existing = await getLeadById(input.id, ctx.user.tenantId!);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Lead not found" });

      const currentStatus = existing.lead.status;
      if (!isValidStatusTransition(currentStatus, input.status)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Cannot transition from "${currentStatus}" to "${input.status}"`,
        });
      }

      await updateLead(input.id, ctx.user.tenantId!, {
        status: input.status,
        lostReason: input.lostReason || null,
        lastContactedAt: ["contacted", "qualified", "proposal_sent", "negotiating"].includes(input.status)
          ? new Date()
          : undefined,
      } as any);

      await addLeadActivity({
        leadId: input.id,
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        userEmail: ctx.user.email || undefined,
        userName: ctx.user.name || undefined,
        activityType: "status_change",
        title: `Status changed to ${input.status.replace(/_/g, " ")}`,
        description: input.lostReason ? `Reason: ${input.lostReason}` : undefined,
        metadata: { from: currentStatus, to: input.status },
      });

      return { success: true };
    }),

  // Assign lead to a user
  assign: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      assignedTo: z.number().int().positive().nullable(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });

      const existing = await getLeadById(input.id, ctx.user.tenantId!);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Lead not found" });

      await updateLead(input.id, ctx.user.tenantId!, { assignedTo: input.assignedTo } as any);

      await addLeadActivity({
        leadId: input.id,
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        userEmail: ctx.user.email || undefined,
        userName: ctx.user.name || undefined,
        activityType: "assigned",
        title: input.assignedTo ? "Lead assigned" : "Lead unassigned",
        metadata: { assignedTo: input.assignedTo },
      });

      return { success: true };
    }),

  // Log an activity (call, email, meeting)
  logActivity: protectedProcedure
    .input(z.object({
      leadId: z.number().int().positive(),
      activityType: z.enum(["call", "email_sent", "email_received", "meeting"]),
      title: z.string().min(1).max(255),
      description: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });

      const existing = await getLeadById(input.leadId, ctx.user.tenantId!);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Lead not found" });

      const activityId = await addLeadActivity({
        leadId: input.leadId,
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        userEmail: ctx.user.email || undefined,
        userName: ctx.user.name || undefined,
        activityType: input.activityType,
        title: input.title,
        description: input.description || null,
      });

      // Update lastContactedAt
      await updateLead(input.leadId, ctx.user.tenantId!, { lastContactedAt: new Date() } as any);

      return { success: true, activityId };
    }),

  // Add a note to a lead
  addNote: protectedProcedure
    .input(z.object({
      leadId: z.number().int().positive(),
      content: z.string().min(1, "Note content is required"),
      isPinned: z.boolean().default(false),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });

      const existing = await getLeadById(input.leadId, ctx.user.tenantId!);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Lead not found" });

      const noteId = await addLeadNote({
        leadId: input.leadId,
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        userEmail: ctx.user.email || undefined,
        userName: ctx.user.name || undefined,
        content: input.content,
        isPinned: input.isPinned,
      });

      await addLeadActivity({
        leadId: input.leadId,
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        userEmail: ctx.user.email || undefined,
        userName: ctx.user.name || undefined,
        activityType: "note_added",
        title: "Note added",
        description: input.content.substring(0, 100),
      });

      return { success: true, noteId };
    }),

  // Update a note
  updateNote: protectedProcedure
    .input(z.object({
      noteId: z.number().int().positive(),
      leadId: z.number().int().positive(),
      content: z.string().min(1).optional(),
      isPinned: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      await updateLeadNote(input.noteId, input.leadId, ctx.user.tenantId!, {
        content: input.content,
        isPinned: input.isPinned,
      });
      return { success: true };
    }),

  // Delete a note
  deleteNote: protectedProcedure
    .input(z.object({
      noteId: z.number().int().positive(),
      leadId: z.number().int().positive(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      await deleteLeadNote(input.noteId, input.leadId, ctx.user.tenantId!);
      return { success: true };
    }),

  // Get pipeline summary (counts by status)
  pipeline: protectedProcedure
    .query(async ({ ctx }) => {
      if (!ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const counts = await countLeadsByStatus(ctx.user.tenantId!);
      return counts.map(r => ({ status: r.status, count: Number(r.count) }));
    }),

  // Convert lead to deal (marks as converted, returns deal stub)
  convertToDeal: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });

      const existing = await getLeadById(input.id, ctx.user.tenantId!);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Lead not found" });

      if (existing.lead.status === "converted") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Lead is already converted" });
      }

      if (!isValidStatusTransition(existing.lead.status, "converted")) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Lead must be in "negotiating" status to convert. Current status: ${existing.lead.status}`,
        });
      }

      await updateLead(input.id, ctx.user.tenantId!, {
        status: "converted",
        convertedAt: new Date(),
      } as any);

      await addLeadActivity({
        leadId: input.id,
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        userEmail: ctx.user.email || undefined,
        userName: ctx.user.name || undefined,
        activityType: "converted",
        title: "Lead converted to deal",
        description: `Converted by ${ctx.user.name || ctx.user.email}`,
      });

      await createAuditLog({
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        userEmail: ctx.user.email || undefined,
        entityType: "lead",
        entityId: String(input.id),
        action: "converted",
        before: { status: existing.lead.status },
        after: { status: "converted" },
      });

      // Create a deal from the lead
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const loanNumber = `DEAL-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
      const dealInsertResult = await db
        .insert(deals)
        .values({
          tenantId: ctx.user.tenantId!,
          leadId: input.id,
          loanNumber,
          borrowerFirstName: existing.lead.firstName || "",
          borrowerLastName: existing.lead.lastName || "",
          borrowerEmail: existing.lead.email,
          borrowerPhone: existing.lead.phone,
          borrowerCompany: existing.lead.company,
          propertyAddress: existing.lead.propertyAddress,
          propertyCity: existing.lead.propertyType,
          propertyState: existing.lead.propertyType,
          propertyZip: existing.lead.propertyZip,
          propertyType: existing.lead.propertyType,
          loanAmount: existing.lead.loanAmount || 0,
          stage: "application",
          assignedLO: ctx.user.id,
          createdAt: new Date(),
          updatedAt: new Date(),
        });

      return { success: true, dealId: dealInsertResult.insertId, loanNumber };
    }),

  // Soft-delete a lead
  delete: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input, ctx }) => {
      if (!ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const existing = await getLeadById(input.id, ctx.user.tenantId!);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Lead not found" });
      if (existing.lead.deletedAt) throw new TRPCError({ code: "BAD_REQUEST", message: "Lead is already deleted" });
      await deleteLead(input.id, ctx.user.tenantId!);
      await createAuditLog({
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        userEmail: ctx.user.email || undefined,
        entityType: "lead",
        entityId: String(input.id),
        action: "deleted",
        before: { status: existing.lead.status },
        after: { deletedAt: new Date().toISOString() },
      });
      return { success: true };
    }),

  // Restore a soft-deleted lead
  restore: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input, ctx }) => {
      if (!ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      await restoreLead(input.id, ctx.user.tenantId!);
      await createAuditLog({
        tenantId: ctx.user.tenantId!,
        userId: ctx.user.id,
        userEmail: ctx.user.email || undefined,
        entityType: "lead",
        entityId: String(input.id),
        action: "restored",
        after: { deletedAt: null },
      });
      return { success: true };
    }),

  // ─── Bulk Import Leads from CSV ───────────────────────────────────────────────────
  bulkImport: protectedProcedure
    .input(z.object({
      filename: z.string().optional(),
      rows: z.array(z.object({
        firstName: z.string().min(1).max(100),
        lastName: z.string().min(1).max(100),
        email: z.string().optional(),
        phone: z.string().max(30).optional(),
        companyName: z.string().max(200).optional(),
        requestedAmount: z.number().positive().optional(),
        propertyAddress: z.string().optional(),
        propertyValue: z.number().positive().optional(),
        creditScore: z.number().int().min(300).max(850).optional(),
        loanPurpose: z.string().max(100).optional(),
        productType: productTypeEnum.optional(),
        notes: z.string().optional(),
      })).max(500),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const tenantId = ctx.user.tenantId!;
      let imported = 0;
      let failed = 0;
      let skipped = 0;
      const errors: string[] = [];
      const failedRowObjects: any[] = [];

      // ── Deduplication: fetch existing emails for this tenant in one query ──
      const emailsInBatch = input.rows
        .map(r => r.email?.toLowerCase().trim())
        .filter((e): e is string => !!e);
      const existingEmails = await getExistingEmailsForTenant(tenantId, emailsInBatch);

      for (let i = 0; i < input.rows.length; i++) {
        const row = input.rows[i];
        // ── Skip duplicates by email ──
        const normalizedEmail = row.email?.toLowerCase().trim();
        if (normalizedEmail && existingEmails.has(normalizedEmail)) {
          skipped++;
          if (errors.length < 10) errors.push(`Row ${i + 1}: Duplicate — lead with email ${row.email} already exists`);
          failedRowObjects.push({ ...row, _rowIndex: i + 1, _reason: 'duplicate' });
          continue;
        }
        try {
          await createLead({
            tenantId,
            firstName: row.firstName,
            lastName: row.lastName,
            email: row.email || null,
            phone: row.phone || null,
            companyName: row.companyName || null,
            requestedAmount: row.requestedAmount ? String(row.requestedAmount) : null,
            propertyAddress: row.propertyAddress || null,
            propertyValue: row.propertyValue ? String(row.propertyValue) : null,
            creditScore: row.creditScore || null,
            loanPurpose: row.loanPurpose || null,
            productType: row.productType || null,
            notes: row.notes || null,
            source: "other",
            priority: "medium",
            status: "new",
          });
          imported++;
          // Track newly added emails to catch duplicates within the same batch
          if (normalizedEmail) existingEmails.add(normalizedEmail);
        } catch (err: any) {
          failed++;
          if (errors.length < 10) errors.push(`Row ${i + 1}: ${err?.message ?? 'Unknown error'}`);
          failedRowObjects.push({ ...row, _rowIndex: i + 1, _reason: err?.message ?? 'error' });
        }
      }
      // Log the import to lead_import_logs
      try {
        const db = await getDb();
        if (db) {
          await db.insert(leadImportLogs).values({
            tenantId,
            userId: ctx.user.id,
            filename: input.filename ?? "import.csv",
            importedCount: imported,
            failedCount: failed + skipped,
            errors: errors.length > 0 ? JSON.stringify(errors) : null,
            rawRows: JSON.stringify(input.rows),
            failedRows: failedRowObjects.length > 0 ? JSON.stringify(failedRowObjects) : null,
          });
        }
      } catch (logErr) {
        console.error("[bulkImport] Failed to write import log:", logErr);
      }
      return { imported, failed, skipped, errors };
    }),

  // ─── Re-run Failed Rows from a Previous Import ────────────────────────────────
  reRunFailedImport: protectedProcedure
    .input(z.object({ importLogId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const tenantId = ctx.user.tenantId!;
      // Fetch the original import log
      const logRow = await getImportLogById(input.importLogId, tenantId);
      if (!logRow) throw new TRPCError({ code: "NOT_FOUND", message: "Import log not found" });
      if (!logRow.failedRows) return { imported: 0, failed: 0, skipped: 0, errors: [], message: "No failed rows to re-run" };

      let failedRowObjects: any[];
      try {
        failedRowObjects = JSON.parse(logRow.failedRows);
      } catch {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Could not parse failed rows data" });
      }

      // Filter to only non-duplicate failures (duplicates may still be duplicates)
      const rowsToRetry = failedRowObjects.filter(r => r._reason !== 'duplicate');
      const duplicateRows = failedRowObjects.filter(r => r._reason === 'duplicate');

      let imported = 0;
      let failed = 0;
      let skipped = duplicateRows.length;
      const errors: string[] = [];
      const newFailedRows: any[] = [...duplicateRows]; // keep duplicates as still-failed

      // Deduplication check for retry rows
      const emailsToCheck = rowsToRetry
        .map(r => r.email?.toLowerCase().trim())
        .filter((e): e is string => !!e);
      const existingEmails = await getExistingEmailsForTenant(tenantId, emailsToCheck);

      for (const row of rowsToRetry) {
        const { _rowIndex, _reason, ...cleanRow } = row;
        const normalizedEmail = cleanRow.email?.toLowerCase().trim();
        if (normalizedEmail && existingEmails.has(normalizedEmail)) {
          skipped++;
          newFailedRows.push({ ...cleanRow, _rowIndex, _reason: 'duplicate' });
          continue;
        }
        try {
          await createLead({
            tenantId,
            firstName: cleanRow.firstName,
            lastName: cleanRow.lastName,
            email: cleanRow.email || null,
            phone: cleanRow.phone || null,
            companyName: cleanRow.companyName || null,
            requestedAmount: cleanRow.requestedAmount ? String(cleanRow.requestedAmount) : null,
            propertyAddress: cleanRow.propertyAddress || null,
            propertyValue: cleanRow.propertyValue ? String(cleanRow.propertyValue) : null,
            creditScore: cleanRow.creditScore || null,
            loanPurpose: cleanRow.loanPurpose || null,
            productType: cleanRow.productType || null,
            notes: cleanRow.notes || null,
            source: "other",
            priority: "medium",
            status: "new",
          });
          imported++;
          if (normalizedEmail) existingEmails.add(normalizedEmail);
        } catch (err: any) {
          failed++;
          errors.push(`Row ${_rowIndex}: ${err?.message ?? 'Unknown error'}`);
          newFailedRows.push({ ...cleanRow, _rowIndex, _reason: err?.message ?? 'error' });
        }
      }

      // Update the original import log with new counts and remaining failures
      await updateImportLog(input.importLogId, tenantId, {
        importedCount: logRow.importedCount + imported,
        failedCount: failed + skipped,
        errors: errors.length > 0 ? JSON.stringify(errors) : (skipped > 0 ? JSON.stringify(duplicateRows.map((r: any) => `Row ${r._rowIndex}: Duplicate`)) : null),
        failedRows: newFailedRows.length > 0 ? JSON.stringify(newFailedRows) : null,
      });

      return { imported, failed, skipped, errors };
    }),

  // ─── Download Failed/Skipped Rows as CSV ─────────────────────────────────────
  getImportErrorsCsv: protectedProcedure
    .input(z.object({ importLogId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user.tenantId!) throw new TRPCError({ code: "FORBIDDEN", message: "No tenant assigned" });
      const logRow = await getImportLogById(input.importLogId, ctx.user.tenantId!);
      if (!logRow) throw new TRPCError({ code: "NOT_FOUND", message: "Import log not found" });

      if (!logRow.failedRows) {
        return { csv: "", filename: `import-errors-${logRow.id}.csv`, rowCount: 0 };
      }

      let rows: any[];
      try {
        rows = JSON.parse(logRow.failedRows);
      } catch {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Could not parse failed rows data" });
      }

      if (!Array.isArray(rows) || rows.length === 0) {
        return { csv: "", filename: `import-errors-${logRow.id}.csv`, rowCount: 0 };
      }

      // Build CSV — collect all field names except internal _rowIndex / _reason
      const dataFields = [
        "firstName", "lastName", "email", "phone", "companyName",
        "requestedAmount", "propertyAddress", "propertyValue",
        "creditScore", "loanPurpose", "productType", "notes",
      ];
      const headers = ["row", "reason", ...dataFields];

      const escape = (v: any): string => {
        if (v === null || v === undefined) return "";
        const s = String(v);
        // Wrap in quotes if the value contains comma, newline, or double-quote
        if (s.includes(",") || s.includes("\n") || s.includes('"')) {
          return `"${s.replace(/"/g, '""')}"`;
        }
        return s;
      };

      const csvLines: string[] = [headers.join(",")];
      for (const row of rows) {
        const { _rowIndex, _reason, ...data } = row;
        const cells = [
          escape(_rowIndex ?? ""),
          escape(_reason ?? ""),
          ...dataFields.map(f => escape(data[f])),
        ];
        csvLines.push(cells.join(","));
      }

      const csv = csvLines.join("\n");
      const basename = (logRow.filename ?? "import").replace(/\.csv$/i, "");
      const filename = `${basename}-errors.csv`;
      return { csv, filename, rowCount: rows.length };
    }),

  // ─── Bulk Update Leads ───────────────────────────────────────────────────────
  bulkUpdateLeads: protectedProcedure
    .input(z.object({
      leadIds: z.array(z.number().int()).min(1).max(200),
      action: z.enum(["set_status", "assign_officer", "delete"]),
      status: z.string().optional(),
      assignedTo: z.number().int().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user.tenantId!) throw new TRPCError({ code: "UNAUTHORIZED" });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { leadIds, action } = input;
      const owned = await db
        .select({ id: leads.id })
        .from(leads)
        .where(and(inArray(leads.id, leadIds), eq(leads.tenantId, Number(ctx.user.tenantId!))));
      const ownedIds = owned.map((r) => r.id);
      if (ownedIds.length === 0) return { affected: 0 };
      if (action === "set_status" && input.status) {
        await db
          .update(leads)
          .set({ status: input.status as any, updatedAt: new Date() })
          .where(and(inArray(leads.id, ownedIds), eq(leads.tenantId, Number(ctx.user.tenantId!))));
      } else if (action === "assign_officer" && input.assignedTo !== undefined) {
        await db
          .update(leads)
          .set({ assignedTo: input.assignedTo, updatedAt: new Date() })
          .where(and(inArray(leads.id, ownedIds), eq(leads.tenantId, Number(ctx.user.tenantId!))));
      } else if (action === "delete") {
        await db
          .delete(leads)
          .where(and(inArray(leads.id, ownedIds), eq(leads.tenantId, Number(ctx.user.tenantId!))));
      }
      return { affected: ownedIds.length };
    }),

  // ─── Get Import History ───────────────────────────────────────────────────────
  getImportHistory: protectedProcedure
    .input(z.object({ limit: z.number().int().min(1).max(100).default(20) }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user.tenantId!) return [];
      const db = await getDb();
      if (!db) return [];
      const rows = await db
        .select({
          id: leadImportLogs.id,
          filename: leadImportLogs.filename,
          importedCount: leadImportLogs.importedCount,
          failedCount: leadImportLogs.failedCount,
          errors: leadImportLogs.errors,
          hasFailedRows: leadImportLogs.failedRows,
          createdAt: leadImportLogs.createdAt,
          importedBy: users.name,
        })
        .from(leadImportLogs)
        .leftJoin(users, eq(leadImportLogs.userId, users.id))
        .where(eq(leadImportLogs.tenantId, Number(ctx.user.tenantId!)))
        .orderBy(desc(leadImportLogs.createdAt))
        .limit(input.limit);
      return rows;
    }),
});
