import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/context';
import { dayTogether } from '../../lib/pebbles';
import type { HabitDays } from '../../lib/types';
import { Pebble } from './Pebble';

/**
 * The week so far, a pebble per day over all habits. Today's fills while one checks off.
 * A picture and a way to the week; the rows below it say it in words.
 */
export function WeekPebbles({ habits, today }: { habits: HabitDays[]; today: string }) {
  const { t, format } = useI18n();
  return (
    <Link to="/week" className="week-pebbles">
      <span className="sr-only">{t('today.seeWeek')}</span>
      {habits[0].days.map(({ date }, index) => (
        <span key={date} className={date === today ? 'now' : undefined} aria-hidden="true">
          {format.weekdayShort(index).slice(0, 2)}
          <Pebble pebble={dayTogether(habits.map((habit) => habit.days[index]), today)} seed={index} rises={date === today} />
        </span>
      ))}
    </Link>
  );
}
