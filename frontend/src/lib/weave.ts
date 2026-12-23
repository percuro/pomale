import { addDays } from './dates';
import type { DayState, GoalType, HistoryDay, HistoryWeek } from './types';
import { dayShare } from './week-figures';

/**
 * What lies under a day before anything is woven in:
 * warp    threads that wait: the day was or is due
 * faint   threads that may wait: a day ahead, or any day of a weekly goal
 * none    bare cloth beam: nothing was planned
 * paused  a single thread, tied off
 */
export type Ground = 'warp' | 'faint' | 'none' | 'paused';

/** One day or one week of a habit as cloth: how much of it is woven, and what shows where it is not. */
export interface Patch {
  /** 0 to 1 */
  share: number;
  ground: Ground;
}

export const PATTERNS = ['plain', 'twill', 'dots', 'stripes', 'herringbone'] as const;
export type Pattern = (typeof PATTERNS)[number];

/** A habit keeps its weave for good: it hangs on its id, not on its place in a list. */
export const patternOf = (habitId: number): Pattern => PATTERNS[habitId % PATTERNS.length];

/** What was begun must be seen, however little it is */
const LEAST = 0.15;
const seen = (share: number) => (share > 0 ? Math.max(LEAST, Math.min(1, share)) : 0);

const GROUND: Record<DayState, Ground> = {
  open: 'warp',
  partial: 'warp',
  done: 'warp',
  extra_done: 'none',
  future: 'faint',
  paused: 'paused',
  not_planned: 'none',
};

export function dayPatch(day: { state: DayState; value: number | null }, goal: GoalType, target: number | null): Patch {
  const weekly = goal === 'weekly_count' && day.state === 'not_planned';
  return { share: seen(dayShare(day, target) ?? 0), ground: weekly ? 'faint' : GROUND[day.state] };
}

export function weekPatch(week: HistoryWeek): Patch {
  return week.due > 0 ? { share: seen(week.done / week.due), ground: 'warp' } : { share: 0, ground: 'none' };
}

/**
 * The days of whole weeks, `dates` from Monday to Sunday and so on, in rows:
 * a row per weekday (lying, a week is a column) or a row per week (upright).
 */
export function yearPatches(dates: string[], days: HistoryDay[], goal: GoalType, target: number | null, upright: boolean): Patch[][] {
  const byDate = new Map(days.map((day) => [day.date, day]));
  const patches = dates.map((date): Patch => {
    const day = byDate.get(date);
    return day ? dayPatch(day, goal, target) : { share: 0, ground: 'none' };
  });
  const weeks = Array.from({ length: Math.ceil(patches.length / 7) }, (_, week) => patches.slice(week * 7, week * 7 + 7));
  return upright ? weeks : Array.from({ length: 7 }, (_, weekday) => weeks.map((week) => week[weekday]));
}

/** Neighbours on the same ground are one stretch of threads. */
export function stretches(row: Patch[]): { ground: Ground; from: number; to: number }[] {
  const result: { ground: Ground; from: number; to: number }[] = [];
  row.forEach((patch, index) => {
    const last = result[result.length - 1];
    if (last && last.ground === patch.ground) last.to = index + 1;
    else result.push({ ground: patch.ground, from: index, to: index + 1 });
  });
  return result;
}

/** The patches that have grown since: `row-column` of each, to be woven in before the eyes. */
export function grown(before: Patch[][], after: Patch[][]): string[] {
  return after.flatMap((row, r) => row.flatMap((patch, c) => (before[r]?.[c] && patch.share > before[r][c].share ? [`${r}-${c}`] : [])));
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
