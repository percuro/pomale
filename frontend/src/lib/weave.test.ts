import { describe, expect, it } from 'vitest';
import type { DayState, HistoryDay } from './types';
import { PATTERNS, dayPatch, grown, monthMarks, patternOf, stretches, weekPatch, yearPatches, type Patch } from './weave';

const day = (state: DayState, value: number | null = null) => ({ state, value });
const patch = (share: number, ground: Patch['ground'] = 'warp'): Patch => ({ share, ground });

describe('patternOf', () => {
  it('gives neighbouring habits different weaves and each its own for good', () => {
    expect(new Set([1, 2, 3, 4, 5].map(patternOf)).size).toBe(PATTERNS.length);
    expect(patternOf(7)).toBe(patternOf(7));
    expect(patternOf(7)).toBe(patternOf(7 + PATTERNS.length));
  });
});

describe('dayPatch', () => {
  it('weaves a done day fully and leaves an open one to its threads', () => {
    expect(dayPatch(day('done'), 'days', null)).toEqual(patch(1));
    expect(dayPatch(day('open'), 'days', null)).toEqual(patch(0));
  });
  it('weaves an amount in part, but never so little that it cannot be seen', () => {
    expect(dayPatch(day('partial', 4), 'quantity', 8)).toEqual(patch(0.5));
    expect(dayPatch(day('partial', 1), 'quantity', 100).share).toBe(0.15);
    expect(dayPatch(day('partial', 12), 'quantity', 8).share).toBe(1);
  });
  it('tells apart what was not due: paused, not planned, ahead, extra', () => {
    expect(dayPatch(day('paused'), 'days', null)).toEqual(patch(0, 'paused'));
    expect(dayPatch(day('not_planned'), 'days', null)).toEqual(patch(0, 'none'));
    expect(dayPatch(day('future'), 'days', null)).toEqual(patch(0, 'faint'));
    expect(dayPatch(day('extra_done'), 'days', null)).toEqual(patch(1, 'none'));
  });
  it('shows a free day of a weekly goal as one that may be used, not as one that was missed', () => {
    expect(dayPatch(day('not_planned'), 'weekly_count', 3)).toEqual(patch(0, 'faint'));
  });
});

describe('weekPatch', () => {
  it('weaves the share of the days that were due', () => {
    expect(weekPatch({ week_start: '2026-12-14', done: 3, due: 4 })).toEqual(patch(0.75));
    expect(weekPatch({ week_start: '2026-12-14', done: 5, due: 4 })).toEqual(patch(1));
  });
  it('leaves a week without due days bare', () => {
    expect(weekPatch({ week_start: '2026-12-14', done: 0, due: 0 })).toEqual(patch(0, 'none'));
  });
});

describe('yearPatches', () => {
  const dates = Array.from({ length: 14 }, (_, index) => `2026-12-${String(7 + index).padStart(2, '0')}`);
  const days: HistoryDay[] = [
    { date: '2026-12-08', state: 'done', value: null, note: null },
    { date: '2026-12-20', state: 'open', value: null, note: null },
  ];
  it('has a row per weekday when it lies', () => {
    const rows = yearPatches(dates, days, 'days', null, false);
    expect(rows.map((row) => row.length)).toEqual(Array(7).fill(2));
    expect(rows[1][0]).toEqual(patch(1));
    expect(rows[6][1]).toEqual(patch(0));
  });
  it('has a row per week when it stands', () => {
    const rows = yearPatches(dates, days, 'days', null, true);
    expect(rows.map((row) => row.length)).toEqual([7, 7]);
    expect(rows[0][1]).toEqual(patch(1));
    expect(rows[1][6]).toEqual(patch(0));
  });
  it('leaves days without data bare', () => {
    expect(yearPatches(dates, days, 'days', null, true)[0][0]).toEqual(patch(0, 'none'));
  });
});

describe('stretches', () => {
  it('joins neighbours on the same ground, however much of them is woven', () => {
    expect(stretches([patch(1), patch(0), patch(0, 'paused'), patch(1)])).toEqual([
      { ground: 'warp', from: 0, to: 2 },
      { ground: 'paused', from: 2, to: 3 },
      { ground: 'warp', from: 3, to: 4 },
    ]);
    expect(stretches([])).toEqual([]);
  });
});

describe('grown', () => {
  it('names only the patches with more cloth than before', () => {
    expect(grown([[patch(0), patch(1), patch(0.5)]], [[patch(1), patch(0), patch(0.75)]])).toEqual(['0-0', '0-2']);
  });
  it('stays quiet when the cloth itself has become longer', () => {
    expect(grown([[patch(0)]], [[patch(0), patch(1)], [patch(1)]])).toEqual([]);
  });
});

describe('monthMarks', () => {
  it('marks the first week and every week in which a month begins', () => {
    expect(monthMarks('2026-10-05', 12)).toEqual([
      { week: 0, date: '2026-10-11' },
      { week: 3, date: '2026-11-01' },
      { week: 8, date: '2026-12-06' },
    ]);
  });
  it('drops the first mark when the next one would stand on top of it', () => {
    expect(monthMarks('2026-10-19', 8).map((mark) => mark.week)).toEqual([1, 6]);
  });
});
