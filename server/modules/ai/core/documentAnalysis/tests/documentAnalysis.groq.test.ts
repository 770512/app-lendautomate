import { describe, it, expect, beforeAll } from "vitest";
import { invokeLLMWithProvider } from "../../../../../_core/llmProvider";

describe("Document Analysis with Groq Provider", () => {
  beforeAll(() => {
    if (!process.env.GROQ_API_KEY) {
      throw new Error("GROQ_API_KEY is not set");
    }
  });

  it("should analyze bank statement document using Groq", async () => {
    const bankStatementPrompt = `You are an expert document analyzer for mortgage lending. Analyze the following bank statement and extract key financial information.

Document Type: Bank Statement
Document Content: 
- Account Holder: John Doe
- Account Number: ****1234
- Statement Period: January 1, 2024 - January 31, 2024
- Opening Balance: $45,000
- Closing Balance: $52,500
- Total Deposits: $15,000
- Total Withdrawals: $7,500
- Average Balance: $48,750

Please extract and validate the following information in JSON format:
{
  "extractedData": {
    "account_holder_name": "string",
    "account_number": "string",
    "closing_balance": number,
    "average_balance": number,
    "total_deposits": number,
    "total_withdrawals": number
  },
  "confidence": number (0-100),
  "warnings": string[]
}`;

    const response = await invokeLLMWithProvider(
      {
        messages: [
          {
            role: "user",
            content: bankStatementPrompt,
          },
        ],
        max_tokens: 500,
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "document_analysis",
            strict: true,
            schema: {
              type: "object",
              properties: {
                extractedData: {
                  type: "object",
                  properties: {
                    account_holder_name: { type: "string" },
                    account_number: { type: "string" },
                    closing_balance: { type: "number" },
                    average_balance: { type: "number" },
                    total_deposits: { type: "number" },
                    total_withdrawals: { type: "number" },
                  },
                  required: [
                    "account_holder_name",
                    "closing_balance",
                    "average_balance",
                  ],
                },
                confidence: { type: "number" },
                warnings: {
                  type: "array",
                  items: { type: "string" },
                },
              },
              required: ["extractedData", "confidence", "warnings"],
              additionalProperties: false,
            },
          },
        },
      },
      {
        primaryProvider: "groq",
        fallbackEnabled: false,
      }
    );

    expect(response).toBeDefined();
    expect(response.choices).toBeDefined();
    expect(response.choices.length).toBeGreaterThan(0);

    const content = response.choices[0].message.content;
    expect(typeof content).toBe("string");

    // Parse JSON response
    const parsed = JSON.parse(content);
    expect(parsed.extractedData).toBeDefined();
    expect(parsed.confidence).toBeGreaterThan(0);
    expect(parsed.confidence).toBeLessThanOrEqual(100);

    console.log("✅ Bank Statement Analysis Test Passed!");
    console.log("Confidence Score:", parsed.confidence);
    console.log("Extracted Account Holder:", parsed.extractedData.account_holder_name);
    console.log(
      "Closing Balance:",
      parsed.extractedData.closing_balance
    );
  });

  it("should analyze tax return document using Groq", async () => {
    const taxReturnPrompt = `You are an expert document analyzer for mortgage lending. Analyze the following tax return document and extract key financial information.

Document Type: Tax Return (Form 1040)
Document Content:
- Taxpayer Name: Jane Smith
- Tax Year: 2023
- Filing Status: Single
- Gross Income: $85,000
- Adjusted Gross Income (AGI): $78,500
- Total Tax: $12,000
- Refund: $2,500

Please extract and validate the following information in JSON format:
{
  "extractedData": {
    "taxpayer_name": "string",
    "tax_year": number,
    "gross_income": number,
    "agi": number,
    "total_tax": number
  },
  "confidence": number (0-100),
  "warnings": string[]
}`;

    const response = await invokeLLMWithProvider(
      {
        messages: [
          {
            role: "user",
            content: taxReturnPrompt,
          },
        ],
        max_tokens: 500,
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "tax_return_analysis",
            strict: true,
            schema: {
              type: "object",
              properties: {
                extractedData: {
                  type: "object",
                  properties: {
                    taxpayer_name: { type: "string" },
                    tax_year: { type: "number" },
                    gross_income: { type: "number" },
                    agi: { type: "number" },
                    total_tax: { type: "number" },
                  },
                  required: ["taxpayer_name", "tax_year", "gross_income"],
                },
                confidence: { type: "number" },
                warnings: {
                  type: "array",
                  items: { type: "string" },
                },
              },
              required: ["extractedData", "confidence", "warnings"],
              additionalProperties: false,
            },
          },
        },
      },
      {
        primaryProvider: "groq",
        fallbackEnabled: false,
      }
    );

    expect(response).toBeDefined();
    expect(response.choices).toBeDefined();

    const content = response.choices[0].message.content;
    const parsed = JSON.parse(content);

    expect(parsed.extractedData.taxpayer_name).toBeDefined();
    expect(parsed.extractedData.tax_year).toBe(2023);
    expect(parsed.confidence).toBeGreaterThan(0);

    console.log("✅ Tax Return Analysis Test Passed!");
    console.log("Confidence Score:", parsed.confidence);
    console.log("Taxpayer Name:", parsed.extractedData.taxpayer_name);
    console.log("Gross Income:", parsed.extractedData.gross_income);
  });
});
