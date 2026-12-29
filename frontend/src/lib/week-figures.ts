import type { DayState, HabitDays, Quota } from './types';

export interface WeekFigures extends Quota {
  /** Done per day, Monday to Sunday; days that count towards the quota, so they add up to `done` */
  perDay: number[];
  /** Due before today and not done */
  missed: number;
  /** Something was due before today */
  begun: boolean;
  openToday: number;
  doneToday: number;
}

/** A week over all habits: the sum of the quotas the rows of the grid show, nothing of its own. */
export function weekFigures(habits: HabitDays[], today: string): WeekFigures {
  const done = habits.reduce((sum, habit) => sum + habit.quota.done, 0);
  const due = habits.reduce((sum, habit) => sum + habit.quota.due, 0);
  // A limit says nothing about a day that is not over
  const count = (states: DayState[], date: string) =>
    habits.filter((habit) => habit.days.some((day) => day.date === date && states.includes(day.state) && !(day.at_most && date === today))).length;
  const dates = habits[0]?.days.map((day) => day.date) ?? [];
  const doneToday = count(['done'], today);
  return {
    done,
    due,
    perDay: dates.map((date) => count(['done'], date)),
    missed: due - done,
    begun: due - doneToday > 0,
    openToday: count(['open', 'partial'], today),
    doneToday,
  };
}

/** How much of a day is done, 0 to 1; null when nothing was due. */
export function dayShare(day: { state: DayState; value: number | null }, target: number | null): number | null {
  if (day.state === 'done' || day.state === 'extra_done') return 1;
  if (day.state === 'partial') return target ? Math.min(1, (day.value ?? 0) / target) : 0.5;
  return day.state === 'open' ? 0 : null;
}
