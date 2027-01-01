import {
  CircleAlert,
  CircleCheck,
  Info,
  TriangleAlert,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { cn } from '@/lib/utils';

export type ToastTone = 'default' | 'success' | 'warning' | 'error';

export interface ToastOptions {
  title: string;
  description?: string;
  tone?: ToastTone;
  duration?: number;
}

interface ToastItem extends ToastOptions {
  id: number;
}

interface ToastContextValue {
  toast: (options: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TONE_STYLES: Record<ToastTone, string> = {
  default: 'text-primary-ink bg-primary/12 border-primary/20',
  success: 'text-success-ink bg-success/14 border-success/25',
  warning: 'text-warning-ink bg-warning/14 border-warning/25',
  error: 'text-destructive-ink bg-destructive/14 border-destructive/25',
};

function ToneIcon({ tone }: { tone: ToastTone }) {
  const className = 'size-4 flex-none';
  if (tone === 'success') return <CircleCheck className={className} aria-hidden />;
  if (tone === 'warning') return <TriangleAlert className={className} aria-hidden />;
  if (tone === 'error') return <CircleAlert className={className} aria-hidden />;
  return <Info className={className} aria-hidden />;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, number>());

  const dismiss = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const toast = useCallback(
    (options: ToastOptions) => {
      const id = nextId.current;
      nextId.current += 1;
      const tone = options.tone ?? 'default';
      const duration = options.duration ?? (tone === 'warning' || tone === 'error' ? 6500 : 4200);
      setItems((current) => [...current.slice(-3), { ...options, tone, id }]);
      const timer = window.setTimeout(() => dismiss(id), duration);
      timers.current.set(id, timer);
    },
    [dismiss],
  );

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-3 bottom-[calc(80px+env(safe-area-inset-bottom))] z-[95] flex flex-col items-stretch gap-2 sm:inset-x-auto sm:right-4 sm:w-[370px] lg:bottom-5 lg:right-5"
      >
        <AnimatePresence initial={false}>
          {items.map((item) => {
            const tone = item.tone ?? 'default';
            const hasDescription = Boolean(item.description);
            return (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: 14, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.97, transition: { duration: 0.15 } }}
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                className={cn(
                  'pop-surface pointer-events-auto flex gap-2.5 rounded-2xl border border-border bg-popover px-3.5 py-2.5 text-popover-foreground',
                  hasDescription ? 'items-start' : 'items-center',
                )}
                role="status"
              >
                <span
                  className={cn(
                    'grid size-7 flex-none place-items-center rounded-full border',
                    TONE_STYLES[tone],
                    hasDescription && 'mt-0.5',
                  )}
                >
                  <ToneIcon tone={tone} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold leading-[1.35] tracking-[-0.01em]">
                    {item.title}
                  </p>
                  {item.description && (
                    <p className="mt-0.5 text-xs leading-[1.45] text-muted-foreground">
                      {item.description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(item.id)}
                  aria-label="Dismiss notification"
                  className={cn(
                    'grid size-6 flex-none place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground',
                    hasDescription ? '-mr-1 -mt-0.5' : '-mr-0.5',
                  )}
                >
                  <X className="size-3.5" aria-hidden />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}
