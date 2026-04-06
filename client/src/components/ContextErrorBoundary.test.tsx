import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ContextErrorBoundary } from './ContextErrorBoundary';

describe('ContextErrorBoundary', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('should render children when there is no error', () => {
    render(
      <ContextErrorBoundary>
        <div>Test Content</div>
      </ContextErrorBoundary>
    );

    expect(screen.getByText('Test Content')).toBeInTheDocument();
  });

  it('should render error message when error occurs', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const ThrowError = () => {
      throw new Error('Test error');
    };

    render(
      <ContextErrorBoundary>
        <ThrowError />
      </ContextErrorBoundary>
    );

    expect(screen.getByText(/Application Error/i)).toBeInTheDocument();

    consoleErrorSpy.mockRestore();
  });

  it('should display context error message for provider errors', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const ThrowContextError = () => {
      throw new Error('useHelp must be used within HelpProvider');
    };

    render(
      <ContextErrorBoundary>
        <ThrowContextError />
      </ContextErrorBoundary>
    );

    expect(screen.getByText(/Context Configuration Error/i)).toBeInTheDocument();

    consoleErrorSpy.mockRestore();
  });

  it('should have Try Again and Reload buttons', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const ThrowError = () => {
      throw new Error('Test error');
    };

    render(
      <ContextErrorBoundary>
        <ThrowError />
      </ContextErrorBoundary>
    );

    expect(screen.getByText(/Try Again/i)).toBeInTheDocument();
    expect(screen.getByText(/Reload Page/i)).toBeInTheDocument();

    consoleErrorSpy.mockRestore();
  });

  it('should call onError callback when error occurs', () => {
    const onErrorMock = vi.fn();
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const ThrowError = () => {
      throw new Error('Test error');
    };

    render(
      <ContextErrorBoundary onError={onErrorMock}>
        <ThrowError />
      </ContextErrorBoundary>
    );

    expect(onErrorMock).toHaveBeenCalled();

    consoleErrorSpy.mockRestore();
  });

  it('should store errors in localStorage for tracking', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const ThrowError = () => {
      throw new Error('Test error for tracking');
    };

    render(
      <ContextErrorBoundary>
        <ThrowError />
      </ContextErrorBoundary>
    );

    const storedErrors = JSON.parse(localStorage.getItem('__error_tracking__') || '[]');
    expect(storedErrors.length).toBeGreaterThan(0);
    expect(storedErrors[0].errorMessage).toContain('Test error for tracking');

    consoleErrorSpy.mockRestore();
  });

  it('should track error severity based on error type', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const ThrowContextError = () => {
      throw new Error('useHelp must be used within HelpProvider');
    };

    render(
      <ContextErrorBoundary>
        <ThrowContextError />
      </ContextErrorBoundary>
    );

    const storedErrors = JSON.parse(localStorage.getItem('__error_tracking__') || '[]');
    expect(storedErrors[0].severity).toBe('high');

    consoleErrorSpy.mockRestore();
  });

  it('should limit stored errors to 50 to prevent quota issues', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    // Pre-populate with 50 errors
    const errors = Array.from({ length: 50 }, (_, i) => ({
      errorType: 'TestError',
      errorMessage: `Error ${i}`,
      affectedPage: '/test',
      severity: 'medium',
      componentStack: '',
      timestamp: new Date().toISOString(),
    }));
    localStorage.setItem('__error_tracking__', JSON.stringify(errors));

    const ThrowError = () => {
      throw new Error('New error');
    };

    render(
      <ContextErrorBoundary>
        <ThrowError />
      </ContextErrorBoundary>
    );

    const storedErrors = JSON.parse(localStorage.getItem('__error_tracking__') || '[]');
    expect(storedErrors.length).toBeLessThanOrEqual(50);

    consoleErrorSpy.mockRestore();
  });
});
