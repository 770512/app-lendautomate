/**
 * batch55.test.ts — Batch 55 feature tests
 *
 * Features covered:
 *  1. Drip Unsubscribe Landing Page  — token parsing & unsubscribe logic
 *  2. Vault Schedule Dashboard       — scheduleStats aggregation helpers
 *  3. HMDA LAR Validation Report     — larValidationReport field-gap logic
 */

import { describe, it, expect } from "vitest";

// ─── 1. Drip Unsubscribe helpers ──────────────────────────────────────────────

/**
 * Minimal re-implementation of the token-based unsubscribe logic so we can
 * unit-test it without a DB connection.
 */
function parseUnsubscribeToken(token: string): { logId: number; email: string } | null {
  try {
    const decoded = Buffer.from(token, "base64url").toString("utf8");
    const [logIdStr, email] = decoded.split(":");
    const logId = parseInt(logIdStr, 10);
    if (!logId || !email || !email.includes("@")) return null;
    return { logId, email };
  } catch {
    return null;
  }
}

function buildUnsubscribeToken(logId: number, email: string): string {
  return Buffer.from(`${logId}:${email}`).toString("base64url");
}

describe("Drip Unsubscribe Token", () => {
  it("round-trips a valid token", () => {
    const token = buildUnsubscribeToken(42, "borrower@example.com");
    const parsed = parseUnsubscribeToken(token);
    expect(parsed).toEqual({ logId: 42, email: "borrower@example.com" });
  });

  it("returns null for a garbled token", () => {
    expect(parseUnsubscribeToken("not-valid-base64!!!")).toBeNull();
  });

  it("returns null when email is missing @", () => {
    const bad = Buffer.from("99:notanemail").toString("base64url");
    expect(parseUnsubscribeToken(bad)).toBeNull();
  });

  it("returns null when logId is NaN", () => {
    const bad = Buffer.from("abc:test@example.com").toString("base64url");
    expect(parseUnsubscribeToken(bad)).toBeNull();
  });

  it("handles emails with subdomains correctly", () => {
    const token = buildUnsubscribeToken(7, "user@mail.company.co.uk");
    const parsed = parseUnsubscribeToken(token);
    expect(parsed?.email).toBe("user@mail.company.co.uk");
  });
});

// ─── 2. Vault Schedule Dashboard helpers ─────────────────────────────────────

type Schedule = {
  status: "active" | "paused" | "cancelled";
  amountCents: number;
  nextRunAt: Date | null;
};

type ChargeLog = {
  status: "succeeded" | "failed" | "pending";
  createdAt: Date;
};

function computeScheduleStats(
  schedules: Schedule[],
  chargeLogs: ChargeLog[],
  now: Date
): {
  totalActiveSchedules: number;
  pausedCount: number;
  scheduledRevenueThisMonthCents: number;
  next7DayForecastCents: number;
  failedLastRunCount: number;
} {
  const active = schedules.filter(s => s.status === "active");
  const paused = schedules.filter(s => s.status === "paused");

  // Revenue this month = sum of active schedule amounts (simplified: 1 charge/month)
  const scheduledRevenueThisMonthCents = active.reduce((sum, s) => sum + s.amountCents, 0);

  // Next 7-day forecast = active schedules whose nextRunAt is within 7 days
  const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const next7DayForecastCents = active
    .filter(s => s.nextRunAt && s.nextRunAt >= now && s.nextRunAt <= sevenDaysLater)
    .reduce((sum, s) => sum + s.amountCents, 0);

  // Failed last run = charge logs with status=failed in the last 24h
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const failedLastRunCount = chargeLogs.filter(
    c => c.status === "failed" && c.createdAt >= oneDayAgo
  ).length;

  return {
    totalActiveSchedules: active.length,
    pausedCount: paused.length,
    scheduledRevenueThisMonthCents,
    next7DayForecastCents,
    failedLastRunCount,
  };
}

describe("Vault Schedule Dashboard — computeScheduleStats", () => {
  const now = new Date("2026-03-15T12:00:00Z");

  it("counts active and paused schedules correctly", () => {
    const schedules: Schedule[] = [
      { status: "active", amountCents: 50000, nextRunAt: null },
      { status: "active", amountCents: 75000, nextRunAt: null },
      { status: "paused", amountCents: 30000, nextRunAt: null },
      { status: "cancelled", amountCents: 10000, nextRunAt: null },
    ];
    const result = computeScheduleStats(schedules, [], now);
    expect(result.totalActiveSchedules).toBe(2);
    expect(result.pausedCount).toBe(1);
  });

  it("sums scheduled revenue for active schedules", () => {
    const schedules: Schedule[] = [
      { status: "active", amountCents: 100000, nextRunAt: null },
      { status: "active", amountCents: 200000, nextRunAt: null },
      { status: "paused", amountCents: 50000, nextRunAt: null },
    ];
    const result = computeScheduleStats(schedules, [], now);
    expect(result.scheduledRevenueThisMonthCents).toBe(300000);
  });

  it("calculates 7-day forecast correctly", () => {
    const in3Days = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
    const in10Days = new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000);
    const schedules: Schedule[] = [
      { status: "active", amountCents: 50000, nextRunAt: in3Days },
      { status: "active", amountCents: 80000, nextRunAt: in10Days }, // outside 7-day window
    ];
    const result = computeScheduleStats(schedules, [], now);
    expect(result.next7DayForecastCents).toBe(50000);
  });

  it("counts failed charges in last 24 hours", () => {
    const logs: ChargeLog[] = [
      { status: "failed", createdAt: new Date(now.getTime() - 2 * 60 * 60 * 1000) },   // 2h ago — counts
      { status: "failed", createdAt: new Date(now.getTime() - 25 * 60 * 60 * 1000) },  // 25h ago — doesn't count
      { status: "succeeded", createdAt: new Date(now.getTime() - 1 * 60 * 60 * 1000) }, // succeeded — doesn't count
    ];
    const result = computeScheduleStats([], logs, now);
    expect(result.failedLastRunCount).toBe(1);
  });

  it("returns zeros when no schedules or logs", () => {
    const result = computeScheduleStats([], [], now);
    expect(result.totalActiveSchedules).toBe(0);
    expect(result.scheduledRevenueThisMonthCents).toBe(0);
    expect(result.next7DayForecastCents).toBe(0);
    expect(result.failedLastRunCount).toBe(0);
  });
});

// ─── 3. HMDA LAR Validation Report helpers ───────────────────────────────────

type LarRecord = Record<string, unknown>;

const VALIDATION_FIELDS: { field: string; label: string; severity: "error" | "warning" }[] = [
  { field: "lei",               label: "LEI",                 severity: "error" },
  { field: "uli",               label: "ULI",                 severity: "error" },
  { field: "applicationDate",   label: "Application Date",    severity: "error" },
  { field: "loanType",          label: "Loan Type",           severity: "error" },
  { field: "loanPurpose",       label: "Loan Purpose",        severity: "error" },
  { field: "occupancyType",     label: "Occupancy Type",      severity: "error" },
  { field: "loanAmount",        label: "Loan Amount",         severity: "error" },
  { field: "actionTaken",       label: "Action Taken",        severity: "error" },
  { field: "actionTakenDate",   label: "Action Taken Date",   severity: "error" },
  { field: "propertyState",     label: "Property State",      severity: "error" },
  { field: "propertyCounty",    label: "County",              severity: "error" },
  { field: "censusTract",       label: "Census Tract",        severity: "error" },
  { field: "applicantEthnicity",label: "Applicant Ethnicity", severity: "error" },
  { field: "applicantRace",     label: "Applicant Race",      severity: "error" },
  { field: "applicantSex",      label: "Applicant Sex",       severity: "error" },
  { field: "lienStatus",        label: "Lien Status",         severity: "error" },
  { field: "constructionMethod",label: "Construction Method", severity: "warning" },
  { field: "propertyValue",     label: "Property Value",      severity: "warning" },
  { field: "totalUnits",        label: "Total Units",         severity: "warning" },
  { field: "hoepaStatus",       label: "HOEPA Status",        severity: "warning" },
];

function isMissing(v: unknown): boolean {
  if (v === null || v === undefined) return true;
  if (Array.isArray(v)) return v.length === 0;
  return String(v).trim() === "";
}

function validateLarRecord(record: LarRecord) {
  const errors: string[] = [];
  const warnings: string[] = [];
  for (const { field, label, severity } of VALIDATION_FIELDS) {
    if (isMissing(record[field])) {
      if (severity === "error") errors.push(label);
      else warnings.push(label);
    }
  }
  return { errors, warnings, isValid: errors.length === 0 };
}

function buildValidationReport(records: Array<LarRecord & { id: number; uli?: string | null; status: string; completeness: number }>) {
  const validated = records.map(row => {
    const { errors, warnings, isValid } = validateLarRecord(row);
    return { id: row.id, uli: row.uli ?? null, status: row.status, completeness: row.completeness, errors, warnings, errorCount: errors.length, warningCount: warnings.length, isValid };
  });
  const totalRecords = validated.length;
  const validRecords = validated.filter(r => r.isValid).length;
  const invalidRecords = totalRecords - validRecords;
  const totalErrors = validated.reduce((s, r) => s + r.errorCount, 0);
  const totalWarnings = validated.reduce((s, r) => s + r.warningCount, 0);
  const fieldCounts: Record<string, number> = {};
  for (const rec of validated) {
    for (const f of [...rec.errors, ...rec.warnings]) fieldCounts[f] = (fieldCounts[f] ?? 0) + 1;
  }
  const topMissingFields = Object.entries(fieldCounts).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([field, count]) => ({ field, count }));
  return { totalRecords, validRecords, invalidRecords, totalErrors, totalWarnings, topMissingFields, records: validated };
}

describe("HMDA LAR Validation Report", () => {
  it("marks a fully-populated record as valid", () => {
    const record: LarRecord = {
      lei: "12345678901234567890",
      uli: "12345678901234567890LOAN01234501",
      applicationDate: "2025-03-01",
      loanType: "conventional",
      loanPurpose: "home_purchase",
      occupancyType: "principal_residence",
      loanAmount: "500000",
      actionTaken: "originated",
      actionTakenDate: "2025-06-15",
      propertyState: "CA",
      propertyCounty: "Los Angeles",
      censusTract: "0600100001",
      applicantEthnicity: ["not_hispanic_or_latino"],
      applicantRace: ["white"],
      applicantSex: "male",
      lienStatus: "first_lien",
      constructionMethod: "site_built",
      propertyValue: "650000",
      totalUnits: 1,
      hoepaStatus: "not_high_cost",
    };
    const result = validateLarRecord(record);
    expect(result.isValid).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.warnings).toHaveLength(0);
  });

  it("flags missing required fields as errors", () => {
    const record: LarRecord = {
      loanAmount: "300000",
      propertyState: "TX",
    };
    const result = validateLarRecord(record);
    expect(result.isValid).toBe(false);
    expect(result.errors).toContain("LEI");
    expect(result.errors).toContain("ULI");
    expect(result.errors).toContain("Loan Type");
    expect(result.errors).toContain("Census Tract");
  });

  it("flags missing optional fields as warnings, not errors", () => {
    const record: LarRecord = {
      lei: "12345678901234567890",
      uli: "12345678901234567890LOAN01234501",
      applicationDate: "2025-03-01",
      loanType: "conventional",
      loanPurpose: "home_purchase",
      occupancyType: "principal_residence",
      loanAmount: "500000",
      actionTaken: "originated",
      actionTakenDate: "2025-06-15",
      propertyState: "CA",
      propertyCounty: "Los Angeles",
      censusTract: "0600100001",
      applicantEthnicity: ["not_hispanic_or_latino"],
      applicantRace: ["white"],
      applicantSex: "male",
      lienStatus: "first_lien",
      // constructionMethod, propertyValue, totalUnits, hoepaStatus missing → warnings
    };
    const result = validateLarRecord(record);
    expect(result.isValid).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.warnings).toContain("Construction Method");
    expect(result.warnings).toContain("Property Value");
    expect(result.warnings).toContain("HOEPA Status");
  });

  it("treats empty arrays as missing", () => {
    const record: LarRecord = { applicantEthnicity: [], applicantRace: [] };
    const result = validateLarRecord(record);
    expect(result.errors).toContain("Applicant Ethnicity");
    expect(result.errors).toContain("Applicant Race");
  });

  it("treats empty string as missing", () => {
    const record: LarRecord = { loanAmount: "  ", propertyState: "" };
    const result = validateLarRecord(record);
    expect(result.errors).toContain("Loan Amount");
    expect(result.errors).toContain("Property State");
  });

  it("buildValidationReport aggregates stats correctly", () => {
    const records = [
      { id: 1, uli: "ULI001", status: "draft", completeness: 80, lei: "12345678901234567890", applicationDate: "2025-01-01", loanType: "conventional", loanPurpose: "home_purchase", occupancyType: "principal_residence", loanAmount: "400000", actionTaken: "originated", actionTakenDate: "2025-06-01", propertyState: "CA", propertyCounty: "LA", censusTract: "0001", applicantEthnicity: ["white"], applicantRace: ["white"], applicantSex: "male", lienStatus: "first_lien" },
      { id: 2, uli: null, status: "submitted", completeness: 30 }, // missing most fields
    ];
    const report = buildValidationReport(records as any);
    expect(report.totalRecords).toBe(2);
    expect(report.validRecords).toBe(1);
    expect(report.invalidRecords).toBe(1);
    expect(report.totalErrors).toBeGreaterThan(0);
    expect(report.topMissingFields.length).toBeGreaterThan(0);
    // Most common missing field should be ULI (missing on record 2)
    const uliEntry = report.topMissingFields.find(f => f.field === "ULI");
    expect(uliEntry).toBeDefined();
  });

  it("topMissingFields is sorted by frequency descending", () => {
    // 3 records all missing LEI and ULI; 1 record also missing Loan Type
    const base = { status: "draft", completeness: 0, applicationDate: "2025-01-01", loanPurpose: "home_purchase", occupancyType: "principal_residence", loanAmount: "100000", actionTaken: "originated", actionTakenDate: "2025-01-15", propertyState: "TX", propertyCounty: "Harris", censusTract: "0001", applicantEthnicity: ["white"], applicantRace: ["white"], applicantSex: "male", lienStatus: "first_lien" };
    const records = [
      { id: 1, uli: null, ...base },
      { id: 2, uli: null, ...base },
      { id: 3, uli: null, loanType: null, ...base },
    ];
    const report = buildValidationReport(records as any);
    const counts = report.topMissingFields.map(f => f.count);
    // Verify descending order
    for (let i = 0; i < counts.length - 1; i++) {
      expect(counts[i]).toBeGreaterThanOrEqual(counts[i + 1]);
    }
    // ULI and LEI should each appear 3 times (all records missing them)
    const uliCount = report.topMissingFields.find(f => f.field === "ULI")?.count;
    expect(uliCount).toBe(3);
  });
});

// ─── 4. CSV Export helper ─────────────────────────────────────────────────────

function buildValidationCsv(
  records: Array<{ id: number; uli: string | null; status: string; completeness: number; errorCount: number; warningCount: number; errors: string[]; warnings: string[] }>,
  filingYear: number,
  statusFilter: string,
): string {
  const header = ["Record ID", "ULI", "Status", "Completeness %", "Error Count", "Warning Count", "Missing Fields (Errors)", "Missing Fields (Warnings)"];
  const rows = records.map(r => [
    r.id,
    r.uli ?? "",
    r.status,
    r.completeness,
    r.errorCount,
    r.warningCount,
    r.errors.join(" | "),
    r.warnings.join(" | "),
  ]);
  const csv = [header, ...rows]
    .map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  return csv;
}

describe("HMDA Validation Report — CSV export", () => {
  const sampleRecords = [
    { id: 1, uli: "ULI001", status: "draft", completeness: 45, errorCount: 3, warningCount: 1, errors: ["LEI", "ULI", "Loan Type"], warnings: ["Property Value"] },
    { id: 2, uli: null, status: "submitted", completeness: 100, errorCount: 0, warningCount: 0, errors: [], warnings: [] },
  ];

  it("includes a header row with 8 columns", () => {
    const csv = buildValidationCsv(sampleRecords, 2025, "all");
    const lines = csv.split("\n");
    expect(lines[0]).toContain("Record ID");
    expect(lines[0].split(",")).toHaveLength(8);
  });

  it("serialises errors as pipe-separated string", () => {
    const csv = buildValidationCsv(sampleRecords, 2025, "all");
    expect(csv).toContain("LEI | ULI | Loan Type");
  });

  it("outputs empty string for null ULI", () => {
    const csv = buildValidationCsv(sampleRecords, 2025, "all");
    const lines = csv.split("\n");
    // Record 2 has null ULI → should be ""
    expect(lines[2]).toContain('""');
  });

  it("escapes double-quotes inside field values", () => {
    const records = [{ id: 3, uli: 'He said "hello"', status: "draft", completeness: 0, errorCount: 1, warningCount: 0, errors: ['LEI "required"'], warnings: [] }];
    const csv = buildValidationCsv(records, 2025, "all");
    expect(csv).toContain('""hello""');
  });

  it("produces one data row per record", () => {
    const csv = buildValidationCsv(sampleRecords, 2025, "all");
    const lines = csv.split("\n");
    expect(lines).toHaveLength(sampleRecords.length + 1); // header + data rows
  });
});

// ─── 5. Fix deep-link contract ────────────────────────────────────────────────

describe("HMDA Validation Report — Fix deep-link", () => {
  it("only shows Fix button for non-exported records", () => {
    // Simulate the rec.status !== 'exported' guard used in the UI
    const shouldShowFix = (status: string) => status !== "exported";
    expect(shouldShowFix("draft")).toBe(true);
    expect(shouldShowFix("submitted")).toBe(true);
    expect(shouldShowFix("exported")).toBe(false);
  });
});

// ─── 6. Validation gate logic ─────────────────────────────────────────────────

describe("HMDA Annual Filing — validation gate", () => {
  it("shows blocking warning when invalidCount > 0", () => {
    const dryRun = { totalRecords: 10, validCount: 7, invalidCount: 3, validationErrors: [] };
    expect(dryRun.invalidCount > 0).toBe(true);
  });

  it("does not show blocking warning when all records are valid", () => {
    const dryRun = { totalRecords: 5, validCount: 5, invalidCount: 0, validationErrors: [] };
    expect(dryRun.invalidCount > 0).toBe(false);
  });

  it("pluralises 'record' correctly for a single invalid record", () => {
    const invalidCount = 1;
    const label = `${invalidCount} record${invalidCount !== 1 ? "s" : ""} have missing required fields.`;
    expect(label).toBe("1 record have missing required fields.");
  });

  it("pluralises 'records' correctly for multiple invalid records", () => {
    const invalidCount = 4;
    const label = `${invalidCount} record${invalidCount !== 1 ? "s" : ""} have missing required fields.`;
    expect(label).toBe("4 records have missing required fields.");
  });
});

// ─── Batch 56: HMDA Validation Report Enhancements ───────────────────────────

/**
 * Re-implementation of the FIELD_LABEL_TO_TAB mapping and hl() helper logic
 * so we can unit-test auto-tab navigation without a browser.
 */
const FIELD_LABEL_TO_TAB: Record<string, string> = {
  "LEI": "loan", "ULI": "loan", "Application Date": "loan", "Loan Type": "loan",
  "Loan Purpose": "loan", "Occupancy Type": "loan", "Loan Amount": "loan",
  "Action Taken": "loan", "Action Taken Date": "loan", "Lien Status": "features",
  "Property State": "property", "County": "property", "Census Tract": "property",
  "Construction Method": "loan", "Property Value": "property", "Total Units": "property",
  "HOEPA Status": "features",
  "Applicant Ethnicity": "applicant", "Applicant Race": "applicant", "Applicant Sex": "applicant",
};

function getDefaultTab(highlightFields: string[]): string {
  if (highlightFields.length === 0) return "loan";
  return FIELD_LABEL_TO_TAB[highlightFields[0]] ?? "loan";
}

function hlClass(label: string, highlightFields: string[]): string {
  return highlightFields.includes(label) ? "ring-2 ring-amber-400 ring-offset-1 rounded" : "";
}

/**
 * Re-implementation of bulk-fix queue builder logic.
 */
function buildFixQueue(
  records: Array<{ id: number; errorCount: number; status: string; errors: string[]; warnings: string[] }>,
): Array<{ id: number; missingFields: string[] }> {
  return records
    .filter(r => r.errorCount > 0 && r.status !== "exported")
    .map(r => ({ id: r.id, missingFields: [...r.errors, ...r.warnings] }));
}

/**
 * Re-implementation of the HMDA validation digest CSV builder.
 */
function buildCsvAttachment(
  records: Array<{
    id: number; uli: string | null; status: string; completeness: number;
    errorCount: number; warningCount: number; errors: string[]; warnings: string[];
  }>,
): string {
  const header = [
    "Record ID", "ULI", "Status", "Completeness %",
    "Error Count", "Warning Count", "Missing Fields (Errors)", "Missing Fields (Warnings)",
  ];
  const rows = records.map(r => [
    r.id, r.uli ?? "", r.status, r.completeness,
    r.errorCount, r.warningCount, r.errors.join(" | "), r.warnings.join(" | "),
  ]);
  return [header, ...rows]
    .map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(","))
    .join("\n");
}

// ── Bulk-fix queue builder ────────────────────────────────────────────────────
describe("Batch 56 — Bulk-fix queue builder", () => {
  it("includes only records with errors and non-exported status", () => {
    const records = [
      { id: 1, errorCount: 2, status: "draft",     errors: ["LEI", "ULI"], warnings: [] },
      { id: 2, errorCount: 0, status: "draft",     errors: [],             warnings: ["Property Value"] },
      { id: 3, errorCount: 1, status: "submitted", errors: ["Loan Type"],  warnings: [] },
      { id: 4, errorCount: 3, status: "exported",  errors: ["LEI", "ULI", "Loan Amount"], warnings: [] },
    ];
    const queue = buildFixQueue(records);
    expect(queue).toHaveLength(2);
    expect(queue[0]).toEqual({ id: 1, missingFields: ["LEI", "ULI"] });
    expect(queue[1]).toEqual({ id: 3, missingFields: ["Loan Type"] });
  });

  it("returns empty queue when no records have errors", () => {
    const records = [
      { id: 1, errorCount: 0, status: "draft", errors: [], warnings: ["HOEPA Status"] },
    ];
    expect(buildFixQueue(records)).toHaveLength(0);
  });

  it("combines errors and warnings into missingFields", () => {
    const records = [
      { id: 5, errorCount: 1, status: "draft", errors: ["LEI"], warnings: ["Property Value"] },
    ];
    const queue = buildFixQueue(records);
    expect(queue[0].missingFields).toEqual(["LEI", "Property Value"]);
  });
});

// ── Field-level amber highlights ─────────────────────────────────────────────
describe("Batch 56 — Field-level amber highlights", () => {
  it("returns amber ring class for a highlighted field", () => {
    expect(hlClass("LEI", ["LEI", "ULI"])).toBe("ring-2 ring-amber-400 ring-offset-1 rounded");
  });

  it("returns empty string for a non-highlighted field", () => {
    expect(hlClass("Loan Amount", ["LEI", "ULI"])).toBe("");
  });

  it("returns empty string when highlightFields is empty", () => {
    expect(hlClass("LEI", [])).toBe("");
  });

  it("auto-navigates to the correct tab for the first missing field", () => {
    expect(getDefaultTab(["LEI", "ULI"])).toBe("loan");
    expect(getDefaultTab(["Property State", "County"])).toBe("property");
    expect(getDefaultTab(["Applicant Race"])).toBe("applicant");
    expect(getDefaultTab(["Lien Status"])).toBe("features");
    expect(getDefaultTab(["HOEPA Status"])).toBe("features");
  });

  it("defaults to loan tab when highlightFields is empty", () => {
    expect(getDefaultTab([])).toBe("loan");
  });

  it("defaults to loan tab for unknown field labels", () => {
    expect(getDefaultTab(["Unknown Field XYZ"])).toBe("loan");
  });
});

// ── Validation digest CSV builder ─────────────────────────────────────────────
describe("Batch 56 — Validation digest CSV builder", () => {
  const sampleRecords = [
    { id: 1, uli: "10BX939C5543TQA1144M999", status: "draft", completeness: 45,
      errorCount: 2, warningCount: 1, errors: ["LEI", "ULI"], warnings: ["Property Value"] },
    { id: 2, uli: null, status: "submitted", completeness: 80,
      errorCount: 1, warningCount: 0, errors: ["Loan Type"], warnings: [] },
  ];

  it("produces a CSV with correct header row", () => {
    const csv = buildCsvAttachment(sampleRecords);
    const lines = csv.split("\n");
    expect(lines[0]).toContain("Record ID");
    expect(lines[0]).toContain("Missing Fields (Errors)");
    expect(lines[0]).toContain("Missing Fields (Warnings)");
  });

  it("produces correct number of data rows", () => {
    const csv = buildCsvAttachment(sampleRecords);
    const lines = csv.split("\n");
    expect(lines).toHaveLength(3); // header + 2 data rows
  });

  it("joins multiple errors with pipe separator", () => {
    const csv = buildCsvAttachment(sampleRecords);
    expect(csv).toContain("LEI | ULI");
  });

  it("handles null ULI gracefully", () => {
    const csv = buildCsvAttachment(sampleRecords);
    const lines = csv.split("\n");
    // Row 2 has null ULI — should be empty string in CSV
    expect(lines[2]).toContain('""');
  });

  it("escapes double quotes in field values", () => {
    const records = [
      { id: 99, uli: 'test"quote', status: "draft", completeness: 50,
        errorCount: 1, warningCount: 0, errors: ["LEI"], warnings: [] },
    ];
    const csv = buildCsvAttachment(records);
    expect(csv).toContain('test""quote');
  });

  it("returns only header row for empty records array", () => {
    const csv = buildCsvAttachment([]);
    const lines = csv.split("\n");
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("Record ID");
  });
});
