import React, { createContext, useContext, useState, useEffect } from 'react';

export interface OnboardingContextType {
  showOnboarding: boolean;
  completeOnboarding: () => void;
  resetOnboarding: () => void;
  hasCompletedOnboarding: boolean;
}

const OnboardingContext = createContext<OnboardingContextType | undefined>(undefined);

const ONBOARDING_KEY = 'ma_onboarding_completed';

export const OnboardingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load onboarding status from localStorage on mount
  useEffect(() => {
    try {
      const completed = localStorage.getItem(ONBOARDING_KEY) === 'true';
      setHasCompletedOnboarding(completed);
    } catch (error) {
      console.error('Failed to load onboarding status:', error);
    }
    setIsLoaded(true);
  }, []);

  const completeOnboarding = () => {
    try {
      localStorage.setItem(ONBOARDING_KEY, 'true');
      setHasCompletedOnboarding(true);
    } catch (error) {
      console.error('Failed to save onboarding status:', error);
    }
  };

  const resetOnboarding = () => {
    try {
      localStorage.removeItem(ONBOARDING_KEY);
      setHasCompletedOnboarding(false);
    } catch (error) {
      console.error('Failed to reset onboarding status:', error);
    }
  };

  // Show onboarding if not completed yet and loaded
  const showOnboarding = isLoaded && !hasCompletedOnboarding;

  const value: OnboardingContextType = {
    showOnboarding,
    completeOnboarding,
    resetOnboarding,
    hasCompletedOnboarding,
  };

  return (
    <OnboardingContext.Provider value={value}>
      {children}
    </OnboardingContext.Provider>
  );
};

export const useOnboarding = () => {
  const context = useContext(OnboardingContext);
  if (!context) {
    throw new Error('useOnboarding must be used within OnboardingProvider');
  }
  return context;
};
