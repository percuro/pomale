import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/context';
import type { HabitDays } from '../../lib/types';
import { dayPatch } from '../../lib/weave';
import { Weave } from './Weave';

/**
 * The week so far as one cloth: a ribbon per habit in the order of the list, a frame around today.
 * It grows while one checks off. A picture and a way to the week; the rows beside it say it in words.
 */
export function WeekCloth({ habits, today }: { habits: HabitDays[]; today: string }) {
  const { t, format } = useI18n();
  const now = habits[0].days.findIndex((day) => day.date === today);
  // Many habits stay one picture: their ribbons get thinner, in whole threads
  const height = habits.length <= 6 ? 20 : habits.length <= 10 ? 16 : habits.length <= 16 ? 12 : 8;
  return (
    <Link to="/week" className="week-cloth" style={{ '--row': `${height}px`, '--now': now } as CSSProperties}>
      <span className="sr-only">{t('today.seeWeek')}</span>
      <span className="cloth-days" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5, 6].map((index) => (
          <span key={index} className={index === now ? 'now' : undefined}>{format.weekdayShort(index).slice(0, 2)}</span>
        ))}
      </span>
      <span className="cloth-rows">
        {habits.map((habit) => (
          <Weave key={habit.id} habitId={habit.id} color={habit.color} rows={[habit.days.map((day) => dayPatch(day, day.goal_type, day.target))]} />
        ))}
      </span>
    </Link>
  );
}
