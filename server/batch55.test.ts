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
