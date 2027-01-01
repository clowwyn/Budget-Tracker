import { motion } from 'motion/react';
import { iosSpring } from '@/lib/motion';
import { cn } from '@/lib/utils';

interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  'aria-label'?: string;
  className?: string;
}

/** Accessible toggle switch (role="switch") with a spring-driven knob. */
export function Switch({
  checked,
  onCheckedChange,
  disabled = false,
  id,
  'aria-label': ariaLabel,
  className,
}: SwitchProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 flex-none items-center rounded-full border p-[3px] transition-colors duration-200',
        'disabled:cursor-not-allowed disabled:opacity-50',
        checked
          ? 'justify-end border-primary/45 bg-primary'
          : 'justify-start border-border bg-foreground/12 dark:bg-white/12',
        className,
      )}
    >
      <motion.span
        layout
        aria-hidden="true"
        className="block size-[18px] rounded-full bg-white shadow-[0_1px_3px_rgb(0_0_0/0.35)]"
        transition={iosSpring}
      />
    </button>
  );
}
