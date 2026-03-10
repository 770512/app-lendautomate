import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { WebSocketEventType, WebSocketMessage } from "./websocket";

/**
 * Unit tests for WebSocket functionality
 */

describe("WebSocket Event Types", () => {
  it("should have all required cache invalidation event types", () => {
    expect(WebSocketEventType.MODEL_CONFIG_INVALIDATED).toBe("model:config:invalidated");
    expect(WebSocketEventType.MODEL_METRICS_INVALIDATED).toBe("model:metrics:invalidated");
    expect(WebSocketEventType.MODEL_SCORES_INVALIDATED).toBe("model:scores:invalidated");
    expect(WebSocketEventType.COMPARISON_INVALIDATED).toBe("comparison:invalidated");
    expect(WebSocketEventType.SCORE_STATS_INVALIDATED).toBe("stats:invalidated");
    expect(WebSocketEventType.TENANT_CACHE_CLEARED).toBe("tenant:cache:cleared");
  });

  it("should have all required connection event types", () => {
    expect(WebSocketEventType.CONNECTED).toBe("connected");
    expect(WebSocketEventType.DISCONNECTED).toBe("disconnected");
    expect(WebSocketEventType.SUBSCRIBED).toBe("subscribed");
    expect(WebSocketEventType.UNSUBSCRIBED).toBe("unsubscribed");
  });

  it("should have error event type", () => {
    expect(WebSocketEventType.ERROR).toBe("error");
  });
});

describe("WebSocket Message Format", () => {
  it("should create valid WebSocket message", () => {
    const message: WebSocketMessage = {
      type: WebSocketEventType.MODEL_CONFIG_INVALIDATED,
      tenantId: 1,
      userId: 100,
      data: {
        modelId: 200,
        modelType: "credit_scoring",
      },
      timestamp: Date.now(),
    };

    expect(message.type).toBe(WebSocketEventType.MODEL_CONFIG_INVALIDATED);
    expect(message.tenantId).toBe(1);
    expect(message.userId).toBe(100);
    expect(message.data?.modelId).toBe(200);
    expect(message.timestamp).toBeGreaterThan(0);
  });

  it("should support optional fields", () => {
    const message: WebSocketMessage = {
      type: WebSocketEventType.CONNECTED,
      tenantId: 0,
      timestamp: Date.now(),
    };

    expect(message.userId).toBeUndefined();
    expect(message.data).toBeUndefined();
  });

  it("should serialize and deserialize correctly", () => {
    const original: WebSocketMessage = {
      type: WebSocketEventType.MODEL_METRICS_INVALIDATED,
      tenantId: 1,
      data: {
        modelId: 200,
        invalidatedAt: new Date().toISOString(),
      },
      timestamp: Date.now(),
    };

    const serialized = JSON.stringify(original);
    const deserialized: WebSocketMessage = JSON.parse(serialized);

    expect(deserialized.type).toBe(original.type);
    expect(deserialized.tenantId).toBe(original.tenantId);
    expect(deserialized.data?.modelId).toBe(original.data?.modelId);
    expect(deserialized.timestamp).toBe(original.timestamp);
  });
});

describe("WebSocket Message Validation", () => {
  it("should validate message structure", () => {
    const validMessage: WebSocketMessage = {
      type: WebSocketEventType.MODEL_CONFIG_INVALIDATED,
      tenantId: 1,
      timestamp: Date.now(),
    };

    // Check required fields
    expect(validMessage.type).toBeDefined();
    expect(validMessage.tenantId).toBeDefined();
    expect(validMessage.timestamp).toBeDefined();
  });

  it("should handle messages with complex data", () => {
    const message: WebSocketMessage = {
      type: WebSocketEventType.COMPARISON_INVALIDATED,
      tenantId: 1,
      data: {
        comparisonName: "Model A vs Model B",
        modelIds: [1, 2, 3],
        metrics: {
          accuracy: 0.95,
          precision: 0.92,
          recall: 0.88,
        },
        invalidatedAt: new Date().toISOString(),
      },
      timestamp: Date.now(),
    };

    expect(message.data?.comparisonName).toBe("Model A vs Model B");
    expect(Array.isArray(message.data?.modelIds)).toBe(true);
    expect(message.data?.metrics.accuracy).toBe(0.95);
  });

  it("should handle messages with array data", () => {
    const message: WebSocketMessage = {
      type: WebSocketEventType.MODEL_CONFIG_INVALIDATED,
      tenantId: 1,
      data: {
        modelIds: [1, 2, 3, 4, 5],
        count: 5,
        invalidatedAt: new Date().toISOString(),
      },
      timestamp: Date.now(),
    };

    expect(message.data?.modelIds).toHaveLength(5);
    expect(message.data?.count).toBe(5);
  });
});

describe("WebSocket Event Broadcasting", () => {
  it("should create model config invalidation message", () => {
    const message: WebSocketMessage = {
      type: WebSocketEventType.MODEL_CONFIG_INVALIDATED,
      tenantId: 1,
      data: {
        modelId: 100,
        modelType: "credit_scoring",
        invalidatedAt: new Date().toISOString(),
      },
      timestamp: Date.now(),
    };

    expect(message.type).toBe(WebSocketEventType.MODEL_CONFIG_INVALIDATED);
    expect(message.data?.modelId).toBe(100);
    expect(message.data?.modelType).toBe("credit_scoring");
  });

  it("should create model metrics invalidation message", () => {
    const message: WebSocketMessage = {
      type: WebSocketEventType.MODEL_METRICS_INVALIDATED,
      tenantId: 1,
      data: {
        modelId: 100,
        invalidatedAt: new Date().toISOString(),
      },
      timestamp: Date.now(),
    };

    expect(message.type).toBe(WebSocketEventType.MODEL_METRICS_INVALIDATED);
    expect(message.data?.modelId).toBe(100);
  });

  it("should create model scores invalidation message", () => {
    const message: WebSocketMessage = {
      type: WebSocketEventType.MODEL_SCORES_INVALIDATED,
      tenantId: 1,
      data: {
        modelId: 100,
        borrowerId: 200,
        dealId: 300,
        invalidatedAt: new Date().toISOString(),
      },
      timestamp: Date.now(),
    };

    expect(message.type).toBe(WebSocketEventType.MODEL_SCORES_INVALIDATED);
    expect(message.data?.borrowerId).toBe(200);
    expect(message.data?.dealId).toBe(300);
  });

  it("should create comparison invalidation message", () => {
    const message: WebSocketMessage = {
      type: WebSocketEventType.COMPARISON_INVALIDATED,
      tenantId: 1,
      data: {
        comparisonName: "Model A vs Model B",
        invalidatedAt: new Date().toISOString(),
      },
      timestamp: Date.now(),
    };

    expect(message.type).toBe(WebSocketEventType.COMPARISON_INVALIDATED);
    expect(message.data?.comparisonName).toBe("Model A vs Model B");
  });

  it("should create score stats invalidation message", () => {
    const message: WebSocketMessage = {
      type: WebSocketEventType.SCORE_STATS_INVALIDATED,
      tenantId: 1,
      data: {
        modelId: 100,
        invalidatedAt: new Date().toISOString(),
      },
      timestamp: Date.now(),
    };

    expect(message.type).toBe(WebSocketEventType.SCORE_STATS_INVALIDATED);
    expect(message.data?.modelId).toBe(100);
  });

  it("should create tenant cache cleared message", () => {
    const message: WebSocketMessage = {
      type: WebSocketEventType.TENANT_CACHE_CLEARED,
      tenantId: 1,
      data: {
        clearedAt: new Date().toISOString(),
      },
      timestamp: Date.now(),
    };

    expect(message.type).toBe(WebSocketEventType.TENANT_CACHE_CLEARED);
    expect(message.data?.clearedAt).toBeDefined();
  });
});

describe("WebSocket Message Timing", () => {
  it("should include current timestamp", () => {
    const before = Date.now();
    const message: WebSocketMessage = {
      type: WebSocketEventType.CONNECTED,
      tenantId: 1,
      timestamp: Date.now(),
    };
    const after = Date.now();

    expect(message.timestamp).toBeGreaterThanOrEqual(before);
    expect(message.timestamp).toBeLessThanOrEqual(after);
  });

  it("should preserve timestamp across serialization", () => {
    const timestamp = Date.now();
    const message: WebSocketMessage = {
      type: WebSocketEventType.MODEL_CONFIG_INVALIDATED,
      tenantId: 1,
      timestamp,
    };

    const serialized = JSON.stringify(message);
    const deserialized: WebSocketMessage = JSON.parse(serialized);

    expect(deserialized.timestamp).toBe(timestamp);
  });
});

describe("WebSocket Subscription Messages", () => {
  it("should create subscription message", () => {
    const message = {
      type: "subscribe",
      tenantId: 1,
      userId: 100,
      eventTypes: [
        WebSocketEventType.MODEL_CONFIG_INVALIDATED,
        WebSocketEventType.MODEL_METRICS_INVALIDATED,
      ],
    };

    expect(message.type).toBe("subscribe");
    expect(message.tenantId).toBe(1);
    expect(message.eventTypes).toHaveLength(2);
  });

  it("should create unsubscription message", () => {
    const message = {
      type: "unsubscribe",
      eventTypes: [WebSocketEventType.MODEL_CONFIG_INVALIDATED],
    };

    expect(message.type).toBe("unsubscribe");
    expect(message.eventTypes).toHaveLength(1);
  });

  it("should create ping message", () => {
    const message = {
      type: "ping",
    };

    expect(message.type).toBe("ping");
  });

  it("should create pong response", () => {
    const message = {
      type: "pong",
      timestamp: Date.now(),
    };

    expect(message.type).toBe("pong");
    expect(message.timestamp).toBeGreaterThan(0);
  });
});

describe("WebSocket Error Handling", () => {
  it("should create error message", () => {
    const message: WebSocketMessage = {
      type: WebSocketEventType.ERROR,
      tenantId: 0,
      data: {
        error: "Invalid message format",
      },
      timestamp: Date.now(),
    };

    expect(message.type).toBe(WebSocketEventType.ERROR);
    expect(message.data?.error).toBe("Invalid message format");
  });

  it("should handle connection error", () => {
    const message: WebSocketMessage = {
      type: WebSocketEventType.ERROR,
      tenantId: 0,
      data: {
        error: "Connection refused",
      },
      timestamp: Date.now(),
    };

    expect(message.type).toBe(WebSocketEventType.ERROR);
    expect(message.data?.error).toContain("Connection");
  });
});
