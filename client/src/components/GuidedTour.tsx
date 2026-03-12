import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { X, ChevronRight, ChevronLeft } from 'lucide-react';

export interface TourStep {
  id: string;
  title: string;
  description: string;
  target?: string; // CSS selector for element to highlight
  position?: 'top' | 'bottom' | 'left' | 'right';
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
  const [highlightElement, setHighlightElement] = useState<HTMLElement | null>(null);
  const [tooltipPosition, setTooltipPosition] = useState({ top: 0, left: 0 });

  const step = steps[currentStep];

  useEffect(() => {
    if (!isActive || !step?.target) {
      setHighlightElement(null);
      return;
    }

    const element = document.querySelector(step.target) as HTMLElement;
    if (element) {
      setHighlightElement(element);
      element.classList.add('tour-highlight', step.highlightClass || '');
      
      // Execute step action if provided
      if (step.action) {
        step.action();
      }

      // Calculate tooltip position
      const rect = element.getBoundingClientRect();
      const scrollTop = window.scrollY;
      const scrollLeft = window.scrollX;

      let top = rect.top + scrollTop;
      let left = rect.left + scrollLeft;

      const position = step.position || 'bottom';
      const offset = 16;

      switch (position) {
        case 'top':
          top -= offset;
          left += rect.width / 2;
          break;
        case 'bottom':
          top += rect.height + offset;
          left += rect.width / 2;
          break;
        case 'left':
          top += rect.height / 2;
          left -= offset;
          break;
        case 'right':
          top += rect.height / 2;
          left += rect.width + offset;
          break;
      }

      setTooltipPosition({ top, left });

      // Scroll element into view
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });

      return () => {
        element.classList.remove('tour-highlight', step.highlightClass || '');
      };
    }
  }, [isActive, step, currentStep]);

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleComplete();
    }
  };

  const handlePrevious = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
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

  if (!isActive) {
    return null;
  }

  return (
    <>
      {/* Overlay */}
      <div className="fixed inset-0 bg-black/30 z-40 pointer-events-none" />

      {/* Highlight spotlight */}
      {highlightElement && (
        <div
          className="fixed z-40 pointer-events-none border-2 border-blue-500 rounded-lg shadow-lg"
          style={{
            top: highlightElement.getBoundingClientRect().top + window.scrollY - 4,
            left: highlightElement.getBoundingClientRect().left + window.scrollX - 4,
            width: highlightElement.offsetWidth + 8,
            height: highlightElement.offsetHeight + 8,
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.3)',
          }}
        />
      )}

      {/* Tooltip */}
      <div
        className="fixed z-50 bg-white rounded-lg shadow-xl p-6 max-w-sm pointer-events-auto"
        style={{
          top: highlightElement ? `${tooltipPosition.top}px` : '50%',
          left: highlightElement ? `${tooltipPosition.left}px` : '50%',
          transform: highlightElement ? 'translate(-50%, -50%)' : 'translate(-50%, -50%)',
        }}
      >
        {/* Close button */}
        <button
          onClick={handleSkip}
          className="absolute top-3 right-3 text-gray-400 hover:text-gray-600"
        >
          <X size={20} />
        </button>

        {/* Step indicator */}
        <div className="text-sm text-gray-500 mb-2">
          Step {currentStep + 1} of {steps.length}
        </div>

        {/* Title */}
        <h3 className="text-lg font-semibold text-gray-900 mb-2">
          {step.title}
        </h3>

        {/* Description */}
        <p className="text-gray-600 text-sm mb-6 leading-relaxed">
          {step.description}
        </p>

        {/* Progress bar */}
        <div className="w-full bg-gray-200 rounded-full h-1 mb-6">
          <div
            className="bg-blue-500 h-1 rounded-full transition-all duration-300"
            style={{
              width: `${((currentStep + 1) / steps.length) * 100}%`,
            }}
          />
        </div>

        {/* Controls */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handlePrevious}
              disabled={currentStep === 0}
              className="flex items-center gap-1"
            >
              <ChevronLeft size={16} />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleSkip}
            >
              Skip Tour
            </Button>
          </div>
          <Button
            size="sm"
            onClick={handleNext}
            className="flex items-center gap-1"
          >
            {currentStep === steps.length - 1 ? 'Complete' : 'Next'}
            {currentStep < steps.length - 1 && <ChevronRight size={16} />}
          </Button>
        </div>
      </div>

      {/* Styles */}
      <style>{`
        .tour-highlight {
          position: relative;
          z-index: 41;
        }
      `}</style>
    </>
  );
};

// Hook to manage tour state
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
