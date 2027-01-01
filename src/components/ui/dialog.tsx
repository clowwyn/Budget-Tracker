import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { iosSheetSpring } from '@/lib/motion';
import { cn } from '@/lib/utils';

type DialogSize = 'sm' | 'md' | 'lg' | 'xl';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: DialogSize;
  className?: string;
  bodyClassName?: string;
}

const SIZE_CLASS: Record<DialogSize, string> = {
  sm: 'sm:max-w-[400px]',
  md: 'sm:max-w-[500px]',
  lg: 'sm:max-w-[640px]',
  xl: 'sm:max-w-[780px]',
};

/**
 * Responsive dialog: a bottom sheet on phones and a centred dialog on larger
 * screens. Accessible (role="dialog", labelled title, Escape to close, focus
 * restore) with a blurred backdrop.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  icon,
  children,
  footer,
  size = 'md',
  className,
  bodyClassName,
}: DialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  // Keep the latest onClose without re-running the open/close effect: parents
  // usually pass an inline callback, and re-running on every keystroke would
  // steal focus from the field being typed in.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusTimer = window.setTimeout(() => {
      // Only move focus into the dialog if nothing inside it is already focused
      // (for example an input the user clicked or an auto-focused field).
      const active = document.activeElement;
      if (dialogRef.current && active && dialogRef.current.contains(active)) return;
      closeRef.current?.focus({ preventScroll: true });
    }, 60);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus && document.contains(previousFocus)) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [open]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-5">
          <motion.button
            type="button"
            aria-label="Close dialog"
            tabIndex={-1}
            onClick={onClose}
            className="dialog-backdrop absolute inset-0 cursor-default"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          />
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={description ? descriptionId : undefined}
            className={cn(
              'pop-surface relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden border border-border bg-card text-card-foreground',
              'rounded-t-[28px] sm:max-h-[min(88dvh,880px)] sm:rounded-[26px]',
              SIZE_CLASS[size],
              className,
            )}
            style={{ paddingBottom: 'var(--safe-bottom)' }}
            initial={{ opacity: 0, y: 34, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 22, scale: 0.985, transition: { duration: 0.16 } }}
            transition={iosSheetSpring}
          >
            <span
              aria-hidden="true"
              className="mx-auto mt-2.5 h-1 w-9 flex-none rounded-full bg-foreground/15 sm:hidden"
            />
            <div className="flex items-start gap-3 px-5 pb-4 pt-4 sm:px-6 sm:pt-5">
              {icon && (
                <span className="mt-0.5 grid size-9 flex-none place-items-center rounded-xl border border-border bg-secondary text-primary-ink">
                  {icon}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <h2
                  id={titleId}
                  className="text-[17px] font-semibold leading-tight tracking-[-0.02em] text-foreground"
                >
                  {title}
                </h2>
                {description && (
                  <p
                    id={descriptionId}
                    className="mt-1 text-xs leading-[1.5] text-muted-foreground"
                  >
                    {description}
                  </p>
                )}
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="-mr-1.5 -mt-1 grid size-8 flex-none place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <div
              className={cn(
                'min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 sm:px-6',
                bodyClassName,
              )}
            >
              {children}
            </div>
            {footer && (
              <div className="flex flex-col-reverse gap-2 border-t border-border/70 bg-background/45 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
