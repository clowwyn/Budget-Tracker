import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { categoryMeta } from '@/data/categories';
import { walletTypeIcon } from '@/data/wallets';
import { formatMonthYear } from '@/lib/date';
import { cn } from '@/lib/utils';
import { currentMonth, shiftMonth } from '@/domain/selectors';
import type { Wallet } from '@/domain/types';

interface MonthNavProps {
  year: number;
  month: number;
  onChange: (year: number, month: number) => void;
  className?: string;
}

/** Previous / next month stepper; the label jumps back to the current month. */
export function MonthNav({ year, month, onChange, className }: MonthNavProps) {
  const now = currentMonth();
  const isCurrent = year === now.year && month === now.month;
  const step = (delta: number) => {
    const next = shiftMonth(year, month, delta);
    onChange(next.year, next.month);
  };
  return (
    <div
      className={cn(
        'inline-flex h-9 items-center gap-0.5 rounded-xl border border-border bg-card/80 p-1 sm:h-10',
        className,
      )}
    >
      <button
        type="button"
        aria-label="Previous month"
        onClick={() => step(-1)}
        className="grid size-7 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground sm:size-8"
      >
        <ChevronLeft className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        title={isCurrent ? undefined : 'Jump to this month'}
        onClick={() => onChange(now.year, now.month)}
        className={cn(
          'min-w-[90px] rounded-lg px-1.5 py-1 text-center text-[11.5px] font-medium tabular-nums text-foreground transition-colors sm:min-w-[118px] sm:px-2 sm:py-1.5 sm:text-xs',
          !isCurrent && 'hover:bg-foreground/[0.06]',
        )}
      >
        {formatMonthYear(year, month)}
      </button>
      <button
        type="button"
        aria-label="Next month"
        onClick={() => step(1)}
        className="grid size-7 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground sm:size-8"
      >
        <ChevronRight className="size-4" aria-hidden />
      </button>
    </div>
  );
}

interface CategoryTileProps {
  category: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const TILE_SIZE = {
  sm: 'size-8 rounded-lg [&_svg]:size-4',
  md: 'size-10 rounded-xl [&_svg]:size-[18px]',
  lg: 'size-11 rounded-2xl [&_svg]:size-5',
} as const;

/** Rounded icon tile tinted with the category colour. */
export function CategoryTile({ category, size = 'md', className }: CategoryTileProps) {
  const meta = categoryMeta(category);
  const Icon = meta.icon;
  return (
    <span
      aria-hidden="true"
      className={cn('grid flex-none place-items-center border border-black/[0.04] dark:border-white/[0.06]', TILE_SIZE[size], className)}
      style={{
        backgroundColor: `color-mix(in oklab, ${meta.color} 16%, transparent)`,
        color: meta.color,
      }}
    >
      <Icon />
    </span>
  );
}

interface WalletTileProps {
  wallet: Wallet;
  size?: 'sm' | 'md';
  className?: string;
}

/** Small coloured tile with the wallet type icon. */
export function WalletTile({ wallet, size = 'md', className }: WalletTileProps) {
  const Icon = walletTypeIcon(wallet.type);
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid flex-none place-items-center rounded-xl text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25)]',
        size === 'sm' ? 'size-7 rounded-lg [&_svg]:size-3.5' : 'size-10 [&_svg]:size-[18px]',
        className,
      )}
      style={{ backgroundImage: `linear-gradient(135deg, ${(wallet.gradient ?? [wallet.color, wallet.color]).join(', ')})` }}
    >
      <Icon />
    </span>
  );
}

interface SectionHeadingProps {
  title: ReactNode;
  description?: ReactNode;
  count?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function SectionHeading({ title, description, count, action, className }: SectionHeadingProps) {
  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-3', className)}>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h2 className="text-[16px] font-semibold leading-tight tracking-[-0.02em] text-foreground">
            {title}
          </h2>
          {count !== undefined && (
            <span className="rounded-full border border-border bg-secondary px-2 py-0.5 font-mono text-[10px] font-medium leading-none text-muted-foreground">
              {count}
            </span>
          )}
        </div>
        {description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}

/** Page title block used at the top of every screen. */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn('flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between', className)}>
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-primary-ink">
            {eyebrow}
          </p>
        )}
        <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.035em] text-foreground sm:text-[28px]">
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 max-w-[560px] text-[13px] leading-snug text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
