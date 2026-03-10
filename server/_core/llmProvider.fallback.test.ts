import { describe, it, expect, beforeAll } from "vitest";
import { getLLMProviderManager } from "./llmProvider";

describe("LLM Provider Fallback Mechanism", () => {
  beforeAll(() => {
    if (!process.env.GROQ_API_KEY) {
      throw new Error("GROQ_API_KEY is not set");
    }
  });

  it("should provide provider status information", () => {
    process.env.BUILT_IN_FORGE_API_KEY = "forge-key";
    process.env.GROQ_API_KEY = "groq-key";

    const manager = getLLMProviderManager({
      primaryProvider: "forge",
      fallbackEnabled: true,
    });

    const status = manager.getStatus();

    expect(status.primaryProvider).toBe("forge");
    expect(status.primaryAvailable).toBe(true);
    expect(status.fallbackEnabled).toBe(true);
    expect(status.fallbackAvailable).toBe(true);

    console.log("✅ Provider Status Test Passed!");
    console.log("Primary:", status.primaryProvider);
    console.log("Fallback Enabled:", status.fallbackEnabled);
  });

  it("should allow dynamic provider switching", () => {
    process.env.GROQ_API_KEY = "groq-key";

    const manager = getLLMProviderManager({
      primaryProvider: "forge",
    });

    let status = manager.getStatus();
    const initialProvider = status.effectiveProvider;

    // Switch to Groq
    manager.setProvider("groq");
    status = manager.getStatus();
    expect(status.effectiveProvider).toBe("groq");

    // Reset to default
    manager.resetProvider();
    status = manager.getStatus();
    expect(status.effectiveProvider).toBe(initialProvider);

    console.log("✅ Dynamic Provider Switching Test Passed!");
    console.log("Successfully switched between providers");
  });

  it("should recommend appropriate models based on provider", () => {
    process.env.GROQ_API_KEY = "groq-key";

    const manager = getLLMProviderManager({
      primaryProvider: "groq",
    });

    manager.setProvider("groq");

    const chatModel = manager.getRecommendedModel("chat");
    const docAnalysisModel = manager.getRecommendedModel("documentAnalysis");

    // All should return Groq model
    expect(chatModel).toBe("llama-3.3-70b-versatile");
    expect(docAnalysisModel).toBe("llama-3.3-70b-versatile");

    console.log("✅ Model Recommendation Test Passed!");
    console.log("Recommended model:", chatModel);
  });

  it("should support Groq as effective provider", () => {
    process.env.GROQ_API_KEY = "groq-key";

    const manager = getLLMProviderManager({
      primaryProvider: "forge",
    });

    manager.setProvider("groq");

    const status = manager.getStatus();

    expect(status.effectiveProvider).toBe("groq");
    expect(status.primaryAvailable).toBe(true);

    console.log("✅ Groq as Effective Provider Test Passed!");
    console.log("Groq is set as effective provider");
  });
});
