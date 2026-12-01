import * as React from 'react';
import { cn } from '@/lib/utils';

type BadgeVariant = 'default' | 'free' | 'occupied' | 'transfer' | 'outline';

const badgeStyles: Record<BadgeVariant, string> = {
  default: 'bg-slate-900 text-white',
  free: 'bg-slate-100 text-slate-500',
  occupied: 'bg-blue-50 text-blue-700',
  transfer: 'bg-amber-50 text-amber-800',
  outline: 'text-slate-600',
};

export function Badge({
  className,
  variant = 'default',
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide',
        badgeStyles[variant],
        className
      )}
      {...props}
    />
  );
}
