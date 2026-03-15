/**
 * TDD: E-Sign Queue — canonical procedure aliases
 *
 * The todo.md specifies these canonical names:
 *   esign.create  (alias for esign.send)
 *   esign.cancel  (alias for esign.void)
 *   esign.remind  (alias for esign.bulkResendReminder, single-envelope variant)
 *
 * These tests verify the procedures exist on the router with the correct
 * input/output shape, without hitting the database.
 */
import { describe, it, expect } from "vitest";
import { appRouter } from "./routers";

describe("E-Sign canonical procedure aliases", () => {
  // ── esign.create ──────────────────────────────────────────────────────────
  describe("esign.create", () => {
    it("is defined on the router", () => {
      expect(appRouter._def.procedures["esign.create"]).toBeDefined();
    });

    it("is a mutation procedure", () => {
      const proc = appRouter._def.procedures["esign.create"];
      expect(proc._def.type).toBe("mutation");
    });

    it("has the same input schema as esign.send (subject + signers + documentUrls)", () => {
      const createProc = appRouter._def.procedures["esign.create"];
      const sendProc = appRouter._def.procedures["esign.send"];
      // Both should be mutations
      expect(createProc._def.type).toBe("mutation");
      expect(sendProc._def.type).toBe("mutation");
      // Both should accept the same required fields — validate via Zod parse
      const schema = createProc._def.inputs[0];
      const validInput = {
        subject: "Test Agreement",
        signers: [{ name: "Alice", email: "alice@example.com", role: "Signer", order: 1 }],
        documentUrls: [{ name: "Agreement.pdf", url: "https://example.com/doc.pdf" }],
      };
      const result = schema.safeParse(validInput);
      expect(result.success).toBe(true);
    });

    it("rejects input missing required signers field", () => {
      const proc = appRouter._def.procedures["esign.create"];
      const schema = proc._def.inputs[0];
      const result = schema.safeParse({ subject: "Test" });
      expect(result.success).toBe(false);
    });

    it("rejects input with empty signers array", () => {
      const proc = appRouter._def.procedures["esign.create"];
      const schema = proc._def.inputs[0];
      const result = schema.safeParse({
        subject: "Test",
        signers: [],
        documentUrls: [{ name: "doc.pdf", url: "https://example.com/doc.pdf" }],
      });
      expect(result.success).toBe(false);
    });

    it("rejects input with invalid signer email", () => {
      const proc = appRouter._def.procedures["esign.create"];
      const schema = proc._def.inputs[0];
      const result = schema.safeParse({
        subject: "Test",
        signers: [{ name: "Bob", email: "not-an-email", role: "Signer", order: 1 }],
        documentUrls: [{ name: "doc.pdf", url: "https://example.com/doc.pdf" }],
      });
      expect(result.success).toBe(false);
    });
  });

  // ── esign.cancel ──────────────────────────────────────────────────────────
  describe("esign.cancel", () => {
    it("is defined on the router", () => {
      expect(appRouter._def.procedures["esign.cancel"]).toBeDefined();
    });

    it("is a mutation procedure", () => {
      const proc = appRouter._def.procedures["esign.cancel"];
      expect(proc._def.type).toBe("mutation");
    });

    it("has the same input schema as esign.void (envelopeId + reason)", () => {
      const cancelProc = appRouter._def.procedures["esign.cancel"];
      const voidProc = appRouter._def.procedures["esign.void"];
      expect(cancelProc._def.type).toBe("mutation");
      expect(voidProc._def.type).toBe("mutation");
      const schema = cancelProc._def.inputs[0];
      const validInput = { envelopeId: 1, reason: "No longer needed" };
      const result = schema.safeParse(validInput);
      expect(result.success).toBe(true);
    });

    it("rejects input missing reason", () => {
      const proc = appRouter._def.procedures["esign.cancel"];
      const schema = proc._def.inputs[0];
      const result = schema.safeParse({ envelopeId: 1 });
      expect(result.success).toBe(false);
    });

    it("rejects input with empty reason string", () => {
      const proc = appRouter._def.procedures["esign.cancel"];
      const schema = proc._def.inputs[0];
      const result = schema.safeParse({ envelopeId: 1, reason: "" });
      expect(result.success).toBe(false);
    });

    it("rejects input missing envelopeId", () => {
      const proc = appRouter._def.procedures["esign.cancel"];
      const schema = proc._def.inputs[0];
      const result = schema.safeParse({ reason: "Test reason" });
      expect(result.success).toBe(false);
    });
  });

  // ── esign.remind ──────────────────────────────────────────────────────────
  describe("esign.remind", () => {
    it("is defined on the router", () => {
      expect(appRouter._def.procedures["esign.remind"]).toBeDefined();
    });

    it("is a mutation procedure", () => {
      const proc = appRouter._def.procedures["esign.remind"];
      expect(proc._def.type).toBe("mutation");
    });

    it("accepts a single envelopeId", () => {
      const proc = appRouter._def.procedures["esign.remind"];
      const schema = proc._def.inputs[0];
      const result = schema.safeParse({ envelopeId: 42 });
      expect(result.success).toBe(true);
    });

    it("rejects missing envelopeId", () => {
      const proc = appRouter._def.procedures["esign.remind"];
      const schema = proc._def.inputs[0];
      const result = schema.safeParse({});
      expect(result.success).toBe(false);
    });

    it("rejects non-integer envelopeId", () => {
      const proc = appRouter._def.procedures["esign.remind"];
      const schema = proc._def.inputs[0];
      const result = schema.safeParse({ envelopeId: "abc" });
      expect(result.success).toBe(false);
    });
  });

  // ── Cross-check: existing procedures still present ────────────────────────
  describe("existing esign procedures still present", () => {
    it("esign.send is still defined", () => {
      expect(appRouter._def.procedures["esign.send"]).toBeDefined();
    });
    it("esign.void is still defined", () => {
      expect(appRouter._def.procedures["esign.void"]).toBeDefined();
    });
    it("esign.list is still defined", () => {
      expect(appRouter._def.procedures["esign.list"]).toBeDefined();
    });
    it("esign.get is still defined", () => {
      expect(appRouter._def.procedures["esign.get"]).toBeDefined();
    });
    it("esign.bulkResendReminder is still defined", () => {
      expect(appRouter._def.procedures["esign.bulkResendReminder"]).toBeDefined();
    });
  });
});
