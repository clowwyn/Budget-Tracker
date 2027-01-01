import {
  Bell,
  CalendarDays,
  Check,
  Clock,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState, Progress } from '@/components/ui/progress';
import { useToast } from '@/components/ui/toast';
import { REMINDER_CATEGORIES, reminderCategoryMeta } from '@/data/categories';
import { reminderIcon } from '@/data/wallets';
import {
  filterReminders,
  remindersForMonth,
  remindersSummary,
  sortedReminders,
  type ReminderFilter,
} from '@/domain/selectors';
import type { Reminder, Wallet } from '@/domain/types';
import { MonthNav, PageHeader } from '@/features/shared/parts';
import { ReminderDialog } from '@/features/reminders/ReminderDialog';
import {
  dueStatus,
  formatDateShort,
  formatMonthYear,
  getMonthMatrix,
  todayKey,
  WEEKDAY_SHORT,
} from '@/lib/date';
import { formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useBudget } from '@/store/BudgetProvider';

interface RemindersPageProps {
  autoOpenAdd?: boolean;
  onAutoOpenHandled?: () => void;
}

const FILTERS: Array<{ value: ReminderFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'upcoming', label: 'Upcoming' },
  ...REMINDER_CATEGORIES.map((category) => ({
    value: category.value as ReminderFilter,
    label: category.value === 'subscription' ? 'Subscriptions' : `${category.label}s`,
  })),
];

const pad2 = (value: number) => String(value).padStart(2, '0');

export function RemindersPage({ autoOpenAdd = false, onAutoOpenHandled }: RemindersPageProps) {
  const {
    data,
    markReminderPaid,
    snoozeReminder,
    wakeReminder,
    deleteReminder,
  } = useBudget();
  const { toast } = useToast();
  const { wallets, reminders, settings } = data;
  const now = new Date();
  const currency = settings.primaryCurrency;

  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [filter, setFilter] = useState<ReminderFilter>('all');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [initialDate, setInitialDate] = useState<string | null>(null);
  const [payTarget, setPayTarget] = useState<Reminder | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Reminder | null>(null);

  useEffect(() => {
    if (!autoOpenAdd) return;
    setInitialDate(null);
    setDialogOpen(true);
    onAutoOpenHandled?.();
  }, [autoOpenAdd, onAutoOpenHandled]);

  useEffect(() => {
    setSelectedDate(null);
  }, [year, month]);

  const summary = useMemo(
    () => remindersSummary(reminders, year, month),
    [reminders, year, month],
  );
  const monthReminders = useMemo(
    () => remindersForMonth(reminders, year, month),
    [reminders, year, month],
  );
  const filtered = useMemo(() => {
    const base = filterReminders(monthReminders, filter, now);
    const byDate = selectedDate ? base.filter((reminder) => reminder.dueDate === selectedDate) : base;
    return sortedReminders(byDate, now);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthReminders, filter, selectedDate, now.getTime()]);

  const filterCount = (value: ReminderFilter) =>
    filterReminders(monthReminders, value, now).length;
  const hasFilters = filter !== 'all' || selectedDate !== null;

  const openAdd = () => {
    setInitialDate(selectedDate);
    setDialogOpen(true);
  };

  const handlePay = () => {
    if (!payTarget) return;
    const result = markReminderPaid(payTarget.id);
    if (result.error) {
      toast({ title: 'Could not mark as paid', description: result.error, tone: 'error' });
    } else if (result.warning) {
      toast({
        title: 'Marked as paid',
        description: result.warning,
        tone: 'warning',
        duration: 7500,
      });
    } else {
      toast({
        title: 'Marked as paid',
        description: result.message,
        tone: 'success',
      });
    }
    setPayTarget(null);
  };

  const handleSnooze = (reminder: Reminder) => {
    const result = snoozeReminder(reminder.id, 3);
    if (result.error) {
      toast({ title: 'Could not snooze', description: result.error, tone: 'error' });
    } else {
      toast({ title: 'Snoozed for 3 days', description: result.message, tone: 'default' });
    }
  };

  const handleWake = (reminder: Reminder) => {
    const result = wakeReminder(reminder.id);
    if (result.error) {
      toast({ title: 'Could not wake reminder', description: result.error, tone: 'error' });
    } else {
      toast({ title: 'Reminder active again', description: result.message, tone: 'default' });
    }
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    const result = deleteReminder(deleteTarget.id);
    if (result.error) {
      toast({ title: 'Could not delete', description: result.error, tone: 'error' });
    } else {
      toast({ title: 'Reminder removed', description: result.message, tone: 'default' });
    }
    setDeleteTarget(null);
  };

  const payWallet = payTarget ? wallets.find((wallet) => wallet.id === payTarget.accountId) : undefined;
  const paidPct = summary.total > 0 ? (summary.paid / summary.total) * 100 : 0;

  return (
    <motion.div
      key="reminders"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 34 }}
      className="flex flex-col gap-5 lg:gap-6"
    >
      <PageHeader
        eyebrow="Bills"
        title="Reminders"
        description="Recurring bills in one calm calendar. Mark one paid and it lands in your ledger."
        actions={
          <>
            <MonthNav year={year} month={month} onChange={(y, m) => { setYear(y); setMonth(m); }} />
            <Button
              className="h-9 px-3 text-xs sm:h-10 sm:px-4 sm:text-[13.5px]"
              onClick={openAdd}
            >
              <Plus aria-hidden />
              Add reminder
            </Button>
          </>
        }
      />

      <Card className="p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
              Commitments · {formatMonthYear(year, month)}
            </p>
            <p className="mt-2 font-mono text-[28px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-foreground sm:text-[32px]">
              {formatMoney(summary.total, currency)}
            </p>
            <p className="mt-2 text-[11.5px] text-muted-foreground">
              {summary.count} bill{summary.count === 1 ? '' : 's'} due this month ·{' '}
              {summary.paidCount} paid
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:min-w-[320px]">
            <div className="rounded-2xl border border-border bg-background/45 p-3.5 dark:bg-black/15">
              <p className="text-[11px] text-muted-foreground">Paid</p>
              <p className="mt-1 font-mono text-[17px] font-semibold tabular-nums text-success-ink">
                {formatMoney(summary.paid, currency)}
              </p>
              <p className="mt-1 text-[10.5px] text-muted-foreground">
                {summary.paidCount} of {summary.count}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-background/45 p-3.5 dark:bg-black/15">
              <p className="text-[11px] text-muted-foreground">Upcoming</p>
              <p className="mt-1 font-mono text-[17px] font-semibold tabular-nums text-foreground">
                {formatMoney(summary.upcoming, currency)}
              </p>
              <p className="mt-1 text-[10.5px] text-muted-foreground">
                {summary.upcomingCount} still to pay
              </p>
            </div>
          </div>
        </div>
        <Progress
          className="mt-4"
          value={paidPct}
          tone="success"
          label="Share of this month's bills paid"
        />
      </Card>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {FILTERS.map((option) => {
              const active = filter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(option.value)}
                  className={cn(
                    'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors',
                    active
                      ? 'border-primary/45 bg-primary/14 text-primary-ink'
                      : 'border-border bg-card/70 text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground',
                  )}
                >
                  {option.label}
                  <span className="font-mono text-[10px] tabular-nums opacity-70">
                    {filterCount(option.value)}
                  </span>
                </button>
              );
            })}
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate(null)}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-violet/40 bg-violet/12 px-3 text-xs font-medium text-violet"
              >
                {formatDateShort(selectedDate)}
                <X className="size-3.5" aria-hidden />
              </button>
            )}
          </div>

          <Card className="overflow-hidden">
            {reminders.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={<Bell aria-hidden />}
                  title="No bills tracked yet"
                  description="Add recurring bills like rent, internet or streaming so they never surprise you."
                  action={
                    <Button size="sm" onClick={openAdd}>
                      <Plus aria-hidden />
                      Add your first reminder
                    </Button>
                  }
                />
              </div>
            ) : monthReminders.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={<CalendarDays aria-hidden />}
                  title={`No bills due in ${formatMonthYear(year, month)}`}
                  description="Switch to another month, or add a reminder for something coming up."
                  action={
                    <Button size="sm" onClick={openAdd}>
                      <Plus aria-hidden />
                      Add reminder
                    </Button>
                  }
                />
              </div>
            ) : filtered.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={<CalendarDays aria-hidden />}
                  title="No matching bills"
                  description="Nothing in this month matches the selected filter."
                  action={
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setFilter('all');
                        setSelectedDate(null);
                      }}
                    >
                      Clear filters
                    </Button>
                  }
                />
              </div>
            ) : (
              <div className="divide-y divide-border/70">
                {filtered.map((reminder) => (
                  <ReminderRow
                    key={reminder.id}
                    reminder={reminder}
                    wallets={wallets}
                    fallbackCurrency={currency}
                    now={now}
                    onPay={() => setPayTarget(reminder)}
                    onSnooze={() => handleSnooze(reminder)}
                    onWake={() => handleWake(reminder)}
                    onDelete={() => setDeleteTarget(reminder)}
                  />
                ))}
              </div>
            )}
          </Card>
          {hasFilters && filtered.length > 0 && (
            <p className="text-[11px] text-muted-foreground">
              Showing {filtered.length} of {monthReminders.length} bills in{' '}
              {formatMonthYear(year, month)}.
            </p>
          )}
        </div>

        <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-20">
          <ReminderCalendar
            year={year}
            month={month}
            reminders={monthReminders}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
          />
          <Card className="p-4">
            <div className="flex items-start gap-2.5">
              <span className="grid size-8 flex-none place-items-center rounded-xl border border-border bg-secondary text-primary-ink">
                <CalendarDays className="size-4" aria-hidden />
              </span>
              <div>
                <p className="text-xs font-medium text-foreground">How reminders work</p>
                <p className="mt-1 text-[11.5px] leading-[1.55] text-muted-foreground">
                  Marking a bill paid deducts it from its wallet and logs a Bills expense. Turn on
                  browser notifications in Settings to get a nudge when a bill is due within two
                  days.
                </p>
              </div>
            </div>
          </Card>
        </aside>
      </div>

      <ReminderDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        initialDate={initialDate}
      />

      <ConfirmDialog
        open={payTarget !== null}
        onClose={() => setPayTarget(null)}
        onConfirm={handlePay}
        tone="default"
        title={payTarget ? `Mark ${payTarget.name} as paid?` : 'Mark as paid?'}
        description={
          payTarget ? (
            <>
              <span className="font-medium text-foreground">
                {formatMoney(payTarget.amount, payWallet?.currency)}
              </span>{' '}
              will be taken from{' '}
              <span className="font-medium text-foreground">
                {payWallet?.name ?? 'the linked wallet'}
              </span>{' '}
              and logged as a Bills expense.
              {payTarget.autoRenew
                ? ' Auto-renew is on, so the next month will be scheduled automatically.'
                : ''}
            </>
          ) : undefined
        }
        confirmLabel="Mark as paid"
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={deleteTarget ? `Delete ${deleteTarget.name}?` : 'Delete reminder?'}
        description="This removes the reminder from your calendar. Past transactions stay untouched."
        confirmLabel="Delete reminder"
      />
    </motion.div>
  );
}

function ReminderRow({
  reminder,
  wallets,
  fallbackCurrency,
  now,
  onPay,
  onSnooze,
  onWake,
  onDelete,
}: {
  reminder: Reminder;
  wallets: Wallet[];
  fallbackCurrency: string;
  now: Date;
  onPay: () => void;
  onSnooze: () => void;
  onWake: () => void;
  onDelete: () => void;
}) {
  const wallet = wallets.find((item) => item.id === reminder.accountId);
  const currency = wallet?.currency ?? fallbackCurrency;
  const Icon = reminderIcon(reminder.icon);
  const category = reminderCategoryMeta(reminder.category);
  const status = dueStatus(reminder.dueDate, {
    isPaid: reminder.isPaid,
    snoozedUntil: reminder.snoozedUntil,
    now,
  });
  const snoozed = status.tone === 'snoozed';
  const badgeVariant: BadgeProps['variant'] =
    status.tone === 'paid'
      ? 'success'
      : status.tone === 'overdue'
        ? 'destructive'
        : status.tone === 'today' || status.tone === 'soon'
          ? 'warning'
          : status.tone === 'snoozed'
            ? 'violet'
            : 'default';

  return (
    <div className={cn('flex flex-col gap-3 p-4', reminder.isPaid && 'opacity-75')}>
      <div className="flex items-start gap-3">
        <span
          className="grid size-11 flex-none place-items-center rounded-2xl border border-black/[0.04] dark:border-white/[0.06]"
          style={{
            backgroundColor: `color-mix(in oklab, ${category.color} 16%, transparent)`,
            color: category.color,
          }}
        >
          <Icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-[13.5px] font-medium leading-snug text-foreground">
              {reminder.name}
            </p>
            <span
              className="inline-flex h-5 items-center rounded-md border px-1.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.06em]"
              style={{
                color: category.color,
                borderColor: `color-mix(in oklab, ${category.color} 30%, transparent)`,
                backgroundColor: `color-mix(in oklab, ${category.color} 12%, transparent)`,
              }}
            >
              {category.label}
            </span>
            {reminder.autoRenew && !reminder.isPaid && (
              <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                <RefreshCw className="size-3" aria-hidden />
                Auto-renew
              </span>
            )}
          </div>
          <p className="mt-1 text-[11.5px] leading-snug text-muted-foreground">
            {formatDateShort(reminder.dueDate)} · {wallet?.name ?? 'Deleted wallet'}
            {reminder.isPaid && reminder.paidDate
              ? ` · Paid ${formatDateShort(reminder.paidDate)}`
              : snoozed && reminder.snoozedUntil
                ? ` · Snoozed to ${formatDateShort(reminder.snoozedUntil)}`
                : ''}
          </p>
        </div>
        <div className="flex flex-none flex-col items-end gap-1.5">
          <p className="font-mono text-[14px] font-semibold tabular-nums leading-none text-foreground">
            {formatMoney(reminder.amount, currency)}
          </p>
          <Badge variant={badgeVariant}>{status.label}</Badge>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 sm:pl-14">
        {!reminder.isPaid && (
          <Button size="sm" variant="secondary" onClick={onPay}>
            <Check aria-hidden />
            Mark paid
          </Button>
        )}
        {!reminder.isPaid && !snoozed && (
          <Button size="sm" variant="ghost" onClick={onSnooze} title="Hide this bill for 3 days">
            <Clock aria-hidden />
            Snooze 3d
          </Button>
        )}
        {!reminder.isPaid && snoozed && (
          <Button size="sm" variant="ghost" onClick={onWake}>
            <Bell aria-hidden />
            Wake now
          </Button>
        )}
        <Button
          size="iconSm"
          variant="ghost"
          onClick={onDelete}
          aria-label={`Delete ${reminder.name}`}
          title="Delete reminder"
          className="ml-auto text-muted-foreground hover:bg-destructive/10 hover:text-destructive-ink sm:ml-0"
        >
          <Trash2 aria-hidden />
        </Button>
      </div>
    </div>
  );
}

function ReminderCalendar({
  year,
  month,
  reminders,
  selectedDate,
  onSelectDate,
}: {
  year: number;
  month: number;
  reminders: Reminder[];
  selectedDate: string | null;
  onSelectDate: (date: string | null) => void;
}) {
  const weeks = getMonthMatrix(year, month);
  const today = todayKey();
  const prefix = `${year}-${pad2(month + 1)}`;

  const marks = new Map<number, { unpaid: number; overdue: number; total: number }>();
  for (const reminder of reminders) {
    if (!reminder.dueDate.startsWith(prefix)) continue;
    const day = Number(reminder.dueDate.slice(8, 10));
    const entry = marks.get(day) ?? { unpaid: 0, overdue: 0, total: 0 };
    entry.total += 1;
    if (!reminder.isPaid) {
      entry.unpaid += 1;
      if (reminder.dueDate < today) entry.overdue += 1;
    }
    marks.set(day, entry);
  }

  return (
    <Card className="p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-[13px] font-semibold tracking-[-0.015em] text-foreground">
          {formatMonthYear(year, month)}
        </p>
        <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted-foreground">
          {reminders.length} bill{reminders.length === 1 ? '' : 's'}
        </span>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center font-mono text-[9px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
        {WEEKDAY_SHORT.map((day) => (
          <span key={day} className="py-1">
            {day.slice(0, 1)}
          </span>
        ))}
      </div>
      <div className="mt-1 flex flex-col gap-1">
        {weeks.map((week, weekIndex) => (
          <div key={weekIndex} className="grid grid-cols-7 gap-1">
            {week.map((day, dayIndex) => {
              if (day === null) return <span key={`empty-${dayIndex}`} className="h-10" />;
              const dateKey = `${prefix}-${pad2(day)}`;
              const info = marks.get(day);
              const isSelected = selectedDate === dateKey;
              const isToday = dateKey === today;
              return (
                <button
                  key={dateKey}
                  type="button"
                  disabled={!info}
                  onClick={() => onSelectDate(isSelected ? null : dateKey)}
                  aria-label={`${formatDateShort(dateKey)}${info ? `, ${info.total} bill${info.total === 1 ? '' : 's'}` : ''}`}
                  aria-pressed={isSelected}
                  className={cn(
                    'relative flex h-10 items-center justify-center rounded-xl text-xs font-medium tabular-nums transition-colors',
                    isSelected
                      ? 'bg-primary text-primary-foreground shadow-[0_6px_14px_-8px_rgb(0_0_0/0.5)]'
                      : isToday
                        ? 'bg-primary/10 text-primary-ink ring-1 ring-inset ring-primary/50'
                        : info
                          ? 'text-foreground hover:bg-foreground/[0.06]'
                          : 'cursor-default text-muted-foreground/55',
                  )}
                >
                  {day}
                  {info && (
                    <span className="absolute bottom-[5px] flex items-center gap-0.5" aria-hidden>
                      {info.overdue > 0 ? (
                        <span
                          className={cn(
                            'size-1.5 rounded-full',
                            isSelected ? 'bg-white' : 'bg-destructive',
                          )}
                        />
                      ) : info.unpaid > 0 ? (
                        <span
                          className={cn(
                            'size-1.5 rounded-full',
                            isSelected ? 'bg-white' : 'bg-primary',
                          )}
                        />
                      ) : (
                        <span
                          className={cn(
                            'size-1.5 rounded-full',
                            isSelected ? 'bg-white/60' : 'bg-foreground/25',
                          )}
                        />
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/70 pt-3 text-[10px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-primary" aria-hidden />
          Unpaid
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-destructive" aria-hidden />
          Overdue
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-foreground/25" aria-hidden />
          Paid
        </span>
        <span className="ml-auto">Tap a marked day to filter</span>
      </div>
    </Card>
  );
}
