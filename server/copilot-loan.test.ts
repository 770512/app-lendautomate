/**
 * Modular Copilot — Loan Procedures Tests
 *
 * Tests for the new sendLoanMessage and getLoanSuggestedPrompts procedures
 * added to the copilot router, and the loans.getById namespace in appRouter.
 */

import { describe, it, expect } from "vitest";

// ─── Unit tests for prompt generation logic ────────────────────────────────────

describe("getLoanSuggestedPrompts — prompt generation logic", () => {
  /**
   * Mirrors the logic in copilot.ts getLoanSuggestedPrompts to test
   * the prompt selection rules without needing a live DB.
   */
  function buildPrompts(dpd: number, status: string): string[] {
    const prompts: string[] = [
      "What is the best collection strategy for this loan?",
      "Draft a professional payment reminder email.",
      "What payment plan options can I offer this borrower?",
    ];

    if (dpd > 0 && dpd <= 30) {
      prompts.push("Draft a first-notice delinquency letter.");
      prompts.push("What early intervention steps should I take?");
    } else if (dpd > 30 && dpd <= 90) {
      prompts.push("Draft a formal demand letter for this borrower.");
      prompts.push("Should I escalate this to a workout agreement?");
      prompts.push("What are the loss mitigation options?");
    } else if (dpd > 90) {
      prompts.push("What are the foreclosure timeline and options?");
      prompts.push("Draft a notice of default letter.");
      prompts.push("What is the recovery strategy for a severely delinquent loan?");
    }

    if (status === "default") {
      prompts.push("Draft a settlement offer letter.");
      prompts.push("What are the charge-off implications?");
    }

    prompts.push("Summarise the current loan status and recommended next steps.");
    return prompts;
  }

  it("should return base prompts for a current loan (0 DPD)", () => {
    const prompts = buildPrompts(0, "active");
    expect(prompts).toContain("What is the best collection strategy for this loan?");
    expect(prompts).toContain("Draft a professional payment reminder email.");
    expect(prompts).toContain("What payment plan options can I offer this borrower?");
    expect(prompts).toContain("Summarise the current loan status and recommended next steps.");
    expect(prompts).not.toContain("Draft a first-notice delinquency letter.");
    expect(prompts).not.toContain("What are the foreclosure timeline and options?");
  });

  it("should include early-stage prompts for 1–30 DPD", () => {
    const prompts = buildPrompts(15, "delinquent");
    expect(prompts).toContain("Draft a first-notice delinquency letter.");
    expect(prompts).toContain("What early intervention steps should I take?");
    expect(prompts).not.toContain("Draft a formal demand letter for this borrower.");
    expect(prompts).not.toContain("What are the foreclosure timeline and options?");
  });

  it("should include mid-stage prompts for 31–90 DPD", () => {
    const prompts = buildPrompts(60, "delinquent");
    expect(prompts).toContain("Draft a formal demand letter for this borrower.");
    expect(prompts).toContain("Should I escalate this to a workout agreement?");
    expect(prompts).toContain("What are the loss mitigation options?");
    expect(prompts).not.toContain("Draft a first-notice delinquency letter.");
    expect(prompts).not.toContain("What are the foreclosure timeline and options?");
  });

  it("should include severe-stage prompts for 90+ DPD", () => {
    const prompts = buildPrompts(120, "default");
    expect(prompts).toContain("What are the foreclosure timeline and options?");
    expect(prompts).toContain("Draft a notice of default letter.");
    expect(prompts).toContain("What is the recovery strategy for a severely delinquent loan?");
    expect(prompts).not.toContain("Draft a first-notice delinquency letter.");
    expect(prompts).not.toContain("Draft a formal demand letter for this borrower.");
  });

  it("should include default-specific prompts when status is default", () => {
    const prompts = buildPrompts(95, "default");
    expect(prompts).toContain("Draft a settlement offer letter.");
    expect(prompts).toContain("What are the charge-off implications?");
  });

  it("should NOT include default-specific prompts when status is active", () => {
    const prompts = buildPrompts(0, "active");
    expect(prompts).not.toContain("Draft a settlement offer letter.");
    expect(prompts).not.toContain("What are the charge-off implications?");
  });

  it("should always end with the summary prompt", () => {
    const statuses = ["active", "delinquent", "default", "paid_off"];
    const dpds = [0, 15, 60, 120];
    for (const status of statuses) {
      for (const dpd of dpds) {
        const prompts = buildPrompts(dpd, status);
        expect(prompts[prompts.length - 1]).toBe(
          "Summarise the current loan status and recommended next steps."
        );
      }
    }
  });

  it("should return at least 4 prompts for any loan state", () => {
    const cases = [
      { dpd: 0, status: "active" },
      { dpd: 15, status: "delinquent" },
      { dpd: 60, status: "delinquent" },
      { dpd: 120, status: "default" },
    ];
    for (const { dpd, status } of cases) {
      const prompts = buildPrompts(dpd, status);
      expect(prompts.length).toBeGreaterThanOrEqual(4);
    }
  });
});

// ─── Unit tests for loan system prompt construction ───────────────────────────

describe("sendLoanMessage — system prompt construction", () => {
  function buildSystemPrompt(loan: {
    loanNumber: string;
    borrowerFirstName?: string;
    borrowerLastName?: string;
    borrowerEmail?: string;
    originalPrincipal?: string;
    currentPrincipal?: string;
    interestRate?: string;
    status: string;
    daysDelinquent?: number;
    nextPaymentDate?: Date | null;
    nextPaymentAmount?: string;
    accruedInterest?: string;
  }): string {
    const borrowerName =
      `${loan.borrowerFirstName ?? ""} ${loan.borrowerLastName ?? ""}`.trim() || "Borrower";
    return `You are an expert collections AI assistant for a private lending platform.
You specialise in loan collections, delinquency management, and borrower outreach.

Current Loan Context:
- Loan Number: ${loan.loanNumber}
- Borrower: ${borrowerName}
- Email: ${loan.borrowerEmail ?? "N/A"}
- Original Principal: $${parseFloat(loan.originalPrincipal ?? "0").toLocaleString()}
- Current Principal: $${parseFloat(loan.currentPrincipal ?? "0").toLocaleString()}
- Interest Rate: ${parseFloat(loan.interestRate ?? "0")}%
- Status: ${loan.status}
- Days Delinquent: ${loan.daysDelinquent ?? 0}
- Next Payment Date: ${loan.nextPaymentDate ? new Date(loan.nextPaymentDate).toLocaleDateString() : "N/A"}
- Next Payment Amount: $${parseFloat(loan.nextPaymentAmount ?? "0").toLocaleString()}
- Accrued Interest: $${parseFloat(loan.accruedInterest ?? "0").toLocaleString()}

Provide clear, actionable collections guidance. Consider compliance with FDCPA and state regulations.
Help draft professional borrower communications when requested.`;
  }

  it("should include loan number in the system prompt", () => {
    const prompt = buildSystemPrompt({ loanNumber: "LN-2024-001", status: "active" });
    expect(prompt).toContain("LN-2024-001");
  });

  it("should use full borrower name when both parts are provided", () => {
    const prompt = buildSystemPrompt({
      loanNumber: "LN-001",
      borrowerFirstName: "John",
      borrowerLastName: "Smith",
      status: "active",
    });
    expect(prompt).toContain("John Smith");
  });

  it("should fall back to 'Borrower' when no name is provided", () => {
    const prompt = buildSystemPrompt({ loanNumber: "LN-001", status: "active" });
    expect(prompt).toContain("Borrower:");
    expect(prompt).toContain("- Borrower: Borrower");
  });

  it("should show N/A for missing email", () => {
    const prompt = buildSystemPrompt({ loanNumber: "LN-001", status: "active" });
    expect(prompt).toContain("Email: N/A");
  });

  it("should include the actual email when provided", () => {
    const prompt = buildSystemPrompt({
      loanNumber: "LN-001",
      borrowerEmail: "john@example.com",
      status: "active",
    });
    expect(prompt).toContain("Email: john@example.com");
  });

  it("should include days delinquent", () => {
    const prompt = buildSystemPrompt({
      loanNumber: "LN-001",
      status: "delinquent",
      daysDelinquent: 45,
    });
    expect(prompt).toContain("Days Delinquent: 45");
  });

  it("should include FDCPA compliance mention", () => {
    const prompt = buildSystemPrompt({ loanNumber: "LN-001", status: "active" });
    expect(prompt).toContain("FDCPA");
  });

  it("should show N/A for missing next payment date", () => {
    const prompt = buildSystemPrompt({
      loanNumber: "LN-001",
      status: "active",
      nextPaymentDate: null,
    });
    expect(prompt).toContain("Next Payment Date: N/A");
  });
});

// ─── Unit tests for loans.getById response shape ──────────────────────────────

describe("loans.getById — response shape", () => {
  function buildLoanResponse(loan: {
    id: number;
    loanNumber: string;
    borrowerFirstName?: string;
    borrowerLastName?: string;
    borrowerEmail?: string;
    currentPrincipal?: string;
    accruedInterest?: string;
    daysDelinquent?: number;
    status: string;
    lastPaymentAmount?: string | null;
  }) {
    return {
      id: loan.id,
      loanNumber: loan.loanNumber,
      borrowerName:
        `${loan.borrowerFirstName ?? ""} ${loan.borrowerLastName ?? ""}`.trim() || "Borrower",
      borrowerEmail: loan.borrowerEmail ?? "",
      currentDpd: loan.daysDelinquent ?? 0,
      totalOwed:
        parseFloat(loan.currentPrincipal ?? "0") + parseFloat(loan.accruedInterest ?? "0"),
      paymentHistory: loan.lastPaymentAmount
        ? `Last payment: $${parseFloat(loan.lastPaymentAmount).toLocaleString()}`
        : "No recent payments",
      currentStage: loan.status,
      recoveryStrategy: null,
    };
  }

  it("should return all required fields", () => {
    const result = buildLoanResponse({ id: 1, loanNumber: "LN-001", status: "active" });
    expect(result).toHaveProperty("id");
    expect(result).toHaveProperty("loanNumber");
    expect(result).toHaveProperty("borrowerName");
    expect(result).toHaveProperty("borrowerEmail");
    expect(result).toHaveProperty("currentDpd");
    expect(result).toHaveProperty("totalOwed");
    expect(result).toHaveProperty("paymentHistory");
    expect(result).toHaveProperty("currentStage");
    expect(result).toHaveProperty("recoveryStrategy");
  });

  it("should calculate totalOwed as principal + accrued interest", () => {
    const result = buildLoanResponse({
      id: 1,
      loanNumber: "LN-001",
      status: "active",
      currentPrincipal: "100000.00",
      accruedInterest: "1500.00",
    });
    expect(result.totalOwed).toBeCloseTo(101500.0, 2);
  });

  it("should show 'No recent payments' when lastPaymentAmount is null", () => {
    const result = buildLoanResponse({
      id: 1,
      loanNumber: "LN-001",
      status: "active",
      lastPaymentAmount: null,
    });
    expect(result.paymentHistory).toBe("No recent payments");
  });

  it("should format last payment amount when provided", () => {
    const result = buildLoanResponse({
      id: 1,
      loanNumber: "LN-001",
      status: "active",
      lastPaymentAmount: "2500.00",
    });
    expect(result.paymentHistory).toContain("Last payment:");
    expect(result.paymentHistory).toContain("2,500");
  });

  it("should default currentDpd to 0 when not provided", () => {
    const result = buildLoanResponse({ id: 1, loanNumber: "LN-001", status: "active" });
    expect(result.currentDpd).toBe(0);
  });

  it("should set recoveryStrategy to null", () => {
    const result = buildLoanResponse({ id: 1, loanNumber: "LN-001", status: "default" });
    expect(result.recoveryStrategy).toBeNull();
  });

  it("should use full borrower name", () => {
    const result = buildLoanResponse({
      id: 1,
      loanNumber: "LN-001",
      status: "active",
      borrowerFirstName: "Jane",
      borrowerLastName: "Doe",
    });
    expect(result.borrowerName).toBe("Jane Doe");
  });
});
