import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle2, Play, BookOpen, ChevronRight, X } from 'lucide-react';
import { GuidedTour, TourStep, useTour } from './GuidedTour';

// ─── Analytics ─────────────────────────────────────────────────────────────────

export interface OnboardingAnalyticsEvent {
  event: 'step_viewed' | 'step_completed' | 'step_skipped' | 'onboarding_completed' | 'onboarding_skipped' | 'tour_started' | 'tour_completed' | 'tour_skipped';
  stepId?: string;
  stepIndex?: number;
  totalSteps?: number;
  timestamp: number;
  sessionId: string;
}

const SESSION_ID = `session-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const ANALYTICS_KEY = 'onboarding_analytics';

function trackEvent(event: Omit<OnboardingAnalyticsEvent, 'timestamp' | 'sessionId'>) {
  const record: OnboardingAnalyticsEvent = {
    ...event,
    timestamp: Date.now(),
    sessionId: SESSION_ID,
  };
  try {
    const existing = JSON.parse(localStorage.getItem(ANALYTICS_KEY) || '[]') as OnboardingAnalyticsEvent[];
    existing.push(record);
    // Keep last 500 events to avoid unbounded growth
    const trimmed = existing.slice(-500);
    localStorage.setItem(ANALYTICS_KEY, JSON.stringify(trimmed));
  } catch {
    // Silently fail if localStorage is unavailable
  }
}

export function getOnboardingAnalytics(): OnboardingAnalyticsEvent[] {
  try {
    return JSON.parse(localStorage.getItem(ANALYTICS_KEY) || '[]');
  } catch {
    return [];
  }
}

export function getOnboardingDropOffStats() {
  const events = getOnboardingAnalytics();
  const stepViews: Record<string, number> = {};
  const stepCompletions: Record<string, number> = {};
  let totalSessions = new Set<string>();
  let completedSessions = new Set<string>();
  let skippedSessions = new Set<string>();

  events.forEach(e => {
    totalSessions.add(e.sessionId);
    if (e.event === 'step_viewed' && e.stepId) {
      stepViews[e.stepId] = (stepViews[e.stepId] || 0) + 1;
    }
    if (e.event === 'step_completed' && e.stepId) {
      stepCompletions[e.stepId] = (stepCompletions[e.stepId] || 0) + 1;
    }
    if (e.event === 'onboarding_completed') completedSessions.add(e.sessionId);
    if (e.event === 'onboarding_skipped') skippedSessions.add(e.sessionId);
  });

  return {
    totalSessions: totalSessions.size,
    completedSessions: completedSessions.size,
    skippedSessions: skippedSessions.size,
    completionRate: totalSessions.size > 0
      ? Math.round((completedSessions.size / totalSessions.size) * 100)
      : 0,
    stepViews,
    stepCompletions,
    dropOffByStep: Object.keys(stepViews).map(stepId => ({
      stepId,
      views: stepViews[stepId] || 0,
      completions: stepCompletions[stepId] || 0,
      dropOffRate: stepViews[stepId]
        ? Math.round(((stepViews[stepId] - (stepCompletions[stepId] || 0)) / stepViews[stepId]) * 100)
        : 0,
    })),
  };
}

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  action: 'tour' | 'guide' | 'video' | 'skip';
  tourSteps?: TourStep[];
  guideUrl?: string;
  videoUrl?: string;
}

export interface OnboardingFlowProps {
  steps: OnboardingStep[];
  onComplete?: () => void;
  showOnboarding?: boolean;
}

// ─── Component ──────────────────────────────────────────────────────────────────

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  steps,
  onComplete,
  showOnboarding = true,
}) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<string[]>([]);
  const [activeTour, setActiveTour] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);       // controls fade-in
  const [contentKey, setContentKey] = useState(0);     // forces re-mount for per-step animation
  const { completeTour: completeOnboarding } = useTour('main-onboarding');

  const step = steps[currentStep];
  const isLastStep = currentStep === steps.length - 1;

  // Fade-in on mount
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 30);
    return () => clearTimeout(t);
  }, []);

  // Track step view whenever currentStep changes
  useEffect(() => {
    if (!showOnboarding || !step) return;
    trackEvent({
      event: 'step_viewed',
      stepId: step.id,
      stepIndex: currentStep,
      totalSteps: steps.length,
    });
  }, [currentStep, showOnboarding]); // eslint-disable-line react-hooks/exhaustive-deps

  const advanceStep = useCallback((nextIndex: number) => {
    // Animate out, then swap content, then animate in
    setContentKey(k => k + 1);
    setCurrentStep(nextIndex);
  }, []);

  const handleStepComplete = useCallback(() => {
    if (!step) return;
    trackEvent({
      event: 'step_completed',
      stepId: step.id,
      stepIndex: currentStep,
      totalSteps: steps.length,
    });
    setCompletedSteps(prev => [...prev, step.id]);

    if (isLastStep) {
      trackEvent({ event: 'onboarding_completed', totalSteps: steps.length });
      completeOnboarding();
      onComplete?.();
    } else {
      advanceStep(currentStep + 1);
    }
  }, [step, currentStep, isLastStep, steps.length, completeOnboarding, onComplete, advanceStep]);

  const handleSkipOnboarding = useCallback(() => {
    trackEvent({
      event: 'onboarding_skipped',
      stepId: step?.id,
      stepIndex: currentStep,
      totalSteps: steps.length,
    });
    completeOnboarding();
    onComplete?.();
  }, [step, currentStep, steps.length, completeOnboarding, onComplete]);

  const handleTourStart = useCallback((tourId: string, tourSteps?: TourStep[]) => {
    if (tourSteps) {
      trackEvent({ event: 'tour_started', stepId: tourId });
      setActiveTour(tourId);
    }
  }, []);

  const handleTourComplete = useCallback(() => {
    trackEvent({ event: 'tour_completed', stepId: activeTour ?? undefined });
    setActiveTour(null);
    handleStepComplete();
  }, [activeTour, handleStepComplete]);

  const handleTourSkip = useCallback(() => {
    trackEvent({ event: 'tour_skipped', stepId: activeTour ?? undefined });
    setActiveTour(null);
    handleStepComplete();
  }, [activeTour, handleStepComplete]);

  if (!showOnboarding) return null;

  if (activeTour && step?.tourSteps) {
    return (
      <GuidedTour
        steps={step.tourSteps}
        tourName={activeTour}
        onComplete={handleTourComplete}
        onSkip={handleTourSkip}
        autoStart
      />
    );
  }

  return (
    /* Backdrop */
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      style={{
        backgroundColor: `rgba(0,0,0,${visible ? 0.55 : 0})`,
        transition: 'background-color 300ms ease',
      }}
    >
      {/* Modal card */}
      <Card
        className="w-full max-w-lg sm:max-w-xl md:max-w-2xl shadow-2xl"
        style={{
          opacity: visible ? 1 : 0,
          transform: visible ? 'translateY(0) scale(1)' : 'translateY(24px) scale(0.97)',
          transition: 'opacity 300ms ease, transform 300ms ease',
        }}
      >
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <CardTitle className="text-xl sm:text-2xl leading-snug">
                Welcome to Mortgage Automator
              </CardTitle>
              <CardDescription className="mt-1">
                Let's get you started with a quick tour
              </CardDescription>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-xs sm:text-sm text-muted-foreground whitespace-nowrap">
                Step {currentStep + 1} of {steps.length}
              </span>
              <button
                onClick={handleSkipOnboarding}
                className="text-muted-foreground hover:text-foreground transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Close onboarding"
              >
                <X size={18} />
              </button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {/* Progress bar */}
          <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-primary h-1.5 rounded-full"
              style={{
                width: `${((currentStep + 1) / steps.length) * 100}%`,
                transition: 'width 400ms cubic-bezier(0.4, 0, 0.2, 1)',
              }}
            />
          </div>

          {/* Step content — keyed so it re-mounts (fade) on step change */}
          <div
            key={contentKey}
            className="space-y-4"
            style={{
              animation: 'onboarding-fade-in 280ms ease both',
            }}
          >
            <div className="flex items-start gap-4">
              <div className="text-3xl sm:text-4xl shrink-0 mt-0.5">{step?.icon}</div>
              <div className="flex-1 min-w-0">
                <h3 className="text-base sm:text-lg font-semibold leading-snug mb-1.5">
                  {step?.title}
                </h3>
                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                  {step?.description}
                </p>
              </div>
            </div>

            {/* Completed steps indicator */}
            {completedSteps.length > 0 && (
              <div className="bg-green-50 border border-green-200 rounded-lg px-3 py-2.5">
                <div className="flex items-center gap-2 text-sm text-green-700">
                  <CheckCircle2 size={15} className="shrink-0" />
                  <span>
                    {completedSteps.length} of {steps.length} steps completed
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Action buttons — mobile-friendly sizing */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-4 border-t">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSkipOnboarding}
              className="w-full sm:w-auto text-muted-foreground"
            >
              Skip for now
            </Button>

            <div className="flex gap-2 w-full sm:w-auto">
              {step?.action === 'tour' && step.tourSteps && (
                <Button
                  onClick={() => handleTourStart(step.id, step.tourSteps)}
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 min-h-[44px] sm:min-h-0"
                >
                  <Play size={15} />
                  Start Tour
                </Button>
              )}
              {step?.action === 'guide' && step.guideUrl && (
                <Button
                  asChild
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 min-h-[44px] sm:min-h-0"
                >
                  <a href={step.guideUrl} target="_blank" rel="noopener noreferrer">
                    <BookOpen size={15} />
                    Read Guide
                  </a>
                </Button>
              )}
              {step?.action === 'video' && step.videoUrl && (
                <Button
                  asChild
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 min-h-[44px] sm:min-h-0"
                >
                  <a href={step.videoUrl} target="_blank" rel="noopener noreferrer">
                    <Play size={15} />
                    Watch Video
                  </a>
                </Button>
              )}
              {step?.action === 'skip' && (
                <Button
                  onClick={handleStepComplete}
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 min-h-[44px] sm:min-h-0"
                >
                  {isLastStep ? 'Complete' : 'Next'}
                  {!isLastStep && <ChevronRight size={15} />}
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Keyframe for per-step fade-in */}
      <style>{`
        @keyframes onboarding-fade-in {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
};
