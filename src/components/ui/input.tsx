import { ChevronDown } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export const inputClass = [
  'h-10 w-full min-w-0 rounded-xl border border-input bg-background/60 px-3 text-sm text-foreground',
  'shadow-[inset_0_1px_0_oklch(1_0_0/0.03)] outline-none transition-[border-color,box-shadow] duration-150',
  'placeholder:text-muted-foreground/60',
  'focus-visible:border-primary/70 focus-visible:ring-[3px] focus-visible:ring-ring',
  'disabled:cursor-not-allowed disabled:opacity-60',
  'dark:bg-white/[0.035]',
].join(' ');

export function Input({ className, type = 'text', ...props }: ComponentProps<'input'>) {
  return <input type={type} className={cn(inputClass, className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea className={cn(inputClass, 'h-auto min-h-[76px] resize-none py-2.5', className)} {...props} />
  );
}

interface FieldProps {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  htmlFor?: string;
  className?: string;
  children: ReactNode;
}

/** Label + control + optional hint/error, used by every form in the app. */
export function Field({ label, hint, error, htmlFor, className, children }: FieldProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label
          htmlFor={htmlFor}
          className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground"
        >
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-[11.5px] leading-snug text-destructive-ink">{error}</p>
      ) : hint ? (
        <p className="text-[11.5px] leading-snug text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

interface SelectProps extends ComponentProps<'select'> {
  wrapperClassName?: string;
}

/** Native select styled to match the inputs, with a chevron indicator. */
export function Select({ className, wrapperClassName, children, ...props }: SelectProps) {
  return (
    <span className={cn('relative block w-full', wrapperClassName)}>
      <select
        className={cn(inputClass, 'cursor-pointer appearance-none pr-8', className)}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
      />
    </span>
  );
}

interface SearchInputProps extends Omit<ComponentProps<'input'>, 'type'> {
  icon?: ReactNode;
}

export function SearchInput({ className, icon, ...props }: SearchInputProps) {
  return (
    <span className={cn('relative block', className)}>
      {icon && (
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
          {icon}
        </span>
      )}
      <input type="search" className={cn(inputClass, icon ? 'pl-9' : '', 'pr-3')} {...props} />
    </span>
  );
}
