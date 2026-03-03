import { trpc } from '@/lib/trpc';

export interface BadgeCounts {
  pendingDeployments: number;
  pendingAlerts: number;
  activeDeployments: number;
}

/**
 * Hook to fetch live badge counts for sidebar menu items
 * Displays pending deployment count on Rule Management link
 * Displays pending alerts count on Alert Settings link
 */
export function useSidebarBadgeCounts() {
  // Fetch pending deployments count
  const { data: deployments, isLoading: deploymentsLoading } = trpc.ruleDeploymentScheduler.getAllDeployments.useQuery(
    { status: 'pending' },
    { refetchInterval: 30000 } // Refetch every 30 seconds
  );

  // Fetch pending alerts count
  const { data: alertStats, isLoading: alertsLoading } = trpc.system.getAlertThresholds.useQuery(
    undefined,
    { refetchInterval: 30000 } // Refetch every 30 seconds
  );

  // Fetch active deployments
  const { data: activeDeployments, isLoading: activeLoading } = trpc.ruleDeploymentScheduler.getAllDeployments.useQuery(
    { status: 'active' },
    { refetchInterval: 30000 }
  );

  const pendingDeployments = deployments?.length || 0;
  const activeDeploymentsCount = activeDeployments?.length || 0;

  // Calculate pending alerts based on current thresholds
  // In a real scenario, this would come from backend
  const pendingAlerts = 0; // Placeholder - would be calculated from actual metrics

  return {
    pendingDeployments,
    pendingAlerts,
    activeDeployments: activeDeploymentsCount,
    isLoading: deploymentsLoading || alertsLoading || activeLoading,
  };
}
