import type { HTMLAttributes } from 'react';
import { cn } from '@/utils/cn';

type BadgeVariant = 'neutral' | 'petrol' | 'info' | 'warning' | 'pending';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-canvas-subtle text-ink-muted border-border',
  petrol: 'bg-petrol-50 text-petrol-900 border-petrol-200',
  info: 'bg-sky-50 text-sky-900 border-sky-200',
  warning: 'bg-amber-50 text-amber-900 border-amber-200',
  pending: 'bg-slate-100 text-slate-700 border-slate-300',
};

export function Badge({
  variant = 'neutral',
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        BADGE_CLASSES[variant],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
