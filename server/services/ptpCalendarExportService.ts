/**
 * Feature AT — Collections PTP Calendar Export
 * Pure business logic for generating a valid .ics (iCalendar) file
 * from a list of upcoming promise-to-pay records.
 */

export interface PtpRecord {
  id: number;
  caseId: number;
  loanId: number;
  loanNumber: string | null;
  borrowerFirstName: string | null;
  borrowerLastName: string | null;
  promisedDate: string; // YYYY-MM-DD
  promisedAmount: string | null;
  status: string;
}

export interface PtpExportValidationResult {
  valid: boolean;
  error?: string;
}

export function validatePtpRecordsForExport(
  ptps: PtpRecord[]
): PtpExportValidationResult {
  if (!ptps || ptps.length === 0) {
    return { valid: false, error: "No PTP records to export (empty list)." };
  }
  for (const ptp of ptps) {
    if (!ptp.promisedDate) {
      return { valid: false, error: `PTP id=${ptp.id} is missing promisedDate.` };
    }
    if (!ptp.loanNumber) {
      return { valid: false, error: `PTP id=${ptp.id} is missing loanNumber.` };
    }
  }
  return { valid: true };
}

/**
 * Convert a YYYY-MM-DD string to iCalendar date format YYYYMMDD.
 */
function toIcsDate(dateStr: string): string {
  return dateStr.replace(/-/g, "");
}

/**
 * Escape special characters in iCalendar text values.
 */
function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

/**
 * Build a single VEVENT block for one PTP record.
 */
export function buildPtpCalendarEvent(ptp: PtpRecord): string {
  const dtStart = toIcsDate(ptp.promisedDate);
  // All-day event: DTEND is the next day
  const nextDay = new Date(ptp.promisedDate + "T00:00:00Z");
  nextDay.setUTCDate(nextDay.getUTCDate() + 1);
  const dtEnd = nextDay.toISOString().slice(0, 10).replace(/-/g, "");

  const borrowerName = [ptp.borrowerFirstName, ptp.borrowerLastName]
    .filter(Boolean)
    .join(" ");
  const summary = escapeIcsText(
    `PTP: ${ptp.loanNumber ?? "Unknown"} — ${borrowerName || "Unknown Borrower"}`
  );
  const rawAmount = ptp.promisedAmount ? parseFloat(ptp.promisedAmount) : null;
  const amount = rawAmount !== null
    ? `$${rawAmount.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`
    : "N/A";
  const description = escapeIcsText(
    `Loan: ${ptp.loanNumber ?? "N/A"}\nBorrower: ${borrowerName || "N/A"}\nPromised Amount: ${amount}\nStatus: ${ptp.status}`
  );
  const uid = `ptp-${ptp.id}-${ptp.caseId}@lendautomate.com`;

  return [
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTART;VALUE=DATE:${dtStart}`,
    `DTEND;VALUE=DATE:${dtEnd}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    "END:VEVENT",
  ].join("\r\n");
}

/**
 * Generate a complete .ics file content from a list of PTP records.
 */
export function generatePtpIcsContent(ptps: PtpRecord[]): string {
  const events = ptps.map(buildPtpCalendarEvent).join("\r\n");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//LendAutomate//PTP Calendar Export//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    events,
    "END:VCALENDAR",
  ].join("\r\n");
}
