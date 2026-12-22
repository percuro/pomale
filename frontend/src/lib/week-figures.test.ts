import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import { evaluate, type RawDay } from './evaluate';
import type { Day, GoalType, HabitDays } from './types';
import { dayShare, weekFigures } from './week-figures';

const MONDAY = '2026-12-14';

/** A habit of one week, evaluated like the app does; `done` lists the days checked off (0 = Monday). */
function habit(id: number, goal: GoalType, target: number | null, done: number[], today: string): HabitDays {
  const raw: RawDay[] = Array.from({ length: 7 }, (_, i) => ({
    date: addDays(MONDAY, i),
    goal_type: goal,
    target,
    planned: true,
    paused: false,
    done: done.includes(i),
    value: 0,
  }));
  const result = evaluate(raw, today, MONDAY, addDays(MONDAY, 6));
  const days = raw.map((day, i): Day => ({ ...day, state: result.days[i].state, done: result.days[i].done, version: 0, note: null }));
  return { id, name: `h${id}`, cue: null, archived: false, goal_type: goal, target, unit: null, color: null, group_id: null, days, quota: result.quota, week: result.week };
}

describe('the figures of a week', () => {
  it('are the sum of the rows, and the days add up to them', () => {
    const thursday = addDays(MONDAY, 3);
    const figures = weekFigures([habit(1, 'days', null, [0, 1, 3], thursday), habit(2, 'days', null, [0], thursday), habit(3, 'weekly_count', 3, [1], thursday)], thursday);
    // Due: three days each before today, today's one done, and the one towards the weekly goal
    expect(figures).toEqual({ done: 5, due: 8, perDay: [2, 2, 0, 1, 0, 0, 0], missed: 3, begun: true, openToday: 2, doneToday: 1 });
    expect(figures.perDay.reduce((a, b) => a + b)).toBe(figures.done);
  });

  it('say on a Monday that nothing was due before', () => {
    const figures = weekFigures([habit(1, 'days', null, [0], MONDAY), habit(2, 'days', null, [], MONDAY)], MONDAY);
    expect(figures).toMatchObject({ done: 1, due: 1, missed: 0, begun: false, openToday: 1, doneToday: 1 });
  });

  it('count what a weekly goal lacked once the week is over', () => {
    const later = addDays(MONDAY, 9);
    expect(weekFigures([habit(1, 'weekly_count', 3, [0, 2], later)], later)).toMatchObject({ done: 2, due: 3, missed: 1, openToday: 0 });
  });

  it('are empty without habits', () => {
    expect(weekFigures([], MONDAY)).toMatchObject({ done: 0, due: 0, perDay: [], begun: false });
  });
});

describe('the share of a day', () => {
  it('is null when nothing was due, and never more than all', () => {
    expect(dayShare({ state: 'not_planned', value: null }, null)).toBeNull();
    expect(dayShare({ state: 'paused', value: null }, null)).toBeNull();
    expect(dayShare({ state: 'open', value: null }, null)).toBe(0);
    expect(dayShare({ state: 'partial', value: 2 }, 8)).toBe(0.25);
    expect(dayShare({ state: 'extra_done', value: 12 }, 8)).toBe(1);
  });
});
