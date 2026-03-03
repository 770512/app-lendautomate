import React from 'react';
import { format, parseISO } from 'date-fns';

interface DateRangeDisplayProps {
  startDate: string | Date;
  endDate: string | Date;
  format?: 'short' | 'long' | 'full';
  className?: string;
}

export function DateRangeDisplay({
  startDate,
  endDate,
  format: formatType = 'short',
  className = '',
}: DateRangeDisplayProps) {
  const start = typeof startDate === 'string' ? parseISO(startDate) : startDate;
  const end = typeof endDate === 'string' ? parseISO(endDate) : endDate;

  const formatMap = {
    short: 'MMM dd',
    long: 'MMMM dd, yyyy',
    full: 'EEEE, MMMM dd, yyyy',
  };

  const dateFormat = formatMap[formatType];

  return (
    <span className={className}>
      {format(start, dateFormat)} - {format(end, dateFormat)}
    </span>
  );
}
