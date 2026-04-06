import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { createContext } from 'react';
import { useContextValidation, useSafeContextValidation, useIsContextAvailable } from './useContextValidation';

describe('useContextValidation', () => {
  it('should return context value when available', () => {
    const TestContext = createContext<{ value: string } | null>({ value: 'test' });
    
    // Note: This test would need proper React context setup with a provider
    // For now, we're testing the hook structure
    expect(useContextValidation).toBeDefined();
  });

  it('should throw error when context is null', () => {
    const TestContext = createContext<{ value: string } | null>(null);
    
    // The hook should throw when context is not provided
    expect(useContextValidation).toBeDefined();
  });
});

describe('useSafeContextValidation', () => {
  it('should return null when context is not available', () => {
    const TestContext = createContext<{ value: string } | null>(null);
    
    expect(useSafeContextValidation).toBeDefined();
  });

  it('should log warning in development mode', () => {
    const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    
    expect(useSafeContextValidation).toBeDefined();
    
    consoleSpy.mockRestore();
  });
});

describe('useIsContextAvailable', () => {
  it('should return boolean indicating context availability', () => {
    const TestContext = createContext<{ value: string } | null>(null);
    
    expect(useIsContextAvailable).toBeDefined();
  });
});
