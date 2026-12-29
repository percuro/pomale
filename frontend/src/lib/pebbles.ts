import { addDays } from './dates';
import type { Day, DayState, HistoryDay, HistoryWeek } from './types';
import { undecided } from './limits';
import { dayShare } from './week-figures';

/**
 * A day as a pebble. The shape says what the colour says, so nothing hangs on the colour alone:
 * done     a whole stone with a check
 * extra    the same with a plus: done on a day that was not planned
 * part     a ring, filled from below
 * open     a ring; for a limit: it was passed
 * ahead    a flat stone: the day is still to come, or a limit holds so far
 * paused   a dash
 * rest     a dot: nothing was planned
 */
export type PebbleKind = 'done' | 'extra' | 'part' | 'open' | 'ahead' | 'paused' | 'rest';

export interface Pebble {
  kind: PebbleKind;
  /** How full it is, 0 to 1 */
  share: number;
}

const KIND: Record<DayState, PebbleKind> = {
  done: 'done',
  extra_done: 'extra',
  partial: 'part',
  open: 'open',
  future: 'ahead',
  paused: 'paused',
  not_planned: 'rest',
};

/** What was begun must be seen, and what is not finished must not look it */
const begun = (share: number) => Math.max(0.15, Math.min(0.88, share));
const whole = (kind: PebbleKind) => kind === 'done' || kind === 'extra';

export function dayPebble(day: Pick<Day, 'state' | 'value'> & Partial<Pick<Day, 'planned' | 'paused'>>, target: number | null, isUndecided = false): Pebble {
  if (isUndecided) return { kind: 'ahead', share: 0 };
  // A day to come on which nothing is planned is no stone that waits
  const kind = day.state === 'future' && day.planned === false ? (day.paused ? 'paused' : 'rest') : KIND[day.state];
  return { kind, share: whole(kind) ? 1 : kind === 'part' ? begun(dayShare(day, target) ?? 0) : 0 };
}

/**
 * One day over all habits: as full as what was due on it is done. What was done on top fills nothing,
 * nor does a limit before its day is over.
 */
export function dayTogether(all: Day[], today: string): Pebble {
  if (all.some((day) => day.state === 'future')) return { kind: 'ahead', share: 0 };
  const days = all.filter((day) => !(day.at_most && day.date === today));
  const shares = days.filter((day) => day.state !== 'extra_done').flatMap((day) => dayShare(day, day.target) ?? []);
  if (shares.length === 0) return days.some((day) => day.state === 'extra_done') ? { kind: 'extra', share: 1 } : { kind: 'rest', share: 0 };
  const share = shares.reduce((sum, part) => sum + part, 0) / shares.length;
  if (share === 0) return { kind: 'open', share };
  return shares.every((part) => part === 1) ? { kind: 'done', share: 1 } : { kind: 'part', share: begun(share) };
}

/** The share of a week, or null when nothing was due in it. */
export function weekShare(week: HistoryWeek): number | null {
  return week.due > 0 ? Math.min(1, week.done / week.due) : null;
}

/** The days of whole weeks, one after the other from a Monday on. `limitOn`: today, for a habit with a limit. */
export function fieldOf(dates: string[], days: HistoryDay[], target: number | null, limitOn?: string): Pebble[] {
  const byDate = new Map(days.map((day) => [day.date, day]));
  return dates.map((date) => {
    const day = byDate.get(date);
    return day ? dayPebble(day, target, undecided({ ...day, at_most: date === limitOn }, date)) : { kind: 'rest', share: 0 };
  });
}

/** The lower part of a circle, filled up to `share` of its height, as an SVG path. */
export function filled(cx: number, cy: number, r: number, share: number): string {
  const y = cy + r - 2 * r * share;
  const half = Math.sqrt(Math.max(0, r * r - (y - cy) ** 2));
  const at = (value: number) => Number(value.toFixed(2));
  return `M${at(cx - half)} ${at(y)}A${r} ${r} 0 ${share > 0.5 ? 1 : 0} 0 ${at(cx + half)} ${at(y)}Z`;
}

/** Where along the weeks a month begins; the first one is left out when the next follows close behind. */
export function monthMarks(from: string, weeks: number): { week: number; date: string }[] {
  const marks: { week: number; date: string }[] = [];
  for (let week = 0; week < weeks; week++) {
    const sunday = addDays(from, week * 7 + 6);
    if (week === 0 || Number(sunday.slice(8)) <= 7) marks.push({ week, date: sunday });
  }
  return marks.length > 1 && marks[1].week < 3 ? marks.slice(1) : marks;
}
