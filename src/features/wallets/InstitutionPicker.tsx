import { Check, Landmark, MoreHorizontal, Search, Smartphone, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import {
  INSTITUTION_PARENTS,
  INSTITUTION_SECTIONS,
  institutionChoice,
  institutionParentOf,
  searchInstitutions,
  type InstitutionParent,
} from '@/data/wallets';
import { cn } from '@/lib/utils';

interface InstitutionPickerProps {
  value: string;
  onChange: (name: string) => void;
}

const PARENT_ICON: Record<InstitutionParent, typeof Smartphone> = {
  ewallet: Smartphone,
  bank: Landmark,
  other: MoreHorizontal,
};

function monogram(name: string): string {
  return name.trim().charAt(0).toUpperCase() || '?';
}

/** Pick dark ink for light brand swatches (Maya mint, GoTyme cyan, etc.). */
function swatchInk(hex: string): string {
  const value = hex.replace('#', '');
  if (value.length < 6) return '#ffffff';
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 135 ? '#111216' : '#ffffff';
}

/**
 * Two-level institution picker: E-Wallets / Banks (plus Other for legacy
 * entries), grouped lists with search across every group, and a brand-colour
 * monogram per option so long lists stay easy to scan on a phone.
 */
export function InstitutionPicker({ value, onChange }: InstitutionPickerProps) {
  const [query, setQuery] = useState('');
  const [parent, setParent] = useState<InstitutionParent>(() => institutionParentOf(value));
  const selectedRef = useRef<HTMLButtonElement>(null);

  /* Follow the saved value when editing or switching wallets. */
  useEffect(() => {
    setParent(institutionParentOf(value));
    setQuery('');
  }, [value]);

  const trimmed = query.trim();
  const searching = trimmed.length > 0;

  const visibleSections = useMemo(() => {
    if (!searching) {
      return INSTITUTION_SECTIONS.filter((section) => section.parent === parent);
    }
    const matches = new Set(searchInstitutions(trimmed).map((item) => item.name));
    return INSTITUTION_SECTIONS.map((section) => ({
      ...section,
      items: section.items.filter((item) => matches.has(item.name)),
    })).filter((section) => section.items.length > 0);
  }, [parent, searching, trimmed]);

  const selected = institutionChoice(value);

  const choose = (name: string) => {
    if (name === value) {
      setQuery('');
      setParent(institutionParentOf(name));
      return;
    }
    onChange(name);
  };

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
          Institution
        </p>
        <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border bg-background/40 px-2 py-0.5 text-[11px] font-medium text-foreground">
          <span
            className="size-2 flex-none rounded-full"
            style={{ backgroundColor: selected?.color ?? '#9CA3AF' }}
            aria-hidden="true"
          />
          <span className="truncate">{value || 'Not set'}</span>
        </span>
      </div>

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          id="institution-search"
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search banks and e-wallets"
          aria-label="Search institutions"
          autoComplete="off"
          className="h-9 rounded-xl pl-9 pr-9 text-[13px]"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear institution search"
            onClick={() => setQuery('')}
            className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      <div
        className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-background/40 p-1 dark:bg-black/15"
        role="group"
        aria-label="Institution group"
      >
        {INSTITUTION_PARENTS.map((meta) => {
          const Icon = PARENT_ICON[meta.id];
          const active = !searching && parent === meta.id;
          return (
            <button
              key={meta.id}
              type="button"
              aria-pressed={active}
              title={meta.description}
              onClick={() => {
                setParent(meta.id);
                setQuery('');
              }}
              className={cn(
                'inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-medium transition-colors',
                active
                  ? 'bg-primary/12 text-foreground ring-1 ring-inset ring-primary/25'
                  : 'text-muted-foreground hover:bg-foreground/[0.045] hover:text-foreground',
              )}
            >
              <Icon
                className={cn('size-3.5 flex-none', active ? 'text-primary-ink' : 'text-muted-foreground')}
                aria-hidden="true"
              />
              {meta.label}
            </button>
          );
        })}
      </div>

      <div className="-mr-1 max-h-[258px] overflow-y-auto overscroll-contain pr-1">
        {visibleSections.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border bg-background/25 px-4 py-7 text-center">
            <Search className="size-4 text-muted-foreground" aria-hidden="true" />
            <p className="text-[12.5px] text-muted-foreground">
              No banks or e-wallets match{' '}
              <span className="font-medium text-foreground">"{trimmed}"</span>.
            </p>
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-xs font-medium text-primary-ink underline-offset-4 hover:underline"
            >
              Clear search
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {visibleSections.map((section) => (
              <div key={`${section.parent}-${section.label}`} className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2 px-0.5">
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-muted-foreground/85">
                    {section.label}
                  </p>
                  {section.hint && (
                    <span className="rounded-full bg-primary/12 px-1.5 py-0.5 text-[9.5px] font-medium leading-none text-primary-ink">
                      {section.hint}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {section.items.map((option) => {
                    const active = value.toLowerCase() === option.name.toLowerCase();
                    const title = option.note ? `${option.name} (${option.note})` : option.name;
                    return (
                      <button
                        key={option.name}
                        ref={active ? selectedRef : undefined}
                        type="button"
                        aria-pressed={active}
                        title={title}
                        onClick={() => choose(option.name)}
                        className={cn(
                          'flex h-10 min-w-0 items-center gap-2 rounded-xl border px-2 text-left text-[12px] font-medium transition-colors',
                          active
                            ? 'border-primary/50 bg-primary/10 text-foreground ring-1 ring-inset ring-primary/20'
                            : 'border-border bg-background/40 text-secondary-foreground hover:border-input hover:bg-foreground/[0.045] hover:text-foreground',
                        )}
                      >
                        <span
                          className="grid size-5 flex-none place-items-center rounded-full text-[9px] font-semibold leading-none ring-1 ring-inset ring-white/20"
                          style={{ backgroundColor: option.color, color: swatchInk(option.color) }}
                          aria-hidden="true"
                        >
                          {monogram(option.name)}
                        </span>
                        <span className="min-w-0 flex-1 truncate">{option.name}</span>
                        {active && (
                          <Check
                            className="size-3.5 flex-none text-primary-ink"
                            strokeWidth={2.8}
                            aria-hidden="true"
                          />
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

      {searching && (
        <p className="px-0.5 text-[10.5px] text-muted-foreground">
          Searching every group. Pick a tab above to browse instead.
        </p>
      )}
    </div>
  );
}
