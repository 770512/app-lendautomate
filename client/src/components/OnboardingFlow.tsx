import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle2, Play, BookOpen, HelpCircle } from 'lucide-react';
import { GuidedTour, TourStep, useTour } from './GuidedTour';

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

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  steps,
  onComplete,
  showOnboarding = true,
}) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<string[]>([]);
  const [activeTour, setActiveTour] = useState<string | null>(null);
  const { completeTour: completeOnboarding } = useTour('main-onboarding');

  const step = steps[currentStep];
  const isLastStep = currentStep === steps.length - 1;

  const handleStepComplete = () => {
    setCompletedSteps([...completedSteps, step.id]);
    
    if (isLastStep) {
      completeOnboarding();
      onComplete?.();
    } else {
      setCurrentStep(currentStep + 1);
    }
  };

  const handleSkipOnboarding = () => {
    completeOnboarding();
    onComplete?.();
  };

  const handleTourStart = (tourId: string, tourSteps?: TourStep[]) => {
    if (tourSteps) {
      setActiveTour(tourId);
    }
  };

  const handleTourComplete = () => {
    setActiveTour(null);
    handleStepComplete();
  };

  if (!showOnboarding) {
    return null;
  }

  if (activeTour && step.tourSteps) {
    return (
      <GuidedTour
        steps={step.tourSteps}
        tourName={activeTour}
        onComplete={handleTourComplete}
        onSkip={() => {
          setActiveTour(null);
          handleStepComplete();
        }}
        autoStart
      />
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <Card className="w-full max-w-2xl my-auto">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-2xl">Welcome to Mortgage Automator</CardTitle>
              <CardDescription>
                Let's get you started with a quick tour
              </CardDescription>
            </div>
            <div className="text-sm text-gray-500">
              Step {currentStep + 1} of {steps.length}
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Progress bar */}
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-500 h-2 rounded-full transition-all duration-300"
              style={{
                width: `${((currentStep + 1) / steps.length) * 100}%`,
              }}
            />
          </div>

          {/* Step content */}
          <div className="space-y-4">
            <div className="flex items-start gap-4">
              <div className="text-4xl">{step.icon}</div>
              <div className="flex-1">
                <h3 className="text-xl font-semibold text-gray-900 mb-2">
                  {step.title}
                </h3>
                <p className="text-gray-600 leading-relaxed">
                  {step.description}
                </p>
              </div>
            </div>

            {/* Completed steps indicator */}
            {completedSteps.length > 0 && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                <div className="flex items-center gap-2 text-sm text-green-700">
                  <CheckCircle2 size={16} />
                  <span>
                    {completedSteps.length} of {steps.length} steps completed
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-between gap-3 pt-4 border-t">
            <Button
              variant="ghost"
              onClick={handleSkipOnboarding}
            >
              Skip for now
            </Button>

            <div className="flex gap-3">
              {step.action === 'tour' && step.tourSteps && (
                <Button
                  onClick={() => handleTourStart(step.id, step.tourSteps)}
                  className="flex items-center gap-2"
                >
                  <Play size={16} />
                  Start Tour
                </Button>
              )}
              {step.action === 'guide' && step.guideUrl && (
                <Button
                  asChild
                  className="flex items-center gap-2"
                >
                  <a href={step.guideUrl} target="_blank" rel="noopener noreferrer">
                    <BookOpen size={16} />
                    Read Guide
                  </a>
                </Button>
              )}
              {step.action === 'video' && step.videoUrl && (
                <Button
                  asChild
                  className="flex items-center gap-2"
                >
                  <a href={step.videoUrl} target="_blank" rel="noopener noreferrer">
                    <Play size={16} />
                    Watch Video
                  </a>
                </Button>
              )}
              {step.action === 'skip' && (
                <Button
                  onClick={handleStepComplete}
                >
                  {isLastStep ? 'Complete' : 'Next'}
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
