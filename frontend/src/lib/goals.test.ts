import { describe, expect, it } from 'vitest';
import { EXAMPLES } from './examples';
import { goalValid, sameGoal, START, wayOf, WAYS } from './goals';

describe('the ways to say how often', () => {
  it('each begin with a goal that is their own and valid', () => {
    for (const way of WAYS) {
      expect(wayOf(START[way])).toBe(way);
      expect(goalValid(START[way])).toBe(true);
    }
  });
  it('have an example each', () => {
    expect(new Set(EXAMPLES.map(wayOf))).toEqual(new Set(WAYS));
    for (const example of EXAMPLES) expect(goalValid(example)).toBe(true);
  });
  it('take 0 only as a limit', () => {
    expect(goalValid({ ...START.limit, target: 0 })).toBe(true);
    expect(goalValid({ ...START.quantity, target: 0 })).toBe(false);
    expect(goalValid({ ...START.weekly_count, target: 8 })).toBe(false);
    expect(goalValid({ ...START.days, weekdays: 0 })).toBe(false);
  });
  it('are the same goal when nothing that counts differs', () => {
    expect(sameGoal(START.weekly_count, { ...START.weekly_count, weekdays: 1 })).toBe(true);
    expect(sameGoal(START.quantity, { ...START.quantity, at_most: true })).toBe(false);
  });
});
