import { useHabitAction } from '../../hooks/useHabits';
import { useErrorText, useI18n } from '../../i18n/context';
import type { Habit } from '../../lib/types';

/** Habits that rest: each can be taken up again, with everything it had. */
export function Archive({ habits, onBack }: { habits: Habit[]; onBack: (habit: Habit) => void }) {
  const { t, format } = useI18n();
  const errorText = useErrorText();
  const action = useHabitAction();
  return (
    <>
      <ul className="list">
        {habits.map((habit) => (
          <li key={habit.id} className="row wrap">
            <span className="main">
              <span className="title">{habit.name}</span>
              <span className="meta">{t('habits.archivedOn', { date: format.longDate(habit.archived_on!) })}</span>
            </span>
            <button
              type="button"
              className="button small"
              disabled={action.isPending}
              onClick={() => action.mutate({ type: 'unarchive', id: habit.id }, { onSuccess: () => onBack(habit) })}
            >
              {t('habits.reactivate')}
              <span className="sr-only">: {habit.name}</span>
            </button>
          </li>
        ))}
      </ul>
      {action.isError && <p className="error" role="alert">{errorText(action.error)}</p>}
    </>
  );
}
