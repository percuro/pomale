import { describe, expect, it } from 'vitest';
import { amountText, stateText, undecided } from './limits';
import type { DayState } from './types';

const TODAY = '2026-12-23';
const day = (state: DayState, date = TODAY, at_most = true) => ({ date, state, at_most });

describe('a limit in words', () => {
  it('holds only so far while its day lasts', () => {
    expect(undecided(day('done'), TODAY)).toBe(true);
    expect(undecided(day('open'), TODAY)).toBe(false);
    expect(undecided(day('done', '2026-12-22'), TODAY)).toBe(false);
    expect(undecided(day('done', TODAY, false), TODAY)).toBe(false);
  });
  it('is kept or passed, never done or open', () => {
    expect(stateText(day('done'), TODAY)).toBe('state.limitSoFar');
    expect(stateText(day('done', '2026-12-22'), TODAY)).toBe('state.limitKept');
    expect(stateText(day('open'), TODAY)).toBe('state.limitPassed');
    expect(stateText(day('paused'), TODAY)).toBe('state.paused');
    expect(stateText(day('open', TODAY, false), TODAY)).toBe('state.open');
  });
  it('names the amount, and a limit of 0 on its own', () => {
    expect(amountText({ value: 3, target: 8 }, 'Gläser')).toEqual(['today.amountUnit', { value: 3, target: 8, unit: 'Gläser' }]);
    expect(amountText({ value: null, target: 2, at_most: true }, null)).toEqual(['today.limit', { value: 0, target: 2 }]);
    expect(amountText({ value: 1, target: 0, at_most: true }, 'Zigaretten')).toEqual(['today.noneUnit', { value: 1, unit: 'Zigaretten' }]);
  });
});
