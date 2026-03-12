import { db } from "@/server/db";
import { sql } from "drizzle-orm";

export interface OnboardingAnalyticsEvent {
  userId: string;
  tenantId: string;
  eventType: "tour_started" | "tour_completed" | "tour_skipped" | "tour_step_viewed" | "help_article_viewed" | "help_search" | "contextual_help_viewed";
  tourId?: string;
  stepNumber?: number;
  articleId?: string;
  searchQuery?: string;
  metadata?: Record<string, any>;
}

export interface AnalyticsMetrics {
  totalTourStarts: number;
  totalTourCompletions: number;
  tourCompletionRate: number;
  averageStepsViewed: number;
  mostViewedArticles: Array<{ articleId: string; views: number }>;
  mostSearchedTerms: Array<{ query: string; count: number }>;
  userEngagementScore: number;
}

/**
 * Track onboarding and help analytics events
 */
export async function trackAnalyticsEvent(event: OnboardingAnalyticsEvent) {
  try {
    // Store event in analytics table (would be created in schema)
    // For now, we'll log to console and prepare for database storage
    console.log("[Analytics]", {
      timestamp: new Date().toISOString(),
      userId: event.userId,
      tenantId: event.tenantId,
      eventType: event.eventType,
      tourId: event.tourId,
      stepNumber: event.stepNumber,
      articleId: event.articleId,
      searchQuery: event.searchQuery,
      metadata: event.metadata,
    });

    // TODO: Implement database storage when analytics table is created
    // await db.insert(analyticsEvents).values({
    //   userId: event.userId,
    //   tenantId: event.tenantId,
    //   eventType: event.eventType,
    //   tourId: event.tourId,
    //   stepNumber: event.stepNumber,
    //   articleId: event.articleId,
    //   searchQuery: event.searchQuery,
    //   metadata: event.metadata ? JSON.stringify(event.metadata) : null,
    //   createdAt: new Date(),
    // });

    return true;
  } catch (error) {
    console.error("[Analytics] Error tracking event:", error);
    return false;
  }
}

/**
 * Get onboarding analytics metrics for a tenant
 */
export async function getOnboardingMetrics(tenantId: string): Promise<AnalyticsMetrics> {
  try {
    // TODO: Query analytics table when available
    // For now, return mock metrics
    return {
      totalTourStarts: 0,
      totalTourCompletions: 0,
      tourCompletionRate: 0,
      averageStepsViewed: 0,
      mostViewedArticles: [],
      mostSearchedTerms: [],
      userEngagementScore: 0,
    };
  } catch (error) {
    console.error("[Analytics] Error fetching metrics:", error);
    return {
      totalTourStarts: 0,
      totalTourCompletions: 0,
      tourCompletionRate: 0,
      averageStepsViewed: 0,
      mostViewedArticles: [],
      mostSearchedTerms: [],
      userEngagementScore: 0,
    };
  }
}

/**
 * Get user engagement score (0-100) based on onboarding activity
 */
export function calculateUserEngagementScore(metrics: AnalyticsMetrics): number {
  // Scoring formula:
  // - Tour completion: 40 points
  // - Help article views: 30 points
  // - Help searches: 20 points
  // - Contextual help usage: 10 points

  let score = 0;

  // Tour completion (0-40 points)
  if (metrics.tourCompletionRate > 0) {
    score += Math.min(40, metrics.tourCompletionRate * 40);
  }

  // Help article views (0-30 points)
  const articleViews = metrics.mostViewedArticles.reduce((sum, a) => sum + a.views, 0);
  score += Math.min(30, articleViews * 2);

  // Help searches (0-20 points)
  const searchCount = metrics.mostSearchedTerms.reduce((sum, t) => sum + t.count, 0);
  score += Math.min(20, searchCount);

  // Average steps viewed (0-10 points)
  score += Math.min(10, metrics.averageStepsViewed);

  return Math.round(Math.min(100, score));
}

/**
 * Identify features that need better documentation
 */
export function identifyDocumentationGaps(metrics: AnalyticsMetrics): string[] {
  const gaps: string[] = [];

  // If tour completion rate is low, feature needs better onboarding
  if (metrics.tourCompletionRate < 0.5) {
    gaps.push("Low tour completion rate - consider simplifying onboarding flow");
  }

  // If help searches are high, features need better documentation
  if (metrics.mostSearchedTerms.length > 0) {
    const topSearches = metrics.mostSearchedTerms.slice(0, 3);
    gaps.push(`High search volume for: ${topSearches.map(t => `"${t.query}"`).join(", ")} - add dedicated help articles`);
  }

  // If average steps viewed is low, tours might be too long
  if (metrics.averageStepsViewed < 3) {
    gaps.push("Low average steps viewed - consider breaking tours into shorter segments");
  }

  return gaps;
}
