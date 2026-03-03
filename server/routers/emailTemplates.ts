import { router, protectedProcedure } from "../_core/trpc";
import { z } from "zod";
import { getDb } from "../db";
import { sql } from "drizzle-orm";

/**
 * Email Templates Router
 * 
 * Handles CRUD operations for email templates used in statement generation
 * and other automated communications.
 */
export const emailTemplatesRouter = router({
  /**
   * Save or update an email template for a fund
   */
  saveTemplate: protectedProcedure
    .input(
      z.object({
        fundId: z.string(),
        templateType: z.enum(["statement", "reminder", "distribution", "capital_call"]),
        subject: z.string().min(1, "Subject is required"),
        bodyHTML: z.string().min(1, "Body is required"),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();

      // Check if template already exists
      const existing = await db.execute(
        sql`SELECT id FROM email_templates WHERE fundId = ${input.fundId} AND templateType = ${input.templateType}`
      );

      const templateId = existing.rows?.[0]?.id || `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

      if (existing.rows && existing.rows.length > 0) {
        // Update existing template
        await db.execute(
          sql`UPDATE email_templates 
              SET subject = ${input.subject}, 
                  bodyHTML = ${input.bodyHTML}, 
                  updatedAt = NOW()
              WHERE id = ${templateId}`
        );
      } else {
        // Create new template
        await db.execute(
          sql`INSERT INTO email_templates (id, fundId, templateType, subject, bodyHTML, createdAt, updatedAt)
              VALUES (${templateId}, ${input.fundId}, ${input.templateType}, ${input.subject}, ${input.bodyHTML}, NOW(), NOW())`
        );
      }

      return {
        success: true,
        templateId,
        message: "Template saved successfully",
      };
    }),

  /**
   * Get email template for a fund
   */
  getTemplate: protectedProcedure
    .input(
      z.object({
        fundId: z.string(),
        templateType: z.enum(["statement", "reminder", "distribution", "capital_call"]),
      })
    )
    .query(async ({ input }) => {
      const db = await getDb();

      const result = await db.execute(
        sql`SELECT id, fundId, templateType, subject, bodyHTML, createdAt, updatedAt 
            FROM email_templates 
            WHERE fundId = ${input.fundId} AND templateType = ${input.templateType}
            LIMIT 1`
      );

      if (!result.rows || result.rows.length === 0) {
        return null;
      }

      return result.rows[0];
    }),

  /**
   * Get all templates for a fund
   */
  getTemplatesByFund: protectedProcedure
    .input(z.object({ fundId: z.string() }))
    .query(async ({ input }) => {
      const db = await getDb();

      const result = await db.execute(
        sql`SELECT id, fundId, templateType, subject, bodyHTML, createdAt, updatedAt 
            FROM email_templates 
            WHERE fundId = ${input.fundId}
            ORDER BY templateType ASC`
      );

      return result.rows || [];
    }),

  /**
   * Delete an email template
   */
  deleteTemplate: protectedProcedure
    .input(
      z.object({
        fundId: z.string(),
        templateType: z.enum(["statement", "reminder", "distribution", "capital_call"]),
      })
    )
    .mutation(async ({ input }) => {
      const db = await getDb();

      await db.execute(
        sql`DELETE FROM email_templates 
            WHERE fundId = ${input.fundId} AND templateType = ${input.templateType}`
      );

      return {
        success: true,
        message: "Template deleted successfully",
      };
    }),

  /**
   * Get default template for a type
   */
  getDefaultTemplate: protectedProcedure
    .input(z.object({ templateType: z.enum(["statement", "reminder", "distribution", "capital_call"]) }))
    .query(async ({ input }) => {
      const defaults = {
        statement: {
          subject: "Your {{fundName}} Statement - {{statementPeriod}}",
          bodyHTML: `<h2>Dear {{investorName}},</h2>
<p>Please find attached your investment statement for {{fundName}} covering the period {{statementPeriodStart}} to {{statementPeriodEnd}}.</p>
<h3>Statement Summary</h3>
<ul>
  <li>Capital Contributed: {{capitalContributed}}</li>
  <li>Distributions: {{capitalDistributed}}</li>
  <li>Current NAV: {{currentNAV}}</li>
  <li>Total Return: {{totalReturn}}%</li>
  <li>IRR: {{irr}}%</li>
</ul>
<p>If you have any questions, please contact us.</p>
<p>Best regards,<br>{{lenderName}}</p>`,
        },
        reminder: {
          subject: "Reminder: {{fundName}} Statement Available",
          bodyHTML: `<h2>Dear {{investorName}},</h2>
<p>This is a reminder that your {{fundName}} statement for {{statementPeriod}} is now available in your investor portal.</p>
<p><a href="{{portalUrl}}">View Your Statement</a></p>
<p>Best regards,<br>{{lenderName}}</p>`,
        },
        distribution: {
          subject: "{{fundName}} Distribution Notification",
          bodyHTML: `<h2>Dear {{investorName}},</h2>
<p>You have received a distribution from {{fundName}}.</p>
<p><strong>Distribution Amount:</strong> {{distributionAmount}}</p>
<p><strong>Distribution Date:</strong> {{distributionDate}}</p>
<p>Details are available in your investor portal.</p>
<p>Best regards,<br>{{lenderName}}</p>`,
        },
        capital_call: {
          subject: "Capital Call: {{fundName}}",
          bodyHTML: `<h2>Dear {{investorName}},</h2>
<p>A capital call has been issued for {{fundName}}.</p>
<p><strong>Amount Due:</strong> {{capitalCallAmount}}</p>
<p><strong>Due Date:</strong> {{capitalCallDueDate}}</p>
<p>Please submit your capital contribution by the due date.</p>
<p>Best regards,<br>{{lenderName}}</p>`,
        },
      };

      return defaults[input.templateType as keyof typeof defaults] || null;
    }),
});
