import { motion } from 'motion/react';
import { useId, useRef, type KeyboardEvent } from 'react';
import { iosSpring } from '@/lib/motion';
import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
}

interface SegmentedControlProps<T extends string> {
  value: T;
  options: ReadonlyArray<SegmentedOption<T>>;
  onChange: (value: T) => void;
  'aria-label': string;
  className?: string;
}

/**
 * Accessible single-choice segmented control (radio group pattern) styled like
 * shadcn Tabs: the selected pill slides with a spring and arrow keys move the
 * selection like a native radio group.
 */
export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  'aria-label': ariaLabel,
  className,
}: SegmentedControlProps<T>) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const pillId = useId();

  const focusOption = (requestedIndex: number) => {
    const index = (requestedIndex + options.length) % options.length;
    const option = options[index];
    if (!option) return;
    onChange(option.value);
    buttonRefs.current[index]?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        event.preventDefault();
        focusOption(index + 1);
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        event.preventDefault();
        focusOption(index - 1);
        break;
      case 'Home':
        event.preventDefault();
        focusOption(0);
        break;
      case 'End':
        event.preventDefault();
        focusOption(options.length - 1);
        break;
      default:
        break;
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        'grid auto-cols-fr grid-flow-col gap-1 rounded-xl border border-border bg-background/60 p-1 dark:bg-black/25',
        className,
      )}
    >
      {options.map((option, index) => {
        const checked = option.value === value;
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            ref={(element) => {
              buttonRefs.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              'relative inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-medium leading-none transition-colors duration-150',
              checked ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {checked && (
              <motion.span
                layoutId={`segmented-pill-${pillId}`}
                aria-hidden="true"
                className="absolute inset-0 rounded-lg bg-primary/16 shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--primary)_38%,transparent)]"
                transition={iosSpring}
              />
            )}
            <span className="relative inline-flex items-center gap-1.5">
              {Icon && <Icon className="size-3.5" aria-hidden="true" />}
              {option.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
