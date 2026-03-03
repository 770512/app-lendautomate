import React from 'react';
import { Badge } from '@/components/ui/badge';

type StatusType = 'draft' | 'sent' | 'viewed' | 'pending' | 'paid' | 'overdue' | 'cancelled';

interface StatusBadgeProps {
  status: StatusType;
  className?: string;
}

const statusConfig: Record<StatusType, { variant: any; label: string }> = {
  draft: { variant: 'outline', label: 'Draft' },
  sent: { variant: 'secondary', label: 'Sent' },
  viewed: { variant: 'default', label: 'Viewed' },
  pending: { variant: 'secondary', label: 'Pending' },
  paid: { variant: 'default', label: 'Paid' },
  overdue: { variant: 'destructive', label: 'Overdue' },
  cancelled: { variant: 'outline', label: 'Cancelled' },
};

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const config = statusConfig[status] || statusConfig.draft;

  return (
    <Badge variant={config.variant} className={className}>
      {config.label}
    </Badge>
  );
}
