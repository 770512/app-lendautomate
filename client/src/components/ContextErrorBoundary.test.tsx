import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ContextErrorBoundary } from './ContextErrorBoundary';

describe('ContextErrorBoundary', () => {
  it('should render children when there is no error', () => {
    render(
      <ContextErrorBoundary>
        <div>Test Content</div>
      </ContextErrorBoundary>
    );

    expect(screen.getByText('Test Content')).toBeInTheDocument();
  });

  it('should render error message when error occurs', () => {
    // Suppress console.error for this test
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
});
