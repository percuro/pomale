import { useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { OnlineOnly } from '../components/common/OnlineOnly';
import { addDays, weekStart } from '../lib/dates';
import { colorStyle } from '../lib/habit-style';
import { ProgressRing } from '../components/days/ProgressRing';
import { StateIcon } from '../components/days/StateIcon';
import { ChevronLeftIcon, ChevronRightIcon } from '../components/Icons';
import { dayShare } from '../lib/week-figures';
import { useErrorText, useI18n } from '../i18n/context';
import type { HistoryDay, HistoryHabit, HistoryWeek, Quota } from '../lib/types';
import { useHabits } from '../hooks/useHabits';
import { useHistory } from '../hooks/useHistory';
import { useSession } from '../hooks/useSession';

/** One request covers a year of weeks: quota per period, trend and calendar all come from it. */
const WEEKS = 52;
const LONG_PERIODS = [26, 52];

export function HistoryPage() {
  const t = useI18n().t;
  const habits = useHabits();
  const active = (habits.data ?? []).filter((h) => !h.archived_on);
  const archived = (habits.data ?? []).filter((h) => h.archived_on);
  const [habitId, setHabitId] = useState<number | null>(null);
  const selected = habitId ?? active[0]?.id ?? archived[0]?.id ?? null;

  return (
    <>
      <div className="page-head">
        <h1>{t('history.title')}</h1>
        <p className="subtle">{t('history.intro')}</p>
      </div>
      <OnlineOnly>
        {habits.isSuccess && selected === null && (
          <p className="empty">
            {t('history.empty')} <Link to="/habits">{t('today.createHabit')}</Link>
          </p>
        )}
        {selected !== null && (
          <>
            <label className="field history-select">
              <span>{t('history.habit')}</span>
              <select value={selected} onChange={(e) => setHabitId(Number(e.target.value))}>
                {[...active, ...archived].map((habit) => (
                  <option key={habit.id} value={habit.id}>
                    {habit.name}
                  </option>
                ))}
              </select>
            </label>
            <HabitHistory habitId={selected} />
          </>
        )}
      </OnlineOnly>
    </>
  );
}

function sum(weeks: HistoryWeek[]): Quota {
  return weeks.reduce((total, w) => ({ done: total.done + w.done, due: total.due + w.due }), { done: 0, due: 0 });
}

function HabitHistory({ habitId }: { habitId: number }) {
  const { today } = useSession();
  const { t, format } = useI18n();
  const errorText = useErrorText();
  const from = addDays(weekStart(today), -7 * (WEEKS - 1));
  const history = useHistory(from, today, habitId);
  const habit = history.data?.habits[0];

  if (history.isPending) return <p>{t('app.loading')}</p>;
  if (history.isError) return <p role="alert" className="error">{errorText(history.error)}</p>;
  if (!habit) return null;

  return (
    <div className="history" style={colorStyle(habit.color)}>
      <section aria-labelledby="periods-heading">
        <h2 id="periods-heading">{t('history.periods')}</h2>
        <div className="tiles three">
          <Period weeks={habit.weeks.slice(-4)}>
            <DayField habit={habit} from={addDays(weekStart(today), -21)} />
            <ul className="sr-only">
              {habit.weeks.slice(-4).map((week) => (
                <li key={week.week_start}>{t('history.bar', { date: format.shortDate(week.week_start), done: week.done, due: week.due })}</li>
              ))}
            </ul>
          </Period>
          <Period weeks={habit.weeks.slice(-12)} order={1} inRing />
          <LongPeriods weeks={habit.weeks} />
        </div>
      </section>
      <Trend weeks={habit.weeks.slice(-12)} />
      <Calendar habit={habit} from={from} />
    </div>
  );
}

/** One period with its number and its own instrument: the ring with the share inside, or `children`. */
function Period({ weeks, order = 0, inRing = false, children }: { weeks: HistoryWeek[]; order?: number; inRing?: boolean; children?: ReactNode }) {
  const { t, format } = useI18n();
  const quota = sum(weeks);
  const id = `period-${weeks.length}`;
  return (
    <section className="tile" style={{ '--n': order } as CSSProperties} aria-labelledby={id}>
      <h3 className="tile-head" id={id}>{t('history.lastWeeks', { count: weeks.length })}</h3>
      <div>
        {quota.due > 0 ? (
          <>
            <p className="fig"><b>{quota.done}</b> <small>{t('figure.of', { total: quota.due })}</small></p>
            {!inRing && <p className="sub">{format.percent(quota.done / quota.due)}</p>}
          </>
        ) : (
          <p className="txt">{t('history.nothingDue')}</p>
        )}
      </div>
      {inRing && quota.due > 0 && (
        <ProgressRing done={quota.done} total={quota.due}>
          <small>{format.percent(quota.done / quota.due)}</small>
        </ProgressRing>
      )}
      {children}
    </section>
  );
}

/** Every day since `from` as a small field, a week per row; what was not due stays faint. */
function DayField({ habit, from }: { habit: HistoryHabit; from: string }) {
  const { today } = useSession();
  const byDate = new Map((habit.days ?? []).map((day) => [day.date, day]));
  return (
    <div className="field-of-days" aria-hidden="true">
      {Array.from({ length: 28 }, (_, index) => {
        const date = addDays(from, index);
        const day = byDate.get(date);
        const share = day ? dayShare(day, habit.target) : null;
        const classes = [share === null && 'off', date === today && 'now'].filter(Boolean).join(' ');
        return <i key={date} className={classes || undefined} style={{ '--p': `${(share ?? 0) * 100}%` } as CSSProperties} />;
      })}
    </div>
  );
}

function LongPeriods({ weeks }: { weeks: HistoryWeek[] }) {
  const { t, format } = useI18n();
  return (
    <section className="tile full long-periods" style={{ '--n': 2 } as CSSProperties} aria-label={t('history.longer')}>
      {LONG_PERIODS.map((count) => {
        const quota = sum(weeks.slice(-count));
        const share = quota.due > 0 ? quota.done / quota.due : 0;
        return (
          <div key={count}>
            <h3 className="tile-head">{t('history.lastWeeks', { count })}</h3>
            <p className="headline">
              <span className="txt">{quota.due > 0 ? t('history.quota', { done: quota.done, due: quota.due }) : t('history.nothingDue')}</span>
              {quota.due > 0 && <span className="sub">{format.percent(share)}</span>}
            </p>
            <div className="level" aria-hidden="true"><i style={{ '--value': `${share * 100}%` } as CSSProperties} /></div>
          </div>
        );
      })}
    </section>
  );
}

function Trend({ weeks }: { weeks: HistoryWeek[] }) {
  const { t, format } = useI18n();
  return (
    <section aria-labelledby="trend-heading" className="card trend-card">
      <h2 id="trend-heading">{t('history.trend')}</h2>
      <div className="trend" role="img" aria-label={t('history.trendLabel')}>
        {weeks.map((week) => (
          <span
            key={week.week_start}
            className={week.due > 0 ? undefined : 'off'}
            title={t('history.bar', { date: format.shortDate(week.week_start), done: week.done, due: week.due })}
          >
            <i style={{ '--v': week.due > 0 ? week.done / week.due : 0 } as CSSProperties} />
          </span>
        ))}
      </div>
      <p className="trend-scale" aria-hidden="true">
        <span>{format.shortDate(weeks[0].week_start)}</span>
        <span>{format.shortDate(weeks[weeks.length - 1].week_start)}</span>
      </p>
      <details>
        <summary>{t('history.trendTable')}</summary>
        <table className="trend-table">
          <thead>
            <tr>
              <th scope="col">{t('history.week')}</th>
              <th scope="col">{t('history.done')}</th>
              <th scope="col">{t('history.due')}</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week.week_start}>
                <th scope="row">{format.dateRange(week.week_start, addDays(week.week_start, 6))}</th>
                <td>{week.done}</td>
                <td>{week.due}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

function monthStart(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

function addMonths(iso: string, months: number): string {
  const [y, m] = iso.split('-').map(Number);
  const index = y * 12 + (m - 1) + months;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}-01`;
}

/** Month calendar as a real table: every cell names its state, so it is its own text alternative. */
function Calendar({ habit, from }: { habit: HistoryHabit; from: string }) {
  const { today } = useSession();
  const { t, format } = useI18n();
  const [month, setMonth] = useState(monthStart(today));
  const [chosen, setChosen] = useState<HistoryDay | null>(null);
  const byDate = new Map((habit.days ?? []).map((day) => [day.date, day]));
  const first = month;
  const last = addDays(addMonths(month, 1), -1);
  const gridStart = weekStart(first);
  const weeks: string[][] = [];
  for (let day = gridStart; day <= last; day = addDays(day, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(day, i)));
  }
  const canGoBack = addMonths(month, -1) >= monthStart(from);
  const canGoForward = addMonths(month, 1) <= monthStart(today);

  const label = (day: HistoryDay) => {
    let text = t('history.dayLabel', { date: format.longDate(day.date), state: t(`state.${day.state}`) });
    if (habit.goal_type === 'quantity' && day.value !== null && day.state !== 'future') {
      text += `, ${t('history.amount', { value: day.value, target: habit.target ?? 1 })}`;
    }
    if (day.note) text += `, ${t('today.hasNote')}`;
    return text;
  };

  return (
    <section aria-labelledby="calendar-heading" className="card">
      <div className="calendar-head">
        <h2 id="calendar-heading">
          <span className="sr-only">{t('history.calendar')}: </span>{format.monthYear(month)}
        </h2>
        <div className="week-nav">
          <button type="button" className="button icon" aria-label={t('history.previousMonth')} title={t('history.previousMonth')} disabled={!canGoBack} onClick={() => setMonth(addMonths(month, -1))}>
            <ChevronLeftIcon />
          </button>
          <button type="button" className="button icon" aria-label={t('history.nextMonth')} title={t('history.nextMonth')} disabled={!canGoForward} onClick={() => setMonth(addMonths(month, 1))}>
            <ChevronRightIcon />
          </button>
        </div>
      </div>
      <table className="calendar">
        <caption className="sr-only">
          {habit.name}, {format.monthYear(month)}
        </caption>
        <thead>
          <tr>
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <th scope="col" key={i} abbr={format.weekdayLong(i)}>
                {format.weekdayShort(i)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0]}>
              {week.map((date) => {
                const day = byDate.get(date);
                if (date < first || date > last || !day) {
                  return <td key={date} className="calendar-empty" aria-hidden={date < first || date > last} />;
                }
                return (
                  <td key={date}>
                    <button
                      type="button"
                      className={`calendar-day state-${day.state}${day.note ? ' has-note' : ''}${date === today ? ' is-today' : ''}`}
                      aria-label={label(day)}
                      aria-pressed={chosen?.date === date}
                      onClick={() => setChosen(day)}
                    >
                      <span className="calendar-date" aria-hidden="true">
                        {Number(date.slice(8))}
                      </span>
                      {/* The share of the ring uses today's target; the label of the day has the exact amount */}
                      <StateIcon state={day.state} value={day.value} target={habit.target} />
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="subtle" aria-live="polite">
        {chosen ? (
          <>
            <strong>{label(chosen)}</strong>
            {chosen.note && (
              <>
                <br />
                {t('history.note', { note: chosen.note })}
              </>
            )}
          </>
        ) : (
          t('history.chooseDay')
        )}
      </p>
    </section>
  );
}
