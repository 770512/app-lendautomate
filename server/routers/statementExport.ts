import { z } from 'zod';
import { router, protectedProcedure } from '../_core/trpc';
import { generateStatementPDF, generateStatementEmailHTML } from '../services/pdfExport';
import { invokeLLM } from '../_core/llm';

/**
 * Statement Export Router
 * Handles PDF generation, email sending, and export functionality
 */

export const statementExportRouter = router({
  /**
   * Generate and download PDF for a single statement
   */
  downloadPDF: protectedProcedure
    .input(
      z.object({
        statementId: z.string(),
        fundName: z.string(),
        investorName: z.string(),
        statementDate: z.date(),
        statementPeriodStart: z.date(),
        statementPeriodEnd: z.date(),
        capitalContributed: z.number(),
        capitalDistributed: z.number(),
        currentNAV: z.number(),
        totalReturn: z.number(),
        irr: z.number(),
        distributionAmount: z.number().optional(),
        distributionDate: z.date().optional(),
        distributionType: z.string().optional(),
        capitalCallAmount: z.number().optional(),
        capitalCallDueDate: z.date().optional(),
        capitalCallStatus: z.string().optional(),
        taxableIncome: z.number().optional(),
        capitalGains: z.number().optional(),
        capitalLosses: z.number().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        const pdfResult = await generateStatementPDF({
          id: input.statementId,
          fundName: input.fundName,
          investorName: input.investorName,
          statementDate: input.statementDate,
          statementPeriodStart: input.statementPeriodStart,
          statementPeriodEnd: input.statementPeriodEnd,
          capitalContributed: input.capitalContributed,
          capitalDistributed: input.capitalDistributed,
          currentNAV: input.currentNAV,
          totalReturn: input.totalReturn,
          irr: input.irr,
          distributionAmount: input.distributionAmount,
          distributionDate: input.distributionDate,
          distributionType: input.distributionType,
          capitalCallAmount: input.capitalCallAmount,
          capitalCallDueDate: input.capitalCallDueDate,
          capitalCallStatus: input.capitalCallStatus,
          taxableIncome: input.taxableIncome,
          capitalGains: input.capitalGains,
          capitalLosses: input.capitalLosses,
        });

        return {
          success: true,
          url: pdfResult.url,
          key: pdfResult.key,
          filename: `statement-${input.statementId}.pdf`,
        };
      } catch (error) {
        console.error('Error generating PDF:', error);
        throw new Error(`Failed to generate PDF: ${error}`);
      }
    }),

  /**
   * Send statement via email to investor
   */
  sendViaEmail: protectedProcedure
    .input(
      z.object({
        statementId: z.string(),
        investorEmail: z.string().email(),
        investorName: z.string(),
        fundName: z.string(),
        statementDate: z.date(),
        statementPeriodStart: z.date(),
        statementPeriodEnd: z.date(),
        capitalContributed: z.number(),
        capitalDistributed: z.number(),
        currentNAV: z.number(),
        totalReturn: z.number(),
        irr: z.number(),
        pdfUrl: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        // Generate email HTML
        const emailHTML = generateStatementEmailHTML({
          id: input.statementId,
          fundName: input.fundName,
          investorName: input.investorName,
          statementDate: input.statementDate,
          statementPeriodStart: input.statementPeriodStart,
          statementPeriodEnd: input.statementPeriodEnd,
          capitalContributed: input.capitalContributed,
          capitalDistributed: input.capitalDistributed,
          currentNAV: input.currentNAV,
          totalReturn: input.totalReturn,
          irr: input.irr,
        });

        // Send email using Resend or SendGrid
        // This assumes the email service is configured via environment variables
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          },
          body: JSON.stringify({
            from: 'statements@lendautomate.com',
            to: input.investorEmail,
            subject: `Investment Statement - ${input.fundName} (${new Date(input.statementDate).toLocaleDateString()})`,
            html: emailHTML,
            attachments: input.pdfUrl
              ? [
                  {
                    filename: `statement-${input.statementId}.pdf`,
                    path: input.pdfUrl,
                  },
                ]
              : undefined,
          }),
        });

        if (!response.ok) {
          throw new Error(`Email service error: ${response.statusText}`);
        }

        const result = await response.json();

        return {
          success: true,
          messageId: result.id,
          sentAt: new Date(),
        };
      } catch (error) {
        console.error('Error sending email:', error);
        throw new Error(`Failed to send email: ${error}`);
      }
    }),

  /**
   * Export statements as CSV
   */
  exportAsCSV: protectedProcedure
    .input(
      z.object({
        statements: z.array(
          z.object({
            id: z.string(),
            fundName: z.string(),
            investorName: z.string(),
            statementDate: z.date(),
            currentNAV: z.number(),
            totalReturn: z.number(),
            irr: z.number(),
            status: z.string(),
          })
        ),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        // Generate CSV content
        const headers = ['Statement ID', 'Fund', 'Investor', 'Date', 'NAV', 'Return %', 'IRR %', 'Status'];
        const rows = input.statements.map((stmt) => [
          stmt.id,
          stmt.fundName,
          stmt.investorName,
          stmt.statementDate.toLocaleDateString(),
          stmt.currentNAV.toFixed(2),
          stmt.totalReturn.toFixed(2),
          stmt.irr.toFixed(2),
          stmt.status,
        ]);

        const csv = [headers, ...rows].map((row) => row.map((cell) => `"${cell}"`).join(',')).join('\n');

        // Store CSV in S3
        const { storagePut } = await import('../storage');
        const csvKey = `exports/statements-${Date.now()}.csv`;
        const result = await storagePut(csvKey, Buffer.from(csv, 'utf-8'), 'text/csv');

        return {
          success: true,
          url: result.url,
          key: result.key,
          filename: `statements-export.csv`,
        };
      } catch (error) {
        console.error('Error exporting CSV:', error);
        throw new Error(`Failed to export CSV: ${error}`);
      }
    }),

  /**
   * Generate batch PDFs for multiple statements
   */
  generateBatchPDFs: protectedProcedure
    .input(
      z.object({
        statements: z.array(
          z.object({
            id: z.string(),
            fundName: z.string(),
            investorName: z.string(),
            statementDate: z.date(),
            statementPeriodStart: z.date(),
            statementPeriodEnd: z.date(),
            capitalContributed: z.number(),
            capitalDistributed: z.number(),
            currentNAV: z.number(),
            totalReturn: z.number(),
            irr: z.number(),
          })
        ),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        const results = [];

        for (const stmt of input.statements) {
          try {
            const pdfResult = await generateStatementPDF({
              id: stmt.id,
              fundName: stmt.fundName,
              investorName: stmt.investorName,
              statementDate: stmt.statementDate,
              statementPeriodStart: stmt.statementPeriodStart,
              statementPeriodEnd: stmt.statementPeriodEnd,
              capitalContributed: stmt.capitalContributed,
              capitalDistributed: stmt.capitalDistributed,
              currentNAV: stmt.currentNAV,
              totalReturn: stmt.totalReturn,
              irr: stmt.irr,
            });

            results.push({
              statementId: stmt.id,
              success: true,
              url: pdfResult.url,
              key: pdfResult.key,
            });
          } catch (error) {
            results.push({
              statementId: stmt.id,
              success: false,
              error: error instanceof Error ? error.message : 'Unknown error',
            });
          }
        }

        const successCount = results.filter((r) => r.success).length;
        const failureCount = results.filter((r) => !r.success).length;

        return {
          success: failureCount === 0,
          total: results.length,
          successCount,
          failureCount,
          results,
        };
      } catch (error) {
        console.error('Error generating batch PDFs:', error);
        throw new Error(`Failed to generate batch PDFs: ${error}`);
      }
    }),
});
