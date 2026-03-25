/**
 * SMS Template Renderer
 * Priority 1 — Twilio SMS Automation
 *
 * Renders SMS templates with merge tags. Supported tags:
 *   {{borrower_name}}   — full name of the borrower
 *   {{loan_number}}     — loan or deal reference number
 *   {{amount_due}}      — formatted currency amount (USD)
 *   {{due_date}}        — formatted due date (MMM D, YYYY)
 *   {{days_overdue}}    — number of days overdue
 *   {{maturity_date}}   — formatted maturity date
 *   {{company_name}}    — lending company / tenant name
 */

export interface SmsTemplateContext {
  borrowerName?: string;
  loanNumber?: string;
  amountDue?: number;
  dueDate?: Date | null;
  daysOverdue?: number;
  maturityDate?: Date | null;
  companyName?: string;
}

const MERGE_TAG_PATTERN = /\{\{(\w+)\}\}/g;

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(amount);
}

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Render an SMS template string by replacing all merge tags with context values.
 * Unknown tags are left as-is (not replaced) so they are visible in logs.
 */
export function renderSmsTemplate(
  template: string,
  context: SmsTemplateContext
): string {
  const tagMap: Record<string, string> = {
    borrower_name: context.borrowerName ?? "Borrower",
    loan_number: context.loanNumber ?? "N/A",
    amount_due: context.amountDue != null ? formatCurrency(context.amountDue) : "N/A",
    due_date: context.dueDate ? formatDate(context.dueDate) : "N/A",
    days_overdue: context.daysOverdue != null ? String(context.daysOverdue) : "0",
    maturity_date: context.maturityDate ? formatDate(context.maturityDate) : "N/A",
    company_name: context.companyName ?? "Your Lender",
  };

  return template.replace(MERGE_TAG_PATTERN, (_match, tag: string) => {
    return tagMap[tag] ?? `{{${tag}}}`;
  });
}

/**
 * Validate that a template string contains only known merge tags.
 * Returns an array of unknown tag names found in the template.
 */
export function validateSmsTemplate(template: string): string[] {
  const knownTags = new Set([
    "borrower_name",
    "loan_number",
    "amount_due",
    "due_date",
    "days_overdue",
    "maturity_date",
    "company_name",
  ]);
  const unknownTags: string[] = [];
  for (const match of template.matchAll(MERGE_TAG_PATTERN)) {
    const tag = match[1];
    if (!knownTags.has(tag)) {
      unknownTags.push(tag);
    }
  }
  return unknownTags;
}

/**
 * Enforce TCPA-mandated opt-out footer.
 * Appends "Reply STOP to opt out." if not already present.
 */
export function ensureTcpaFooter(message: string): string {
  const footer = "Reply STOP to opt out.";
  if (message.includes("STOP")) return message;
  return `${message.trimEnd()} ${footer}`;
}
