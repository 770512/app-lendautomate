import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AggregationAlertsDashboard } from './AggregationAlertsDashboard';
import { trpc } from '@/lib/trpc';

// Mock trpc
vi.mock('@/lib/trpc', () => ({
  trpc: {
    aggregationAlerts: {
      getActiveAlerts: {
        useQuery: vi.fn(),
      },
      getStatistics: {
        useQuery: vi.fn(),
      },
      resolveAlert: {
        useMutation: vi.fn(),
      },
    },
  },
}));

describe('AggregationAlertsDashboard', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
  });

  it('should render loading state initially', () => {
    vi.mocked(trpc.aggregationAlerts.getActiveAlerts.useQuery).mockReturnValue({
      data: undefined,
      isLoading: true,
    } as any);

    vi.mocked(trpc.aggregationAlerts.getStatistics.useQuery).mockReturnValue({
      data: undefined,
      isLoading: true,
    } as any);

    render(
      <QueryClientProvider client={queryClient}>
        <AggregationAlertsDashboard />
      </QueryClientProvider>,
    );

    expect(screen.getByText(/Loading aggregation alerts/i)).toBeInTheDocument();
  });

  it('should display alerts when data is loaded', async () => {
    const mockAlerts = [
      {
        id: 'alert-1',
        errorMessage: 'Connection timeout',
        userCount: 10,
        feedbackCount: 10,
        severity: 'high' as const,
        status: 'active' as const,
        createdAt: new Date().toISOString(),
      },
    ];

    const mockStats = {
      totalActiveAlerts: 1,
      criticalAlerts: 0,
      highAlerts: 1,
      mediumAlerts: 0,
      totalAffectedUsers: 10,
      topErrors: [
        {
          errorMessage: 'Connection timeout',
          userCount: 10,
          severity: 'high',
        },
      ],
    };

    vi.mocked(trpc.aggregationAlerts.getActiveAlerts.useQuery).mockReturnValue({
      data: { success: true, alerts: mockAlerts },
      isLoading: false,
    } as any);

    vi.mocked(trpc.aggregationAlerts.getStatistics.useQuery).mockReturnValue({
      data: { success: true, statistics: mockStats },
      isLoading: false,
    } as any);

    render(
      <QueryClientProvider client={queryClient}>
        <AggregationAlertsDashboard />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Connection timeout')).toBeInTheDocument();
      expect(screen.getByText('10')).toBeInTheDocument();
    });
  });

  it('should filter alerts by severity', async () => {
    const mockAlerts = [
      {
        id: 'alert-1',
        errorMessage: 'Critical error',
        userCount: 25,
        feedbackCount: 25,
        severity: 'critical' as const,
        status: 'active' as const,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'alert-2',
        errorMessage: 'High priority error',
        userCount: 15,
        feedbackCount: 15,
        severity: 'high' as const,
        status: 'active' as const,
        createdAt: new Date().toISOString(),
      },
    ];

    const mockStats = {
      totalActiveAlerts: 2,
      criticalAlerts: 1,
      highAlerts: 1,
      mediumAlerts: 0,
      totalAffectedUsers: 40,
      topErrors: [],
    };

    vi.mocked(trpc.aggregationAlerts.getActiveAlerts.useQuery).mockReturnValue({
      data: { success: true, alerts: mockAlerts },
      isLoading: false,
    } as any);

    vi.mocked(trpc.aggregationAlerts.getStatistics.useQuery).mockReturnValue({
      data: { success: true, statistics: mockStats },
      isLoading: false,
    } as any);

    render(
      <QueryClientProvider client={queryClient}>
        <AggregationAlertsDashboard />
      </QueryClientProvider>,
    );

    // Click on Critical filter
    const criticalButton = screen.getByRole('button', { name: /Critical \(1\)/i });
    fireEvent.click(criticalButton);

    await waitFor(() => {
      expect(screen.getByText('Critical error')).toBeInTheDocument();
      expect(screen.queryByText('High priority error')).not.toBeInTheDocument();
    });
  });

  it('should display statistics correctly', async () => {
    const mockStats = {
      totalActiveAlerts: 5,
      criticalAlerts: 2,
      highAlerts: 2,
      mediumAlerts: 1,
      totalAffectedUsers: 75,
      topErrors: [],
    };

    vi.mocked(trpc.aggregationAlerts.getActiveAlerts.useQuery).mockReturnValue({
      data: { success: true, alerts: [] },
      isLoading: false,
    } as any);

    vi.mocked(trpc.aggregationAlerts.getStatistics.useQuery).mockReturnValue({
      data: { success: true, statistics: mockStats },
      isLoading: false,
    } as any);

    render(
      <QueryClientProvider client={queryClient}>
        <AggregationAlertsDashboard />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('5')).toBeInTheDocument(); // Total Active Alerts
      expect(screen.getByText('2')).toBeInTheDocument(); // Critical
      expect(screen.getByText('75')).toBeInTheDocument(); // Total Affected Users
    });
  });

  it('should show empty state when no alerts', async () => {
    const mockStats = {
      totalActiveAlerts: 0,
      criticalAlerts: 0,
      highAlerts: 0,
      mediumAlerts: 0,
      totalAffectedUsers: 0,
      topErrors: [],
    };

    vi.mocked(trpc.aggregationAlerts.getActiveAlerts.useQuery).mockReturnValue({
      data: { success: true, alerts: [] },
      isLoading: false,
    } as any);

    vi.mocked(trpc.aggregationAlerts.getStatistics.useQuery).mockReturnValue({
      data: { success: true, statistics: mockStats },
      isLoading: false,
    } as any);

    render(
      <QueryClientProvider client={queryClient}>
        <AggregationAlertsDashboard />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(/No aggregation alerts at this time/i),
      ).toBeInTheDocument();
    });
  });
});
