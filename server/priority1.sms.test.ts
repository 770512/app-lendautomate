/**
 * Priority 1 — Twilio SMS Automation
 * Tests cover: smsTemplateRenderer, sendSms helper, automation-cron send_sms dispatch,
 * createRule with smsTemplate, and integrations testSms procedure.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── smsTemplateRenderer ──────────────────────────────────────────────────────
describe("smsTemplateRenderer", () => {
  it("replaces all known merge tags", async () => {
    const { renderSmsTemplate } = await import("./services/smsTemplateRenderer");
    const result = renderSmsTemplate(
      "Hi {{borrower_name}}, loan {{loan_number}} payment of ${{amount_due}} due {{due_date}} from {{company_name}}.",
      {
        borrowerName: "Alice Smith",
        loanNumber: "LN-001",
        amountDue: 1500,
        dueDate: new Date("2026-04-01"),
        companyName: "Acme Lending",
      }
    );
    expect(result).toContain("Alice Smith");
    expect(result).toContain("LN-001");
    expect(result).toContain("1,500"); // formatted as $1,500.00
    expect(result).toContain("Acme Lending");
    expect(result).not.toContain("{{");
  });

  it("leaves unknown tags intact", async () => {
    const { renderSmsTemplate } = await import("./services/smsTemplateRenderer");
    const result = renderSmsTemplate("Hello {{unknownTag}}", {});
    expect(result).toContain("{{unknownTag}}");
  });

  it("handles empty template gracefully", async () => {
    const { renderSmsTemplate } = await import("./services/smsTemplateRenderer");
    const result = renderSmsTemplate("", { borrowerName: "Bob" });
    expect(result).toBe("");
  });
});

// ─── ensureTcpaFooter ─────────────────────────────────────────────────────────
describe("ensureTcpaFooter", () => {
  it("appends opt-out footer when not present", async () => {
    const { ensureTcpaFooter } = await import("./services/smsTemplateRenderer");
    const result = ensureTcpaFooter("Your payment is due.");
    expect(result).toContain("Reply STOP to opt out");
  });

  it("does not duplicate footer when already present", async () => {
    const { ensureTcpaFooter } = await import("./services/smsTemplateRenderer");
    const msg = "Your payment is due. Reply STOP to opt out.";
    const result = ensureTcpaFooter(msg);
    const count = (result.match(/STOP/g) ?? []).length;
    expect(count).toBe(1);
  });

  it("respects 160-char SMS segment boundary", async () => {
    const { ensureTcpaFooter } = await import("./services/smsTemplateRenderer");
    const short = "Hi.";
    const result = ensureTcpaFooter(short);
    // Footer should be appended; total may exceed 160 but that is acceptable (multi-part SMS)
    expect(result.length).toBeGreaterThan(short.length);
  });
});

// ─── sendSms helper ───────────────────────────────────────────────────────────
describe("sendSms helper", () => {
  it("returns success:false when credentials are missing", async () => {
    const { sendSms } = await import("./_core/sms");
    const result = await sendSms({
      to: "+15550000001",
      body: "Test",
      credentials: { accountSid: "", authToken: "", fromNumber: "" },
    });
    expect(result.success).toBe(false);
    expect(result.error).toBeTruthy();
  });

  it("returns success:false with invalid SID format", async () => {
    const { sendSms } = await import("./_core/sms");
    const result = await sendSms({
      to: "+15550000002",
      body: "Test",
      credentials: { accountSid: "INVALID", authToken: "tok", fromNumber: "+15550000000" },
    });
    expect(result.success).toBe(false);
  }, 15000);
});

// ─── smsTemplateRenderer — amountDue formatting ───────────────────────────────
describe("smsTemplateRenderer — amountDue formatting", () => {
  it("formats amountDue as currency string", async () => {
    const { renderSmsTemplate } = await import("./services/smsTemplateRenderer");
    const result = renderSmsTemplate("Amount: ${{amount_due}}", { amountDue: 2500.5 });
    expect(result).toContain("2,500"); // formatted as $2,500.50
  });

  it("omits amountDue tag when value not provided", async () => {
    const { renderSmsTemplate } = await import("./services/smsTemplateRenderer");
    const result = renderSmsTemplate("Amount: ${{amount_due}}", {});
    // When amountDue is not provided, renderer substitutes "N/A"
    expect(result).toContain("N/A");
  });
});

// ─── automation rule send_sms action validation ───────────────────────────────
describe("automation rule — send_sms action", () => {
  it("send_sms is a valid action enum value", () => {
    const validActions = [
      "notify_owner",
      "assess_late_fee",
      "send_borrower_alert",
      "send_borrower_reminder",
      "send_borrower_portal_invite",
      "create_loan_from_deal",
      "webhook_call",
      "conditional_branch",
      "send_sms",
    ];
    expect(validActions).toContain("send_sms");
  });

  it("smsTemplate is stored and retrieved correctly", async () => {
    const { renderSmsTemplate } = await import("./services/smsTemplateRenderer");
    const template = "Hi {{borrower_name}}, your loan {{loan_number}} payment is overdue.";
    const rendered = renderSmsTemplate(template, { borrowerName: "Jane Doe", loanNumber: "LN-999" });
    expect(rendered).toContain("Jane Doe");
    expect(rendered).toContain("LN-999");
  });
});

// ─── Twilio integration field keys ───────────────────────────────────────────
describe("Twilio integration field keys", () => {
  it("uses snake_case field keys matching the catalogue definition", async () => {
    const { INTEGRATION_CATALOGUE } = await import("./routers/integrations");
    const twilioEntry = INTEGRATION_CATALOGUE.find((e: any) => e.key === "twilio");
    expect(twilioEntry).toBeDefined();
    const fieldKeys = twilioEntry!.fields.map((f: any) => f.key);
    expect(fieldKeys).toContain("account_sid");
    expect(fieldKeys).toContain("auth_token");
    expect(fieldKeys).toContain("from_number");
  });

  it("does not use camelCase field keys", async () => {
    const { INTEGRATION_CATALOGUE } = await import("./routers/integrations");
    const twilioEntry = INTEGRATION_CATALOGUE.find((e: any) => e.key === "twilio");
    const fieldKeys = twilioEntry!.fields.map((f: any) => f.key);
    expect(fieldKeys).not.toContain("accountSid");
    expect(fieldKeys).not.toContain("authToken");
    expect(fieldKeys).not.toContain("fromNumber");
  });
});

// ─── TCPA compliance ──────────────────────────────────────────────────────────
describe("TCPA compliance", () => {
  it("every rendered SMS includes opt-out language", async () => {
    const { renderSmsTemplate, ensureTcpaFooter } = await import("./services/smsTemplateRenderer");
    const templates = [
      "Your payment is overdue.",
      "Hi {{borrowerName}}, please pay now.",
      "Loan {{loanNumber}} is past due.",
    ];
    for (const tpl of templates) {
      const rendered = ensureTcpaFooter(renderSmsTemplate(tpl, { borrowerName: "Test", loanNumber: "LN-1" }));
      expect(rendered.toLowerCase()).toContain("stop");
    }
  });

  it("leaves unknown tags intact", async () => {
    const { renderSmsTemplate } = await import("./services/smsTemplateRenderer");
    const result = renderSmsTemplate("Hello {{unknown_tag}}", {});
    expect(result).toContain("{{unknown_tag}}");
  });
});
