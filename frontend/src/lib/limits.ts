import type { TKey } from '../i18n/core';
import type { Day } from './types';

type LimitDay = Pick<Day, 'date' | 'state' | 'at_most'>;

/** A limit that holds today: it may still be passed before the day is over. */
export function undecided(day: LimitDay, today: string): boolean {
  return Boolean(day.at_most) && day.date === today && day.state === 'done';
}

/** The words for a day: a limit is kept or passed, everything else is done or open. */
export function stateText(day: LimitDay, today: string): TKey {
  if (undecided(day, today)) return 'state.limitSoFar';
  if (day.at_most && day.state === 'done') return 'state.limitKept';
  if (day.at_most && day.state === 'open') return 'state.limitPassed';
  return `state.${day.state}`;
}

/** The amount of a day in words: "2 of 8 glasses", "At most 2 cups, 1 so far", "None at all, 0 so far". */
export function amountText(day: { at_most?: boolean; value: number | null; target: number | null }, unit: string | null): [TKey, Record<string, string | number>] {
  const value = day.value ?? 0;
  if (!day.at_most) {
    const target = day.target ?? 1;
    return unit ? ['today.amountUnit', { value, target, unit }] : ['today.amount', { value, target }];
  }
  const target = day.target ?? 0;
  if (target === 0) return unit ? ['today.noneUnit', { value, unit }] : ['today.none', { value }];
  return unit ? ['today.limitUnit', { value, target, unit }] : ['today.limit', { value, target }];
}
