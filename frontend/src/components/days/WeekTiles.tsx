import type { CSSProperties } from 'react';
import { useI18n } from '../../i18n/context';
import type { Translate } from '../../i18n/core';
import type { HabitDays } from '../../lib/types';
import { weekFigures, type WeekFigures } from '../../lib/week-figures';
import { ProgressRing } from './ProgressRing';

/** What the numbers say, and no more: what stayed open before today, and what is open today. */
function sentence(week: WeekFigures, current: boolean, t: Translate): string {
  if (!current) return week.due === 0 ? t('week.nothingDuePast') : week.missed > 0 ? t('week.missed', { count: week.missed }) : t('week.nothingMissedPast');
  const parts = [
    week.missed > 0 ? t('week.missedSoFar', { count: week.missed }) : week.begun && t('week.nothingMissed'),
    week.openToday > 0 ? t('week.openToday', { count: week.openToday }) : week.doneToday > 0 && t('today.allDone', { count: week.doneToday }),
  ].filter(Boolean);
  return parts.join(' ') || t('week.nothingDueYet');
}

/** The week at a glance: its ring with the numbers, and how many were done on each day. */
export function WeekTiles({ habits, dates, today }: { habits: HabitDays[]; dates: string[]; today: string }) {
  const { t, format } = useI18n();
  const week = weekFigures(habits, today);
  const current = dates.includes(today);
  const most = Math.max(1, ...week.perDay);
  return (
    <div className="tiles week-tiles">
      <section className="tile" aria-labelledby="week-total">
        <h2 className="tile-head" id="week-total">{t('week.total')}</h2>
        <div className="figure-ring">
          <div>
            <p className="fig"><b>{week.done}</b> <small>{t('figure.of', { total: week.due })}</small></p>
            <p className="sub">{sentence(week, current, t)}</p>
          </div>
          {week.due > 0 && (
            <ProgressRing done={week.done} total={week.due} finished={week.missed === 0 && week.openToday === 0}>
              <small>{format.percent(week.done / week.due)}</small>
            </ProgressRing>
          )}
        </div>
      </section>
      <section className="tile" style={{ '--n': 1 } as CSSProperties} aria-labelledby="week-per-day">
        <h2 className="tile-head" id="week-per-day">{t('week.perDay')}</h2>
        <ul className="bars">
          {dates.map((date, index) => {
            const ahead = date > today;
            const count = week.perDay[index] ?? 0;
            return (
              <li key={date} className={[date === today && 'now', count === 0 && 'none'].filter(Boolean).join(' ') || undefined}>
                <span className="sr-only">
                  {ahead ? t('week.dayAhead', { day: format.weekdayLong(index) }) : t('week.dayCount', { day: format.weekdayLong(index), count })}
                </span>
                <span aria-hidden="true">{ahead ? '' : count}</span>
                <i style={{ '--v': ahead ? 0 : count / most } as CSSProperties} aria-hidden="true" />
                {/* Two letters: seven English names of three do not fit half a phone */}
                <span aria-hidden="true">{format.weekdayShort(index).slice(0, 2)}</span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
