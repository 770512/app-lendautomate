import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { FeedbackResponsePanel, FeedbackResponseStatus } from './FeedbackResponsePanel';
import { trpc } from '@/lib/trpc';

// Mock trpc
vi.mock('@/lib/trpc', () => ({
  trpc: {
    feedbackResponses: {
      submitResponse: {
        useMutation: vi.fn(),
      },
    },
  },
}));

// Mock sonner toast
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe('FeedbackResponsePanel', () => {
  const mockMutate = vi.fn();
  const defaultProps = {
    feedbackId: 'feedback-123',
    userEmail: 'user@example.com',
    userName: 'John Doe',
    errorMessage: 'Test error message',
    currentStatus: 'pending' as const,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    (trpc.feedbackResponses.submitResponse.useMutation as any).mockReturnValue({
      mutate: mockMutate,
      mutateAsync: vi.fn().mockResolvedValue({ success: true }),
      isPending: false,
      isError: false,
      error: null,
    });
  });

  it('renders respond button', () => {
    render(<FeedbackResponsePanel {...defaultProps} />);
    expect(screen.getByRole('button', { name: /respond/i })).toBeInTheDocument();
  });

  it('opens dialog when respond button is clicked', async () => {
    render(<FeedbackResponsePanel {...defaultProps} />);
    const button = screen.getByRole('button', { name: /respond/i });
    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByText(/respond to user feedback/i)).toBeInTheDocument();
    });
  });

  it('displays feedback summary in dialog', async () => {
    render(<FeedbackResponsePanel {...defaultProps} />);
    const button = screen.getByRole('button', { name: /respond/i });
    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByText('John Doe')).toBeInTheDocument();
      expect(screen.getByText('user@example.com')).toBeInTheDocument();
      expect(screen.getByText('Test error message')).toBeInTheDocument();
    });
  });

  it('allows status selection', async () => {
    render(<FeedbackResponsePanel {...defaultProps} />);
    const button = screen.getByRole('button', { name: /respond/i });
    fireEvent.click(button);

    await waitFor(() => {
      const statusSelect = screen.getByDisplayValue('Pending');
      expect(statusSelect).toBeInTheDocument();
    });
  });

  it('requires resolution notes before submission', async () => {
    render(<FeedbackResponsePanel {...defaultProps} />);
    const button = screen.getByRole('button', { name: /respond/i });
    fireEvent.click(button);

    await waitFor(() => {
      const submitButton = screen.getByRole('button', { name: /send response/i });
      expect(submitButton).toBeDisabled();
    });
  });

  it('enables submit button when resolution notes are provided', async () => {
    render(<FeedbackResponsePanel {...defaultProps} />);
    const button = screen.getByRole('button', { name: /respond/i });
    fireEvent.click(button);

    await waitFor(() => {
      const notesInput = screen.getByPlaceholderText(/describe the resolution/i);
      fireEvent.change(notesInput, { target: { value: 'We have fixed this issue' } });
    });

    const submitButton = screen.getByRole('button', { name: /send response/i });
    expect(submitButton).not.toBeDisabled();
  });

  it('submits response with correct data', async () => {
    const mockMutateAsync = vi.fn().mockResolvedValue({ success: true });
    (trpc.feedbackResponses.submitResponse.useMutation as any).mockReturnValue({
      mutate: mockMutate,
      mutateAsync: mockMutateAsync,
      isPending: false,
      isError: false,
      error: null,
    });

    render(<FeedbackResponsePanel {...defaultProps} />);
    const button = screen.getByRole('button', { name: /respond/i });
    fireEvent.click(button);

    await waitFor(() => {
      const notesInput = screen.getByPlaceholderText(/describe the resolution/i);
      fireEvent.change(notesInput, { target: { value: 'Issue has been resolved' } });
    });

    const submitButton = screen.getByRole('button', { name: /send response/i });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          feedbackId: 'feedback-123',
          userEmail: 'user@example.com',
          userName: 'John Doe',
          errorMessage: 'Test error message',
          resolutionNotes: 'Issue has been resolved',
          status: FeedbackResponseStatus.PENDING,
        })
      );
    });
  });

  it('shows loading state during submission', async () => {
    (trpc.feedbackResponses.submitResponse.useMutation as any).mockReturnValue({
      mutate: mockMutate,
      mutateAsync: vi.fn(),
      isPending: true,
      isError: false,
      error: null,
    });

    render(<FeedbackResponsePanel {...defaultProps} />);
    const button = screen.getByRole('button', { name: /respond/i });
    fireEvent.click(button);

    await waitFor(() => {
      const submitButton = screen.getByRole('button', { name: /sending/i });
      expect(submitButton).toBeDisabled();
    });
  });

  it('closes dialog after successful submission', async () => {
    const mockMutateAsync = vi.fn().mockResolvedValue({ success: true });
    (trpc.feedbackResponses.submitResponse.useMutation as any).mockReturnValue({
      mutate: mockMutate,
      mutateAsync: mockMutateAsync,
      isPending: false,
      isError: false,
      error: null,
    });

    render(<FeedbackResponsePanel {...defaultProps} />);
    const button = screen.getByRole('button', { name: /respond/i });
    fireEvent.click(button);

    await waitFor(() => {
      const notesInput = screen.getByPlaceholderText(/describe the resolution/i);
      fireEvent.change(notesInput, { target: { value: 'Fixed' } });
    });

    const submitButton = screen.getByRole('button', { name: /send response/i });
    fireEvent.click(submitButton);

    await waitFor(() => {
      // Dialog should close
      expect(screen.queryByPlaceholderText(/describe the resolution/i)).not.toBeInTheDocument();
    });
  });

  it('calls onResponseSubmitted callback after successful submission', async () => {
    const mockCallback = vi.fn();
    const mockMutateAsync = vi.fn().mockResolvedValue({ success: true });
    (trpc.feedbackResponses.submitResponse.useMutation as any).mockReturnValue({
      mutate: mockMutate,
      mutateAsync: mockMutateAsync,
      isPending: false,
      isError: false,
      error: null,
    });

    render(
      <FeedbackResponsePanel
        {...defaultProps}
        onResponseSubmitted={mockCallback}
      />
    );

    const button = screen.getByRole('button', { name: /respond/i });
    fireEvent.click(button);

    await waitFor(() => {
      const notesInput = screen.getByPlaceholderText(/describe the resolution/i);
      fireEvent.change(notesInput, { target: { value: 'Fixed' } });
    });

    const submitButton = screen.getByRole('button', { name: /send response/i });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(mockCallback).toHaveBeenCalled();
    });
  });

  it('allows changing status before submission', async () => {
    render(<FeedbackResponsePanel {...defaultProps} />);
    const button = screen.getByRole('button', { name: /respond/i });
    fireEvent.click(button);

    await waitFor(() => {
      const statusSelect = screen.getByDisplayValue('Pending');
      fireEvent.click(statusSelect);
    });

    // Select "Resolved" option
    await waitFor(() => {
      const resolvedOption = screen.getByText('Resolved');
      fireEvent.click(resolvedOption);
    });

    // Verify status changed
    await waitFor(() => {
      expect(screen.getByDisplayValue('Resolved')).toBeInTheDocument();
    });
  });
});
