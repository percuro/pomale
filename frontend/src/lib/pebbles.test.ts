import { describe, expect, it } from 'vitest';
import app from '../styles/app.css?raw';
import theme from '../styles/theme.css?raw';
import { dayPebble, dayTogether, fieldOf, filled, monthMarks, weekShare } from './pebbles';
import type { Day, DayState, HistoryDay } from './types';

const TODAY = '2026-12-23';

const day = (state: DayState, value: number | null = null, more: Partial<Day> = {}): Day => ({
  date: '2026-12-23', state, planned: true, done: state === 'done' || state === 'extra_done', version: 1,
  goal_type: value === null ? 'days' : 'quantity', target: value === null ? null : 8, paused: false, value, note: null, ...more,
});

describe('dayPebble', () => {
  it('is a whole stone when done and a ring when open', () => {
    expect(dayPebble(day('done'), null)).toEqual({ kind: 'done', share: 1 });
    expect(dayPebble(day('extra_done'), null)).toEqual({ kind: 'extra', share: 1 });
    expect(dayPebble(day('open'), null)).toEqual({ kind: 'open', share: 0 });
  });
  it('fills with an amount: what was begun is seen, what is not finished never looks it', () => {
    expect(dayPebble(day('partial', 4), 8)).toEqual({ kind: 'part', share: 0.5 });
    expect(dayPebble(day('partial', 1), 100).share).toBe(0.15);
    expect(dayPebble(day('partial', 99), 100).share).toBe(0.88);
  });
  it('tells apart what was not due: paused, not planned, ahead', () => {
    expect(dayPebble(day('paused'), null).kind).toBe('paused');
    expect(dayPebble(day('not_planned'), null).kind).toBe('rest');
    expect(dayPebble(day('future'), null).kind).toBe('ahead');
  });
  it('lets no stone wait on a day to come without a plan', () => {
    expect(dayPebble(day('future', null, { planned: false }), null).kind).toBe('rest');
    expect(dayPebble(day('future', null, { planned: false, paused: true }), null).kind).toBe('paused');
  });
});

describe('dayTogether', () => {
  it('is as full as what was due is done', () => {
    expect(dayTogether([day('done'), day('open')], TODAY)).toEqual({ kind: 'part', share: 0.5 });
    expect(dayTogether([day('done'), day('partial', 4), day('not_planned')], TODAY)).toEqual({ kind: 'part', share: 0.75 });
    expect(dayTogether([day('done'), day('done'), day('paused')], TODAY)).toEqual({ kind: 'done', share: 1 });
    expect(dayTogether([day('open'), day('open')], TODAY)).toEqual({ kind: 'open', share: 0 });
  });
  it('never looks finished while something is open', () => {
    const nearly = dayTogether([...Array.from({ length: 30 }, () => day('done')), day('open')], TODAY);
    expect(nearly.kind).toBe('part');
    expect(nearly.share).toBeLessThan(0.9);
  });
  it('does not count what was done on top', () => {
    expect(dayTogether([day('extra_done'), day('open')], TODAY)).toEqual({ kind: 'open', share: 0 });
    expect(dayTogether([day('extra_done'), day('not_planned')], TODAY).kind).toBe('extra');
  });
  it('is a dot without anything due, and flat when it is still to come', () => {
    expect(dayTogether([day('not_planned'), day('paused')], TODAY).kind).toBe('rest');
    expect(dayTogether([day('future'), day('future', null, { planned: false })], TODAY).kind).toBe('ahead');
  });
});

describe('a limit', () => {
  const limit = (state: DayState, value: number, more: Partial<Day> = {}) => day(state, value, { at_most: true, target: 2, ...more });
  it('waits like a day to come while it holds, and is a ring once it is passed', () => {
    expect(dayPebble(limit('done', 1), 2, true)).toEqual({ kind: 'ahead', share: 0 });
    expect(dayPebble(limit('done', 1), 2).kind).toBe('done');
    expect(dayPebble(limit('open', 3), 2)).toEqual({ kind: 'open', share: 0 });
  });
  it('says nothing about the whole day before that day is over', () => {
    expect(dayTogether([limit('done', 0), day('open')], TODAY)).toEqual({ kind: 'open', share: 0 });
    expect(dayTogether([limit('done', 0)], TODAY).kind).toBe('rest');
    expect(dayTogether([limit('done', 0, { date: '2026-12-22' }), day('done', null, { date: '2026-12-22' })], TODAY).kind).toBe('done');
    expect(dayTogether([limit('open', 3, { date: '2026-12-22' }), day('done', null, { date: '2026-12-22' })], TODAY)).toEqual({ kind: 'part', share: 0.5 });
  });
  it('is open in the field of its history only today', () => {
    const days: HistoryDay[] = ['2026-12-22', TODAY].map((date) => ({ date, state: 'done', value: 1, note: null }));
    expect(fieldOf(['2026-12-22', TODAY], days, 2, TODAY).map((pebble) => pebble.kind)).toEqual(['done', 'ahead']);
  });
});

describe('the history', () => {
  it('has the share of a week, and none without due days', () => {
    expect(weekShare({ week_start: '2026-12-14', done: 3, due: 4 })).toBe(0.75);
    expect(weekShare({ week_start: '2026-12-14', done: 5, due: 4 })).toBe(1);
    expect(weekShare({ week_start: '2026-12-14', done: 0, due: 0 })).toBeNull();
  });
  it('has a pebble for every day, also for those the server does not know', () => {
    const days: HistoryDay[] = [{ date: '2026-12-08', state: 'done', value: null, note: null }];
    expect(fieldOf(['2026-12-07', '2026-12-08'], days, null).map((pebble) => pebble.kind)).toEqual(['rest', 'done']);
  });
  it('fills a circle from below', () => {
    expect(filled(5, 5, 4, 0.5)).toBe('M1 5A4 4 0 0 0 9 5Z');
    expect(filled(5, 5, 4, 0.75)).toContain('A4 4 0 1 0');
  });
});

describe('monthMarks', () => {
  it('marks the week in which a month begins', () => {
    expect(monthMarks('2026-10-05', 12).map((mark) => mark.week)).toEqual([0, 3, 8]);
  });
  it('leaves out a first name that would run into the second', () => {
    expect(monthMarks('2026-10-19', 10).map((mark) => mark.week)).toEqual([1, 6]);
  });
});

/** Colours of one scheme: the part before or after the dark media query */
function colours(css: string, dark: boolean): Map<string, string> {
  const [light, night] = css.split('@media (prefers-color-scheme: dark)');
  const read = (part: string) => [...part.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\b/g)].map((match) => [match[1], match[2]] as const);
  return new Map([...read(light), ...(dark ? read(night) : [])]);
}
const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
function light(rgb: number[]): number {
  const [r, g, b] = rgb.map((value) => value / 255).map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: number[], b: number[]): number {
  const [high, low] = [light(a), light(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}
const mix = (a: number[], b: number[], share: number) => a.map((value, index) => value * share + b[index] * (1 - share));

describe.each([['light', false], ['dark', true]])('the colours of the habits, %s', (_, dark) => {
  const own = colours(app, dark);
  const roles = colours(theme, dark);
  const names = [...own.keys()].filter((name) => name.startsWith('habit-'));
  const pane = channels(roles.get('glass-1')!);

  it('are nine', () => expect(names).toHaveLength(9));
  it.each(names)('%s is seen as a ring, on today, as a sign on its own tint and under its check', (name) => {
    const colour = channels(own.get(name)!);
    expect(contrast(colour, pane)).toBeGreaterThanOrEqual(3);
    expect(contrast(colour, channels(roles.get('bg')!))).toBeGreaterThanOrEqual(3);
    expect(contrast(colour, channels(roles.get('accent-soft')!))).toBeGreaterThanOrEqual(3);
    expect(contrast(colour, mix(colour, pane, 0.12))).toBeGreaterThanOrEqual(3);
    expect(contrast(colour, channels(own.get('on-stone')!))).toBeGreaterThanOrEqual(3);
  });
});
