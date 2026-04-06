import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LoginErrorBoundary } from './LoginErrorBoundary';

describe('LoginErrorBoundary', () => {
  it('should render children when there is no error', () => {
    render(
      <LoginErrorBoundary>
        <div>Login Form</div>
      </LoginErrorBoundary>
    );

    expect(screen.getByText('Login Form')).toBeInTheDocument();
  });

  it('should render error UI when error occurs', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const ThrowError = () => {
      throw new Error('Test error');
    };

    render(
      <LoginErrorBoundary>
        <ThrowError />
      </LoginErrorBoundary>
    );

    expect(screen.getByText(/Login Error/i)).toBeInTheDocument();

    consoleErrorSpy.mockRestore();
  });

  it('should display context error message for provider errors', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const ThrowContextError = () => {
      throw new Error('useHelp must be used within HelpProvider');
    };

    render(
      <LoginErrorBoundary>
        <ThrowContextError />
      </LoginErrorBoundary>
    );

    expect(screen.getByText(/Login Error/i)).toBeInTheDocument();
    expect(screen.getByText(/Missing provider wrapper/i)).toBeInTheDocument();

    consoleErrorSpy.mockRestore();
  });

  it('should have Reload Page and Go to Home buttons', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const ThrowError = () => {
      throw new Error('Test error');
    };

    render(
      <LoginErrorBoundary>
        <ThrowError />
      </LoginErrorBoundary>
    );

    expect(screen.getByText(/Reload Page/i)).toBeInTheDocument();
    expect(screen.getByText(/Go to Home/i)).toBeInTheDocument();

    consoleErrorSpy.mockRestore();
  });

  it('should show error details in development mode', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const ThrowError = () => {
      throw new Error('Detailed error message');
    };

    // Set NODE_ENV to development for this test
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';

    render(
      <LoginErrorBoundary>
        <ThrowError />
      </LoginErrorBoundary>
    );

    // In development, error details should be visible
    expect(screen.getByText(/Error Details:/i)).toBeInTheDocument();

    process.env.NODE_ENV = originalEnv;
    consoleErrorSpy.mockRestore();
  });
});
