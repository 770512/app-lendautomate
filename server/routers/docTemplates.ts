import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { eq, and, desc } from "drizzle-orm";
import { getDb } from "../db";
import { docTemplates, generatedDocs, deals, loans, brokers, dealBrokerAssignments, tenantSettings } from "../../drizzle/schema";
import { protectedProcedure, router } from "../_core/trpc";
import { storagePut } from "../storage";
import { sendEmail } from "../_core/email";
import PDFDocument from "pdfkit";
import { convert as htmlToText } from "html-to-text";

// ─── Merge Field Catalogue ─────────────────────────────────────────────────────
// Every field that can be used in a template, grouped by section.
export const MERGE_FIELD_CATALOGUE = {
  "Deal / Loan": [
    { key: "loanNumber", label: "Loan Number", example: "LA-2026-001" },
    { key: "loanAmount", label: "Loan Amount ($)", example: "$500,000.00" },
    { key: "interestRate", label: "Interest Rate (%)", example: "10.50%" },
    { key: "termMonths", label: "Term (months)", example: "12" },
    { key: "productType", label: "Product Type", example: "Bridge" },
    { key: "paymentType", label: "Payment Type", example: "Interest Only" },
    { key: "originationFeePercent", label: "Origination Fee (%)", example: "2.00%" },
    { key: "ltv", label: "LTV (%)", example: "65.00%" },
    { key: "currency", label: "Currency", example: "USD" },
    { key: "fundedDate", label: "Funded Date", example: "January 15, 2026" },
    { key: "maturityDate", label: "Maturity Date", example: "January 15, 2027" },
    { key: "firstPaymentDate", label: "First Payment Date", example: "February 1, 2026" },
    { key: "monthlyPayment", label: "Monthly Payment ($)", example: "$4,375.00" },
  ],
  "Borrower": [
    { key: "borrowerFirstName", label: "Borrower First Name", example: "John" },
    { key: "borrowerLastName", label: "Borrower Last Name", example: "Smith" },
    { key: "borrowerFullName", label: "Borrower Full Name", example: "John Smith" },
    { key: "borrowerEmail", label: "Borrower Email", example: "john@example.com" },
    { key: "borrowerPhone", label: "Borrower Phone", example: "(555) 123-4567" },
    { key: "borrowerEntityName", label: "Borrower Entity Name", example: "Smith Holdings LLC" },
    { key: "coBorrowerName", label: "Co-Borrower Name", example: "Jane Smith" },
  ],
  "Property": [
    { key: "propertyAddress", label: "Property Address", example: "123 Main St" },
    { key: "propertyCity", label: "Property City", example: "Los Angeles" },
    { key: "propertyState", label: "Property State", example: "CA" },
    { key: "propertyZip", label: "Property ZIP", example: "90001" },
    { key: "propertyFullAddress", label: "Property Full Address", example: "123 Main St, Los Angeles, CA 90001" },
    { key: "propertyType", label: "Property Type", example: "Single Family Residence" },
    { key: "propertyValue", label: "Property Value ($)", example: "$769,231.00" },
  ],
  "Lender / Company": [
    { key: "lenderName", label: "Lender Name", example: "Acme Private Lending LLC" },
    { key: "today", label: "Today's Date", example: "February 22, 2026" },
    { key: "todayShort", label: "Today's Date (Short)", example: "02/22/2026" },
  ],
} as const;

// ─── Merge Engine ──────────────────────────────────────────────────────────────
function buildMergeContext(deal: any, loan: any, tenantName: string): Record<string, string> {
  const fmt = (n: any, decimals = 2) =>
    n != null ? `$${parseFloat(String(n)).toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}` : "";
  const fmtPct = (n: any) => n != null ? `${parseFloat(String(n)).toFixed(2)}%` : "";
  const fmtDate = (d: any) => {
    if (!d) return "";
    const dt = new Date(d);
    return dt.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  };

  const source = deal ?? loan;
  if (!source) return {};

  const propertyFullAddress = [
    source.propertyAddress,
    source.propertyCity,
    source.propertyState,
    source.propertyZip,
  ].filter(Boolean).join(", ");

  // Monthly payment for IO loans
  const monthlyPayment = source.loanAmount && source.interestRate
    ? (parseFloat(String(source.loanAmount)) * parseFloat(String(source.interestRate))) / 100 / 12
    : null;

  return {
    loanNumber: source.loanNumber ?? "",
    loanAmount: fmt(source.loanAmount),
    interestRate: fmtPct(source.interestRate),
    termMonths: source.termMonths ? String(source.termMonths) : "",
    productType: source.productType ?? "",
    paymentType: source.paymentType?.replace(/_/g, " ") ?? "",
    originationFeePercent: fmtPct(source.originationFeePercent),
    ltv: fmtPct(source.ltv),
    currency: source.currency ?? "USD",
    fundedDate: fmtDate(source.fundedDate ?? loan?.fundedDate),
    maturityDate: fmtDate(source.maturityDate ?? loan?.maturityDate),
    firstPaymentDate: fmtDate(loan?.firstPaymentDate),
    monthlyPayment: monthlyPayment ? fmt(monthlyPayment) : "",
    borrowerFirstName: source.borrowerFirstName ?? "",
    borrowerLastName: source.borrowerLastName ?? "",
    borrowerFullName: [source.borrowerFirstName, source.borrowerLastName].filter(Boolean).join(" "),
    borrowerEmail: source.borrowerEmail ?? "",
    borrowerPhone: source.borrowerPhone ?? "",
    borrowerEntityName: source.borrowerEntityName ?? "",
    coBorrowerName: (source as any).coBorrowerName ?? "",
    propertyAddress: source.propertyAddress ?? "",
    propertyCity: source.propertyCity ?? "",
    propertyState: source.propertyState ?? "",
    propertyZip: source.propertyZip ?? "",
    propertyFullAddress,
    propertyType: source.propertyType ?? "",
    propertyValue: fmt(source.propertyValue),
    lenderName: tenantName,
    today: fmtDate(new Date()),
    todayShort: new Date().toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" }),
  };
}

// Sprint 80-R: Extended template engine — conditional blocks, calculated fields, repeating sections
export function renderTemplate(bodyHtml: string, context: Record<string, string | string[] | Record<string, string>[]>): string {
  let out = bodyHtml;

  // 1. Calculated fields: {{varName = expr}} — evaluate arithmetic expression and inject result
  out = out.replace(/\{\{(\w+)\s*=\s*([^}]+)\}\}/g, (_, varName: string, expr: string) => {
    try {
      const resolved = expr.replace(/\b([a-zA-Z_]\w*)\b/g, (m: string) => {
        const v = context[m]; return typeof v === "string" && !isNaN(Number(v)) ? v : m;
      });
      if (/^[\d\s+\-*/.()]+$/.test(resolved)) {
        const result = Function(`"use strict"; return (${resolved})`)();
        (context as Record<string, string>)[varName] = String(result);
        return String(result);
      }
    } catch { /* ignore */ }
    return "";
  });

  // 2. Conditional blocks: {{#if field == "value"}}...{{/if}}
  out = out.replace(/\{\{#if\s+(\w+)\s*==\s*"?([^"{}]+?)"?\}\}([\s\S]*?)\{\{\/if\}\}/g, (_: string, field: string, val: string, body: string) => {
    const ctxVal = context[field];
    return String(ctxVal).trim() === val.trim() ? renderTemplate(body, context) : "";
  });

  // 3. Repeating sections: {{#each arrayName}}...{{/each}}
  out = out.replace(/\{\{#each\s+(\w+)\}\}([\s\S]*?)\{\{\/each\}\}/g, (_: string, arrayName: string, body: string) => {
    const arr = context[arrayName];
    if (!Array.isArray(arr)) return "";
    return arr.map((item) => {
      const itemCtx: Record<string, string> = typeof item === "object" && item !== null
        ? Object.fromEntries(Object.entries(item).map(([k, v]) => [k, String(v)]))
        : { value: String(item) };
      return renderTemplate(body, { ...context as Record<string, string>, ...itemCtx });
    }).join("");
  });

  // 4. Simple merge fields: {{fieldName}}
  out = out.replace(/\{\{(\w+)\}\}/g, (_: string, key: string) => {
    const v = context[key]; return typeof v === "string" ? v : `{{${key}}}`;
  });

  return out;
}

// ─── Router ────────────────────────────────────────────────────────────────────
export const docTemplatesRouter = router({
  /** List all templates for the tenant */
  list: protectedProcedure
    .input(z.object({ category: z.string().optional() }).optional())
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      const rows = await db.select().from(docTemplates)
        .where(and(
          eq(docTemplates.tenantId, tenantId),
          eq(docTemplates.isActive, true),
        ))
        .orderBy(desc(docTemplates.createdAt));

      return rows;
    }),

  /** Get a single template */
  get: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      const [row] = await db.select().from(docTemplates)
        .where(and(eq(docTemplates.id, input.id), eq(docTemplates.tenantId, tenantId)));
      if (!row) throw new TRPCError({ code: "NOT_FOUND" });
      return row;
    }),

  /** Create a new template */
  create: protectedProcedure
    .input(z.object({
      name: z.string().min(2).max(200),
      description: z.string().optional(),
      category: z.enum([
        "commitment_letter", "loan_agreement", "promissory_note", "deed_of_trust",
        "closing_disclosure", "payoff_letter", "extension_agreement",
        "modification_agreement", "forbearance_agreement", "other",
      ]),
      bodyHtml: z.string().min(10),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      // Extract merge fields used in the template
      const mergeFields = Array.from(new Set(Array.from(input.bodyHtml.matchAll(/\{\{(\w+)\}\}/g)).map((m) => m[1])));

      const [res] = await db.insert(docTemplates).values({
        tenantId,
        name: input.name,
        description: input.description ?? null,
        category: input.category,
        bodyHtml: input.bodyHtml,
        mergeFields,
        createdBy: ctx.user.id ? Number(ctx.user.id) : null,
        updatedBy: ctx.user.id ? Number(ctx.user.id) : null,
      });

      const id = (res as any).insertId as number;
      const [created] = await db.select().from(docTemplates).where(eq(docTemplates.id, id));
      return created;
    }),

  /** Update an existing template */
  update: protectedProcedure
    .input(z.object({
      id: z.number().int().positive(),
      name: z.string().min(2).max(200).optional(),
      description: z.string().optional(),
      category: z.enum([
        "commitment_letter", "loan_agreement", "promissory_note", "deed_of_trust",
        "closing_disclosure", "payoff_letter", "extension_agreement",
        "modification_agreement", "forbearance_agreement", "other",
      ]).optional(),
      bodyHtml: z.string().min(10).optional(),
      isActive: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      const [existing] = await db.select().from(docTemplates)
        .where(and(eq(docTemplates.id, input.id), eq(docTemplates.tenantId, tenantId)));
      if (!existing) throw new TRPCError({ code: "NOT_FOUND" });

      const mergeFields = input.bodyHtml
        ? Array.from(new Set(Array.from(input.bodyHtml.matchAll(/\{\{(\w+)\}\}/g)).map((m) => m[1])))
        : existing.mergeFields;

      await db.update(docTemplates).set({
        ...(input.name && { name: input.name }),
        ...(input.description !== undefined && { description: input.description }),
        ...(input.category && { category: input.category }),
        ...(input.bodyHtml && { bodyHtml: input.bodyHtml, mergeFields }),
        ...(input.isActive !== undefined && { isActive: input.isActive }),
        updatedBy: ctx.user.id ? Number(ctx.user.id) : null,
      }).where(eq(docTemplates.id, input.id));

      const [updated] = await db.select().from(docTemplates).where(eq(docTemplates.id, input.id));
      return updated;
    }),

  /** Soft-delete a template */
  delete: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      await db.update(docTemplates).set({ isActive: false })
        .where(and(eq(docTemplates.id, input.id), eq(docTemplates.tenantId, tenantId)));
      return { success: true };
    }),

  /** Preview a template with real deal/loan data (returns rendered HTML, does not save) */
  preview: protectedProcedure
    .input(z.object({
      templateId: z.number().int().positive(),
      dealId: z.number().int().positive().optional(),
      loanId: z.number().int().positive().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      const [tmpl] = await db.select().from(docTemplates)
        .where(and(eq(docTemplates.id, input.templateId), eq(docTemplates.tenantId, tenantId)));
      if (!tmpl) throw new TRPCError({ code: "NOT_FOUND", message: "Template not found" });

      let deal: any = null;
      let loan: any = null;

      if (input.dealId) {
        const [d] = await db.select().from(deals)
          .where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId)));
        deal = d ?? null;
      }
      if (input.loanId) {
        const [l] = await db.select().from(loans)
          .where(and(eq(loans.id, input.loanId), eq(loans.tenantId, tenantId)));
        loan = l ?? null;
      }

      const context = buildMergeContext(deal, loan, "Your Company");
      const renderedHtml = renderTemplate(tmpl.bodyHtml, context);
      return { renderedHtml, context, mergeFields: tmpl.mergeFields };
    }),

  /** Generate and save a document from a template */
  generate: protectedProcedure
    .input(z.object({
      templateId: z.number().int().positive(),
      dealId: z.number().int().positive().optional(),
      loanId: z.number().int().positive().optional(),
      docName: z.string().min(2).max(300).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      const [tmpl] = await db.select().from(docTemplates)
        .where(and(eq(docTemplates.id, input.templateId), eq(docTemplates.tenantId, tenantId)));
      if (!tmpl) throw new TRPCError({ code: "NOT_FOUND", message: "Template not found" });

      let deal: any = null;
      let loan: any = null;

      if (input.dealId) {
        const [d] = await db.select().from(deals)
          .where(and(eq(deals.id, input.dealId), eq(deals.tenantId, tenantId)));
        deal = d ?? null;
      }
      if (input.loanId) {
        const [l] = await db.select().from(loans)
          .where(and(eq(loans.id, input.loanId), eq(loans.tenantId, tenantId)));
        loan = l ?? null;
      }

      const context = buildMergeContext(deal, loan, "Your Company");
      const renderedHtml = renderTemplate(tmpl.bodyHtml, context);
      const source = deal ?? loan;
      const docName = input.docName ?? `${tmpl.name} — ${source?.loanNumber ?? "Draft"} — ${new Date().toLocaleDateString()}`;

      const [res] = await db.insert(generatedDocs).values({
        tenantId,
        templateId: input.templateId,
        dealId: input.dealId ?? null,
        loanId: input.loanId ?? null,
        name: docName,
        renderedHtml,
        mergeContext: context,
        generatedBy: ctx.user.id ? Number(ctx.user.id) : null,
      });

      const id = (res as any).insertId as number;
      const [created] = await db.select().from(generatedDocs).where(eq(generatedDocs.id, id));
      return created;
    }),

  /** List generated documents for a deal or loan */
  listGenerated: protectedProcedure
    .input(z.object({
      dealId: z.number().int().positive().optional(),
      loanId: z.number().int().positive().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

      const conditions = [eq(generatedDocs.tenantId, tenantId)];
      if (input.dealId) conditions.push(eq(generatedDocs.dealId, input.dealId));
      if (input.loanId) conditions.push(eq(generatedDocs.loanId, input.loanId));

      return db.select().from(generatedDocs)
        .where(and(...conditions))
        .orderBy(desc(generatedDocs.createdAt));
    }),

  /** Generate a PDF from a previously generated document and return an S3 download URL */
  generatePdf: protectedProcedure
    .input(z.object({
      generatedDocId: z.number().int().positive(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const tenantId = ctx.user.tenantId!;
      if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });
      // Fetch the generated doc
      const [doc] = await db.select().from(generatedDocs)
        .where(and(eq(generatedDocs.id, input.generatedDocId), eq(generatedDocs.tenantId, tenantId)));
      if (!doc) throw new TRPCError({ code: "NOT_FOUND", message: "Generated document not found" });
      // Convert HTML to plain text for PDFKit rendering
      const plainText = htmlToText(doc.renderedHtml, {
        wordwrap: 100,
        selectors: [
          { selector: "h1", options: { uppercase: false } },
          { selector: "h2", options: { uppercase: false } },
          { selector: "h3", options: { uppercase: false } },
          { selector: "table", format: "dataTable" },
          { selector: "a", options: { ignoreHref: true } },
          { selector: "img", format: "skip" },
        ],
      });
      // Build PDF with PDFKit
      const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
        const pdfDoc = new PDFDocument({ margin: 50, size: "LETTER" });
        const chunks: Buffer[] = [];
        pdfDoc.on("data", (chunk: Buffer) => chunks.push(chunk));
        pdfDoc.on("end", () => resolve(Buffer.concat(chunks)));
        pdfDoc.on("error", reject);
        // Header bar
        const navy = "#1e3a5f";
        pdfDoc.rect(0, 0, pdfDoc.page.width, 72).fill(navy);
        pdfDoc.fillColor("#ffffff").fontSize(18).font("Helvetica-Bold")
          .text("LendAutomate", 50, 18);
        pdfDoc.fillColor("#93c5fd").fontSize(9).font("Helvetica")
          .text("Private Lending Platform", 50, 42);
        pdfDoc.fillColor("#ffffff").fontSize(12).font("Helvetica-Bold")
          .text(doc.name.toUpperCase(), pdfDoc.page.width - 230, 26, { width: 180, align: "right" });
        // Body
        pdfDoc.moveDown(4);
        pdfDoc.fillColor("#111827").fontSize(10).font("Helvetica");
        const sections = plainText.split(/\n{2,}/);
        for (const section of sections) {
          const trimmed = section.trim();
          if (!trimmed) continue;
          const lines = trimmed.split("\n");
          if (lines.length === 1 && trimmed.length < 80 && !trimmed.endsWith(".")) {
            pdfDoc.moveDown(0.5);
            pdfDoc.fontSize(11).font("Helvetica-Bold").fillColor("#1e3a5f")
              .text(trimmed, { continued: false });
            pdfDoc.fontSize(10).font("Helvetica").fillColor("#111827");
          } else {
            pdfDoc.text(trimmed, { lineGap: 2 });
            pdfDoc.moveDown(0.5);
          }
        }
        // Footer
        pdfDoc.fontSize(8).fillColor("#9ca3af")
          .text(
            `Generated by LendAutomate on ${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}`,
            50,
            pdfDoc.page.height - 40,
            { align: "center", width: pdfDoc.page.width - 100 }
          );
        pdfDoc.end();
      });
      // Upload to S3
      const safeName = doc.name.replace(/[^a-z0-9_\-]/gi, "_").slice(0, 80);
      const fileKey = `generated-docs/${tenantId}/${safeName}-${Date.now()}.pdf`;
      const { url } = await storagePut(fileKey, pdfBuffer, "application/pdf");
      // ── Broker CC: notify assigned broker(s) when a deal document is generated ──
      const dealId = doc.dealId;
      if (dealId) {
        try {
          // Check tenant email settings
          const [tsRow] = await db.select({ brokerSubmissionEmailsEnabled: tenantSettings.brokerSubmissionEmailsEnabled })
            .from(tenantSettings).where(eq(tenantSettings.tenantId, tenantId));
          if (tsRow?.brokerSubmissionEmailsEnabled) {
            // Get assigned brokers for this deal
            const brokerRows = await db
              .select({ email: brokers.email, firstName: brokers.firstName, lastName: brokers.lastName, statusEmailsOptOut: brokers.statusEmailsOptOut })
              .from(dealBrokerAssignments)
              .innerJoin(brokers, eq(dealBrokerAssignments.brokerId, brokers.id))
              .where(and(eq(dealBrokerAssignments.dealId, dealId), eq(dealBrokerAssignments.tenantId, tenantId)));
            const eligible = brokerRows.filter((b) => b.email && !b.statusEmailsOptOut);
            for (const broker of eligible) {
              const html = `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px">
                <h2 style="color:#1e3a5f;margin-bottom:8px">Document Ready: ${doc.name}</h2>
                <p>Hi ${broker.firstName},</p>
                <p>A new document has been generated for a deal you are associated with.</p>
                <p><strong>Document:</strong> ${doc.name}</p>
                <p><a href="${url}" style="display:inline-block;margin-top:12px;padding:10px 20px;background:#1e3a5f;color:#fff;border-radius:6px;text-decoration:none">Download PDF</a></p>
                <p style="margin-top:24px;font-size:12px;color:#6b7280">You are receiving this because you are assigned to this deal. To opt out of these notifications, update your preferences in the broker portal.</p>
              </div>`;
              await sendEmail({ to: broker.email!, subject: `Document Generated: ${doc.name}`, html }).catch(() => {/* non-critical */});
            }
          }
        } catch (e: any) {
          console.error("[DocTemplates] Failed to send broker CC emails:", e?.message);
        }
      }
      return { url, fileName: `${doc.name}.pdf` };
    }),
  /** Get the merge field catalogue (static, no DB needed) */
  getMergeFieldCatalogue: protectedProcedure.query(() => MERGE_FIELD_CATALOGUE),

  /** Seed default templates for the current tenant (idempotent — skips if already exists) */
  seedDefaultTemplates: protectedProcedure.mutation(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
    const tenantId = ctx.user.tenantId!;
    if (!tenantId) throw new TRPCError({ code: "FORBIDDEN" });

    const DEFAULT_TEMPLATES: Array<{
      name: string;
      category: "commitment_letter" | "loan_agreement" | "promissory_note" | "deed_of_trust" | "closing_disclosure" | "payoff_letter" | "extension_agreement" | "modification_agreement" | "forbearance_agreement" | "other";
      description: string;
      mergeFields: string[];
      bodyHtml: string;
    }> = [
      {
        name: "Payoff Letter",
        category: "payoff_letter",
        description: "Standard payoff letter with per diem, good-through date, and wire instructions.",
        mergeFields: ["loanNumber", "borrowerFullName", "propertyAddress", "payoffAmount", "perDiem", "goodThroughDate", "wireInstructions", "tenantName", "today"],
        bodyHtml: `<div style="font-family: Arial, sans-serif; max-width: 700px; margin: 0 auto; padding: 40px;">
  <div style="text-align: center; margin-bottom: 32px;">
    <h2 style="margin: 0; color: #1e3a5f;">{{lenderName}}</h2>
    <p style="margin: 4px 0; color: #6b7280;">PAYOFF STATEMENT</p>
  </div>
  <p><strong>Date:</strong> {{today}}</p>
  <p><strong>Loan Number:</strong> {{loanNumber}}</p>
  <p><strong>Borrower:</strong> {{borrowerFullName}}</p>
  <p>Dear {{borrowerFullName}},</p>
  <p>This letter confirms the payoff amount for the loan secured by <strong>{{propertyFullAddress}}</strong>.</p>
  <table style="width:100%;border-collapse:collapse;margin:24px 0;">
    <tr style="background:#f3f4f6;"><td style="padding:10px 16px;font-weight:bold;">Total Payoff Amount</td><td style="padding:10px 16px;text-align:right;font-weight:bold;color:#1e3a5f;">{{payoffAmount}}</td></tr>
    <tr><td style="padding:10px 16px;">Per Diem Interest</td><td style="padding:10px 16px;text-align:right;">{{perDiem}} / day</td></tr>
    <tr style="background:#f3f4f6;"><td style="padding:10px 16px;">Good Through Date</td><td style="padding:10px 16px;text-align:right;">{{goodThroughDate}}</td></tr>
  </table>
  <p>This payoff amount is valid through <strong>{{goodThroughDate}}</strong>. After this date, an additional per diem of <strong>{{perDiem}}</strong> will accrue per day.</p>
  <h3 style="margin-top:32px;color:#1e3a5f;">Wire Instructions</h3>
  <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:6px;padding:16px;">{{wireInstructions}}</div>
  <p style="margin-top:32px;">Upon receipt of the full payoff amount, we will release the lien within the timeframe required by applicable law.</p>
  <p style="margin-top:40px;">Sincerely,<br/><strong>{{lenderName}} Servicing Team</strong></p>
</div>`,
      },
      {
        name: "Commitment Letter",
        category: "commitment_letter",
        description: "Standard loan commitment letter with terms and conditions.",
        mergeFields: ["loanNumber", "borrowerFullName", "propertyFullAddress", "loanAmount", "interestRate", "termMonths", "originationFeePercent", "maturityDate", "lenderName", "today"],
        bodyHtml: `<div style="font-family: Arial, sans-serif; max-width: 700px; margin: 0 auto; padding: 40px;">
  <div style="text-align: center; margin-bottom: 32px;">
    <h2 style="margin: 0; color: #1e3a5f;">{{lenderName}}</h2>
    <p style="margin: 4px 0; color: #6b7280;">LOAN COMMITMENT LETTER</p>
  </div>
  <p><strong>Date:</strong> {{today}}</p>
  <p><strong>Loan Number:</strong> {{loanNumber}}</p>
  <p>Dear {{borrowerFullName}},</p>
  <p>We are pleased to inform you that your loan application has been approved subject to the following terms:</p>
  <table style="width:100%;border-collapse:collapse;margin:24px 0;">
    <tr style="background:#f3f4f6;"><td style="padding:10px 16px;font-weight:bold;">Property Address</td><td style="padding:10px 16px;">{{propertyFullAddress}}</td></tr>
    <tr><td style="padding:10px 16px;font-weight:bold;">Loan Amount</td><td style="padding:10px 16px;">{{loanAmount}}</td></tr>
    <tr style="background:#f3f4f6;"><td style="padding:10px 16px;font-weight:bold;">Interest Rate</td><td style="padding:10px 16px;">{{interestRate}} per annum</td></tr>
    <tr><td style="padding:10px 16px;font-weight:bold;">Term</td><td style="padding:10px 16px;">{{termMonths}} months</td></tr>
    <tr style="background:#f3f4f6;"><td style="padding:10px 16px;font-weight:bold;">Origination Fee</td><td style="padding:10px 16px;">{{originationFeePercent}}</td></tr>
    <tr><td style="padding:10px 16px;font-weight:bold;">Maturity Date</td><td style="padding:10px 16px;">{{maturityDate}}</td></tr>
  </table>
  <p>This commitment is subject to satisfactory completion of all pre-closing conditions.</p>
  <p style="margin-top:40px;">Sincerely,<br/><strong>{{lenderName}} Lending Team</strong></p>
</div>`,
      },
    ];

    let seeded = 0;
    for (const tpl of DEFAULT_TEMPLATES) {
      const existing = await db.select({ id: docTemplates.id })
        .from(docTemplates)
        .where(and(eq(docTemplates.tenantId, tenantId), eq(docTemplates.name, tpl.name)))
        .limit(1);
      if (existing.length > 0) continue;
      await db.insert(docTemplates).values({
        tenantId,
        name: tpl.name,
        description: tpl.description,
        category: tpl.category,
        bodyHtml: tpl.bodyHtml,
        mergeFields: tpl.mergeFields,
        isActive: true,
        isDefault: true,
        createdBy: ctx.user.id ? Number(ctx.user.id) : null,
      });
      seeded++;
    }
    return { seeded, total: DEFAULT_TEMPLATES.length };
  }),
});
