import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/**
 * shadcn/ui style button with the ReUI "luma/maia" feel: one primary action
 * per surface, soft radii, subtle inner highlight and a crisp press state.
 */
export const buttonVariants = cva(
  [
    'inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap',
    'rounded-xl border border-transparent text-[13.5px] font-medium leading-none tracking-[-0.005em]',
    'transition-[background-color,border-color,color,transform,opacity,box-shadow] duration-150',
    'active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50',
    '[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  ],
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground shadow-[inset_0_1px_0_oklch(1_0_0/0.25),0_12px_26px_-14px_var(--primary)] hover:bg-primary/90',
        secondary: 'border-border bg-secondary text-secondary-foreground hover:bg-accent',
        outline: 'border-input bg-transparent text-foreground hover:bg-foreground/[0.06]',
        ghost: 'text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground',
        destructive:
          'bg-destructive text-destructive-foreground shadow-[inset_0_1px_0_oklch(1_0_0/0.22),0_12px_26px_-16px_var(--destructive)] hover:bg-destructive/90',
        success: 'bg-success text-success-foreground hover:bg-success/90',
        link: 'h-auto rounded-none px-0 text-primary underline-offset-4 hover:underline',
      },
      size: {
        sm: 'h-8 rounded-lg px-3 text-xs',
        default: 'h-10 px-4',
        lg: 'h-11 px-5 text-sm',
        icon: 'size-9 rounded-xl',
        iconSm: 'size-8 rounded-lg',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export type ButtonProps = ComponentProps<'button'> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, type = 'button', ...props }: ButtonProps) {
  return (
    <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  );
}
