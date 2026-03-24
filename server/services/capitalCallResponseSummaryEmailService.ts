/**
 * Feature AW: Capital Call Response Summary Email to Admin
 * Builds the summary email sent to the tenant admin once all investors have
 * responded to a capital call.
 */

export interface InvestorInfo {
  id: number;
  investorName: string;
  investorEmail: string;
}

export interface ResponseInfo {
  investorId: number;
  decision: "commit" | "decline";
  amountCommitted: string;
  respondedAt?: number;
}

export interface CapitalCallSummaryInput {
  callId: number;
  referenceCode: string;
  amountCalled: number;
  dueDate: string;
  investors: InvestorInfo[];
  responses: ResponseInfo[];
  adminEmail: string;
  tenantName: string;
}

export interface SummaryEmail {
  to: string;
  subject: string;
  html: string;
}

/**
 * Returns true when every investor in the list has a corresponding response.
 */
export function checkAllInvestorsResponded(
  investors: InvestorInfo[],
  responses: ResponseInfo[]
): boolean {
  if (investors.length === 0) return true;
  const respondedIds = new Set(responses.map((r) => r.investorId));
  return investors.every((inv) => respondedIds.has(inv.id));
}

/**
 * Builds the summary email HTML and metadata.
 */
export function buildCapitalCallSummaryEmail(input: CapitalCallSummaryInput): SummaryEmail {
  const {
    referenceCode,
    amountCalled,
    dueDate,
    investors,
    responses,
    adminEmail,
    tenantName,
  } = input;

  const responseMap = new Map(responses.map((r) => [r.investorId, r]));

  // Aggregate totals
  let totalCommitted = 0;
  let declinedCount = 0;
  let nonResponses = 0;

  for (const inv of investors) {
    const resp = responseMap.get(inv.id);
    if (!resp) {
      nonResponses++;
    } else if (resp.decision === "commit") {
      totalCommitted += parseFloat(resp.amountCommitted) || 0;
    } else {
      declinedCount++;
    }
  }

  const shortfall = amountCalled - totalCommitted;
  const fullyFunded = totalCommitted >= amountCalled;

  // Format numbers with commas
  function fmt(n: number): string {
    const parts = Math.round(n).toString().split("");
    const result: string[] = [];
    parts.reverse().forEach((d, i) => {
      if (i > 0 && i % 3 === 0) result.push(",");
      result.push(d);
    });
    return result.reverse().join("");
  }

  // Build investor rows
  const rows = investors
    .map((inv) => {
      const resp = responseMap.get(inv.id);
      const decision = resp ? resp.decision : "no response";
      const amount =
        resp && resp.decision === "commit"
          ? `$${fmt(parseFloat(resp.amountCommitted) || 0)}`
          : "—";
      return `<tr>
        <td style="padding:6px 12px;border-bottom:1px solid #e5e7eb;">${inv.investorName}</td>
        <td style="padding:6px 12px;border-bottom:1px solid #e5e7eb;">${decision}</td>
        <td style="padding:6px 12px;border-bottom:1px solid #e5e7eb;">${amount}</td>
      </tr>`;
    })
    .join("\n");

  const statusBadge = fullyFunded
    ? `<span style="color:#16a34a;font-weight:bold;">✓ Fully Funded</span>`
    : `<span style="color:#dc2626;font-weight:bold;">⚠ Shortfall of $${fmt(shortfall)}</span>`;

  const html = `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"></head>
<body style="font-family:Arial,sans-serif;color:#1f2937;max-width:640px;margin:0 auto;padding:24px;">
  <h2 style="color:#1e3a5f;">${tenantName} — Capital Call Response Summary</h2>
  <p>All investors have responded to capital call <strong>${referenceCode}</strong>.</p>
  <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
    <tr>
      <td style="padding:6px 12px;background:#f3f4f6;font-weight:bold;">Reference</td>
      <td style="padding:6px 12px;">${referenceCode}</td>
    </tr>
    <tr>
      <td style="padding:6px 12px;background:#f3f4f6;font-weight:bold;">Due Date</td>
      <td style="padding:6px 12px;">${dueDate}</td>
    </tr>
    <tr>
      <td style="padding:6px 12px;background:#f3f4f6;font-weight:bold;">Amount Called</td>
      <td style="padding:6px 12px;">$${fmt(amountCalled)}</td>
    </tr>
    <tr>
      <td style="padding:6px 12px;background:#f3f4f6;font-weight:bold;">Total Committed</td>
      <td style="padding:6px 12px;">$${fmt(totalCommitted)}</td>
    </tr>
    <tr>
      <td style="padding:6px 12px;background:#f3f4f6;font-weight:bold;">Declined</td>
      <td style="padding:6px 12px;">${declinedCount} investor${declinedCount !== 1 ? "s" : ""}</td>
    </tr>
    <tr>
      <td style="padding:6px 12px;background:#f3f4f6;font-weight:bold;">Status</td>
      <td style="padding:6px 12px;">${statusBadge}</td>
    </tr>
  </table>
  <h3 style="color:#1e3a5f;">Investor Responses</h3>
  <table style="width:100%;border-collapse:collapse;">
    <thead>
      <tr style="background:#f3f4f6;">
        <th style="padding:8px 12px;text-align:left;">Investor</th>
        <th style="padding:8px 12px;text-align:left;">Decision</th>
        <th style="padding:8px 12px;text-align:left;">Amount</th>
      </tr>
    </thead>
    <tbody>
      ${rows}
    </tbody>
  </table>
  ${nonResponses > 0 ? `<p style="color:#f59e0b;margin-top:16px;">⚠ ${nonResponses} investor${nonResponses !== 1 ? "s" : ""} did not respond.</p>` : ""}
  <p style="color:#6b7280;font-size:12px;margin-top:24px;">This is an automated summary from ${tenantName}.</p>
</body>
</html>`;

  return {
    to: adminEmail,
    subject: `Capital Call Summary — ${referenceCode} — All Responses Received`,
    html,
  };
}
