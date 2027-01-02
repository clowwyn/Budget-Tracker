import { Check, ChevronDown, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { SearchInput } from '@/components/ui/input';
import {
  CURRENCY_META,
  CURRENCY_REGION_LABELS,
  CURRENCY_REGIONS,
  searchCurrencies,
  type CurrencyCode,
  type CurrencyMeta,
} from '@/lib/currency';
import { cn } from '@/lib/utils';

interface CurrencyPickerProps {
  value: CurrencyCode;
  onChange: (value: CurrencyCode) => void;
  ariaLabel?: string;
  className?: string;
  buttonClassName?: string;
  disabled?: boolean;
}

/** Searchable currency picker with region grouping. */
export function CurrencyPicker({
  value,
  onChange,
  ariaLabel = 'Currency',
  className,
  buttonClassName,
  disabled,
}: CurrencyPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const current = CURRENCY_META[value] ?? CURRENCY_META.PHP;

  const results = useMemo(() => searchCurrencies(query), [query]);
  const groups = useMemo(
    () =>
      CURRENCY_REGIONS.map((region) => ({
        region,
        items: results.filter((item) => item.region === region),
      })).filter((group) => group.items.length > 0),
    [results],
  );

  const choose = (currency: CurrencyMeta) => {
    onChange(currency.code as CurrencyCode);
    setOpen(false);
    setQuery('');
  };

  return (
    <>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        disabled={disabled}
        onClick={() => {
          setQuery('');
          setOpen(true);
        }}
        className={cn(
          'flex h-10 w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-input bg-background/60 px-3 text-left text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 hover:border-primary/40 focus-visible:border-primary/70 focus-visible:ring-[3px] focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white/[0.035]',
          buttonClassName,
          className,
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="w-10 flex-none font-mono text-[13px] font-semibold text-foreground">
            {current.code}
          </span>
          <span className="truncate text-[12.5px] text-secondary-foreground">
            {current.name}
          </span>
        </span>
        <ChevronDown className="size-4 flex-none text-muted-foreground" aria-hidden />
      </button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Choose currency"
        description="Search popular currencies."
        size="md"
      >
        <div className="flex flex-col gap-4">
          <SearchInput
            icon={<Search className="size-4" aria-hidden />}
            placeholder="Search code or name…"
            aria-label="Search currencies"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            autoFocus
          />

          {groups.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No currency matches “{query.trim()}”.
            </p>
          ) : (
            <div className="flex flex-col gap-4 pb-1">
              {groups.map((group) => (
                <div key={group.region}>
                  <p className="mb-1.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                    {CURRENCY_REGION_LABELS[group.region]}
                  </p>
                  <div className="overflow-hidden rounded-2xl border border-border/80 bg-background/35">
                    {group.items.map((currency, index) => {
                      const active = currency.code === value;
                      return (
                        <button
                          key={currency.code}
                          type="button"
                          onClick={() => choose(currency)}
                          aria-pressed={active}
                          className={cn(
                            'flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-foreground/[0.04]',
                            index > 0 && 'border-t border-border/60',
                            active && 'bg-primary/10',
                          )}
                        >
                          <span className="w-11 flex-none font-mono text-[12.5px] font-semibold text-foreground">
                            {currency.code}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-[13px] text-secondary-foreground">
                            {currency.name}
                          </span>
                          <span className="flex-none font-mono text-[12px] text-muted-foreground">
                            {currency.symbol.trim()}
                          </span>
                          {active && (
                            <Check className="size-4 flex-none text-primary-ink" aria-hidden />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Dialog>
    </>
  );
}
