import { getABTestingFramework } from "../_core/llmABTesting";
import { notifyOwner } from "../_core/notification";

/**
 * Weekly A/B Test Report Generator
 * Runs every Monday at 9:00 AM to generate and email A/B test comparisons
 */
export async function generateWeeklyABTestReport() {
  try {
    const testing = getABTestingFramework();

    // Get all comparisons from the past 7 days
    const allComparisons = testing.getAllComparisons(168); // 168 hours = 7 days
    const summaryStats = testing.getSummaryStats(168);

    // Format the report
    const reportLines = [
      "# Weekly A/B Test Report - LLM Provider Comparison",
      `Generated: ${new Date().toISOString()}`,
      "",
      "## Summary Statistics",
      `- Total Tests: ${summaryStats.totalTests}`,
      `- Groq Tests: ${summaryStats.groqTests}`,
      `- Forge Tests: ${summaryStats.forgeTests}`,
      `- Average Cost Savings: $${summaryStats.averageCostSavings.toFixed(4)}`,
      `- Average Latency Difference: ${summaryStats.averageLatencyDifference.toFixed(0)}ms`,
      `- Recommended Provider: ${summaryStats.recommendedProvider}`,
      "",
      "## Use Case Comparisons",
    ];

    // Add detailed comparisons for each use case
    Object.entries(allComparisons).forEach(([useCase, comparison]) => {
      reportLines.push(`\n### ${useCase}`);
      reportLines.push(`- Groq Tests: ${comparison.groqResults.length}`);
      reportLines.push(`- Forge Tests: ${comparison.forgeResults.length}`);
      reportLines.push(`- Groq Avg Latency: ${comparison.summary.groqAverageLatency.toFixed(0)}ms`);
      reportLines.push(`- Forge Avg Latency: ${comparison.summary.forgeAverageLatency.toFixed(0)}ms`);
      reportLines.push(`- Groq Avg Quality: ${comparison.summary.groqAverageQuality.toFixed(1)}`);
      reportLines.push(`- Forge Avg Quality: ${comparison.summary.forgeAverageQuality.toFixed(1)}`);
      reportLines.push(`- Cost Savings: $${comparison.summary.costSavings.toFixed(4)}`);
      reportLines.push(`- Recommendation: ${comparison.summary.recommendation}`);
    });

    reportLines.push("");
    reportLines.push("## Recommendations");
    reportLines.push(`1. Primary Provider: ${summaryStats.recommendedProvider}`);
    reportLines.push(`2. Estimated Weekly Savings: $${(summaryStats.averageCostSavings * summaryStats.totalTests).toFixed(2)}`);
    reportLines.push("3. Monitor rate limits to stay within free tier constraints");

    const reportContent = reportLines.join("\n");

    // Send report to owner
    await notifyOwner({
      title: "Weekly A/B Test Report - LLM Provider Comparison",
      content: reportContent,
    });

    console.log("[Weekly Report] A/B test report generated and sent successfully");
    return {
      success: true,
      testsAnalyzed: summaryStats.totalTests,
      recommendedProvider: summaryStats.recommendedProvider,
    };
  } catch (error) {
    console.error("[Weekly Report] Error generating A/B test report:", error);
    await notifyOwner({
      title: "Weekly A/B Test Report - Generation Failed",
      content: `Failed to generate weekly A/B test report: ${error instanceof Error ? error.message : "Unknown error"}`,
    });
    throw error;
  }
}

/**
 * Schedule the weekly report to run every Monday at 9:00 AM
 * This should be called during application startup
 */
export function scheduleWeeklyABTestReport() {
  // Calculate milliseconds until next Monday 9:00 AM
  const now = new Date();
  const nextMonday = new Date(now);
  nextMonday.setDate(nextMonday.getDate() + ((1 + 7 - nextMonday.getDay()) % 7));
  nextMonday.setHours(9, 0, 0, 0);

  const msUntilNextMonday = nextMonday.getTime() - now.getTime();

  // Schedule first run
  setTimeout(() => {
    generateWeeklyABTestReport().catch(console.error);

    // Then schedule recurring weekly runs
    setInterval(() => {
      generateWeeklyABTestReport().catch(console.error);
    }, 7 * 24 * 60 * 60 * 1000); // 7 days in milliseconds
  }, msUntilNextMonday);

  console.log(`[Weekly Report] Scheduled for ${nextMonday.toISOString()}`);
}
