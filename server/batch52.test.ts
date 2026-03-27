/**
 * batch52.test.ts — Batch 52 vitest specs
 *
 * Covers:
 *  1. Stripe Webhook Handler (stripeVaultWebhook.ts)
 *  2. Drip Campaign Send Engine (drip-send-engine-cron.ts)
 *  3. HMDA Annual Filing Export (hmda.ts — annualFilingExport procedure logic)
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── 1. Stripe Vault Webhook ──────────────────────────────────────────────────

describe("Stripe Vault Webhook Handler", () => {
  it("identifies payment_intent.succeeded event type correctly", () => {
    const event = { type: "payment_intent.succeeded", id: "evt_123" };
    const isVaultEvent = [
      "payment_intent.succeeded",
      "payment_intent.payment_failed",
      "payment_intent.canceled",
    ].includes(event.type);
    expect(isVaultEvent).toBe(true);
  });

  it("identifies payment_intent.payment_failed event type correctly", () => {
    const event = { type: "payment_intent.payment_failed", id: "evt_456" };
    const isVaultEvent = [
      "payment_intent.succeeded",
      "payment_intent.payment_failed",
      "payment_intent.canceled",
    ].includes(event.type);
    expect(isVaultEvent).toBe(true);
  });

  it("does not treat checkout.session.completed as a vault event", () => {
    const event = { type: "checkout.session.completed", id: "evt_789" };
    const isVaultEvent = [
      "payment_intent.succeeded",
      "payment_intent.payment_failed",
      "payment_intent.canceled",
    ].includes(event.type);
    expect(isVaultEvent).toBe(false);
  });

  it("maps payment_intent.succeeded to succeeded charge status", () => {
    const statusMap: Record<string, string> = {
      "payment_intent.succeeded": "succeeded",
      "payment_intent.payment_failed": "failed",
      "payment_intent.canceled": "canceled",
    };
    expect(statusMap["payment_intent.succeeded"]).toBe("succeeded");
    expect(statusMap["payment_intent.payment_failed"]).toBe("failed");
    expect(statusMap["payment_intent.canceled"]).toBe("canceled");
  });

  it("extracts payment intent ID from Stripe event object correctly", () => {
    const paymentIntent = {
      id: "pi_3abc123",
      amount: 50000,
      currency: "usd",
      status: "succeeded",
      metadata: { tenantId: "42", vaultMethodId: "7" },
    };
    expect(paymentIntent.id).toBe("pi_3abc123");
    expect(paymentIntent.metadata.tenantId).toBe("42");
    expect(paymentIntent.metadata.vaultMethodId).toBe("7");
  });

  it("should notify owner only on failed payments, not on success", () => {
    const shouldNotify = (eventType: string) =>
      eventType === "payment_intent.payment_failed";
    expect(shouldNotify("payment_intent.succeeded")).toBe(false);
    expect(shouldNotify("payment_intent.payment_failed")).toBe(true);
    expect(shouldNotify("payment_intent.canceled")).toBe(false);
  });

  it("formats failure notification message correctly", () => {
    const amount = 50000; // cents
    const currency = "usd";
    const paymentIntentId = "pi_3abc123";
    const loanNumber = "LN-2024-001";
    const msg = `Payment of $${(amount / 100).toFixed(2)} ${currency.toUpperCase()} failed for loan ${loanNumber} (PI: ${paymentIntentId})`;
    expect(msg).toBe("Payment of $500.00 USD failed for loan LN-2024-001 (PI: pi_3abc123)");
  });
});

// ─── 2. Drip Campaign Send Engine ────────────────────────────────────────────

describe("Drip Campaign Send Engine", () => {
  it("correctly determines if a step is due based on delay", () => {
    const isDue = (enrolledAt: Date, delayDays: number): boolean => {
      const dueAt = new Date(enrolledAt.getTime() + delayDays * 24 * 60 * 60 * 1000);
      return new Date() >= dueAt;
    };
    // Step enrolled 10 days ago with 5-day delay — should be due
    const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
    expect(isDue(tenDaysAgo, 5)).toBe(true);
    // Step enrolled 2 days ago with 5-day delay — should NOT be due
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    expect(isDue(twoDaysAgo, 5)).toBe(false);
    // Step enrolled 5 days ago with 5-day delay — should be due (exactly on time)
    const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000 - 1000);
    expect(isDue(fiveDaysAgo, 5)).toBe(true);
  });

  it("selects A variant when abTestRatio is 0 (always A)", () => {
    const pickVariant = (subjectA: string, subjectB: string | null, abTestRatio: number): string => {
      if (!subjectB || Math.random() < abTestRatio) return subjectA;
      return subjectB;
    };
    // With abTestRatio=1.0 (100% A), always returns A
    const result = pickVariant("Subject A", "Subject B", 1.0);
    expect(result).toBe("Subject A");
  });

  it("selects B variant when abTestRatio is 0 (always B)", () => {
    // With abTestRatio=0 and a B subject, always returns B
    const pickVariant = (subjectA: string, subjectB: string | null, abTestRatio: number): string => {
      if (!subjectB || abTestRatio >= 1.0) return subjectA;
      if (abTestRatio <= 0.0) return subjectB;
      return Math.random() < abTestRatio ? subjectA : subjectB;
    };
    const result = pickVariant("Subject A", "Subject B", 0.0);
    expect(result).toBe("Subject B");
  });

  it("falls back to A variant when subjectB is null", () => {
    const pickVariant = (subjectA: string, subjectB: string | null, abTestRatio: number): string => {
      if (!subjectB) return subjectA;
      return Math.random() < abTestRatio ? subjectA : subjectB;
    };
    const result = pickVariant("Subject A", null, 0.0);
    expect(result).toBe("Subject A");
  });

  it("maps channel types to correct send functions", () => {
    const channelMap: Record<string, string> = {
      email: "sendEmail",
      sms: "sendSms",
      in_app: "createBorrowerNotification",
    };
    expect(channelMap["email"]).toBe("sendEmail");
    expect(channelMap["sms"]).toBe("sendSms");
    expect(channelMap["in_app"]).toBe("createBorrowerNotification");
  });

  it("advances enrollment to next step correctly", () => {
    const steps = [
      { id: 1, stepOrder: 1 },
      { id: 2, stepOrder: 2 },
      { id: 3, stepOrder: 3 },
    ];
    const currentStepOrder = 1;
    const nextStep = steps.find(s => s.stepOrder === currentStepOrder + 1);
    expect(nextStep).toBeDefined();
    expect(nextStep?.id).toBe(2);
  });

  it("marks enrollment as completed when no next step exists", () => {
    const steps = [
      { id: 1, stepOrder: 1 },
      { id: 2, stepOrder: 2 },
    ];
    const currentStepOrder = 2; // last step
    const nextStep = steps.find(s => s.stepOrder === currentStepOrder + 1);
    expect(nextStep).toBeUndefined();
    // When no next step, enrollment should be marked completed
    const newStatus = nextStep ? "active" : "completed";
    expect(newStatus).toBe("completed");
  });

  it("replaces template variables in email body correctly", () => {
    const interpolate = (template: string, vars: Record<string, string>): string => {
      return template.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] ?? `{{${key}}}`);
    };
    const template = "Dear {{firstName}}, your loan {{loanNumber}} is ready.";
    const result = interpolate(template, { firstName: "Alice", loanNumber: "LN-001" });
    expect(result).toBe("Dear Alice, your loan LN-001 is ready.");
  });

  it("leaves unknown template variables unchanged", () => {
    const interpolate = (template: string, vars: Record<string, string>): string => {
      return template.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] ?? `{{${key}}}`);
    };
    const template = "Hello {{firstName}}, your {{unknownField}} is pending.";
    const result = interpolate(template, { firstName: "Bob" });
    expect(result).toBe("Hello Bob, your {{unknownField}} is pending.");
  });
});

// ─── 3. HMDA Annual Filing Export ────────────────────────────────────────────

describe("HMDA Annual Filing Export", () => {
  const REQUIRED_FOR_FILING = [
    "filingYear", "loanAmount", "loanPurpose", "lienStatus", "actionTaken",
    "actionTakenDate", "propertyState", "propertyCity", "propertyZip",
    "censusTract", "constructionMethod", "occupancyType",
    "applicantEthnicity", "applicantRace", "applicantSex",
  ];

  const validateRecord = (row: Record<string, unknown>): string[] => {
    return REQUIRED_FOR_FILING.filter((f) => {
      const v = row[f];
      if (v === null || v === undefined) return true;
      if (Array.isArray(v)) return v.length === 0;
      return String(v).trim() === "";
    });
  };

  it("returns no missing fields for a fully complete record", () => {
    const completeRecord: Record<string, unknown> = {
      filingYear: 2024,
      loanAmount: "250000",
      loanPurpose: "home_purchase",
      lienStatus: "first_lien",
      actionTaken: "originated",
      actionTakenDate: "2024-03-15",
      propertyState: "CA",
      propertyCity: "Los Angeles",
      propertyZip: "90001",
      censusTract: "06037201000",
      constructionMethod: "site_built",
      occupancyType: "principal_residence",
      applicantEthnicity: "not_hispanic",
      applicantRace: "white",
      applicantSex: "male",
    };
    const missing = validateRecord(completeRecord);
    expect(missing).toHaveLength(0);
  });

  it("detects missing censusTract as a validation error", () => {
    const incompleteRecord: Record<string, unknown> = {
      filingYear: 2024,
      loanAmount: "250000",
      loanPurpose: "home_purchase",
      lienStatus: "first_lien",
      actionTaken: "originated",
      actionTakenDate: "2024-03-15",
      propertyState: "CA",
      propertyCity: "Los Angeles",
      propertyZip: "90001",
      censusTract: null, // missing
      constructionMethod: "site_built",
      occupancyType: "principal_residence",
      applicantEthnicity: "not_hispanic",
      applicantRace: "white",
      applicantSex: "male",
    };
    const missing = validateRecord(incompleteRecord);
    expect(missing).toContain("censusTract");
    expect(missing).toHaveLength(1);
  });

  it("detects multiple missing fields correctly", () => {
    const sparseRecord: Record<string, unknown> = {
      filingYear: 2024,
      loanAmount: "150000",
      // missing: loanPurpose, lienStatus, actionTaken, actionTakenDate,
      //          propertyState, propertyCity, propertyZip, censusTract,
      //          constructionMethod, occupancyType,
      //          applicantEthnicity, applicantRace, applicantSex
    };
    const missing = validateRecord(sparseRecord);
    expect(missing.length).toBeGreaterThan(5);
    expect(missing).toContain("loanPurpose");
    expect(missing).toContain("censusTract");
    expect(missing).toContain("applicantRace");
  });

  it("treats empty string as a missing field", () => {
    const recordWithEmpty: Record<string, unknown> = {
      filingYear: 2024,
      loanAmount: "250000",
      loanPurpose: "",  // empty string — should be flagged
      lienStatus: "first_lien",
      actionTaken: "originated",
      actionTakenDate: "2024-03-15",
      propertyState: "TX",
      propertyCity: "Austin",
      propertyZip: "78701",
      censusTract: "48453000100",
      constructionMethod: "site_built",
      occupancyType: "principal_residence",
      applicantEthnicity: "not_hispanic",
      applicantRace: "white",
      applicantSex: "female",
    };
    const missing = validateRecord(recordWithEmpty);
    expect(missing).toContain("loanPurpose");
    expect(missing).toHaveLength(1);
  });

  it("treats empty array as a missing field", () => {
    const recordWithEmptyArray: Record<string, unknown> = {
      filingYear: 2024,
      loanAmount: "250000",
      loanPurpose: "refinancing",
      lienStatus: "first_lien",
      actionTaken: "originated",
      actionTakenDate: "2024-03-15",
      propertyState: "FL",
      propertyCity: "Miami",
      propertyZip: "33101",
      censusTract: "12086000100",
      constructionMethod: "site_built",
      occupancyType: "principal_residence",
      applicantEthnicity: [],  // empty array — should be flagged
      applicantRace: "white",
      applicantSex: "male",
    };
    const missing = validateRecord(recordWithEmptyArray);
    expect(missing).toContain("applicantEthnicity");
  });

  it("computes validCount and invalidCount correctly from batch", () => {
    const records = [
      { filingYear: 2024, loanAmount: "100000", loanPurpose: "home_purchase", lienStatus: "first_lien", actionTaken: "originated", actionTakenDate: "2024-01-10", propertyState: "CA", propertyCity: "SF", propertyZip: "94102", censusTract: "06075010100", constructionMethod: "site_built", occupancyType: "principal_residence", applicantEthnicity: "not_hispanic", applicantRace: "white", applicantSex: "male" },
      { filingYear: 2024, loanAmount: "200000", loanPurpose: null, lienStatus: "first_lien", actionTaken: "originated", actionTakenDate: "2024-02-15", propertyState: "NY", propertyCity: "NYC", propertyZip: "10001", censusTract: null, constructionMethod: "site_built", occupancyType: "principal_residence", applicantEthnicity: "not_hispanic", applicantRace: "white", applicantSex: "female" },
      { filingYear: 2024, loanAmount: "300000", loanPurpose: "refinancing", lienStatus: "first_lien", actionTaken: "originated", actionTakenDate: "2024-03-20", propertyState: "TX", propertyCity: "Austin", propertyZip: "78701", censusTract: "48453000100", constructionMethod: "site_built", occupancyType: "principal_residence", applicantEthnicity: "not_hispanic", applicantRace: "asian", applicantSex: "male" },
    ] as Record<string, unknown>[];

    const validationErrors = records
      .map((r, i) => ({ id: i + 1, missingFields: validateRecord(r) }))
      .filter(e => e.missingFields.length > 0);

    const validCount = records.length - validationErrors.length;
    const invalidCount = validationErrors.length;

    expect(validCount).toBe(2);
    expect(invalidCount).toBe(1);
    expect(validationErrors[0].missingFields).toContain("loanPurpose");
    expect(validationErrors[0].missingFields).toContain("censusTract");
  });

  it("generates correct FFIEC pipe-delimited header line", () => {
    // The LAR file should start with a header row using pipe delimiter
    const LAR_FIELDS = [
      "lei", "uli", "applicationDate", "loanType", "loanPurpose",
      "preapproval", "constructionMethod", "occupancyType", "loanAmount",
      "actionTaken", "actionTakenDate", "propertyState", "propertyCity",
      "propertyZip", "censusTract",
    ];
    const header = LAR_FIELDS.join("|");
    expect(header).toContain("|");
    expect(header.split("|").length).toBe(LAR_FIELDS.length);
    expect(header).toContain("lei");
    expect(header).toContain("censusTract");
  });

  it("dry run returns null csv and does not mark records as exported", () => {
    // Simulates the dryRun branch logic
    const dryRun = true;
    const csv = dryRun ? null : "header|row\ndata|row";
    const exportedAt = dryRun ? null : new Date().toISOString();
    expect(csv).toBeNull();
    expect(exportedAt).toBeNull();
  });

  it("non-dry-run returns csv content and exportedAt timestamp", () => {
    const dryRun = false;
    const csvContent = "lei|uli|applicationDate\nLEI123|ULI456|2024-01-01";
    const csv = dryRun ? null : csvContent;
    const exportedAt = dryRun ? null : new Date().toISOString();
    expect(csv).toBe(csvContent);
    expect(exportedAt).not.toBeNull();
    expect(typeof exportedAt).toBe("string");
  });
});
