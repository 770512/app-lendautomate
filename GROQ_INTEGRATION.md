# Groq LLM Integration Guide

## Overview

This project now supports **Groq** as a free/low-cost LLM provider alongside the existing Manus Forge API. Groq provides:

- **Free tier** with no credit card required
- **Fast inference** (ideal for real-time features)
- **OpenAI-compatible API** (easy integration)
- **Multiple models** (Mixtral, Llama 2/3, etc.)

## Setup Instructions

### 1. Get Groq API Key

1. Visit [https://console.groq.com](https://console.groq.com)
2. Sign up for a free account
3. Navigate to **API Keys** section
4. Create a new API key
5. Copy the key (you'll need it in the next step)

### 2. Configure Environment Variable

Add the Groq API key to your environment:

```bash
export GROQ_API_KEY="your-groq-api-key-here"
```

Or in your `.env` file:

```
GROQ_API_KEY=your-groq-api-key-here
```

### 3. Verify Installation

The integration is already installed. You can verify it by checking:

```bash
ls -la server/_core/groq.ts
ls -la server/_core/llmProvider.ts
```

## Architecture

### Components

**1. `server/_core/groq.ts`** - Groq adapter
- Implements OpenAI-compatible interface
- Handles message normalization
- Manages tool calls and response formats
- Provides model recommendations

**2. `server/_core/llmProvider.ts`** - Provider manager
- Manages multiple LLM providers
- Implements automatic fallback strategy
- Provides singleton instance for easy access
- Supports dynamic provider switching

**3. `server/_core/env.ts`** - Environment configuration
- Exports `GROQ_API_KEY` from environment

### Fallback Strategy

The system uses a smart fallback mechanism:

```
Primary Provider (Forge)
    ↓
    ✗ (fails)
    ↓
Fallback Provider (Groq)
    ↓
    ✓ (success) or ✗ (error)
```

**Configuration:**
- Set `LLM_PROVIDER=groq` to use Groq as primary
- Set `LLM_FALLBACK_ENABLED=false` to disable fallback
- Set `LLM_PROVIDER=forge` to use Forge (default)

## Usage

### Basic Usage

```typescript
import { invokeLLMWithProvider } from "./server/_core/llmProvider";

const response = await invokeLLMWithProvider({
  messages: [
    { role: "system", content: "You are helpful" },
    { role: "user", content: "What is 2+2?" }
  ]
});

console.log(response.choices[0].message.content);
```

### Using Groq Specifically

```typescript
import { invokeGroq } from "./server/_core/groq";

const response = await invokeGroq(
  {
    messages: [{ role: "user", content: "Hello" }],
    max_tokens: 1024
  },
  {
    apiKey: process.env.GROQ_API_KEY,
    model: "mixtral-8x7b-32768"
  }
);
```

### Provider Manager

```typescript
import { getLLMProviderManager } from "./server/_core/llmProvider";

const manager = getLLMProviderManager({
  primaryProvider: "groq",
  fallbackEnabled: true
});

// Check status
const status = manager.getStatus();
console.log(status);
// {
//   primaryProvider: "groq",
//   primaryAvailable: true,
//   fallbackEnabled: true,
//   fallbackAvailable: true,
//   effectiveProvider: "groq"
// }

// Get recommended model for use case
const model = manager.getRecommendedModel("documentAnalysis");
// Returns: "llama-3-70b-8192"

// Invoke with fallback
const response = await manager.invoke({
  messages: [{ role: "user", content: "Hello" }]
});
```

## Available Models

### Groq Models

| Model | ID | Best For | Speed |
|-------|----|-----------|----|
| Mixtral 8x7B | `mixtral-8x7b-32768` | General purpose, chat | ⚡⚡⚡ Fast |
| Llama 2 70B | `llama-2-70b-chat` | Chat, conversations | ⚡⚡ Medium |
| Llama 3 8B | `llama-3-8b-8192` | Lightweight tasks | ⚡⚡⚡ Fast |
| Llama 3 70B | `llama-3-70b-8192` | Complex analysis | ⚡ Slower |

### Model Recommendations

The system automatically recommends models for specific use cases:

```typescript
manager.getRecommendedModel("chat")               // → mixtral-8x7b-32768
manager.getRecommendedModel("documentAnalysis")   // → llama-3-70b-8192
manager.getRecommendedModel("creditScoring")      // → mixtral-8x7b-32768
manager.getRecommendedModel("complianceReport")   // → llama-3-70b-8192
```

## AI Features Using LLM

The following features in the project use the LLM:

1. **Compliance Chatbot** (`server/routers/complianceChatbot.ts`)
   - AI-powered compliance Q&A
   - Uses: `invokeLLM()`

2. **Compliance Report Generation** (`server/routers/complianceReportGeneration.ts`)
   - Automated report creation
   - Uses: `invokeLLM()`

3. **Credit Scoring Engine** (`server/modules/ai/creditScoringEngine.ts`)
   - AI-based credit analysis
   - Uses: `invokeLLM()` with structured output

4. **Document Analysis** (`server/modules/ai/core/documentAnalysis/engine.ts`)
   - Automated document processing
   - Uses: `invokeLLM()` with JSON schema

## Cost Comparison

### Groq (Free Tier)
- **Cost**: $0 (completely free)
- **Rate Limit**: 30 requests/minute (free tier)
- **Token Limit**: Generous for free tier
- **Best For**: Development, testing, low-volume production

### Manus Forge API
- **Cost**: Varies by model and usage
- **Rate Limit**: Higher (production-ready)
- **Token Limit**: Flexible
- **Best For**: Production, high-volume, guaranteed uptime

## Switching Providers

### At Runtime

```typescript
const manager = getLLMProviderManager();

// Switch to Groq
manager.setProvider("groq");

// Use Groq for this request
const response = await manager.invoke({...});

// Switch back to Forge
manager.resetProvider();
```

### Via Environment Variables

```bash
# Use Groq as primary
export LLM_PROVIDER=groq

# Disable fallback
export LLM_FALLBACK_ENABLED=false

# Use Forge (default)
export LLM_PROVIDER=forge
```

## Troubleshooting

### "GROQ_API_KEY is not configured"

**Solution**: Set the `GROQ_API_KEY` environment variable with your API key from [console.groq.com](https://console.groq.com)

### "Groq API error: 429 Too Many Requests"

**Solution**: You've exceeded the rate limit. Free tier has 30 requests/minute. Wait a moment and retry.

### "All LLM providers failed"

**Solution**: Both Forge and Groq failed. Check:
1. Both API keys are valid
2. Network connectivity
3. API service status
4. Check logs for detailed error messages

### Slow Responses

**Solution**: 
1. Use a faster model (e.g., `mixtral-8x7b-32768` instead of `llama-3-70b-8192`)
2. Reduce `max_tokens` if not needed
3. Check network latency to Groq API

## Testing

Unit tests are included in:
- `server/_core/groq.test.ts` - Groq adapter tests
- `server/_core/llmProvider.test.ts` - Provider manager tests

Run tests:

```bash
pnpm test server/_core/groq.test.ts --run
pnpm test server/_core/llmProvider.test.ts --run
```

## Production Recommendations

1. **Use Forge as Primary**: Manus Forge is optimized for production
2. **Enable Fallback**: Set `LLM_FALLBACK_ENABLED=true` for reliability
3. **Monitor Costs**: Track Forge API usage in your Manus dashboard
4. **Use Groq for Spikes**: Switch to Groq during high-traffic periods
5. **Set Rate Limits**: Implement request throttling to avoid hitting Groq's limits

## Support

For issues with:
- **Groq API**: Visit [https://console.groq.com/docs](https://console.groq.com/docs)
- **Manus Forge**: Contact Manus support
- **Integration**: Check logs in `.manus-logs/` directory

## References

- [Groq Console](https://console.groq.com)
- [Groq API Documentation](https://console.groq.com/docs)
- [OpenAI API Reference](https://platform.openai.com/docs/api-reference)
- [Manus Documentation](https://docs.manus.im)
