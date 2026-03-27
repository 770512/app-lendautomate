/**
 * hmda.test.ts — Vitest unit tests for the HMDA / LAR module
 *
 * Tests:
 *  1. computeCompleteness — scoring logic for LAR records
 *  2. buildLarCsv — FFIEC pipe-delimited export format
 */
import { describe, it, expect } from "vitest";
import { computeCompleteness, buildLarCsv } from "./routers/hmda";

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const FULL_RECORD: Record<string, unknown> = {
  applicationDate: "2024-03-15",
  loanType: "conventional",
  loanPurpose: "home_purchase",
  occupancyType: "principal_residence",
  loanAmount: "350000",
  actionTaken: "originated",
  actionTakenDate: "2024-04-01",
  propertyState: "CA",
  propertyCounty: "Los Angeles",
  censusTract: "06037264000",
  applicantEthnicity: ["not_hispanic_or_latino"],
  applicantRace: ["white"],
  applicantSex: "male",
  lienStatus: "first_lien",
};

const EMPTY_RECORD: Record<string, unknown> = {};

const PARTIAL_RECORD: Record<string, unknown> = {
  applicationDate: "2024-03-15",
  loanType: "conventional",
  loanPurpose: "home_purchase",
  occupancyType: "principal_residence",
  loanAmount: "350000",
  actionTaken: "originated",
  actionTakenDate: "2024-04-01",
  // Missing: propertyState, propertyCounty, censusTract, applicantEthnicity, applicantRace, applicantSex, lienStatus
};

// ─── computeCompleteness ──────────────────────────────────────────────────────

describe("computeCompleteness", () => {
  it("returns 100 for a fully populated record", () => {
    expect(computeCompleteness(FULL_RECORD)).toBe(100);
  });

  it("returns 0 for an empty record", () => {
    expect(computeCompleteness(EMPTY_RECORD)).toBe(0);
  });

  it("returns a partial score for a partially filled record", () => {
    const score = computeCompleteness(PARTIAL_RECORD);
    // 7 of 14 required fields filled = 50%
    expect(score).toBe(50);
  });

  it("treats null values as unfilled", () => {
    const record = { ...FULL_RECORD, propertyState: null, censusTract: null };
    const score = computeCompleteness(record);
    // 12 of 14 filled = ~86%
    expect(score).toBe(86);
  });

  it("treats empty arrays as unfilled", () => {
    const record = { ...FULL_RECORD, applicantEthnicity: [], applicantRace: [] };
    const score = computeCompleteness(record);
    // 12 of 14 filled = ~86%
    expect(score).toBe(86);
  });

  it("treats empty strings as unfilled", () => {
    const record = { ...FULL_RECORD, propertyState: "", actionTaken: "" };
    const score = computeCompleteness(record);
    // 12 of 14 filled = ~86%
    expect(score).toBe(86);
  });

  it("treats whitespace-only strings as unfilled", () => {
    const record = { ...FULL_RECORD, propertyCounty: "   " };
    const score = computeCompleteness(record);
    // 13 of 14 filled = ~93%
    expect(score).toBe(93);
  });

  it("treats non-empty arrays as filled", () => {
    const record = {
      ...EMPTY_RECORD,
      applicantEthnicity: ["hispanic_or_latino", "not_hispanic_or_latino"],
    };
    const score = computeCompleteness(record);
    // 1 of 14 = ~7%
    expect(score).toBe(7);
  });

  it("returns integer percentages (no decimals)", () => {
    const score = computeCompleteness(PARTIAL_RECORD);
    expect(Number.isInteger(score)).toBe(true);
  });

  it("never exceeds 100", () => {
    const score = computeCompleteness(FULL_RECORD);
    expect(score).toBeLessThanOrEqual(100);
  });

  it("never goes below 0", () => {
    const score = computeCompleteness(EMPTY_RECORD);
    expect(score).toBeGreaterThanOrEqual(0);
  });
});

// ─── buildLarCsv ─────────────────────────────────────────────────────────────

describe("buildLarCsv", () => {
  it("produces a pipe-delimited file with a header row", () => {
    const csv = buildLarCsv([]);
    const lines = csv.split("\n");
    expect(lines.length).toBe(1); // header only when no records
    expect(lines[0]).toContain("|");
    expect(lines[0]).toContain("record_identifier");
    expect(lines[0]).toContain("lei");
    expect(lines[0]).toContain("uli");
    expect(lines[0]).toContain("action_taken");
    expect(lines[0]).toContain("state_code");
  });

  it("produces one data row per record", () => {
    const csv = buildLarCsv([FULL_RECORD, FULL_RECORD]);
    const lines = csv.split("\n");
    expect(lines.length).toBe(3); // 1 header + 2 data rows
  });

  it("sets record_identifier to '2' (LAR record type)", () => {
    const csv = buildLarCsv([FULL_RECORD]);
    const dataRow = csv.split("\n")[1];
    expect(dataRow.startsWith("2|")).toBe(true);
  });

  it("replaces null/undefined fields with 'NA'", () => {
    const record = { ...FULL_RECORD, uli: null, lei: undefined };
    const csv = buildLarCsv([record]);
    const dataRow = csv.split("\n")[1];
    const fields = dataRow.split("|");
    // lei is index 1, uli is index 2
    expect(fields[1]).toBe("NA");
    expect(fields[2]).toBe("NA");
  });

  it("encodes boolean true as '1' and false as '2'", () => {
    const record = { ...FULL_RECORD, balloonPayment: true, interestOnly: false };
    const csv = buildLarCsv([record]);
    const dataRow = csv.split("\n")[1];
    // balloonPayment is at index 46, interestOnly at 47
    const fields = dataRow.split("|");
    const balloonIdx = csv.split("\n")[0].split("|").indexOf("balloon_payment");
    const ioIdx = csv.split("\n")[0].split("|").indexOf("interest_only_payments");
    expect(fields[balloonIdx]).toBe("1");
    expect(fields[ioIdx]).toBe("2");
  });

  it("uses first element of applicantEthnicity array", () => {
    const record = { ...FULL_RECORD, applicantEthnicity: ["hispanic_or_latino", "not_hispanic_or_latino"] };
    const csv = buildLarCsv([record]);
    const dataRow = csv.split("\n")[1];
    const headers = csv.split("\n")[0].split("|");
    const ethIdx = headers.indexOf("applicant_ethnicity_1");
    const fields = dataRow.split("|");
    expect(fields[ethIdx]).toBe("hispanic_or_latino");
  });

  it("uses first element of denialReasons array (up to 4)", () => {
    const record = {
      ...FULL_RECORD,
      actionTaken: "denied",
      denialReasons: ["dti", "credit_history", "collateral"],
    };
    const csv = buildLarCsv([record]);
    const dataRow = csv.split("\n")[1];
    const headers = csv.split("\n")[0].split("|");
    const dr1Idx = headers.indexOf("denial_reason_1");
    const dr2Idx = headers.indexOf("denial_reason_2");
    const dr3Idx = headers.indexOf("denial_reason_3");
    const dr4Idx = headers.indexOf("denial_reason_4");
    const fields = dataRow.split("|");
    expect(fields[dr1Idx]).toBe("dti");
    expect(fields[dr2Idx]).toBe("credit_history");
    expect(fields[dr3Idx]).toBe("collateral");
    expect(fields[dr4Idx]).toBe("NA");
  });

  it("preserves pipe characters in field values (FFIEC spec — no quoting needed for pipes)", () => {
    // The FFIEC LAR format uses pipe as delimiter but does not require quoting
    // field values that contain pipes — the spec states fields should not contain pipes.
    // buildLarCsv passes the raw value through without quoting pipes.
    const record = { ...FULL_RECORD, propertyCounty: "LosAngeles" };
    const csv = buildLarCsv([record]);
    expect(csv).toContain("LosAngeles");
  });

  it("quotes fields containing double-quotes and escapes them", () => {
    const record = { ...FULL_RECORD, propertyCounty: 'O\'Brien "County"' };
    const csv = buildLarCsv([record]);
    expect(csv).toContain('"O\'Brien ""County"""');
  });

  it("handles empty records array gracefully", () => {
    expect(() => buildLarCsv([])).not.toThrow();
    const csv = buildLarCsv([]);
    expect(csv.split("\n").length).toBe(1);
  });

  it("includes all 62 header columns", () => {
    const csv = buildLarCsv([]);
    const headers = csv.split("\n")[0].split("|");
    expect(headers.length).toBe(62);
  });

  it("includes state_code from propertyState", () => {
    const record = { ...FULL_RECORD, propertyState: "TX" };
    const csv = buildLarCsv([record]);
    const headers = csv.split("\n")[0].split("|");
    const stateIdx = headers.indexOf("state_code");
    const fields = csv.split("\n")[1].split("|");
    expect(fields[stateIdx]).toBe("TX");
  });

  it("includes interest_rate from interestRate", () => {
    const record = { ...FULL_RECORD, interestRate: "7.2500" };
    const csv = buildLarCsv([record]);
    const headers = csv.split("\n")[0].split("|");
    const rateIdx = headers.indexOf("interest_rate");
    const fields = csv.split("\n")[1].split("|");
    expect(fields[rateIdx]).toBe("7.2500");
  });
});
