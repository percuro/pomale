import type { TKey } from '../i18n/core';
import type { Goal } from '../hooks/useHabits';

/** A habit to begin with: tapped, it fills the form; everything can still be changed there. */
export interface Example extends Goal {
  id: string;
  name: TKey;
  unit?: TKey;
}

const EVERY_DAY = 127;

/** One for each way to count, small enough to be kept. */
export const EXAMPLES: Example[] = [
  { id: 'read', name: 'habits.example.read', goal_type: 'days', target: null, weekdays: EVERY_DAY, at_most: false },
  { id: 'walk', name: 'habits.example.walk', goal_type: 'weekly_count', target: 5, weekdays: EVERY_DAY, at_most: false },
  { id: 'tidy', name: 'habits.example.tidy', goal_type: 'days', target: null, weekdays: 0b0011111, at_most: false },
  { id: 'water', name: 'habits.example.water', unit: 'habits.example.waterUnit', goal_type: 'quantity', target: 6, weekdays: EVERY_DAY, at_most: false },
  { id: 'coffee', name: 'habits.example.coffee', unit: 'habits.example.coffeeUnit', goal_type: 'quantity', target: 2, weekdays: EVERY_DAY, at_most: true },
];
