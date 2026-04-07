import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { NotificationCounter } from "./NotificationCounter";
import { trpc } from "@/lib/trpc";

// Mock trpc
vi.mock("@/lib/trpc", () => ({
  trpc: {
    alerts: {
      getUnresolvedAlerts: {
        useQuery: vi.fn(),
      },
      resolveAlert: {
        mutate: vi.fn(),
      },
    },
  },
}));

// Mock wouter
vi.mock("wouter", () => ({
  useLocation: () => ["/dashboard", vi.fn()],
}));

describe("NotificationCounter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders notification counter button", () => {
    vi.mocked(trpc.alerts.getUnresolvedAlerts.useQuery).mockReturnValue({
      data: { alerts: [], total: 0 },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
      status: "success",
    } as any);

    render(<NotificationCounter />);
    expect(screen.getByTitle("Notifications")).toBeInTheDocument();
  });

  it("displays correct unread count badge", () => {
    vi.mocked(trpc.alerts.getUnresolvedAlerts.useQuery).mockReturnValue({
      data: {
        alerts: [
          {
            id: "1",
            type: "error_rate",
            severity: "high",
            title: "High Error Rate",
            message: "Error rate exceeded 5%",
            resolved: false,
            timestamp: Date.now(),
          },
          {
            id: "2",
            type: "response_time",
            severity: "medium",
            title: "Slow Response",
            message: "Response time exceeded 2s",
            resolved: false,
            timestamp: Date.now(),
          },
        ],
        total: 2,
      },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
      status: "success",
    } as any);

    render(<NotificationCounter />);
    expect(screen.getByText("2")).toBeInTheDocument();
  });

  it("displays 99+ for counts over 99", () => {
    const alerts = Array.from({ length: 150 }, (_, i) => ({
      id: `${i}`,
      type: "error_rate",
      severity: "high" as const,
      title: `Alert ${i}`,
      message: `Message ${i}`,
      resolved: false,
      timestamp: Date.now(),
    }));

    vi.mocked(trpc.alerts.getUnresolvedAlerts.useQuery).mockReturnValue({
      data: { alerts: alerts.slice(0, 10), total: 150 },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
      status: "success",
    } as any);

    render(<NotificationCounter />);
    expect(screen.getByText("99+")).toBeInTheDocument();
  });

  it("shows no alerts message when empty", () => {
    vi.mocked(trpc.alerts.getUnresolvedAlerts.useQuery).mockReturnValue({
      data: { alerts: [], total: 0 },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
      status: "success",
    } as any);

    render(<NotificationCounter />);
    const button = screen.getByTitle("Notifications");
    fireEvent.click(button);

    expect(screen.getByText("No active alerts")).toBeInTheDocument();
  });

  it("displays alert details in dropdown", () => {
    vi.mocked(trpc.alerts.getUnresolvedAlerts.useQuery).mockReturnValue({
      data: {
        alerts: [
          {
            id: "1",
            type: "error_rate",
            severity: "high",
            title: "High Error Rate",
            message: "Error rate exceeded 5%",
            resolved: false,
            timestamp: Date.now() - 60000, // 1 minute ago
          },
        ],
        total: 1,
      },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
      status: "success",
    } as any);

    render(<NotificationCounter />);
    const button = screen.getByTitle("Notifications");
    fireEvent.click(button);

    expect(screen.getByText("High Error Rate")).toBeInTheDocument();
    expect(screen.getByText("Error rate exceeded 5%")).toBeInTheDocument();
    expect(screen.getByText(/1m ago/)).toBeInTheDocument();
  });

  it("handles alert resolution", async () => {
    const mockResolve = vi.fn().mockResolvedValue({ success: true });
    vi.mocked(trpc.alerts.resolveAlert.mutate).mockImplementation(mockResolve);

    vi.mocked(trpc.alerts.getUnresolvedAlerts.useQuery).mockReturnValue({
      data: {
        alerts: [
          {
            id: "1",
            type: "error_rate",
            severity: "high",
            title: "High Error Rate",
            message: "Error rate exceeded 5%",
            resolved: false,
            timestamp: Date.now(),
          },
        ],
        total: 1,
      },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
      status: "success",
    } as any);

    render(<NotificationCounter />);
    const button = screen.getByTitle("Notifications");
    fireEvent.click(button);

    const alertItem = screen.getByText("High Error Rate");
    fireEvent.click(alertItem);

    await waitFor(() => {
      expect(mockResolve).toHaveBeenCalledWith(
        expect.objectContaining({
          alertId: "1",
        })
      );
    });
  });

  it("formats time correctly", () => {
    const now = Date.now();
    const testCases = [
      { timestamp: now - 30000, expected: "just now" }, // 30 seconds ago
      { timestamp: now - 300000, expected: "5m ago" }, // 5 minutes ago
      { timestamp: now - 3600000, expected: "1h ago" }, // 1 hour ago
      { timestamp: now - 86400000, expected: "1d ago" }, // 1 day ago
    ];

    testCases.forEach(({ timestamp, expected }) => {
      vi.mocked(trpc.alerts.getUnresolvedAlerts.useQuery).mockReturnValue({
        data: {
          alerts: [
            {
              id: "1",
              type: "error_rate",
              severity: "high",
              title: "Alert",
              message: "Test",
              resolved: false,
              timestamp,
            },
          ],
          total: 1,
        },
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
        status: "success",
      } as any);

      const { unmount } = render(<NotificationCounter />);
      const button = screen.getByTitle("Notifications");
      fireEvent.click(button);

      expect(screen.getByText(new RegExp(expected))).toBeInTheDocument();
      unmount();
    });
  });

  it("displays severity colors correctly", () => {
    vi.mocked(trpc.alerts.getUnresolvedAlerts.useQuery).mockReturnValue({
      data: {
        alerts: [
          {
            id: "1",
            type: "error_rate",
            severity: "high",
            title: "High Severity",
            message: "Test",
            resolved: false,
            timestamp: Date.now(),
          },
          {
            id: "2",
            type: "response_time",
            severity: "medium",
            title: "Medium Severity",
            message: "Test",
            resolved: false,
            timestamp: Date.now(),
          },
          {
            id: "3",
            type: "sync_failed",
            severity: "low",
            title: "Low Severity",
            message: "Test",
            resolved: false,
            timestamp: Date.now(),
          },
        ],
        total: 3,
      },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
      status: "success",
    } as any);

    render(<NotificationCounter />);
    const button = screen.getByTitle("Notifications");
    fireEvent.click(button);

    // Verify all alerts are displayed
    expect(screen.getByText("High Severity")).toBeInTheDocument();
    expect(screen.getByText("Medium Severity")).toBeInTheDocument();
    expect(screen.getByText("Low Severity")).toBeInTheDocument();
  });

  it("handles WebSocket alert updates", () => {
    vi.mocked(trpc.alerts.getUnresolvedAlerts.useQuery).mockReturnValue({
      data: { alerts: [], total: 0 },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
      status: "success",
    } as any);

    render(<NotificationCounter />);

    // Simulate WebSocket alert update
    const event = new CustomEvent("alertUpdate", {
      detail: {
        id: "1",
        type: "error_rate",
        severity: "high",
        title: "New Alert",
        message: "Error rate exceeded",
        resolved: false,
        timestamp: Date.now(),
      },
    });

    window.dispatchEvent(event);

    // The component should update the unread count
    expect(screen.getByText("1")).toBeInTheDocument();
  });

  it("removes alerts when resolved via WebSocket", () => {
    vi.mocked(trpc.alerts.getUnresolvedAlerts.useQuery).mockReturnValue({
      data: {
        alerts: [
          {
            id: "1",
            type: "error_rate",
            severity: "high",
            title: "Alert",
            message: "Test",
            resolved: false,
            timestamp: Date.now(),
          },
        ],
        total: 1,
      },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
      status: "success",
    } as any);

    render(<NotificationCounter />);
    expect(screen.getByText("1")).toBeInTheDocument();

    // Simulate WebSocket alert resolution
    const event = new CustomEvent("alertUpdate", {
      detail: {
        id: "1",
        type: "error_rate",
        severity: "high",
        title: "Alert",
        message: "Test",
        resolved: true,
        timestamp: Date.now(),
        resolvedAt: Date.now(),
      },
    });

    window.dispatchEvent(event);

    // The badge should be removed
    expect(screen.queryByText("1")).not.toBeInTheDocument();
  });
});
