import { useCallback } from 'react';
import { useI18n } from '../i18n/context';
import type { Habit } from '../lib/types';

/** What a habit aims at, in a few words: "Mon–Fri", "3× a week", "8 glasses per day". */
export function useGoalSummary(): (habit: Habit) => string {
  const { t, format } = useI18n();
  return useCallback(
    (habit) => {
      const target = habit.target ?? 1;
      if (habit.goal_type === 'weekly_count') return t('habits.summary.weekly_count', { target });
      if (habit.goal_type === 'days') return format.weekdays(habit.weekdays);
      const amount = habit.unit
        ? t('habits.summary.quantityUnit', { target, unit: habit.unit })
        : t('habits.summary.quantity', { target });
      return habit.weekdays === 127 ? amount : `${amount}, ${format.weekdays(habit.weekdays)}`;
    },
    [t, format],
  );
}
