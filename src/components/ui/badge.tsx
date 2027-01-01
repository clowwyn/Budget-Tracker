import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  [
    'inline-flex h-[22px] items-center gap-1 whitespace-nowrap rounded-full border px-2',
    'font-mono text-[10px] font-medium uppercase leading-none tracking-[0.06em] tabular-nums',
  ],
  {
    variants: {
      variant: {
        default: 'border-border bg-secondary text-muted-foreground',
        primary: 'border-primary/20 bg-primary/12 text-primary-ink',
        success: 'border-success/25 bg-success/12 text-success-ink',
        warning: 'border-warning/30 bg-warning/14 text-warning-ink',
        destructive: 'border-destructive/25 bg-destructive/12 text-destructive-ink',
        violet: 'border-violet/25 bg-violet/12 text-violet',
        outline: 'border-border bg-transparent text-muted-foreground',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

export type BadgeProps = ComponentProps<'span'> & VariantProps<typeof badgeVariants>;

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
