import React from 'react';

interface AmountDisplayProps {
  amount: number;
  showSign?: boolean;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function AmountDisplay({
  amount,
  showSign = false,
  className = '',
  size = 'md',
}: AmountDisplayProps) {
  const isNegative = amount < 0;
  const displayAmount = Math.abs(amount);

  const sizeClasses = {
    sm: 'text-sm',
    md: 'text-base',
    lg: 'text-lg',
  };

  const colorClass = isNegative ? 'text-red-600' : 'text-green-600';

  const formatted = displayAmount.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });

  const sign = showSign ? (isNegative ? '-' : '+') : '';

  return (
    <span className={`${sizeClasses[size]} font-medium ${colorClass} ${className}`}>
      ${sign}{formatted}
    </span>
  );
}
