import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import InvestorStatementPortal from './InvestorStatementPortal';
import { trpc } from '@/lib/trpc';

// Mock tRPC
vi.mock('@/lib/trpc', () => ({
  trpc: {
    investorReporting: {
      getStatementHistory: {
        useQuery: vi.fn(),
      },
    },
  },
}));

// Mock useAuth hook
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: {
      id: 'test-investor-id',
      name: 'Test Investor',
    },
  }),
}));

describe('InvestorStatementPortal', () => {
  const mockStatements = [
    {
      id: 'stmt-1',
      fundId: 'fund-1',
      fundName: 'Fund Alpha',
      statementDate: '2026-02-28',
      statementPeriodStart: '2026-02-01',
      statementPeriodEnd: '2026-02-28',
      currentNAV: 450000,
      totalReturn: 10.5,
      irr: 8.2,
      status: 'viewed',
      capitalContributed: 500000,
      capitalDistributed: 100000,
      distributionAmount: 50000,
      distributionDate: '2026-02-28',
      distributionType: 'income',
      capitalCallAmount: 25000,
      capitalCallDueDate: '2026-03-31',
      capitalCallStatus: 'pending',
      taxableIncome: 15000,
      capitalGains: 20000,
      capitalLosses: 2000,
    },
    {
      id: 'stmt-2',
      fundId: 'fund-1',
      fundName: 'Fund Alpha',
      statementDate: '2026-01-31',
      statementPeriodStart: '2026-01-01',
      statementPeriodEnd: '2026-01-31',
      currentNAV: 440000,
      totalReturn: 9.8,
      irr: 7.9,
      status: 'sent',
      capitalContributed: 500000,
      capitalDistributed: 80000,
      distributionAmount: 40000,
      distributionDate: '2026-01-31',
      distributionType: 'return_of_capital',
      capitalCallAmount: 0,
      capitalCallDueDate: null,
      capitalCallStatus: null,
      taxableIncome: 12000,
      capitalGains: 18000,
      capitalLosses: 1500,
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading state initially', () => {
    (trpc.investorReporting.getStatementHistory.useQuery as any).mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
    });

    render(<InvestorStatementPortal />);
    expect(screen.getByText(/Investment Statements/i)).toBeInTheDocument();
  });

  it('renders error state when query fails', () => {
    const error = new Error('Failed to load statements');
    (trpc.investorReporting.getStatementHistory.useQuery as any).mockReturnValue({
      data: undefined,
      isLoading: false,
      error,
    });

    render(<InvestorStatementPortal />);
    expect(screen.getByText(/Error Loading Statements/i)).toBeInTheDocument();
  });

  it('renders statements list when data loads', async () => {
    (trpc.investorReporting.getStatementHistory.useQuery as any).mockReturnValue({
      data: mockStatements,
      isLoading: false,
      error: null,
    });

    render(<InvestorStatementPortal />);

    await waitFor(() => {
      expect(screen.getByText('Fund Alpha')).toBeInTheDocument();
      expect(screen.getByText(/Feb 28, 2026/)).toBeInTheDocument();
      expect(screen.getByText(/Jan 31, 2026/)).toBeInTheDocument();
    });
  });

  it('filters statements by search term', async () => {
    (trpc.investorReporting.getStatementHistory.useQuery as any).mockReturnValue({
      data: mockStatements,
      isLoading: false,
      error: null,
    });

    render(<InvestorStatementPortal />);

    const searchInput = screen.getByPlaceholderText(/Search by fund or date/i);
    await userEvent.type(searchInput, 'Feb');

    await waitFor(() => {
      expect(screen.getByText(/Showing 1 statement/i)).toBeInTheDocument();
    });
  });

  it('sorts statements by date', async () => {
    (trpc.investorReporting.getStatementHistory.useQuery as any).mockReturnValue({
      data: mockStatements,
      isLoading: false,
      error: null,
    });

    render(<InvestorStatementPortal />);

    const sortSelect = screen.getByDisplayValue('Newest First');
    fireEvent.change(sortSelect, { target: { value: 'date-asc' } });

    await waitFor(() => {
      const rows = screen.getAllByRole('row');
      expect(rows[1]).toHaveTextContent('Jan 31, 2026');
      expect(rows[2]).toHaveTextContent('Feb 28, 2026');
    });
  });

  it('opens detail modal when viewing statement', async () => {
    (trpc.investorReporting.getStatementHistory.useQuery as any).mockReturnValue({
      data: mockStatements,
      isLoading: false,
      error: null,
    });

    render(<InvestorStatementPortal />);

    const viewButtons = screen.getAllByTitle('View Details');
    fireEvent.click(viewButtons[0]);

    await waitFor(() => {
      expect(screen.getByText(/Statement Details/i)).toBeInTheDocument();
      expect(screen.getByText(/Fund Alpha/i)).toBeInTheDocument();
    });
  });

  it('displays correct metrics in detail modal', async () => {
    (trpc.investorReporting.getStatementHistory.useQuery as any).mockReturnValue({
      data: mockStatements,
      isLoading: false,
      error: null,
    });

    render(<InvestorStatementPortal />);

    const viewButtons = screen.getAllByTitle('View Details');
    fireEvent.click(viewButtons[0]);

    await waitFor(() => {
      expect(screen.getByText(/Capital Contributed/i)).toBeInTheDocument();
      expect(screen.getByText(/\$500,000/)).toBeInTheDocument();
      expect(screen.getByText(/10.5%/)).toBeInTheDocument();
    });
  });

  it('displays distributions in detail modal', async () => {
    (trpc.investorReporting.getStatementHistory.useQuery as any).mockReturnValue({
      data: mockStatements,
      isLoading: false,
      error: null,
    });

    render(<InvestorStatementPortal />);

    const viewButtons = screen.getAllByTitle('View Details');
    fireEvent.click(viewButtons[0]);

    const distributionsTab = screen.getByRole('tab', { name: /Distributions/i });
    fireEvent.click(distributionsTab);

    await waitFor(() => {
      expect(screen.getByText(/income/i)).toBeInTheDocument();
      expect(screen.getByText(/\$50,000/)).toBeInTheDocument();
    });
  });

  it('displays capital calls in detail modal', async () => {
    (trpc.investorReporting.getStatementHistory.useQuery as any).mockReturnValue({
      data: mockStatements,
      isLoading: false,
      error: null,
    });

    render(<InvestorStatementPortal />);

    const viewButtons = screen.getAllByTitle('View Details');
    fireEvent.click(viewButtons[0]);

    const capitalCallsTab = screen.getByRole('tab', { name: /Capital Calls/i });
    fireEvent.click(capitalCallsTab);

    await waitFor(() => {
      expect(screen.getByText(/\$25,000/)).toBeInTheDocument();
      expect(screen.getByText(/pending/i)).toBeInTheDocument();
    });
  });

  it('displays tax information when available', async () => {
    (trpc.investorReporting.getStatementHistory.useQuery as any).mockReturnValue({
      data: mockStatements,
      isLoading: false,
      error: null,
    });

    render(<InvestorStatementPortal />);

    const viewButtons = screen.getAllByTitle('View Details');
    fireEvent.click(viewButtons[0]);

    await waitFor(() => {
      expect(screen.getByText(/Taxable Income/i)).toBeInTheDocument();
      expect(screen.getByText(/Capital Gains/i)).toBeInTheDocument();
      expect(screen.getByText(/Capital Losses/i)).toBeInTheDocument();
    });
  });

  it('shows correct statement count', async () => {
    (trpc.investorReporting.getStatementHistory.useQuery as any).mockReturnValue({
      data: mockStatements,
      isLoading: false,
      error: null,
    });

    render(<InvestorStatementPortal />);

    await waitFor(() => {
      expect(screen.getByText(/Statements \(2\)/)).toBeInTheDocument();
    });
  });

  it('displays status badges correctly', async () => {
    (trpc.investorReporting.getStatementHistory.useQuery as any).mockReturnValue({
      data: mockStatements,
      isLoading: false,
      error: null,
    });

    render(<InvestorStatementPortal />);

    await waitFor(() => {
      expect(screen.getByText('Viewed')).toBeInTheDocument();
      expect(screen.getByText('Sent')).toBeInTheDocument();
    });
  });

  it('handles empty statements list', async () => {
    (trpc.investorReporting.getStatementHistory.useQuery as any).mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    });

    render(<InvestorStatementPortal />);

    await waitFor(() => {
      expect(screen.getByText(/No statements found/i)).toBeInTheDocument();
    });
  });
});
