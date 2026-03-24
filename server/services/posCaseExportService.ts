/**
 * Feature AJ: POS Case Export CSV Service
 *
 * Pure helpers for generating a CSV export of POS cases for compliance reporting.
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export interface PosCaseRow {
  id: number;
  loanNumber: string | null;
  borrowerName: string | null;
  stage: string;
  stageLabel: string;
  assignedToName: string | null;
  propertyAddress: string | null;
  outstandingBalance: number | null;
  stageEnteredAt: number | null; // Unix ms
  createdAt: number; // Unix ms
  status: string;
}

// ─── CSV helpers ──────────────────────────────────────────────────────────────

function escapeField(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  // Quote if contains comma, double-quote, or newline
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatTimestamp(ms: number | null | undefined): string {
  if (!ms) return "";
  return new Date(ms).toISOString().split("T")[0]; // YYYY-MM-DD
}

// ─── buildPosCaseCsv ──────────────────────────────────────────────────────────

const HEADERS = [
  "Case ID",
  "Loan Number",
  "Borrower",
  "Stage",
  "Status",
  "Assigned Officer",
  "Property Address",
  "Outstanding Balance",
  "Stage Entered Date",
  "Created Date",
];

export function buildPosCaseCsv(cases: PosCaseRow[]): string {
  const headerRow = HEADERS.join(",");

  const dataRows = cases.map(c => {
    const fields = [
      c.id,
      c.loanNumber,
      c.borrowerName,
      c.stageLabel,
      c.status,
      c.assignedToName,
      c.propertyAddress,
      c.outstandingBalance,
      formatTimestamp(c.stageEnteredAt),
      formatTimestamp(c.createdAt),
    ];
    return fields.map(escapeField).join(",");
  });

  return [headerRow, ...dataRows].join("\n");
}

// ─── parsePosCsvRow ───────────────────────────────────────────────────────────

/**
 * Parses a CSV string produced by buildPosCaseCsv back into an array of objects.
 * Used for round-trip testing.
 */
export function parsePosCsvRow(csv: string): Record<string, string>[] {
  const lines = csv.split("\n").filter(l => l.trim().length > 0);
  if (lines.length < 2) return [];

  const headers = lines[0].split(",");

  return lines.slice(1).map(line => {
    // Simple CSV parser (handles quoted fields)
    const values: string[] = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        values.push(current);
        current = "";
      } else {
        current += ch;
      }
    }
    values.push(current);

    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = values[idx] ?? "";
    });
    return row;
  });
}

// ─── getPosCsvFilename ────────────────────────────────────────────────────────

/**
 * Generates a timestamped filename for the CSV download.
 */
export function getPosCsvFilename(stageFilter?: string): string {
  const date = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
  const stagePart = stageFilter ? `_${stageFilter}` : "";
  return `pos_cases${stagePart}_${date}.csv`;
}
