/**
 * Onboarding Analytics Utility
 * Reads localStorage-persisted onboarding events and computes drop-off statistics.
 */

export interface OnboardingStepStat {
  stepId: string;
  views: number;
  completions: number;
  dropOffRate: number; // percentage 0-100
}

export interface OnboardingDropOffStats {
  totalSessions: number;
  completedSessions: number;
  skippedSessions: number;
  completionRate: number; // percentage 0-100
  dropOffByStep: OnboardingStepStat[];
}

const STORAGE_KEY = "onboarding_analytics";

interface AnalyticsEvent {
  type: "session_start" | "step_view" | "step_complete" | "step_skip" | "tour_complete" | "tour_skip";
  stepId?: string;
  tourId?: string;
  timestamp: number;
}

interface AnalyticsStore {
  events: AnalyticsEvent[];
}

function loadStore(): AnalyticsStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { events: [] };
    return JSON.parse(raw) as AnalyticsStore;
  } catch {
    return { events: [] };
  }
}

export function getOnboardingDropOffStats(): OnboardingDropOffStats {
  const store = loadStore();
  const events = store.events;

  const sessionStarts = events.filter((e) => e.type === "session_start").length;
  const tourCompletes = events.filter((e) => e.type === "tour_complete").length;
  const tourSkips = events.filter((e) => e.type === "tour_skip").length;

  // Step-level aggregation
  const stepViews: Record<string, number> = {};
  const stepCompletions: Record<string, number> = {};

  for (const event of events) {
    if (event.stepId) {
      if (event.type === "step_view") {
        stepViews[event.stepId] = (stepViews[event.stepId] ?? 0) + 1;
      } else if (event.type === "step_complete") {
        stepCompletions[event.stepId] = (stepCompletions[event.stepId] ?? 0) + 1;
      }
    }
  }

  const allStepIds = new Set([...Object.keys(stepViews), ...Object.keys(stepCompletions)]);
  const dropOffByStep: OnboardingStepStat[] = [];

  for (const stepId of allStepIds) {
    const views = stepViews[stepId] ?? 0;
    const completions = stepCompletions[stepId] ?? 0;
    const dropOffRate = views > 0 ? Math.round(((views - completions) / views) * 100) : 0;
    dropOffByStep.push({ stepId, views, completions, dropOffRate });
  }

  // Sort by drop-off rate descending
  dropOffByStep.sort((a, b) => b.dropOffRate - a.dropOffRate);

  const totalSessions = Math.max(sessionStarts, tourCompletes + tourSkips);
  const completionRate = totalSessions > 0 ? Math.round((tourCompletes / totalSessions) * 100) : 0;

  return {
    totalSessions,
    completedSessions: tourCompletes,
    skippedSessions: tourSkips,
    completionRate,
    dropOffByStep,
  };
}

export function trackOnboardingEvent(event: Omit<AnalyticsEvent, "timestamp">): void {
  try {
    const store = loadStore();
    store.events.push({ ...event, timestamp: Date.now() });
    // Keep only last 1000 events to avoid localStorage bloat
    if (store.events.length > 1000) {
      store.events = store.events.slice(-1000);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Silently fail if localStorage is unavailable
  }
}
