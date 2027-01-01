import { daysUntil, relativeDay, todayKey } from '@/lib/date';
import { formatMoney } from '@/lib/format';
import type { Reminder, Wallet } from '@/domain/types';
import { isSnoozed } from '@/domain/selectors';

export type NotificationPermissionState = 'unsupported' | 'default' | 'granted' | 'denied';

export function notificationPermission(): NotificationPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission as NotificationPermissionState;
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  try {
    const result = await Notification.requestPermission();
    return result as NotificationPermissionState;
  } catch {
    return 'denied';
  }
}

/**
 * Fire local browser notifications for bills that are due today or within the
 * next two days (and for overdue unpaid bills), at most once per reminder per
 * day. Everything runs while the tab is open — no push server involved.
 */
export function notifyDueReminders(
  reminders: Reminder[],
  wallets: Wallet[],
  options: { now?: Date; enabled: boolean },
): number {
  const now = options.now ?? new Date();
  if (!options.enabled || notificationPermission() !== 'granted') return 0;
  const today = todayKey(now);
  let sent = 0;
  for (const reminder of reminders) {
    if (reminder.isPaid || isSnoozed(reminder, now)) continue;
    const days = daysUntil(reminder.dueDate, now);
    if (days > 2) continue;
    const dedupeKey = `bloom-notified-${reminder.id}-${today}`;
    try {
      if (localStorage.getItem(dedupeKey)) continue;
    } catch {
      // ignore storage restrictions
    }
    const wallet = wallets.find((item) => item.id === reminder.accountId);
    const when =
      days < 0 ? `Overdue by ${Math.abs(days)} day${Math.abs(days) === 1 ? '' : 's'}` : relativeDay(reminder.dueDate, now);
    try {
      const body = `${reminder.name} · ${formatMoney(reminder.amount, wallet?.currency)} — ${when}`;
      const notification = new Notification('Bloom Budget · bill reminder', {
        body: days < 0 ? body : body.replace('Today', 'Due today'),
        tag: dedupeKey,
        icon: './icons/icon-192.png',
      });
      notification.onclick = () => {
        window.focus();
        notification.close();
      };
      localStorage.setItem(dedupeKey, '1');
      sent += 1;
    } catch {
      // Notification construction can throw in embedded webviews; ignore.
    }
  }
  return sent;
}
