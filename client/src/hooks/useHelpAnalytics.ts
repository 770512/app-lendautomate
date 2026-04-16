import { useEffect, useCallback } from 'react';
import { trpc } from '@/lib/trpc';

/**
 * Help Analytics Tracking Hook
 * 
 * Tracks user interactions with help sections to identify:
 * - Which help sections are viewed most frequently
 * - How long users spend reading help content
 * - Which pages need better documentation
 * - User engagement patterns and trends
 */

export interface HelpAnalyticsEvent {
  pageId: string;
  pageName: string;
  templateType: string;
  eventType: 'view' | 'expand' | 'collapse' | 'click_link' | 'watch_video' | 'read_docs';
  duration?: number; // milliseconds
  linkClicked?: string;
  timestamp: number;
}

export function useHelpAnalytics(pageId: string, pageName: string, templateType: string) {
  const { mutate: trackEvent } = (trpc as any).system.trackHelpAnalytics.useMutation();

  // Track when help section is viewed
  const trackHelpView = useCallback(() => {
    trackEvent({
      pageId,
      pageName,
      templateType,
      eventType: 'view',
      timestamp: Date.now(),
    });
  }, [pageId, pageName, templateType, trackEvent]);

  // Track when help section is expanded
  const trackHelpExpand = useCallback(() => {
    trackEvent({
      pageId,
      pageName,
      templateType,
      eventType: 'expand',
      timestamp: Date.now(),
    });
  }, [pageId, pageName, templateType, trackEvent]);

  // Track when help section is collapsed
  const trackHelpCollapse = useCallback(() => {
    trackEvent({
      pageId,
      pageName,
      templateType,
      eventType: 'collapse',
      timestamp: Date.now(),
    });
  }, [pageId, pageName, templateType, trackEvent]);

  // Track when user clicks a link in help section
  const trackHelpLinkClick = useCallback((linkUrl: string) => {
    trackEvent({
      pageId,
      pageName,
      templateType,
      eventType: 'click_link',
      linkClicked: linkUrl,
      timestamp: Date.now(),
    });
  }, [pageId, pageName, templateType, trackEvent]);

  // Track when user watches a video
  const trackVideoWatch = useCallback((videoUrl: string) => {
    trackEvent({
      pageId,
      pageName,
      templateType,
      eventType: 'watch_video',
      linkClicked: videoUrl,
      timestamp: Date.now(),
    });
  }, [pageId, pageName, templateType, trackEvent]);

  // Track when user reads documentation
  const trackDocRead = useCallback((docUrl: string) => {
    trackEvent({
      pageId,
      pageName,
      templateType,
      eventType: 'read_docs',
      linkClicked: docUrl,
      timestamp: Date.now(),
    });
  }, [pageId, pageName, templateType, trackEvent]);

  // Auto-track initial view on mount
  useEffect(() => {
    trackHelpView();
  }, [trackHelpView]);

  return {
    trackHelpView,
    trackHelpExpand,
    trackHelpCollapse,
    trackHelpLinkClick,
    trackVideoWatch,
    trackDocRead,
  };
}

/**
 * Hook to fetch help analytics for a specific page
 */
export function useHelpAnalyticsData(pageId?: string) {
  const { data: analytics, isLoading } = (trpc as any).system.getHelpAnalytics.useQuery(
    { pageId },
    { enabled: !!pageId }
  );

  return { analytics, isLoading };
}

/**
 * Hook to fetch aggregate help analytics across all pages
 */
export function useAggregateHelpAnalytics() {
  const { data: analytics, isLoading } = (trpc as any).system.getAggregateHelpAnalytics.useQuery();

  return { analytics, isLoading };
}

/**
 * Hook to fetch help analytics trends over time
 */
export function useHelpAnalyticsTrends(days: number = 30) {
  const { data: trends, isLoading } = (trpc as any).system.getHelpAnalyticsTrends.useQuery({ days });

  return { trends, isLoading };
}

/**
 * Hook to get help section recommendations based on analytics
 */
export function useHelpRecommendations() {
  const { data: recommendations, isLoading } = trpc.system.getHelpRecommendations.useQuery();

  return { recommendations, isLoading };
}
