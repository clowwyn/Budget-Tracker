/**
 * Session unlock state + inactivity auto-lock.
 *
 * Unlocking with the PIN marks the current tab session as unlocked in
 * sessionStorage, so reloading/refreshing the page keeps you inside the app.
 * Closing the tab/window ends that session, and five minutes without any
 * pointer, key, wheel, touch or scroll activity locks it again.
 */
export const AUTO_LOCK_MS = 5 * 60 * 1000;

const UNLOCK_KEY = 'bloom-unlocked';
const LAST_ACTIVE_KEY = 'bloom-last-active';

export function isSessionFresh(
  unlocked: boolean,
  lastActive: number,
  now: number = Date.now(),
  timeout: number = AUTO_LOCK_MS,
): boolean {
  return unlocked && Number.isFinite(lastActive) && lastActive > 0 && now - lastActive < timeout;
}

export function readSessionUnlocked(): boolean {
  try {
    return window.sessionStorage.getItem(UNLOCK_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeSessionUnlocked(value: boolean): void {
  try {
    if (value) window.sessionStorage.setItem(UNLOCK_KEY, '1');
    else window.sessionStorage.removeItem(UNLOCK_KEY);
  } catch {
    // sessionStorage can be unavailable in private modes; the in-memory state still works.
  }
}

export function readLastActive(): number {
  try {
    const raw = window.localStorage.getItem(LAST_ACTIVE_KEY);
    const value = raw ? Number(raw) : 0;
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

export function writeLastActive(timestamp: number = Date.now()): void {
  try {
    window.localStorage.setItem(LAST_ACTIVE_KEY, String(timestamp));
  } catch {
    // ignore storage restrictions
  }
}

/** True when this tab can resume without asking for the PIN again. */
export function canResumeUnlocked(now: number = Date.now()): boolean {
  return isSessionFresh(readSessionUnlocked(), readLastActive(), now);
}
