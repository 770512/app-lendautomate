/**
 * LLM Provider Manager
 * Manages multiple LLM providers with automatic fallback strategy
 * Supports: Manus Forge (primary) and Groq (free/low-cost fallback)
 */

import { ENV } from "./env";
import { invokeLLM, InvokeParams, InvokeResult } from "./llm";
import { invokeGroq, GROQ_MODEL_RECOMMENDATIONS } from "./groq";

export type LLMProvider = "forge" | "groq";

export interface LLMProviderConfig {
  primaryProvider?: LLMProvider;
  fallbackEnabled?: boolean;
  groqModel?: string;
  forceProvider?: LLMProvider;
}

class LLMProviderManager {
  private primaryProvider: LLMProvider = "forge";
  private fallbackEnabled: boolean = true;
  private groqModel: string = "llama-3.3-70b-versatile";
  private forceProvider?: LLMProvider;

  constructor(config?: LLMProviderConfig) {
    this.primaryProvider =
      config?.primaryProvider ||
      (process.env.LLM_PROVIDER as LLMProvider) ||
      "forge";
    this.fallbackEnabled =
      config?.fallbackEnabled !== false &&
      process.env.LLM_FALLBACK_ENABLED !== "false";
    this.groqModel = config?.groqModel || "llama-3.3-70b-versatile";
    this.forceProvider = config?.forceProvider;
  }

  private getEffectiveProvider(): LLMProvider {
    if (this.forceProvider) {
      return this.forceProvider;
    }
    return this.primaryProvider;
  }

  private isProviderAvailable(provider: LLMProvider): boolean {
    if (provider === "forge") {
      return !!ENV.forgeApiKey;
    }
    if (provider === "groq") {
      return !!ENV.groqApiKey;
    }
    return false;
  }

  async invoke(params: InvokeParams): Promise<InvokeResult> {
    const primaryProvider = this.getEffectiveProvider();
    const availableFallback =
      this.fallbackEnabled && primaryProvider !== "groq" ? "groq" : undefined;

    try {
      if (!this.isProviderAvailable(primaryProvider)) {
        throw new Error(`${primaryProvider} provider not configured`);
      }

      if (primaryProvider === "forge") {
        return await invokeLLM(params);
      }

      if (primaryProvider === "groq") {
        return await invokeGroq(params, {
          apiKey: ENV.groqApiKey,
          model: this.groqModel,
        });
      }

      throw new Error(`Unknown provider: ${primaryProvider}`);
    } catch (primaryError) {
      if (availableFallback && this.isProviderAvailable(availableFallback)) {
        console.warn(
          `[LLM] ${primaryProvider} failed, falling back to ${availableFallback}`,
          primaryError
        );

        try {
          if (availableFallback === "groq") {
            return await invokeGroq(params, {
              apiKey: ENV.groqApiKey,
              model: this.groqModel,
            });
          }
        } catch (fallbackError) {
          console.error(
            `[LLM] Fallback to ${availableFallback} also failed`,
            fallbackError
          );
          throw new Error(
            `All LLM providers failed. Primary: ${primaryError instanceof Error ? primaryError.message : String(primaryError)}`
          );
        }
      }

      throw primaryError;
    }
  }

  getStatus(): {
    primaryProvider: LLMProvider;
    primaryAvailable: boolean;
    fallbackEnabled: boolean;
    fallbackAvailable: boolean;
    effectiveProvider: LLMProvider;
  } {
    const effectiveProvider = this.getEffectiveProvider();
    const primaryAvailable = this.isProviderAvailable(this.primaryProvider);
    const fallbackAvailable =
      this.fallbackEnabled && this.isProviderAvailable("groq");

    return {
      primaryProvider: this.primaryProvider,
      primaryAvailable,
      fallbackEnabled: this.fallbackEnabled,
      fallbackAvailable,
      effectiveProvider,
    };
  }

  setProvider(provider: LLMProvider) {
    this.forceProvider = provider;
  }

  resetProvider() {
    this.forceProvider = undefined;
  }

  getRecommendedModel(useCase: "chat" | "documentAnalysis" | "creditScoring" | "complianceReport"): string {
    if (this.getEffectiveProvider() === "groq") {
      return GROQ_MODEL_RECOMMENDATIONS[useCase];
    }
    return "gemini-2.5-flash";
  }
}

let providerManager: LLMProviderManager | null = null;

export function getLLMProviderManager(
  config?: LLMProviderConfig
): LLMProviderManager {
  if (!providerManager) {
    providerManager = new LLMProviderManager(config);
  }
  return providerManager;
}

export async function invokeLLMWithProvider(
  params: InvokeParams,
  config?: LLMProviderConfig
): Promise<InvokeResult> {
  const manager = getLLMProviderManager(config);
  return manager.invoke(params);
}
