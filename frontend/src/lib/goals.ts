import type { Goal } from '../hooks/useHabits';
import type { GoalType } from './types';

/** Same limits as the backend (models/habit.py) */
export const MAX_TARGET: Record<GoalType, number> = { days: 0, weekly_count: 7, quantity: 9999 };

export const EVERY_DAY = 127;
const WORKDAYS = 0b0011111;

/** How a person says it. "Every day" is the goal by days with all of them, "at most" an amount read as a limit. */
export type Way = 'daily' | 'weekly_count' | 'days' | 'quantity' | 'limit';
export const WAYS: Way[] = ['daily', 'weekly_count', 'days', 'quantity', 'limit'];

export function wayOf(goal: Goal): Way {
  if (goal.goal_type === 'days') return goal.weekdays === EVERY_DAY ? 'daily' : 'days';
  return goal.at_most ? 'limit' : goal.goal_type;
}

/** What a way begins with. */
export const START: Record<Way, Goal> = {
  daily: { goal_type: 'days', target: null, weekdays: EVERY_DAY, at_most: false },
  weekly_count: { goal_type: 'weekly_count', target: 5, weekdays: EVERY_DAY, at_most: false },
  days: { goal_type: 'days', target: null, weekdays: WORKDAYS, at_most: false },
  quantity: { goal_type: 'quantity', target: 8, weekdays: EVERY_DAY, at_most: false },
  limit: { goal_type: 'quantity', target: 2, weekdays: EVERY_DAY, at_most: true },
};

export function goalValid(goal: Goal): boolean {
  if (goal.goal_type === 'days') return goal.weekdays > 0;
  const target = goal.target ?? -1;
  // A limit may be 0: not at all
  return target >= (goal.at_most ? 0 : 1) && target <= MAX_TARGET[goal.goal_type] && (goal.goal_type === 'weekly_count' || goal.weekdays > 0);
}

export function sameGoal(a: Goal, b: Goal): boolean {
  return a.goal_type === b.goal_type && a.target === b.target && a.at_most === b.at_most && (a.goal_type === 'weekly_count' || a.weekdays === b.weekdays);
}
