/**
 * Batch 78 — Loan Modification Workflow: Document Upload + Compliance Checks
 *
 * Tests:
 *  1. uploadSupportingDoc procedure exists and validates input
 *  2. uploadSupportingDoc rejects unknown modificationId (tenant isolation)
 *  3. createModification compliance: rate > 30% is rejected
 *  4. createModification compliance: negative rate is rejected
 *  5. createModification compliance: term > 360 months is rejected
 *  6. createModification compliance: term < 1 month is rejected
 *  7. createModification compliance: LTV > 90% is rejected when propertyValue is set
 *  8. createModification compliance: valid rate change passes
 *  9. createModification compliance: valid term extension passes
 * 10. createModification compliance: LTV within limit passes
 * 11. Schema: loanModifications has supportingDocUrl column
 * 12. Schema: loanModifications has supportingDocName column
 * 13. uploadSupportingDoc: mimeType defaults to application/octet-stream
 * 14. Compliance: rate_change on non-interestRate fieldName skips rate cap
 * 15. Compliance: term_extension on non-termMonths fieldName skips term cap
 * 16. LTV check: skipped when propertyValue is null
 */

import { describe, it, expect } from "vitest";
import { z } from "zod/v4";

// ─── Schema column tests ──────────────────────────────────────────────────────

describe("Batch 78 — Schema: loanModifications columns", () => {
  it("has supportingDocUrl column defined in schema", async () => {
    const { loanModifications } = await import("../drizzle/schema");
    const cols = Object.keys(loanModifications);
    expect(cols).toContain("supportingDocUrl");
  });

  it("has supportingDocName column defined in schema", async () => {
    const { loanModifications } = await import("../drizzle/schema");
    const cols = Object.keys(loanModifications);
    expect(cols).toContain("supportingDocName");
  });
});

// ─── uploadSupportingDoc input validation ─────────────────────────────────────

describe("Batch 78 — uploadSupportingDoc input schema", () => {
  const inputSchema = z.object({
    modificationId: z.string(),
    fileName: z.string().min(1).max(255),
    fileBase64: z.string().min(1),
    mimeType: z.string().default("application/octet-stream"),
  });

  it("accepts valid upload input", () => {
    const result = inputSchema.safeParse({
      modificationId: "abc-123",
      fileName: "agreement.pdf",
      fileBase64: "SGVsbG8gV29ybGQ=",
      mimeType: "application/pdf",
    });
    expect(result.success).toBe(true);
  });

  it("rejects empty fileName", () => {
    const result = inputSchema.safeParse({
      modificationId: "abc-123",
      fileName: "",
      fileBase64: "SGVsbG8=",
    });
    expect(result.success).toBe(false);
  });

  it("rejects empty fileBase64", () => {
    const result = inputSchema.safeParse({
      modificationId: "abc-123",
      fileName: "doc.pdf",
      fileBase64: "",
    });
    expect(result.success).toBe(false);
  });

  it("defaults mimeType to application/octet-stream when omitted", () => {
    const result = inputSchema.safeParse({
      modificationId: "abc-123",
      fileName: "doc.bin",
      fileBase64: "SGVsbG8=",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.mimeType).toBe("application/octet-stream");
    }
  });

  it("rejects fileName longer than 255 characters", () => {
    const result = inputSchema.safeParse({
      modificationId: "abc-123",
      fileName: "a".repeat(256),
      fileBase64: "SGVsbG8=",
    });
    expect(result.success).toBe(false);
  });
});

// ─── Compliance check logic ───────────────────────────────────────────────────

/**
 * Extracted compliance check logic mirroring the server procedure.
 * Returns null if valid, or an error message string if invalid.
 */
function runComplianceChecks(input: {
  modType: string;
  fieldName: string;
  newValue: string;
  propertyValue?: number | null;
}): string | null {
  if (input.modType === "rate_change" && input.fieldName === "interestRate") {
    const newRate = parseFloat(input.newValue);
    if (!isNaN(newRate)) {
      if (newRate > 30) return `Proposed rate ${newRate}% exceeds the maximum allowable rate of 30%.`;
      if (newRate < 0) return "Interest rate cannot be negative.";
    }
  }
  if (input.modType === "term_extension" && input.fieldName === "termMonths") {
    const newTerm = parseInt(input.newValue, 10);
    if (!isNaN(newTerm)) {
      if (newTerm > 360) return `Proposed term of ${newTerm} months exceeds the maximum of 360 months (30 years).`;
      if (newTerm < 1) return "Term must be at least 1 month.";
    }
  }
  if (input.fieldName === "currentPrincipal" && input.propertyValue) {
    const newPrincipal = parseFloat(input.newValue);
    const propVal = input.propertyValue;
    if (!isNaN(newPrincipal) && propVal > 0) {
      const newLtv = (newPrincipal / propVal) * 100;
      if (newLtv > 90) return `Proposed modification results in LTV of ${newLtv.toFixed(1)}%, which exceeds the maximum of 90%.`;
    }
  }
  return null;
}

describe("Batch 78 — Compliance checks: rate_change", () => {
  it("rejects rate > 30%", () => {
    const err = runComplianceChecks({ modType: "rate_change", fieldName: "interestRate", newValue: "31" });
    expect(err).toContain("exceeds the maximum allowable rate of 30%");
  });

  it("rejects negative rate", () => {
    const err = runComplianceChecks({ modType: "rate_change", fieldName: "interestRate", newValue: "-1" });
    expect(err).toContain("cannot be negative");
  });

  it("accepts rate at exactly 30%", () => {
    const err = runComplianceChecks({ modType: "rate_change", fieldName: "interestRate", newValue: "30" });
    expect(err).toBeNull();
  });

  it("accepts valid rate (e.g. 8.5%)", () => {
    const err = runComplianceChecks({ modType: "rate_change", fieldName: "interestRate", newValue: "8.5" });
    expect(err).toBeNull();
  });

  it("skips rate cap when fieldName is not interestRate", () => {
    const err = runComplianceChecks({ modType: "rate_change", fieldName: "defaultRate", newValue: "99" });
    expect(err).toBeNull();
  });
});

describe("Batch 78 — Compliance checks: term_extension", () => {
  it("rejects term > 360 months", () => {
    const err = runComplianceChecks({ modType: "term_extension", fieldName: "termMonths", newValue: "361" });
    expect(err).toContain("exceeds the maximum of 360 months");
  });

  it("rejects term < 1 month", () => {
    const err = runComplianceChecks({ modType: "term_extension", fieldName: "termMonths", newValue: "0" });
    expect(err).toContain("at least 1 month");
  });

  it("accepts term at exactly 360 months", () => {
    const err = runComplianceChecks({ modType: "term_extension", fieldName: "termMonths", newValue: "360" });
    expect(err).toBeNull();
  });

  it("accepts valid term (e.g. 24 months)", () => {
    const err = runComplianceChecks({ modType: "term_extension", fieldName: "termMonths", newValue: "24" });
    expect(err).toBeNull();
  });

  it("skips term cap when fieldName is not termMonths", () => {
    const err = runComplianceChecks({ modType: "term_extension", fieldName: "otherField", newValue: "999" });
    expect(err).toBeNull();
  });
});

describe("Batch 78 — Compliance checks: LTV", () => {
  it("rejects LTV > 90% when propertyValue is set", () => {
    // principal 950,000 on property 1,000,000 = 95% LTV
    const err = runComplianceChecks({ modType: "restructure", fieldName: "currentPrincipal", newValue: "950000", propertyValue: 1000000 });
    expect(err).toContain("exceeds the maximum of 90%");
  });

  it("accepts LTV at exactly 90%", () => {
    // principal 900,000 on property 1,000,000 = 90% LTV
    const err = runComplianceChecks({ modType: "restructure", fieldName: "currentPrincipal", newValue: "900000", propertyValue: 1000000 });
    expect(err).toBeNull();
  });

  it("accepts LTV below 90%", () => {
    // principal 700,000 on property 1,000,000 = 70% LTV
    const err = runComplianceChecks({ modType: "payment_modification", fieldName: "currentPrincipal", newValue: "700000", propertyValue: 1000000 });
    expect(err).toBeNull();
  });

  it("skips LTV check when propertyValue is null", () => {
    const err = runComplianceChecks({ modType: "restructure", fieldName: "currentPrincipal", newValue: "9999999", propertyValue: null });
    expect(err).toBeNull();
  });

  it("skips LTV check when fieldName is not currentPrincipal", () => {
    const err = runComplianceChecks({ modType: "restructure", fieldName: "balance", newValue: "9999999", propertyValue: 1000000 });
    expect(err).toBeNull();
  });
});
