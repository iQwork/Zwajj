import { NO_INCOME_LOCK_DAYS, NO_INCOME_LOCK_STORAGE_KEY } from '../../shared/constants.ts';

export function getNoIncomeLockUntil(): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(NO_INCOME_LOCK_STORAGE_KEY);
    if (!raw) return null;
    const until = Number(raw);
    if (!Number.isFinite(until) || until <= Date.now()) {
      window.localStorage.removeItem(NO_INCOME_LOCK_STORAGE_KEY);
      return null;
    }
    return until;
  } catch {
    return null;
  }
}

export function setNoIncomeLock(days: number = NO_INCOME_LOCK_DAYS): number {
  const until = Date.now() + days * 24 * 60 * 60 * 1000;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(NO_INCOME_LOCK_STORAGE_KEY, String(until));
    } catch {
      // ignore storage quota errors
    }
  }
  return until;
}

export function getRemainingNoIncomeLockDays(until?: number | null): number {
  const ts = until ?? getNoIncomeLockUntil();
  if (!ts) return 0;
  const diff = ts - Date.now();
  if (diff <= 0) return 0;
  return Math.max(1, Math.ceil(diff / (24 * 60 * 60 * 1000)));
}
