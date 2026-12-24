import type { DropHistoryItem, TodayProgress } from '@trivioq/shared-types';

// Same rules as apps/web/src/lib/format.ts and lib/queries.ts.

type T = (key: string, options?: any) => string;

const DAY = 86_400_000;

/** "05:09" style countdown. */
export function formatCountdown(seconds: number) {
  const m = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

/** "in 2 h 15 min" / "in 5 min" for an upcoming time. */
export function formatUntil(iso: string | number, t: T) {
  const mins = Math.max(1, Math.round((new Date(iso).getTime() - Date.now()) / 60_000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? t('home.inHoursMinutes', { h, m }) : t('home.inMinutes', { m });
}

/** Clock time in the phone's 12 or 24 hour style. */
export const formatClock = (date: string | number) => new Date(date).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

/** Start of the current UTC day, which is how the API counts "today". */
export function utcDayStart(now = new Date()) {
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
}

/** Days until the weekly board resets (Monday 00:00 UTC). */
export function daysLeftInWeek(now = new Date()) {
  const day = now.getUTCDay();
  const reset = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + (day === 0 ? 1 : 8 - day));
  return Math.ceil((reset - now.getTime()) / DAY);
}

/** The active window as timestamps. The API projects both ends onto today, so an overnight window needs unrolling. */
export function windowBounds(today: TodayProgress, now: number): [number, number] {
  const start = new Date(today.windowStart).getTime();
  const end = new Date(today.windowEnd).getTime();
  if (end > start) return [start, end];
  return now < end ? [start - DAY, end] : [start, end + DAY];
}

export type DropStatus = 'correct' | 'incorrect' | 'revealed' | 'unanswered';

export function dropStatus(drop: DropHistoryItem): DropStatus {
  if (drop.revealedAnswer) return 'revealed';
  if (drop.wasCorrect === null) return 'unanswered';
  return drop.wasCorrect ? 'correct' : 'incorrect';
}
