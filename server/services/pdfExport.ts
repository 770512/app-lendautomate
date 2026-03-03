import { storagePut } from '../storage';

/**
 * PDF Export Service
 * Handles generation and storage of investor statement PDFs
 */

interface StatementData {
  id: string;
  fundName: string;
  investorName: string;
  statementDate: Date;
  statementPeriodStart: Date;
  statementPeriodEnd: Date;
  capitalContributed: number;
  capitalDistributed: number;
  currentNAV: number;
  totalReturn: number;
  irr: number;
  distributionAmount?: number;
  distributionDate?: Date;
  distributionType?: string;
  capitalCallAmount?: number;
  capitalCallDueDate?: Date;
  capitalCallStatus?: string;
  taxableIncome?: number;
  capitalGains?: number;
  capitalLosses?: number;
}

/**
 * Generate HTML for investor statement PDF
 */
function generateStatementHTML(data: StatementData): string {
  const formatCurrency = (amount: number) =>
    `$${amount.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

  const formatDate = (date: Date) => date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  const formatPercentage = (value: number) => `${value.toFixed(2)}%`;

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
          color: #1f2937;
          line-height: 1.6;
          background: #ffffff;
        }
        .container {
          max-width: 8.5in;
          height: 11in;
          margin: 0 auto;
          padding: 0.75in;
          background: white;
          box-shadow: 0 0 10px rgba(0, 0, 0, 0.1);
        }
        .header {
          border-bottom: 2px solid #1e40af;
          padding-bottom: 1rem;
          margin-bottom: 2rem;
        }
        .header-title {
          font-size: 24px;
          font-weight: bold;
          color: #1e40af;
          margin-bottom: 0.5rem;
        }
        .header-subtitle {
          font-size: 14px;
          color: #6b7280;
        }
        .statement-info {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1rem;
          margin-bottom: 2rem;
          font-size: 13px;
        }
        .info-item {
          background: #f9fafb;
          padding: 0.75rem;
          border-radius: 4px;
        }
        .info-label {
          color: #6b7280;
          font-weight: 600;
          margin-bottom: 0.25rem;
        }
        .info-value {
          color: #1f2937;
          font-size: 14px;
        }
        .metrics-grid {
          display: grid;
          grid-template-columns: 1fr 1fr 1fr;
          gap: 1rem;
          margin-bottom: 2rem;
        }
        .metric-card {
          background: linear-gradient(135deg, #1e40af 0%, #1e3a8a 100%);
          color: white;
          padding: 1rem;
          border-radius: 6px;
          text-align: center;
        }
        .metric-label {
          font-size: 12px;
          opacity: 0.9;
          margin-bottom: 0.5rem;
        }
        .metric-value {
          font-size: 20px;
          font-weight: bold;
        }
        .section {
          margin-bottom: 1.5rem;
        }
        .section-title {
          font-size: 14px;
          font-weight: 700;
          color: #1f2937;
          border-bottom: 1px solid #e5e7eb;
          padding-bottom: 0.5rem;
          margin-bottom: 1rem;
        }
        .section-content {
          font-size: 13px;
        }
        .row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1rem;
          margin-bottom: 0.75rem;
        }
        .row-item {
          display: flex;
          justify-content: space-between;
          padding: 0.5rem 0;
          border-bottom: 1px solid #f3f4f6;
        }
        .row-label {
          color: #6b7280;
        }
        .row-value {
          font-weight: 600;
          color: #1f2937;
        }
        .distribution-box {
          background: #ecfdf5;
          border: 1px solid #86efac;
          border-radius: 4px;
          padding: 0.75rem;
          margin-bottom: 0.75rem;
        }
        .capital-call-box {
          background: #fef3c7;
          border: 1px solid #fcd34d;
          border-radius: 4px;
          padding: 0.75rem;
          margin-bottom: 0.75rem;
        }
        .footer {
          margin-top: 2rem;
          padding-top: 1rem;
          border-top: 1px solid #e5e7eb;
          font-size: 11px;
          color: #9ca3af;
          text-align: center;
        }
        .page-break {
          page-break-after: always;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <!-- Header -->
        <div class="header">
          <div class="header-title">Investment Statement</div>
          <div class="header-subtitle">${data.fundName}</div>
        </div>

        <!-- Statement Information -->
        <div class="statement-info">
          <div class="info-item">
            <div class="info-label">Investor Name</div>
            <div class="info-value">${data.investorName}</div>
          </div>
          <div class="info-item">
            <div class="info-label">Statement Date</div>
            <div class="info-value">${formatDate(data.statementDate)}</div>
          </div>
          <div class="info-item">
            <div class="info-label">Period</div>
            <div class="info-value">${formatDate(data.statementPeriodStart)} - ${formatDate(data.statementPeriodEnd)}</div>
          </div>
          <div class="info-item">
            <div class="info-label">Statement ID</div>
            <div class="info-value">${data.id}</div>
          </div>
        </div>

        <!-- Key Metrics -->
        <div class="metrics-grid">
          <div class="metric-card">
            <div class="metric-label">Current NAV</div>
            <div class="metric-value">${formatCurrency(data.currentNAV)}</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">Total Return</div>
            <div class="metric-value">${formatPercentage(data.totalReturn)}</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">IRR</div>
            <div class="metric-value">${formatPercentage(data.irr)}</div>
          </div>
        </div>

        <!-- Capital Summary -->
        <div class="section">
          <div class="section-title">Capital Summary</div>
          <div class="section-content">
            <div class="row">
              <div class="row-item">
                <span class="row-label">Capital Contributed</span>
                <span class="row-value">${formatCurrency(data.capitalContributed)}</span>
              </div>
              <div class="row-item">
                <span class="row-label">Capital Distributed</span>
                <span class="row-value">${formatCurrency(data.capitalDistributed)}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Distributions -->
        ${
          data.distributionAmount
            ? `
        <div class="section">
          <div class="section-title">Distributions</div>
          <div class="distribution-box">
            <div class="row-item">
              <span class="row-label">Distribution Type</span>
              <span class="row-value">${data.distributionType || 'N/A'}</span>
            </div>
            <div class="row-item">
              <span class="row-label">Amount</span>
              <span class="row-value">${formatCurrency(data.distributionAmount)}</span>
            </div>
            <div class="row-item">
              <span class="row-label">Date</span>
              <span class="row-value">${data.distributionDate ? formatDate(data.distributionDate) : 'N/A'}</span>
            </div>
          </div>
        </div>
        `
            : ''
        }

        <!-- Capital Calls -->
        ${
          data.capitalCallAmount
            ? `
        <div class="section">
          <div class="section-title">Capital Calls</div>
          <div class="capital-call-box">
            <div class="row-item">
              <span class="row-label">Amount Due</span>
              <span class="row-value">${formatCurrency(data.capitalCallAmount)}</span>
            </div>
            <div class="row-item">
              <span class="row-label">Due Date</span>
              <span class="row-value">${data.capitalCallDueDate ? formatDate(data.capitalCallDueDate) : 'N/A'}</span>
            </div>
            <div class="row-item">
              <span class="row-label">Status</span>
              <span class="row-value">${data.capitalCallStatus || 'Pending'}</span>
            </div>
          </div>
        </div>
        `
            : ''
        }

        <!-- Tax Information -->
        ${
          data.taxableIncome || data.capitalGains || data.capitalLosses
            ? `
        <div class="section">
          <div class="section-title">Tax Information</div>
          <div class="section-content">
            ${
              data.taxableIncome
                ? `
            <div class="row-item">
              <span class="row-label">Taxable Income</span>
              <span class="row-value">${formatCurrency(data.taxableIncome)}</span>
            </div>
            `
                : ''
            }
            ${
              data.capitalGains
                ? `
            <div class="row-item">
              <span class="row-label">Capital Gains</span>
              <span class="row-value">${formatCurrency(data.capitalGains)}</span>
            </div>
            `
                : ''
            }
            ${
              data.capitalLosses
                ? `
            <div class="row-item">
              <span class="row-label">Capital Losses</span>
              <span class="row-value">${formatCurrency(data.capitalLosses)}</span>
            </div>
            `
                : ''
            }
          </div>
        </div>
        `
            : ''
        }

        <!-- Footer -->
        <div class="footer">
          <p>This statement is confidential and intended solely for the investor. © LendAutomate</p>
        </div>
      </div>
    </body>
    </html>
  `;
}

/**
 * Generate and store PDF for investor statement
 */
export async function generateStatementPDF(statementData: StatementData): Promise<{ url: string; key: string }> {
  try {
    // Generate HTML
    const html = generateStatementHTML(statementData);

    // Convert HTML to PDF using weasyprint or similar
    // For now, we'll store the HTML and return a placeholder
    // In production, use a library like puppeteer or weasyprint

    const pdfKey = `statements/${statementData.id}-${Date.now()}.pdf`;

    // TODO: Convert HTML to PDF buffer
    // const pdfBuffer = await htmlToPdf(html);

    // For demonstration, we'll store the HTML as a text file
    const htmlBuffer = Buffer.from(html, 'utf-8');

    const result = await storagePut(pdfKey, htmlBuffer, 'application/pdf');

    return {
      url: result.url,
      key: result.key,
    };
  } catch (error) {
    console.error('Error generating statement PDF:', error);
    throw new Error(`Failed to generate statement PDF: ${error}`);
  }
}

/**
 * Generate email-friendly HTML version of statement
 */
export function generateStatementEmailHTML(statementData: StatementData): string {
  const formatCurrency = (amount: number) =>
    `$${amount.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

  const formatDate = (date: Date) => date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  const formatPercentage = (value: number) => `${value.toFixed(2)}%`;

  return `
    <html>
    <head>
      <style>
        body { font-family: Arial, sans-serif; color: #333; }
        .container { max-width: 600px; margin: 0 auto; }
        .header { background: #1e40af; color: white; padding: 20px; border-radius: 4px 4px 0 0; }
        .content { background: #f9fafb; padding: 20px; border-radius: 0 0 4px 4px; }
        .metric { display: inline-block; width: 30%; margin: 10px 1.5%; text-align: center; }
        .metric-value { font-size: 24px; font-weight: bold; color: #1e40af; }
        .metric-label { font-size: 12px; color: #6b7280; }
        .section { margin: 20px 0; }
        .section-title { font-weight: bold; border-bottom: 1px solid #e5e7eb; padding-bottom: 10px; }
        .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e5e7eb; }
        .button { background: #1e40af; color: white; padding: 10px 20px; text-decoration: none; border-radius: 4px; display: inline-block; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1 style="margin: 0;">Investment Statement</h1>
          <p style="margin: 5px 0 0 0;">${statementData.fundName}</p>
        </div>
        <div class="content">
          <p>Dear ${statementData.investorName},</p>
          <p>Your investment statement for the period ending ${formatDate(statementData.statementPeriodEnd)} is now available.</p>

          <div style="text-align: center; margin: 20px 0;">
            <div class="metric">
              <div class="metric-value">${formatCurrency(statementData.currentNAV)}</div>
              <div class="metric-label">Current NAV</div>
            </div>
            <div class="metric">
              <div class="metric-value">${formatPercentage(statementData.totalReturn)}</div>
              <div class="metric-label">Total Return</div>
            </div>
            <div class="metric">
              <div class="metric-value">${formatPercentage(statementData.irr)}</div>
              <div class="metric-label">IRR</div>
            </div>
          </div>

          <div class="section">
            <div class="section-title">Capital Summary</div>
            <div class="row">
              <span>Capital Contributed</span>
              <strong>${formatCurrency(statementData.capitalContributed)}</strong>
            </div>
            <div class="row">
              <span>Capital Distributed</span>
              <strong>${formatCurrency(statementData.capitalDistributed)}</strong>
            </div>
          </div>

          <p style="text-align: center; margin: 30px 0;">
            <a href="#" class="button">View Full Statement</a>
          </p>

          <p style="font-size: 12px; color: #6b7280; margin-top: 30px;">
            This email contains confidential information. If you have any questions, please contact our investor relations team.
          </p>
        </div>
      </div>
    </body>
    </html>
  `;
}
