/**
 * TDD: Credit Decisioning — AIChatBox integration
 *
 * The todo.md specifies:
 *   "Integrate AIChatBox into CreditDecisioning.tsx"
 *
 * This requires a server-side `creditDecisioning.chat` mutation that:
 *   1. Accepts a messages array (conversation history)
 *   2. Injects a credit-decisioning system prompt
 *   3. Calls invokeLLM and returns the assistant response
 *
 * These tests verify the procedure exists and has the correct shape.
 */
import { describe, it, expect } from "vitest";
import { appRouter } from "./routers";

describe("Credit Decisioning — chat procedure (AIChatBox integration)", () => {
  describe("creditDecisioning.chat procedure", () => {
    it("is defined on the router", () => {
      expect(appRouter._def.procedures["creditDecisioning.chat"]).toBeDefined();
    });

    it("is a mutation procedure", () => {
      const proc = appRouter._def.procedures["creditDecisioning.chat"];
      expect(proc._def.type).toBe("mutation");
    });

    it("accepts a messages array with role and content", () => {
      const proc = appRouter._def.procedures["creditDecisioning.chat"];
      const schema = proc._def.inputs[0];
      const validInput = {
        messages: [
          { role: "user", content: "What is the LTV ratio for this deal?" },
        ],
      };
      const result = schema.safeParse(validInput);
      expect(result.success).toBe(true);
    });

    it("accepts multi-turn conversation history", () => {
      const proc = appRouter._def.procedures["creditDecisioning.chat"];
      const schema = proc._def.inputs[0];
      const validInput = {
        messages: [
          { role: "user", content: "What is LTV?" },
          { role: "assistant", content: "LTV stands for Loan-to-Value ratio." },
          { role: "user", content: "What is a good LTV for private lending?" },
        ],
      };
      const result = schema.safeParse(validInput);
      expect(result.success).toBe(true);
    });

    it("rejects empty messages array", () => {
      const proc = appRouter._def.procedures["creditDecisioning.chat"];
      const schema = proc._def.inputs[0];
      const result = schema.safeParse({ messages: [] });
      expect(result.success).toBe(false);
    });

    it("rejects message with invalid role", () => {
      const proc = appRouter._def.procedures["creditDecisioning.chat"];
      const schema = proc._def.inputs[0];
      const result = schema.safeParse({
        messages: [{ role: "invalid_role", content: "Hello" }],
      });
      expect(result.success).toBe(false);
    });

    it("rejects message with empty content", () => {
      const proc = appRouter._def.procedures["creditDecisioning.chat"];
      const schema = proc._def.inputs[0];
      const result = schema.safeParse({
        messages: [{ role: "user", content: "" }],
      });
      expect(result.success).toBe(false);
    });

    it("rejects missing messages field", () => {
      const proc = appRouter._def.procedures["creditDecisioning.chat"];
      const schema = proc._def.inputs[0];
      const result = schema.safeParse({});
      expect(result.success).toBe(false);
    });

    it("accepts optional dealId context parameter", () => {
      const proc = appRouter._def.procedures["creditDecisioning.chat"];
      const schema = proc._def.inputs[0];
      const result = schema.safeParse({
        messages: [{ role: "user", content: "Analyse this deal" }],
        dealId: 42,
      });
      expect(result.success).toBe(true);
    });

    it("accepts optional scorecardId context parameter", () => {
      const proc = appRouter._def.procedures["creditDecisioning.chat"];
      const schema = proc._def.inputs[0];
      const result = schema.safeParse({
        messages: [{ role: "user", content: "Explain this scorecard" }],
        scorecardId: 7,
      });
      expect(result.success).toBe(true);
    });
  });

  // ── Existing procedures still present ─────────────────────────────────────
  describe("existing creditDecisioning procedures still present", () => {
    it("creditDecisioning.listScorecards is still defined", () => {
      expect(appRouter._def.procedures["creditDecisioning.listScorecards"]).toBeDefined();
    });
    it("creditDecisioning.runDecision is still defined", () => {
      expect(appRouter._def.procedures["creditDecisioning.runDecision"]).toBeDefined();
    });
    it("creditDecisioning.listDecisions is still defined", () => {
      expect(appRouter._def.procedures["creditDecisioning.listDecisions"]).toBeDefined();
    });
    it("creditDecisioning.getScorecard is still defined", () => {
      expect(appRouter._def.procedures["creditDecisioning.getScorecard"]).toBeDefined();
    });
  });
});
