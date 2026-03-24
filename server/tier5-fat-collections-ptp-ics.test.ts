/**
 * Tier 5 — Feature AT: Collections PTP Calendar Export
 * Tests for the ptpCalendarExportService that generates a valid .ics file
 * from a list of upcoming promise-to-pay records.
 */
import { describe, it, expect } from "vitest";
import {
  generatePtpIcsContent,
  buildPtpCalendarEvent,
  validatePtpRecordsForExport,
} from "./services/ptpCalendarExportService";

const samplePtps = [
  {
    id: 1,
    caseId: 10,
    loanId: 100,
    loanNumber: "LN-2025-001",
    borrowerFirstName: "Alice",
    borrowerLastName: "Smith",
    promisedDate: "2025-08-01",
    promisedAmount: "5000.00",
    status: "pending" as const,
  },
  {
    id: 2,
    caseId: 11,
    loanId: 101,
    loanNumber: "LN-2025-002",
    borrowerFirstName: "Bob",
    borrowerLastName: "Jones",
    promisedDate: "2025-08-05",
    promisedAmount: "12500.00",
    status: "pending" as const,
  },
];

describe("Feature AT — PTP Calendar Export: validatePtpRecordsForExport", () => {
  it("accepts a valid list of PTP records", () => {
    const result = validatePtpRecordsForExport(samplePtps);
    expect(result.valid).toBe(true);
  });

  it("rejects an empty list", () => {
    const result = validatePtpRecordsForExport([]);
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/no.*ptp|empty/i);
  });

  it("rejects records with missing promisedDate", () => {
    const bad = [{ ...samplePtps[0]!, promisedDate: "" }];
    const result = validatePtpRecordsForExport(bad);
    expect(result.valid).toBe(false);
  });

  it("rejects records with missing loanNumber", () => {
    const bad = [{ ...samplePtps[0]!, loanNumber: "" }];
    const result = validatePtpRecordsForExport(bad);
    expect(result.valid).toBe(false);
  });
});

describe("Feature AT — PTP Calendar Export: buildPtpCalendarEvent", () => {
  it("returns a VEVENT string", () => {
    const event = buildPtpCalendarEvent(samplePtps[0]!);
    expect(event).toContain("BEGIN:VEVENT");
    expect(event).toContain("END:VEVENT");
  });

  it("includes the loan number in the summary", () => {
    const event = buildPtpCalendarEvent(samplePtps[0]!);
    expect(event).toContain("LN-2025-001");
  });

  it("includes the borrower name in the summary or description", () => {
    const event = buildPtpCalendarEvent(samplePtps[0]!);
    const hasName = event.includes("Alice") || event.includes("Smith");
    expect(hasName).toBe(true);
  });

  it("includes the promised amount in the description", () => {
    const event = buildPtpCalendarEvent(samplePtps[0]!);
    // Amount is formatted as $5,000.00 but comma is escaped to \\, in iCal spec
    const hasAmount = event.includes("5\\,000") || event.includes("5,000") || event.includes("5000");
    expect(hasAmount).toBe(true);
  });

  it("includes DTSTART with the promised date", () => {
    const event = buildPtpCalendarEvent(samplePtps[0]!);
    expect(event).toContain("DTSTART");
    expect(event).toContain("20250801");
  });

  it("includes a UID field", () => {
    const event = buildPtpCalendarEvent(samplePtps[0]!);
    expect(event).toContain("UID:");
  });

  it("includes DTEND or DURATION field", () => {
    const event = buildPtpCalendarEvent(samplePtps[0]!);
    const hasDuration = event.includes("DTEND") || event.includes("DURATION");
    expect(hasDuration).toBe(true);
  });
});

describe("Feature AT — PTP Calendar Export: generatePtpIcsContent", () => {
  it("returns a string starting with BEGIN:VCALENDAR", () => {
    const ics = generatePtpIcsContent(samplePtps);
    expect(ics).toMatch(/^BEGIN:VCALENDAR/);
  });

  it("returns a string ending with END:VCALENDAR", () => {
    const ics = generatePtpIcsContent(samplePtps);
    expect(ics.trim()).toMatch(/END:VCALENDAR$/);
  });

  it("contains one VEVENT per PTP record", () => {
    const ics = generatePtpIcsContent(samplePtps);
    const eventCount = (ics.match(/BEGIN:VEVENT/g) ?? []).length;
    expect(eventCount).toBe(samplePtps.length);
  });

  it("includes PRODID field", () => {
    const ics = generatePtpIcsContent(samplePtps);
    expect(ics).toContain("PRODID:");
  });

  it("includes VERSION:2.0", () => {
    const ics = generatePtpIcsContent(samplePtps);
    expect(ics).toContain("VERSION:2.0");
  });

  it("includes CALSCALE:GREGORIAN", () => {
    const ics = generatePtpIcsContent(samplePtps);
    expect(ics).toContain("CALSCALE:GREGORIAN");
  });

  it("includes all loan numbers from the PTP list", () => {
    const ics = generatePtpIcsContent(samplePtps);
    expect(ics).toContain("LN-2025-001");
    expect(ics).toContain("LN-2025-002");
  });

  it("works with a single PTP record", () => {
    const ics = generatePtpIcsContent([samplePtps[0]!]);
    expect(ics).toContain("BEGIN:VEVENT");
    const eventCount = (ics.match(/BEGIN:VEVENT/g) ?? []).length;
    expect(eventCount).toBe(1);
  });
});
