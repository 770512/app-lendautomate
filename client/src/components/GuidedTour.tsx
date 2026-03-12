import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { X, ChevronRight, ChevronLeft } from 'lucide-react';

export interface TourStep {
  id: string;
  title: string;
  description: string;
  target?: string; // CSS selector for element to highlight
  position?: 'top' | 'bottom' | 'left' | 'right' | 'center';
  action?: () => void; // Optional callback when step is shown
  highlightClass?: string; // Additional CSS class for highlight
}

export interface GuidedTourProps {
  steps: TourStep[];
  onComplete?: () => void;
  onSkip?: () => void;
  tourName: string;
  autoStart?: boolean;
}

export const GuidedTour: React.FC<GuidedTourProps> = ({
  steps,
  onComplete,
  onSkip,
  tourName,
  autoStart = false,
}) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [isActive, setIsActive] = useState(autoStart);
  const [highlightRect, setHighlightRect] = useState<DOMRect | null>(null);
  const [tooltipStyle, setTooltipStyle] = useState<React.CSSProperties>({
    top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
  });
  const [contentKey, setContentKey] = useState(0); // forces re-mount for fade animation

  const step = steps[currentStep];

  // Recompute tooltip position whenever step or window size changes
  const computePosition = useCallback(() => {
    if (!isActive) return;

    if (!step?.target) {
      // No target → center on screen
      setHighlightRect(null);
      setTooltipStyle({ top: '50%', left: '50%', transform: 'translate(-50%, -50%)' });
      return;
    }

    const el = document.querySelector(step.target) as HTMLElement | null;
    if (!el) {
      setHighlightRect(null);
      setTooltipStyle({ top: '50%', left: '50%', transform: 'translate(-50%, -50%)' });
      return;
    }

    const rect = el.getBoundingClientRect();
    setHighlightRect(rect);

    el.classList.add('tour-highlight', step.highlightClass || '');
    if (step.action) step.action();
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });

    const OFFSET = 16;
    const TOOLTIP_W = 320; // max-w-xs ≈ 320px
    const TOOLTIP_H = 220; // approximate
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const pos = step.position ?? 'bottom';
    let top = 0;
    let left = 0;

    switch (pos) {
      case 'top':
        top = rect.top - TOOLTIP_H - OFFSET;
        left = rect.left + rect.width / 2 - TOOLTIP_W / 2;
        break;
      case 'bottom':
        top = rect.bottom + OFFSET;
        left = rect.left + rect.width / 2 - TOOLTIP_W / 2;
        break;
      case 'left':
        top = rect.top + rect.height / 2 - TOOLTIP_H / 2;
        left = rect.left - TOOLTIP_W - OFFSET;
        break;
      case 'right':
        top = rect.top + rect.height / 2 - TOOLTIP_H / 2;
        left = rect.right + OFFSET;
        break;
      default: // center
        setTooltipStyle({ top: '50%', left: '50%', transform: 'translate(-50%, -50%)' });
        return;
    }

    // Clamp to viewport with 12px margin
    top = Math.max(12, Math.min(top, vh - TOOLTIP_H - 12));
    left = Math.max(12, Math.min(left, vw - TOOLTIP_W - 12));

    setTooltipStyle({ top, left, transform: 'none' });
  }, [isActive, step]);

  useEffect(() => {
    // Clean up previous highlight
    steps.forEach(s => {
      if (!s.target) return;
      const el = document.querySelector(s.target) as HTMLElement | null;
      if (el) el.classList.remove('tour-highlight', s.highlightClass || '');
    });

    computePosition();
    window.addEventListener('resize', computePosition);
    return () => {
      window.removeEventListener('resize', computePosition);
      // Clean up current step highlight on unmount
      if (step?.target) {
        const el = document.querySelector(step.target) as HTMLElement | null;
        if (el) el.classList.remove('tour-highlight', step.highlightClass || '');
      }
    };
  }, [isActive, currentStep]); // eslint-disable-line react-hooks/exhaustive-deps

  const goToStep = (idx: number) => {
    setContentKey(k => k + 1);
    setCurrentStep(idx);
  };

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      goToStep(currentStep + 1);
    } else {
      handleComplete();
    }
  };

  const handlePrevious = () => {
    if (currentStep > 0) goToStep(currentStep - 1);
  };

  const handleComplete = () => {
    setIsActive(false);
    localStorage.setItem(`tour-completed-${tourName}`, 'true');
    onComplete?.();
  };

  const handleSkip = () => {
    setIsActive(false);
    onSkip?.();
  };

  if (!isActive) return null;

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/40 z-40 pointer-events-none" />

      {/* Highlight spotlight */}
      {highlightRect && (
        <div
          className="fixed z-40 pointer-events-none rounded-lg"
          style={{
            top: highlightRect.top - 4,
            left: highlightRect.left - 4,
            width: highlightRect.width + 8,
            height: highlightRect.height + 8,
            border: '2px solid hsl(var(--primary))',
            boxShadow: '0 0 0 9999px rgba(0,0,0,0.4)',
          }}
        />
      )}

      {/* Tooltip */}
      <div
        className="fixed z-50 bg-background border border-border rounded-xl shadow-2xl pointer-events-auto w-[min(320px,calc(100vw-24px))]"
        style={tooltipStyle}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2 px-4 pt-4 pb-2">
          <span className="text-xs font-medium text-muted-foreground">
            Step {currentStep + 1} of {steps.length}
          </span>
          <button
            onClick={handleSkip}
            className="text-muted-foreground hover:text-foreground transition-colors shrink-0 -mt-0.5"
            aria-label="Close tour"
          >
            <X size={16} />
          </button>
        </div>

        {/* Progress bar */}
        <div className="mx-4 bg-muted rounded-full h-1 overflow-hidden">
          <div
            className="bg-primary h-1 rounded-full"
            style={{
              width: `${((currentStep + 1) / steps.length) * 100}%`,
              transition: 'width 400ms cubic-bezier(0.4, 0, 0.2, 1)',
            }}
          />
        </div>

        {/* Content — keyed for per-step fade animation */}
        <div
          key={contentKey}
          className="px-4 pt-3 pb-4 space-y-1"
          style={{ animation: 'tour-fade-in 250ms ease both' }}
        >
          <h3 className="text-sm font-semibold leading-snug">
            {step.title}
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {step.description}
          </p>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-between gap-2 px-4 pb-4 pt-1 border-t border-border">
          <div className="flex gap-1.5">
            <Button
              variant="outline"
              size="sm"
              onClick={handlePrevious}
              disabled={currentStep === 0}
              className="h-9 px-2.5 text-xs"
            >
              <ChevronLeft size={14} />
              <span className="hidden sm:inline ml-1">Prev</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSkip}
              className="h-9 px-2.5 text-xs"
            >
              Skip
            </Button>
          </div>
          <Button
            size="sm"
            onClick={handleNext}
            className="h-9 px-3 text-xs flex items-center gap-1 min-w-[72px] justify-center"
          >
            {currentStep === steps.length - 1 ? 'Done' : 'Next'}
            {currentStep < steps.length - 1 && <ChevronRight size={14} />}
          </Button>
        </div>
      </div>

      {/* Keyframe for per-step fade-in */}
      <style>{`
        .tour-highlight { position: relative; z-index: 41; }
        @keyframes tour-fade-in {
          from { opacity: 0; transform: translateY(6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </>
  );
};

// ─── useTour hook ───────────────────────────────────────────────────────────────

export const useTour = (tourName: string) => {
  const [isCompleted, setIsCompleted] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(`tour-completed-${tourName}`) === 'true';
  });

  const [shouldShow, setShouldShow] = useState(!isCompleted);

  const completeTour = () => {
    setIsCompleted(true);
    setShouldShow(false);
    localStorage.setItem(`tour-completed-${tourName}`, 'true');
  };

  const resetTour = () => {
    setIsCompleted(false);
    setShouldShow(true);
    localStorage.removeItem(`tour-completed-${tourName}`);
  };

  return { isCompleted, shouldShow, completeTour, resetTour };
};
