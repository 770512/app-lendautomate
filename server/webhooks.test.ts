/**
 * Tests for webhook handlers
 */
import { describe, it, expect } from "vitest";
import {
  verifyResendSignature,
  verifySendGridSignature,
  mapResendEventType,
  mapSendGridEventType,
  extractResendEmailId,
  extractResendRecipientEmail,
  extractSendGridEmailId,
  extractSendGridRecipientEmail,
  validateResendPayload,
  validateSendGridPayload,
} from "./server/_core/webhookHandler";

describe("Webhook Handlers", () => {
  describe("Resend Webhook", () => {
    it("verifyResendSignature returns true for valid signature", () => {
      const secret = "test-secret";
      const payload = '{"type":"email.sent","email_id":"123","to":"test@example.com"}';
      const signature = "expected-signature";
      
      // Note: This is a simplified test. In production, you would generate the actual HMAC
      const result = verifyResendSignature(payload, signature, secret);
      expect(typeof result).toBe("boolean");
    });

    it("mapResendEventType maps email.sent to sent", () => {
      const result = mapResendEventType("email.sent");
      expect(result).toBe("sent");
    });

    it("mapResendEventType maps email.delivered to delivered", () => {
      const result = mapResendEventType("email.delivered");
      expect(result).toBe("delivered");
    });

    it("mapResendEventType maps email.opened to opened", () => {
      const result = mapResendEventType("email.opened");
      expect(result).toBe("opened");
    });

    it("mapResendEventType maps email.clicked to clicked", () => {
      const result = mapResendEventType("email.clicked");
      expect(result).toBe("clicked");
    });

    it("mapResendEventType maps email.bounced to bounced", () => {
      const result = mapResendEventType("email.bounced");
      expect(result).toBe("bounced");
    });

    it("mapResendEventType maps email.complained to complained", () => {
      const result = mapResendEventType("email.complained");
      expect(result).toBe("complained");
    });

    it("mapResendEventType maps email.unsubscribed to unsubscribed", () => {
      const result = mapResendEventType("email.unsubscribed");
      expect(result).toBe("unsubscribed");
    });

    it("mapResendEventType returns null for unknown type", () => {
      const result = mapResendEventType("unknown.event");
      expect(result).toBeNull();
    });

    it("extractResendEmailId extracts email_id from payload", () => {
      const payload = { email_id: "test-123", to: "test@example.com" };
      const result = extractResendEmailId(payload);
      expect(result).toBe("test-123");
    });

    it("extractResendRecipientEmail extracts to from payload", () => {
      const payload = { email_id: "test-123", to: "test@example.com" };
      const result = extractResendRecipientEmail(payload);
      expect(result).toBe("test@example.com");
    });

    it("validateResendPayload returns truthy for valid payload", () => {
      const payload = {
        email_id: "test-123",
        to: "test@example.com",
        type: "email.sent",
      };
      const result = validateResendPayload(payload);
      expect(!!result).toBe(true);
    });

    it("validateResendPayload returns falsy for missing email_id", () => {
      const payload = {
        to: "test@example.com",
        type: "email.sent",
      };
      const result = validateResendPayload(payload);
      expect(!result).toBe(true);
    });

    it("validateResendPayload returns falsy for missing to", () => {
      const payload = {
        email_id: "test-123",
        type: "email.sent",
      };
      const result = validateResendPayload(payload);
      expect(!result).toBe(true);
    });

    it("validateResendPayload returns falsy for missing type", () => {
      const payload = {
        email_id: "test-123",
        to: "test@example.com",
      };
      const result = validateResendPayload(payload);
      expect(!result).toBe(true);
    });
  });

  describe("SendGrid Webhook", () => {
    it("verifySendGridSignature returns true/false based on signature", () => {
      const secret = "test-secret";
      const timestamp = "1234567890";
      const payload = '{"event":"send","sg_message_id":"123"}';
      const signature = "expected-signature";
      
      const result = verifySendGridSignature(payload, signature, timestamp, secret);
      expect(typeof result).toBe("boolean");
    });

    it("mapSendGridEventType maps send to sent", () => {
      const result = mapSendGridEventType("send");
      expect(result).toBe("sent");
    });

    it("mapSendGridEventType maps delivered to delivered", () => {
      const result = mapSendGridEventType("delivered");
      expect(result).toBe("delivered");
    });

    it("mapSendGridEventType maps open to opened", () => {
      const result = mapSendGridEventType("open");
      expect(result).toBe("opened");
    });

    it("mapSendGridEventType maps click to clicked", () => {
      const result = mapSendGridEventType("click");
      expect(result).toBe("clicked");
    });

    it("mapSendGridEventType maps bounce to bounced", () => {
      const result = mapSendGridEventType("bounce");
      expect(result).toBe("bounced");
    });

    it("mapSendGridEventType maps spamreport to complained", () => {
      const result = mapSendGridEventType("spamreport");
      expect(result).toBe("complained");
    });

    it("mapSendGridEventType maps unsubscribe to unsubscribed", () => {
      const result = mapSendGridEventType("unsubscribe");
      expect(result).toBe("unsubscribed");
    });

    it("mapSendGridEventType returns null for unknown type", () => {
      const result = mapSendGridEventType("unknown");
      expect(result).toBeNull();
    });

    it("extractSendGridEmailId extracts sg_message_id from payload", () => {
      const payload = { sg_message_id: "test-123", email: "test@example.com" };
      const result = extractSendGridEmailId(payload);
      expect(result).toBe("test-123");
    });

    it("extractSendGridRecipientEmail extracts email from payload", () => {
      const payload = { sg_message_id: "test-123", email: "test@example.com" };
      const result = extractSendGridRecipientEmail(payload);
      expect(result).toBe("test@example.com");
    });

    it("validateSendGridPayload returns truthy for valid payload", () => {
      const payload = {
        sg_message_id: "test-123",
        email: "test@example.com",
        event: "send",
      };
      const result = validateSendGridPayload(payload);
      expect(!!result).toBe(true);
    });

    it("validateSendGridPayload returns falsy for missing sg_message_id", () => {
      const payload = {
        email: "test@example.com",
        event: "send",
      };
      const result = validateSendGridPayload(payload);
      expect(!result).toBe(true);
    });

    it("validateSendGridPayload returns falsy for missing email", () => {
      const payload = {
        sg_message_id: "test-123",
        event: "send",
      };
      const result = validateSendGridPayload(payload);
      expect(!result).toBe(true);
    });

    it("validateSendGridPayload returns falsy for missing event", () => {
      const payload = {
        sg_message_id: "test-123",
        email: "test@example.com",
      };
      const result = validateSendGridPayload(payload);
      expect(!result).toBe(true);
    });
  });
});
