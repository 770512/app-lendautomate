import { useEffect, useCallback, useRef } from 'react';

/**
 * Offline Analytics Tracking Hook
 * 
 * Features:
 * - Queue analytics events when offline
 * - Sync events when connection restored
 * - Track user interactions without internet
 * - Batch event submissions for efficiency
 */

export interface AnalyticsEvent {
  id: string;
  type: string;
  category: string;
  action: string;
  label?: string;
  value?: number;
  timestamp: number;
  url: string;
  userAgent: string;
  synced: boolean;
}

const STORAGE_KEY = 'analyticsQueue';
const BATCH_SIZE = 50;
const SYNC_INTERVAL = 30000; // 30 seconds

export function useOfflineAnalytics() {
  const syncTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  /**
   * Queue an analytics event
   */
  const trackEvent = useCallback(
    (event: Omit<AnalyticsEvent, 'id' | 'timestamp' | 'url' | 'userAgent' | 'synced'>) => {
      try {
        const analyticsEvent: AnalyticsEvent = {
          id: `event_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          ...event,
          timestamp: Date.now(),
          url: window.location.href,
          userAgent: navigator.userAgent,
          synced: false,
        };

        // Get existing queue
        const queue = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as AnalyticsEvent[];

        // Add new event
        queue.push(analyticsEvent);

        // Save to localStorage
        localStorage.setItem(STORAGE_KEY, JSON.stringify(queue));

        console.log('[Analytics] Event queued:', analyticsEvent.type);

        // Try to sync if online
        if (navigator.onLine) {
          syncEvents();
        }
      } catch (error) {
        console.error('[Analytics] Error tracking event:', error);
      }
    },
    []
  );

  /**
   * Track page view
   */
  const trackPageView = useCallback(
    (pageName: string, pageTitle?: string) => {
      trackEvent({
        type: 'pageview',
        category: 'engagement',
        action: 'page_view',
        label: pageName,
        value: 1,
      });
    },
    [trackEvent]
  );

  /**
   * Track user action
   */
  const trackAction = useCallback(
    (action: string, category: string, label?: string, value?: number) => {
      trackEvent({
        type: 'event',
        category,
        action,
        label,
        value,
      });
    },
    [trackEvent]
  );

  /**
   * Track modification action
   */
  const trackModificationAction = useCallback(
    (action: 'view' | 'approve' | 'reject' | 'compare' | 'recommend', loanId: string) => {
      trackEvent({
        type: 'event',
        category: 'modification',
        action: `modification_${action}`,
        label: loanId,
        value: 1,
      });
    },
    [trackEvent]
  );

  /**
   * Track signature action
   */
  const trackSignatureAction = useCallback(
    (action: 'start' | 'complete' | 'submit' | 'verify', documentId: string) => {
      trackEvent({
        type: 'event',
        category: 'signature',
        action: `signature_${action}`,
        label: documentId,
        value: 1,
      });
    },
    [trackEvent]
  );

  /**
   * Track notification interaction
   */
  const trackNotificationAction = useCallback(
    (action: 'view' | 'click' | 'dismiss', notificationType: string) => {
      trackEvent({
        type: 'event',
        category: 'notification',
        action: `notification_${action}`,
        label: notificationType,
        value: 1,
      });
    },
    [trackEvent]
  );

  /**
   * Sync queued events to server
   */
  const syncEvents = useCallback(async () => {
    try {
      const queue = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as AnalyticsEvent[];

      if (queue.length === 0) {
        console.log('[Analytics] No events to sync');
        return;
      }

      // Get unsync events
      const unsyncedEvents = queue.filter((e) => !e.synced);

      if (unsyncedEvents.length === 0) {
        console.log('[Analytics] All events already synced');
        return;
      }

      console.log(`[Analytics] Syncing ${unsyncedEvents.length} events`);

      // Batch sync
      for (let i = 0; i < unsyncedEvents.length; i += BATCH_SIZE) {
        const batch = unsyncedEvents.slice(i, i + BATCH_SIZE);

        try {
          const response = await fetch('/api/trpc/analytics.trackEvents', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ events: batch }),
          });

          if (response.ok) {
            // Mark events as synced
            const updatedQueue = queue.map((e) =>
              batch.some((b) => b.id === e.id) ? { ...e, synced: true } : e
            );

            localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedQueue));
            console.log(`[Analytics] Synced batch of ${batch.length} events`);
          } else {
            console.error('[Analytics] Sync failed:', response.statusText);
          }
        } catch (error) {
          console.error('[Analytics] Batch sync error:', error);
          break;
        }
      }

      // Clean up old synced events (keep last 1000)
      const finalQueue = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as AnalyticsEvent[];
      if (finalQueue.length > 1000) {
        const cleaned = finalQueue.slice(-1000);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
      }
    } catch (error) {
      console.error('[Analytics] Sync error:', error);
    }
  }, []);

  /**
   * Get queue statistics
   */
  const getQueueStats = useCallback(() => {
    try {
      const queue = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as AnalyticsEvent[];
      return {
        total: queue.length,
        synced: queue.filter((e) => e.synced).length,
        unsynced: queue.filter((e) => !e.synced).length,
      };
    } catch {
      return { total: 0, synced: 0, unsynced: 0 };
    }
  }, []);

  /**
   * Clear all events
   */
  const clearQueue = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    console.log('[Analytics] Queue cleared');
  }, []);

  /**
   * Export events as CSV
   */
  const exportEvents = useCallback(() => {
    try {
      const queue = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as AnalyticsEvent[];

      const headers = ['ID', 'Type', 'Category', 'Action', 'Label', 'Value', 'Timestamp', 'URL', 'Synced'];

      const rows = queue.map((e) => [
        e.id,
        e.type,
        e.category,
        e.action,
        e.label || '',
        e.value || '',
        new Date(e.timestamp).toISOString(),
        e.url,
        e.synced ? 'Yes' : 'No',
      ]);

      const csv = [headers, ...rows].map((row) => row.map((cell) => `"${cell}"`).join(',')).join('\n');

      const blob = new Blob([csv], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `analytics-${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
    } catch (error) {
      console.error('[Analytics] Export error:', error);
    }
  }, []);

  // Set up periodic sync
  useEffect(() => {
    const handleOnline = () => {
      console.log('[Analytics] Connection restored, syncing events');
      syncEvents();
    };

    const handleOffline = () => {
      console.log('[Analytics] Connection lost, queuing events');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Periodic sync every 30 seconds if online
    syncTimeoutRef.current = setInterval(() => {
      if (navigator.onLine) {
        syncEvents();
      }
    }, SYNC_INTERVAL);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (syncTimeoutRef.current) {
        clearInterval(syncTimeoutRef.current);
      }
    };
  }, [syncEvents]);

  return {
    trackEvent,
    trackPageView,
    trackAction,
    trackModificationAction,
    trackSignatureAction,
    trackNotificationAction,
    syncEvents,
    getQueueStats,
    clearQueue,
    exportEvents,
  };
}

/**
 * Global analytics instance
 */
let globalAnalytics: ReturnType<typeof useOfflineAnalytics> | null = null;

export function initializeAnalytics() {
  if (typeof window === 'undefined') return;

  // This is a placeholder for initialization
  console.log('[Analytics] Initialized');
}

/**
 * Track page view on route change
 */
export function trackPageViewOnRouteChange(pageName: string) {
  if (typeof window === 'undefined') return;

  const queue = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as AnalyticsEvent[];

  const event: AnalyticsEvent = {
    id: `event_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    type: 'pageview',
    category: 'engagement',
    action: 'page_view',
    label: pageName,
    value: 1,
    timestamp: Date.now(),
    url: window.location.href,
    userAgent: navigator.userAgent,
    synced: false,
  };

  queue.push(event);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(queue));

  console.log('[Analytics] Page view tracked:', pageName);
}
