# Groq LLM Optimization Guide

This guide covers the three optimization features for Groq integration: usage monitoring, A/B testing, and rate limiting.

## Overview

The optimization suite provides:

1. **Usage Tracking** - Monitor Groq vs Forge usage, costs, and performance
2. **A/B Testing** - Compare providers on quality, latency, and cost
3. **Rate Limiting** - Enforce Groq free tier limits (30 req/min)

## 1. Usage Tracking & Monitoring

### Features

- Track every LLM request with provider, model, latency, tokens, and cost
- Calculate usage statistics (total requests, success rate, average latency)
- Monitor provider distribution (Groq vs Forge percentage)
- Get metrics by use case
- Automatic alerts when fallback rate exceeds threshold (>20%)

### Usage

```typescript
import { getLLMUsageTracker, trackLLMRequest } from "./server/_core/llmUsageTracking";

// Automatic tracking
const result = await trackLLMRequest(
  "groq",
  "llama-3.3-70b-versatile",
  "compliance_chatbot",
  async () => {
    return await invokeLLMWithProvider({
      messages: [{ role: "user", content: "What is TRID?" }],
    });
  },
  userId
);

// Manual tracking
const tracker = getLLMUsageTracker();
tracker.trackRequest({
  provider: "groq",
  model: "llama-3.3-70b-versatile",
  useCase: "document_analysis",
  inputTokens: 150,
  outputTokens: 200,
  totalTokens: 350,
  latencyMs: 1250,
  success: true,
  timestamp: new Date(),
  requestId: "req-123",
  userId: "user-456",
});

// Get statistics
const stats = tracker.getStats(60); // Last 60 minutes
console.log("Total Requests:", stats.totalRequests);
console.log("Success Rate:", (stats.successfulRequests / stats.totalRequests * 100).toFixed(1) + "%");
console.log("Groq Requests:", stats.groqRequests);
console.log("Forge Requests:", stats.forgeRequests);
console.log("Average Latency:", stats.averageLatencyMs.toFixed(0) + "ms");
console.log("Estimated Cost:", "$" + stats.estimatedCost.toFixed(2));

// Get provider distribution
const distribution = tracker.getProviderDistribution(60);
console.log("Groq:", distribution.groqPercentage.toFixed(1) + "%");
console.log("Forge:", distribution.forgePercentage.toFixed(1) + "%");

// Get use case metrics
const metrics = tracker.getUseCaseMetrics("compliance_chatbot", 60);
console.log("Compliance Chatbot Requests:", metrics.count);
console.log("Success Rate:", metrics.successRate.toFixed(1) + "%");
console.log("Average Latency:", metrics.averageLatency.toFixed(0) + "ms");
```

### Dashboard Integration

Create a tRPC procedure to expose usage statistics:

```typescript
export const llmRouter = {
  getUsageStats: protectedProcedure
    .input(z.object({ minutesAgo: z.number().default(60) }))
    .query(({ input }) => {
      const tracker = getLLMUsageTracker();
      return tracker.getStats(input.minutesAgo);
    }),

  getProviderDistribution: protectedProcedure
    .input(z.object({ minutesAgo: z.number().default(60) }))
    .query(({ input }) => {
      const tracker = getLLMUsageTracker();
      return tracker.getProviderDistribution(input.minutesAgo);
    }),

  getUseCaseMetrics: protectedProcedure
    .input(z.object({ useCase: z.string(), minutesAgo: z.number().default(60) }))
    .query(({ input }) => {
      const tracker = getLLMUsageTracker();
      return tracker.getUseCaseMetrics(input.useCase, input.minutesAgo);
    }),
};
```

## 2. A/B Testing Framework

### Features

- Record test results for each LLM request
- Compare providers on quality, latency, and cost
- Get recommendations based on performance
- Track metrics per use case
- Export results for analysis

### Usage

```typescript
import { getABTestingFramework } from "./server/_core/llmABTesting";

const testing = getABTestingFramework();

// Record a test result
testing.recordResult({
  testId: "test-123",
  timestamp: new Date(),
  useCase: "document_analysis",
  provider: "groq",
  model: "llama-3.3-70b-versatile",
  input: "Analyze this bank statement",
  output: "Analysis result...",
  latencyMs: 1250,
  tokenCount: 350,
  estimatedCost: 0,
  qualityScore: 95, // 0-100, set by manual review or automated metrics
  userId: "user-123",
});

// Compare providers for a use case
const comparison = testing.compareProviders("document_analysis", 24); // Last 24 hours

console.log("Groq Results:", comparison.groqResults.length);
console.log("Forge Results:", comparison.forgeResults.length);
console.log("Groq Avg Latency:", comparison.summary.groqAverageLatency.toFixed(0) + "ms");
console.log("Forge Avg Latency:", comparison.summary.forgeAverageLatency.toFixed(0) + "ms");
console.log("Groq Avg Quality:", comparison.summary.groqAverageQuality.toFixed(1));
console.log("Forge Avg Quality:", comparison.summary.forgeAverageQuality.toFixed(1));
console.log("Cost Savings:", comparison.summary.costSavingsPercentage.toFixed(1) + "%");
console.log("Recommendation:", comparison.summary.recommendation);

// Get all comparisons
const allComparisons = testing.getAllComparisons(24);
Object.entries(allComparisons).forEach(([useCase, comparison]) => {
  console.log(`${useCase}: ${comparison.summary.recommendation}`);
});

// Get summary statistics
const stats = testing.getSummaryStats(24);
console.log("Total Tests:", stats.totalTests);
console.log("Groq Tests:", stats.groqTests);
console.log("Forge Tests:", stats.forgeTests);
console.log("Avg Cost Savings:", "$" + stats.averageCostSavings.toFixed(4));
console.log("Recommended Provider:", stats.recommendedProvider);
```

### Recommendation Logic

The framework recommends providers based on:

- **Groq**: If cost savings > 20% AND quality difference > -5%
- **Forge**: If quality difference > 10% AND cost savings < 50%
- **Equivalent**: Otherwise

## 3. Rate Limiting

### Features

- Enforce Groq free tier limit: 30 requests per minute
- Per-user rate limiting support
- Rate limit status and headers
- Automatic reset after 1 minute

### Configuration

| Provider | Limit | Window |
|----------|-------|--------|
| Groq | 30 req/min | 60s |
| Forge | 1000 req/min | 60s |

### Usage

```typescript
import { getLLMRateLimiter, createRateLimitMiddleware } from "./server/_core/llmRateLimiter";

const limiter = getLLMRateLimiter();

// Check if request is allowed
if (!limiter.isAllowed("groq", userId)) {
  throw new Error("Rate limit exceeded");
}

// Get rate limit status
const status = limiter.getStatus("groq", userId);
console.log("Remaining:", status.remaining, "/", status.limit);
console.log("Reset in:", status.resetIn + "ms");

// Get HTTP headers
const headers = limiter.getHeaders("groq", userId);
// Returns:
// {
//   "X-RateLimit-Limit": "30",
//   "X-RateLimit-Remaining": "25",
//   "X-RateLimit-Reset": "1234567890"
// }

// Reset limits
limiter.reset("groq", userId); // Reset for specific user
limiter.resetAll(); // Reset all limits
```

### Middleware Integration

```typescript
import { createRateLimitMiddleware } from "./server/_core/llmRateLimiter";

export const groqLimitedProcedure = protectedProcedure.use(
  createRateLimitMiddleware("groq")
);

// Use in tRPC procedures
export const llmRouter = {
  askCompliance: groqLimitedProcedure
    .input(z.object({ question: z.string() }))
    .mutation(async ({ input, ctx }) => {
      // This procedure is rate limited to 30 req/min per user
      return await invokeLLMWithProvider({
        messages: [{ role: "user", content: input.question }],
      });
    }),
};
```

## Integration Example

Here's a complete example integrating all three features:

```typescript
import { protectedProcedure } from "./procedures";
import { invokeLLMWithProvider } from "./llmProvider";
import { trackLLMRequest } from "./llmUsageTracking";
import { getABTestingFramework } from "./llmABTesting";
import { createRateLimitMiddleware } from "./llmRateLimiter";

export const optimizedLLMRouter = {
  askCompliance: protectedProcedure
    .use(createRateLimitMiddleware("groq"))
    .input(z.object({ question: z.string() }))
    .mutation(async ({ input, ctx }) => {
      // Track the request
      const result = await trackLLMRequest(
        "groq",
        "llama-3.3-70b-versatile",
        "compliance_chatbot",
        async () => {
          return await invokeLLMWithProvider({
            messages: [{ role: "user", content: input.question }],
          });
        },
        ctx.user.id
      );

      // Record for A/B testing
      const testing = getABTestingFramework();
      testing.recordResult({
        testId: `test-${Date.now()}`,
        timestamp: new Date(),
        useCase: "compliance_chatbot",
        provider: "groq",
        model: "llama-3.3-70b-versatile",
        input: input.question,
        output: result.choices[0].message.content,
        latencyMs: 0, // Would be set by tracking
        tokenCount: 0, // Would be set from response
        estimatedCost: 0,
        qualityScore: 85, // Set by user feedback or automated metrics
        userId: ctx.user.id,
      });

      return result;
    }),
};
```

## Monitoring Dashboard

Create a dashboard page to visualize metrics:

```tsx
import { trpc } from "@/lib/trpc";

export function LLMMonitoringDashboard() {
  const { data: stats } = trpc.llm.getUsageStats.useQuery({ minutesAgo: 60 });
  const { data: distribution } = trpc.llm.getProviderDistribution.useQuery({ minutesAgo: 60 });

  return (
    <div className="grid grid-cols-2 gap-4">
      <Card>
        <CardHeader>Total Requests</CardHeader>
        <CardContent>{stats?.totalRequests}</CardContent>
      </Card>

      <Card>
        <CardHeader>Success Rate</CardHeader>
        <CardContent>
          {stats ? ((stats.successfulRequests / stats.totalRequests) * 100).toFixed(1) : 0}%
        </CardContent>
      </Card>

      <Card>
        <CardHeader>Groq Usage</CardHeader>
        <CardContent>{distribution?.groqPercentage.toFixed(1)}%</CardContent>
      </Card>

      <Card>
        <CardHeader>Estimated Cost</CardHeader>
        <CardContent>${stats?.estimatedCost.toFixed(2)}</CardContent>
      </Card>

      <Card>
        <CardHeader>Average Latency</CardHeader>
        <CardContent>{stats?.averageLatencyMs.toFixed(0)}ms</CardContent>
      </Card>

      <Card>
        <CardHeader>Groq Requests</CardHeader>
        <CardContent>{stats?.groqRequests}</CardContent>
      </Card>
    </div>
  );
}
```

## Cost Estimation

The system estimates costs based on:

- **Groq**: $0 (free tier)
- **Forge (Gemini)**: 
  - Input: $0.075 per 1M tokens
  - Output: $0.30 per 1M tokens

Example: 1M input + 1M output tokens on Forge = $0.375

## Best Practices

1. **Monitor Regularly**: Check usage stats daily to identify trends
2. **Set Alerts**: Configure alerts for high fallback rates (>20%)
3. **A/B Test**: Run comparisons on production data to validate recommendations
4. **Respect Rate Limits**: Implement exponential backoff for rate limit errors
5. **Clean Old Data**: Call `clearOldMetrics()` periodically to manage memory
6. **Document Quality**: Set `qualityScore` based on user feedback or automated metrics

## Troubleshooting

### High Fallback Rate
- Check Groq API status
- Verify GROQ_API_KEY is set correctly
- Check network connectivity
- Review error messages in logs

### Rate Limit Errors
- Implement exponential backoff
- Consider spreading requests over time
- Use per-user rate limiting to distribute load
- Upgrade to Groq paid tier if needed

### Cost Overruns
- Monitor Forge usage percentage
- Increase Groq usage through A/B testing
- Optimize prompt engineering to reduce tokens
- Consider caching responses

## Testing

Run the optimization tests:

```bash
pnpm test server/_core/llmOptimization.test.ts
```

All 9 tests should pass:
- ✅ Request Tracking
- ✅ Use Case Metrics
- ✅ Cost Estimation
- ✅ Groq Rate Limit
- ✅ Rate Limit Status
- ✅ Per-User Rate Limiting
- ✅ Rate Limit Headers
- ✅ A/B Test Recording
- ✅ Provider Comparison
