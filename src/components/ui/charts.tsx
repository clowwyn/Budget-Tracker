import { motion } from 'motion/react';
import { useId } from 'react';
import { cn } from '@/lib/utils';

interface SparklineProps {
  values: number[];
  className?: string;
  label?: string;
}

/** Compact area sparkline (SVG, no chart library) for trend cards. */
export function Sparkline({ values, className, label }: SparklineProps) {
  const gradientId = useId();
  const safe = values.length > 0 ? values : [0, 0];
  const width = 120;
  const height = 38;
  const padding = 3;
  const min = Math.min(...safe);
  const max = Math.max(...safe);
  const span = max - min || 1;
  const stepX = safe.length > 1 ? (width - padding * 2) / (safe.length - 1) : 0;
  const points = safe.map((value, index) => {
    const x = padding + index * stepX;
    const y = height - padding - ((value - min) / span) * (height - padding * 2);
    return [x, y] as const;
  });
  const line = points.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
  const area = `${line} L${points[points.length - 1]![0].toFixed(2)},${height} L${points[0]![0].toFixed(2)},${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn('h-9 w-full overflow-visible text-primary-ink', className)}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradientId})`} />
      <motion.path
        d={line}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.9, ease: [0.32, 0.72, 0, 1] }}
      />
    </svg>
  );
}

export interface CashflowBarDatum {
  label: string;
  income: number;
  expenses: number;
}

interface CashflowBarsProps {
  data: CashflowBarDatum[];
  className?: string;
}

/** Paired mini column chart: income (success) vs expenses (primary) per month. */
export function CashflowBars({ data, className }: CashflowBarsProps) {
  const max = Math.max(1, ...data.flatMap((point) => [point.income, point.expenses]));
  return (
    <div className={cn('flex h-28 items-end gap-2 sm:gap-3', className)} role="img" aria-label="Income and expenses over recent months">
      {data.map((point, index) => {
        const incomeHeight = Math.max(2, (point.income / max) * 100);
        const expenseHeight = Math.max(2, (point.expenses / max) * 100);
        return (
          <div key={`${point.label}-${index}`} className="flex h-full min-w-0 flex-1 flex-col items-center gap-1.5">
            <div className="flex h-full w-full items-end justify-center gap-[3px]">
              <motion.span
                className="w-[38%] max-w-[11px] rounded-t-[4px] bg-success/85"
                style={{ height: `${incomeHeight}%` }}
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ delay: index * 0.04, type: 'spring', stiffness: 260, damping: 26 }}
                title={`Income ${point.label}`}
              />
              <motion.span
                className="w-[38%] max-w-[11px] rounded-t-[4px] bg-primary/80"
                style={{ height: `${expenseHeight}%` }}
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ delay: index * 0.04 + 0.03, type: 'spring', stiffness: 260, damping: 26 }}
                title={`Expenses ${point.label}`}
              />
            </div>
            <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-muted-foreground">
              {point.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
