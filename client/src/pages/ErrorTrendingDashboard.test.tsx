import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import ErrorTrendingDashboard from './ErrorTrendingDashboard';

// Mock useLocalAuth
vi.mock('@/contexts/AuthContext', () => ({
  useLocalAuth: () => ({
    user: {
      id: 1,
      name: 'Test User',
      email: 'test@example.com',
      role: 'super_admin',
    },
  }),
}));

describe('ErrorTrendingDashboard', () => {
  it('should render dashboard title and description', async () => {
    render(<ErrorTrendingDashboard />);

    expect(screen.getByText('Error Trending Dashboard')).toBeInTheDocument();
    expect(screen.getByText(/Analyze error patterns/)).toBeInTheDocument();
  });

  it('should display time range selector buttons', () => {
    render(<ErrorTrendingDashboard />);

    expect(screen.getByText('Last 24 Hours')).toBeInTheDocument();
    expect(screen.getByText('Last 7 Days')).toBeInTheDocument();
    expect(screen.getByText('Last 30 Days')).toBeInTheDocument();
  });

  it('should display summary statistics', async () => {
    render(<ErrorTrendingDashboard />);

    // Wait for data to load
    await new Promise((resolve) => setTimeout(resolve, 600));

    expect(screen.getByText('Total Errors')).toBeInTheDocument();
    expect(screen.getByText('Avg Errors/Hour')).toBeInTheDocument();
    expect(screen.getByText('Critical Errors')).toBeInTheDocument();
    expect(screen.getByText('Trend')).toBeInTheDocument();
  });

  it('should display chart sections', async () => {
    render(<ErrorTrendingDashboard />);

    await new Promise((resolve) => setTimeout(resolve, 600));

    expect(screen.getByText('Error Frequency Trend')).toBeInTheDocument();
    expect(screen.getByText('Error Type Distribution')).toBeInTheDocument();
    expect(screen.getByText('Peak Error Times')).toBeInTheDocument();
  });

  it('should show error type details table', async () => {
    render(<ErrorTrendingDashboard />);

    await new Promise((resolve) => setTimeout(resolve, 600));

    expect(screen.getByText('Error Type Details')).toBeInTheDocument();
  });

  it('should display key insights section', async () => {
    render(<ErrorTrendingDashboard />);

    await new Promise((resolve) => setTimeout(resolve, 600));

    expect(screen.getByText('Key Insights')).toBeInTheDocument();
  });

  it('should require authentication', () => {
    // Mock useLocalAuth to return no user
    vi.mock('@/contexts/AuthContext', () => ({
      useLocalAuth: () => ({
        user: null,
      }),
    }));

    render(<ErrorTrendingDashboard />);

    expect(screen.getByText(/must be authenticated/)).toBeInTheDocument();
  });
});
