import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ErrorFeedbackButton } from './ErrorFeedbackButton';
import { trpc } from '@/lib/trpc';

// Mock trpc
vi.mock('@/lib/trpc', () => ({
  trpc: {
    errors: {
      submitFeedback: {
        useMutation: vi.fn(),
      },
    },
  },
}));

describe('ErrorFeedbackButton', () => {
  const mockMutate = vi.fn();
  const defaultProps = {
    errorId: 'test-error-123',
    errorType: 'ContextError',
    errorMessage: 'Test error message',
    affectedPage: '/dashboard',
    severity: 'high' as const,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    (trpc.errors.submitFeedback.useMutation as any).mockReturnValue({
      mutate: mockMutate,
      isPending: false,
      isError: false,
      error: null,
    });
  });

  it('renders feedback button', () => {
    render(<ErrorFeedbackButton {...defaultProps} />);
    expect(screen.getByRole('button', { name: /report issue/i })).toBeInTheDocument();
  });

  it('opens feedback dialog when button is clicked', async () => {
    render(<ErrorFeedbackButton {...defaultProps} />);
    const button = screen.getByRole('button', { name: /report issue/i });
    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByText(/report this error/i)).toBeInTheDocument();
    });
  });

  it('submits feedback with correct data', async () => {
    render(<ErrorFeedbackButton {...defaultProps} />);
    const button = screen.getByRole('button', { name: /report issue/i });
    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByText(/report this error/i)).toBeInTheDocument();
    });

    const feedbackInput = screen.getByPlaceholderText(/describe the issue/i);
    const emailInput = screen.getByPlaceholderText(/your email/i);
    const blockingCheckbox = screen.getByLabelText(/blocking me/i);

    fireEvent.change(feedbackInput, { target: { value: 'This error is blocking my work' } });
    fireEvent.change(emailInput, { target: { value: 'user@example.com' } });
    fireEvent.click(blockingCheckbox);

    const submitButton = screen.getByRole('button', { name: /submit feedback/i });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(mockMutate).toHaveBeenCalledWith(
        expect.objectContaining({
          errorId: 'test-error-123',
          errorType: 'ContextError',
          errorMessage: 'Test error message',
          affectedPage: '/dashboard',
          severity: 'high',
          feedback: 'This error is blocking my work',
          email: 'user@example.com',
          isBlocking: true,
        })
      );
    });
  });

  it('shows loading state during submission', async () => {
    (trpc.errors.submitFeedback.useMutation as any).mockReturnValue({
      mutate: mockMutate,
      isPending: true,
      isError: false,
      error: null,
    });

    render(<ErrorFeedbackButton {...defaultProps} />);
    const button = screen.getByRole('button', { name: /report issue/i });
    fireEvent.click(button);

    await waitFor(() => {
      const submitButton = screen.getByRole('button', { name: /submitting/i });
      expect(submitButton).toBeDisabled();
    });
  });

  it('shows success message after submission', async () => {
    render(<ErrorFeedbackButton {...defaultProps} />);
    const button = screen.getByRole('button', { name: /report issue/i });
    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByText(/report this error/i)).toBeInTheDocument();
    });

    const feedbackInput = screen.getByPlaceholderText(/describe the issue/i);
    fireEvent.change(feedbackInput, { target: { value: 'Test feedback' } });

    const submitButton = screen.getByRole('button', { name: /submit feedback/i });
    fireEvent.click(submitButton);

    // Simulate successful submission
    mockMutate.mockImplementation(({ onSuccess }: any) => {
      onSuccess?.();
    });

    await waitFor(() => {
      expect(screen.getByText(/thank you for reporting/i)).toBeInTheDocument();
    });
  });

  it('handles submission errors gracefully', async () => {
    const mockError = new Error('Submission failed');
    (trpc.errors.submitFeedback.useMutation as any).mockReturnValue({
      mutate: mockMutate,
      isPending: false,
      isError: true,
      error: mockError,
    });

    render(<ErrorFeedbackButton {...defaultProps} />);
    const button = screen.getByRole('button', { name: /report issue/i });
    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByText(/failed to submit feedback/i)).toBeInTheDocument();
    });
  });

  it('closes dialog after successful submission', async () => {
    render(<ErrorFeedbackButton {...defaultProps} />);
    const button = screen.getByRole('button', { name: /report issue/i });
    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByText(/report this error/i)).toBeInTheDocument();
    });

    const feedbackInput = screen.getByPlaceholderText(/describe the issue/i);
    fireEvent.change(feedbackInput, { target: { value: 'Test feedback' } });

    const submitButton = screen.getByRole('button', { name: /submit feedback/i });
    fireEvent.click(submitButton);

    // Simulate successful submission
    mockMutate.mockImplementation(({ onSuccess }: any) => {
      onSuccess?.();
    });

    await waitFor(() => {
      // Dialog should close after success
      expect(screen.queryByPlaceholderText(/describe the issue/i)).not.toBeInTheDocument();
    });
  });
});
