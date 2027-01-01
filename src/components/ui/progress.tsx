import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface ProgressProps extends ComponentProps<'div'> {
  value: number;
  tone?: 'primary' | 'success' | 'violet' | 'warning';
  label?: string;
}

const TONE_CLASS = {
  primary: 'bg-primary',
  success: 'bg-success',
  violet: 'bg-violet',
  warning: 'bg-warning',
} as const;

export function Progress({ value, tone = 'primary', className, label, ...props }: ProgressProps) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      aria-label={label}
      className={cn('h-1.5 w-full overflow-hidden rounded-full bg-foreground/[0.08]', className)}
      {...props}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-500 ease-out', TONE_CLASS[tone])}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-dashed border-border px-6 py-10 text-center',
        className,
      )}
    >
      <span className="grid size-11 place-items-center rounded-2xl border border-border bg-secondary text-primary-ink [&_svg]:size-5">
        {icon}
      </span>
      <div className="space-y-1">
        <p className="text-sm font-semibold tracking-[-0.01em] text-foreground">{title}</p>
        {description && (
          <p className="mx-auto max-w-[320px] text-xs leading-[1.5] text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
