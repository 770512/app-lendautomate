import { describe, it, expect, beforeEach } from 'vitest';
import {
  getOnboardingAnalytics,
  getOnboardingDropOffStats,
  type OnboardingAnalyticsEvent,
} from './OnboardingFlow';

// Helper: seed localStorage with analytics events
function seedEvents(events: Partial<OnboardingAnalyticsEvent>[]) {
  const full = events.map((e, i) => ({
    event: e.event ?? 'step_viewed',
    stepId: e.stepId ?? `step-${i}`,
    stepIndex: e.stepIndex ?? i,
    totalSteps: e.totalSteps ?? 6,
    timestamp: e.timestamp ?? Date.now() + i,
    sessionId: e.sessionId ?? `session-${i}`,
  }));
  localStorage.setItem('onboarding_analytics', JSON.stringify(full));
}

beforeEach(() => {
  localStorage.clear();
});

describe('getOnboardingAnalytics', () => {
  it('returns empty array when no events stored', () => {
    expect(getOnboardingAnalytics()).toEqual([]);
  });

  it('returns stored events correctly', () => {
    seedEvents([
      { event: 'step_viewed', stepId: 'dashboard', sessionId: 'abc' },
      { event: 'step_completed', stepId: 'dashboard', sessionId: 'abc' },
    ]);
    const events = getOnboardingAnalytics();
    expect(events).toHaveLength(2);
    expect(events[0].event).toBe('step_viewed');
    expect(events[1].event).toBe('step_completed');
  });

  it('handles corrupted localStorage gracefully', () => {
    localStorage.setItem('onboarding_analytics', 'not-valid-json');
    expect(getOnboardingAnalytics()).toEqual([]);
  });
});

describe('getOnboardingDropOffStats', () => {
  it('returns zero stats when no events', () => {
    const stats = getOnboardingDropOffStats();
    expect(stats.totalSessions).toBe(0);
    expect(stats.completedSessions).toBe(0);
    expect(stats.completionRate).toBe(0);
    expect(stats.dropOffByStep).toHaveLength(0);
  });

  it('counts unique sessions correctly', () => {
    seedEvents([
      { event: 'step_viewed', sessionId: 'session-1' },
      { event: 'step_viewed', sessionId: 'session-1' }, // same session
      { event: 'step_viewed', sessionId: 'session-2' },
    ]);
    const stats = getOnboardingDropOffStats();
    expect(stats.totalSessions).toBe(2);
  });

  it('counts completed sessions correctly', () => {
    seedEvents([
      { event: 'step_viewed', sessionId: 'session-1' },
      { event: 'onboarding_completed', sessionId: 'session-1' },
      { event: 'step_viewed', sessionId: 'session-2' },
      { event: 'onboarding_skipped', sessionId: 'session-2' },
    ]);
    const stats = getOnboardingDropOffStats();
    expect(stats.completedSessions).toBe(1);
    expect(stats.skippedSessions).toBe(1);
  });

  it('calculates completion rate as percentage', () => {
    seedEvents([
      { event: 'step_viewed', sessionId: 's1' },
      { event: 'onboarding_completed', sessionId: 's1' },
      { event: 'step_viewed', sessionId: 's2' },
      { event: 'step_viewed', sessionId: 's3' },
    ]);
    const stats = getOnboardingDropOffStats();
    // 1 completed out of 3 sessions = 33%
    expect(stats.completionRate).toBe(33);
  });

  it('tracks step views and completions per step', () => {
    seedEvents([
      { event: 'step_viewed', stepId: 'dashboard', sessionId: 's1' },
      { event: 'step_completed', stepId: 'dashboard', sessionId: 's1' },
      { event: 'step_viewed', stepId: 'dashboard', sessionId: 's2' },
      // s2 did not complete 'dashboard'
    ]);
    const stats = getOnboardingDropOffStats();
    const dashStep = stats.dropOffByStep.find(s => s.stepId === 'dashboard');
    expect(dashStep).toBeDefined();
    expect(dashStep!.views).toBe(2);
    expect(dashStep!.completions).toBe(1);
    expect(dashStep!.dropOffRate).toBe(50);
  });

  it('handles 100% completion rate correctly', () => {
    seedEvents([
      { event: 'step_viewed', sessionId: 's1' },
      { event: 'onboarding_completed', sessionId: 's1' },
    ]);
    const stats = getOnboardingDropOffStats();
    expect(stats.completionRate).toBe(100);
  });

  it('handles 0% drop-off when all step viewers complete', () => {
    seedEvents([
      { event: 'step_viewed', stepId: 'leads', sessionId: 's1' },
      { event: 'step_completed', stepId: 'leads', sessionId: 's1' },
    ]);
    const stats = getOnboardingDropOffStats();
    const leadsStep = stats.dropOffByStep.find(s => s.stepId === 'leads');
    expect(leadsStep!.dropOffRate).toBe(0);
  });

  it('handles multiple steps independently', () => {
    seedEvents([
      { event: 'step_viewed', stepId: 'step-a', sessionId: 's1' },
      { event: 'step_completed', stepId: 'step-a', sessionId: 's1' },
      { event: 'step_viewed', stepId: 'step-b', sessionId: 's1' },
      // step-b not completed
    ]);
    const stats = getOnboardingDropOffStats();
    const stepA = stats.dropOffByStep.find(s => s.stepId === 'step-a');
    const stepB = stats.dropOffByStep.find(s => s.stepId === 'step-b');
    expect(stepA!.dropOffRate).toBe(0);
    expect(stepB!.dropOffRate).toBe(100);
  });
});
