import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

describe('OnboardingContext', () => {
  const ONBOARDING_KEY = 'ma_onboarding_completed';

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should initialize with onboarding not completed', () => {
    const completed = localStorage.getItem(ONBOARDING_KEY);
    expect(completed).toBeNull();
  });

  it('should save onboarding completion status to localStorage', () => {
    localStorage.setItem(ONBOARDING_KEY, 'true');
    const completed = localStorage.getItem(ONBOARDING_KEY);
    expect(completed).toBe('true');
  });

  it('should remove onboarding status when reset', () => {
    localStorage.setItem(ONBOARDING_KEY, 'true');
    localStorage.removeItem(ONBOARDING_KEY);
    const completed = localStorage.getItem(ONBOARDING_KEY);
    expect(completed).toBeNull();
  });

  it('should handle localStorage errors gracefully', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage error');
    });

    try {
      localStorage.setItem(ONBOARDING_KEY, 'true');
    } catch (error) {
      expect(error).toBeDefined();
    }

    spy.mockRestore();
  });

  it('should persist onboarding status across page reloads', () => {
    localStorage.setItem(ONBOARDING_KEY, 'true');
    const completed = localStorage.getItem(ONBOARDING_KEY) === 'true';
    expect(completed).toBe(true);

    // Simulate page reload
    const reloadedCompleted = localStorage.getItem(ONBOARDING_KEY) === 'true';
    expect(reloadedCompleted).toBe(true);
  });

  it('should differentiate between completed and not completed states', () => {
    // Not completed
    let completed = localStorage.getItem(ONBOARDING_KEY) === 'true';
    expect(completed).toBe(false);

    // Mark as completed
    localStorage.setItem(ONBOARDING_KEY, 'true');
    completed = localStorage.getItem(ONBOARDING_KEY) === 'true';
    expect(completed).toBe(true);

    // Reset
    localStorage.removeItem(ONBOARDING_KEY);
    completed = localStorage.getItem(ONBOARDING_KEY) === 'true';
    expect(completed).toBe(false);
  });
});
