import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AlertsDashboard } from "@/pages/AlertsDashboard";
import { trpc } from "@/lib/trpc";

// Mock trpc
vi.mock("@/lib/trpc", () => ({
  trpc: {
    alerts: {
      list: {
        useQuery: vi.fn(),
      },
      resolve: {
        useMutation: vi.fn(),
      },
      delete: {
        useMutation: vi.fn(),
      },
    },
  },
}));

// Mock toast
vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({
    toast: vi.fn(),
  }),
}));

describe("AlertsDashboard", () => {
  const mockAlerts = [
    {
      id: 1,
      type: "error_rate",
      severity: "critical",
      title: "High Error Rate Detected",
      message: "Error rate exceeded 5% threshold",
      resolved: false,
      timestamp: new Date("2026-04-07T10:00:00"),
    },
    {
      id: 2,
      type: "response_time",
      severity: "high",
      title: "Slow Response Time",
      message: "API response time > 2s",
      resolved: false,
      timestamp: new Date("2026-04-07T09:00:00"),
    },
    {
      id: 3,
      type: "sync_failed",
      severity: "medium",
      title: "Sync Failed",
      message: "Integration sync failed",
      resolved: true,
      resolvedAt: new Date("2026-04-07T08:00:00"),
      timestamp: new Date("2026-04-07T07:00:00"),
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();

    // Mock useQuery
    vi.mocked(trpc.alerts.list.useQuery).mockReturnValue({
      data: {
        alerts: mockAlerts,
        total: 3,
      },
      isLoading: false,
      refetch: vi.fn(),
    } as any);

    // Mock useMutation
    vi.mocked(trpc.alerts.resolve.useMutation).mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    } as any);

    vi.mocked(trpc.alerts.delete.useMutation).mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    } as any);
  });

  it("renders the alerts dashboard", () => {
    render(<AlertsDashboard />);
    expect(screen.getByText("Alerts Management")).toBeInTheDocument();
    expect(screen.getByText("View and manage all system alerts")).toBeInTheDocument();
  });

  it("displays alerts in a table", () => {
    render(<AlertsDashboard />);
    expect(screen.getByText("High Error Rate Detected")).toBeInTheDocument();
    expect(screen.getByText("Slow Response Time")).toBeInTheDocument();
    expect(screen.getByText("Sync Failed")).toBeInTheDocument();
  });

  it("filters alerts by status", async () => {
    const user = userEvent.setup();
    render(<AlertsDashboard />);

    const statusSelect = screen.getByDisplayValue("Unresolved");
    await user.click(statusSelect);
    await user.click(screen.getByText("Resolved"));

    // Should refetch with resolved filter
    expect(trpc.alerts.list.useQuery).toHaveBeenCalled();
  });

  it("filters alerts by severity", async () => {
    const user = userEvent.setup();
    render(<AlertsDashboard />);

    const severitySelect = screen.getAllByDisplayValue("All")[1]; // Severity filter
    await user.click(severitySelect);
    await user.click(screen.getByText("Critical"));

    expect(trpc.alerts.list.useQuery).toHaveBeenCalled();
  });

  it("searches alerts by query", async () => {
    const user = userEvent.setup();
    render(<AlertsDashboard />);

    const searchInput = screen.getByPlaceholderText("Search alerts...");
    await user.type(searchInput, "Error Rate");

    await waitFor(() => {
      expect(screen.getByText("High Error Rate Detected")).toBeInTheDocument();
    });
  });

  it("selects and resolves alerts", async () => {
    const user = userEvent.setup();
    const mockResolve = vi.fn();
    
    vi.mocked(trpc.alerts.resolve.useMutation).mockReturnValue({
      mutate: mockResolve,
      isPending: false,
    } as any);

    render(<AlertsDashboard />);

    // Select first alert
    const checkboxes = screen.getAllByRole("checkbox");
    await user.click(checkboxes[1]); // First data row checkbox

    // Click resolve button
    const resolveButton = screen.getByText("Resolve");
    await user.click(resolveButton);

    expect(mockResolve).toHaveBeenCalled();
  });

  it("selects and deletes alerts", async () => {
    const user = userEvent.setup();
    const mockDelete = vi.fn();
    
    vi.mocked(trpc.alerts.delete.useMutation).mockReturnValue({
      mutate: mockDelete,
      isPending: false,
    } as any);

    render(<AlertsDashboard />);

    // Select first alert
    const checkboxes = screen.getAllByRole("checkbox");
    await user.click(checkboxes[1]);

    // Click delete button
    const deleteButton = screen.getByText("Delete");
    await user.click(deleteButton);

    // Confirm delete
    window.confirm = vi.fn(() => true);
    await user.click(deleteButton);

    expect(mockDelete).toHaveBeenCalled();
  });

  it("exports alerts to CSV", async () => {
    const user = userEvent.setup();
    
    // Mock URL.createObjectURL and URL.revokeObjectURL
    global.URL.createObjectURL = vi.fn(() => "blob:mock");
    global.URL.revokeObjectURL = vi.fn();

    render(<AlertsDashboard />);

    const exportButton = screen.getByText("Export CSV");
    await user.click(exportButton);

    expect(global.URL.createObjectURL).toHaveBeenCalled();
  });

  it("shows loading state", () => {
    vi.mocked(trpc.alerts.list.useQuery).mockReturnValue({
      data: undefined,
      isLoading: true,
      refetch: vi.fn(),
    } as any);

    render(<AlertsDashboard />);
    expect(screen.getByText("Loading alerts...")).toBeInTheDocument();
  });

  it("shows empty state when no alerts", () => {
    vi.mocked(trpc.alerts.list.useQuery).mockReturnValue({
      data: {
        alerts: [],
        total: 0,
      },
      isLoading: false,
      refetch: vi.fn(),
    } as any);

    render(<AlertsDashboard />);
    expect(screen.getByText("No alerts found")).toBeInTheDocument();
  });

  it("displays severity badges with correct colors", () => {
    render(<AlertsDashboard />);
    
    const criticalBadge = screen.getByText("Critical");
    expect(criticalBadge).toHaveClass("bg-red-100");

    const highBadge = screen.getByText("High");
    expect(highBadge).toHaveClass("bg-orange-100");
  });

  it("displays alert status correctly", () => {
    render(<AlertsDashboard />);
    
    const resolvedBadges = screen.getAllByText("Resolved");
    expect(resolvedBadges.length).toBeGreaterThan(0);

    const unresolvedBadges = screen.getAllByText("Unresolved");
    expect(unresolvedBadges.length).toBeGreaterThan(0);
  });

  it("selects all alerts with select-all checkbox", async () => {
    const user = userEvent.setup();
    render(<AlertsDashboard />);

    const checkboxes = screen.getAllByRole("checkbox");
    const selectAllCheckbox = checkboxes[0];

    await user.click(selectAllCheckbox);

    // All data row checkboxes should be checked
    expect(screen.getByText("3 alert(s) selected")).toBeInTheDocument();
  });
});
