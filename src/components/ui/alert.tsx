import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

type AlertTone = 'error' | 'warning' | 'info' | 'success';

const TONE_CLASS: Record<AlertTone, string> = {
  error: 'border-destructive/35 bg-destructive/10 text-destructive-ink',
  warning: 'border-warning/35 bg-warning/10 text-warning-ink',
  info: 'border-border bg-secondary/60 text-secondary-foreground',
  success: 'border-success/30 bg-success/10 text-success-ink',
};

const TONE_ICON = {
  error: CircleAlert,
  warning: TriangleAlert,
  info: Info,
  success: CircleCheck,
} as const;

interface AlertProps extends Omit<ComponentProps<'div'>, 'children'> {
  tone?: AlertTone;
  children: ReactNode;
}

/** Inline status message (form validation, notes, warnings). */
export function Alert({ tone = 'info', className, children, ...props }: AlertProps) {
  const Icon = TONE_ICON[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live="polite"
      className={cn(
        'flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs leading-[1.5]',
        TONE_CLASS[tone],
        className,
      )}
      {...props}
    >
      <Icon className="mt-0.5 size-[15px] flex-none" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
