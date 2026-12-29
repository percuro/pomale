import { useState, type CSSProperties } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { OnlineOnly } from '../components/common/OnlineOnly';
import { Pebble } from '../components/days/Pebble';
import { PebbleField } from '../components/days/PebbleField';
import { WeekBars } from '../components/days/WeekBars';
import { ChevronLeftIcon, ChevronRightIcon } from '../components/Icons';
import { useErrorText, useI18n } from '../i18n/context';
import { useHabits } from '../hooks/useHabits';
import { useHistory } from '../hooks/useHistory';
import { useMedia, WIDE } from '../hooks/useMedia';
import { useSession } from '../hooks/useSession';
import { addDays, weekStart } from '../lib/dates';
import { colorStyle } from '../lib/habit-style';
import { stateText, undecided } from '../lib/limits';
import { dayPebble, fieldOf, monthMarks, weekShare } from '../lib/pebbles';
import { calm } from '../lib/touch';
import type { HistoryDay, HistoryHabit, HistoryWeek, Quota } from '../lib/types';

/** One request covers a year of weeks: quotas, the year and the calendar all come from it. */
const WEEKS = 52;
/** What is younger than a year is shown from its first week on, but never as a mere scrap */
const LEAST_WEEKS = 12;
/** As many weeks fit into a narrow window with a pebble per day; the calendar has the others */
const NARROW_WEEKS = 16;
const PERIODS = [4, 12, 26, 52];

export function HistoryPage() {
  const { t } = useI18n();
  const { today } = useSession();
  const errorText = useErrorText();
  const [params] = useSearchParams();
  const from = addDays(weekStart(today), -7 * (WEEKS - 1));
  const habits = useHabits();
  const year = useHistory(from, today, null);

  // In the order of the list, what is archived last
  const list = habits.data ?? [];
  const place = new Map([...list.filter((h) => !h.archived_on), ...list.filter((h) => h.archived_on)].map((habit, index) => [habit.id, index]));
  const rows = (year.data?.habits ?? []).filter((habit) => place.has(habit.id)).sort((a, b) => place.get(a.id)! - place.get(b.id)!);
  const weeks = Math.max(LEAST_WEEKS, ...rows.map((habit) => sinceBegun(habit.weeks)));
  const chosen = rows.find((habit) => habit.id === Number(params.get('habit'))) ?? rows[0];

  return (
    <>
      <div className="page-head">
        <h1>{t('history.title')}</h1>
        <p className="subtle">{t('history.intro')}</p>
      </div>
      <OnlineOnly>
        {(habits.isPending || year.isPending) && <p>{t('app.loading')}</p>}
        {year.isError && <p role="alert" className="error">{errorText(year.error)}</p>}
        {habits.isSuccess && year.isSuccess && !chosen && (
          <p className="empty">
            {t('history.empty')} <Link to="/habits">{t('today.createHabit')}</Link>
          </p>
        )}
        {chosen && (
          <>
            <Year habits={rows} chosen={chosen.id} weeks={weeks} />
            <HabitHistory habitId={chosen.id} from={from} weeks={weeks} />
          </>
        )}
      </OnlineOnly>
    </>
  );
}

function sum(weeks: HistoryWeek[]): Quota {
  return weeks.reduce((total, w) => ({ done: total.done + w.done, due: total.due + w.due }), { done: 0, due: 0 });
}

/** How many weeks ago something was due for the first time */
function sinceBegun(weeks: HistoryWeek[]): number {
  const first = weeks.findIndex((week) => week.due > 0);
  return first < 0 ? 0 : weeks.length - first;
}

/** The year of every habit, a bar per week; a row leads to the days of its habit. */
function Year({ habits, chosen, weeks }: { habits: HistoryHabit[]; chosen: number; weeks: number }) {
  const { t, format } = useI18n();
  return (
    <section aria-labelledby="year-heading">
      <h2 id="year-heading" className="group-title">{t('history.year')}</h2>
      <div className="group year">
        <ul className="year-rows">
          {habits.map((habit) => {
            const { done, due } = sum(habit.weeks);
            return (
              <li key={habit.id}>
                <Link
                  to={`?habit=${habit.id}`}
                  replace
                  preventScrollReset
                  aria-current={habit.id === chosen ? 'true' : undefined}
                  style={colorStyle(habit.color)}
                  onClick={showDays}
                >
                  <span className="sr-only">
                    {due > 0 ? t('history.yearLabel', { habit: habit.name, done, due, percent: format.percent(done / due) }) : t('history.yearLabelNone', { habit: habit.name })}
                  </span>
                  <span className="year-name" aria-hidden="true">{habit.name}{habit.archived && <small> {t('week.archived')}</small>}</span>
                  <WeekBars shares={habit.weeks.slice(-weeks).map(weekShare)} />
                  <span className="year-share" aria-hidden="true">{due > 0 ? format.percent(done / due) : '–'}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        <Months weeks={weeks} />
      </div>
    </section>
  );
}

/** The choice changes what is below: bring it into sight, the focus stays on the row. */
function showDays() {
  document.getElementById('habit-heading')?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'nearest' });
}

/** The names of the months along the weeks, for the eyes; rows and days name their own dates */
function Months({ weeks }: { weeks: number }) {
  const { today } = useSession();
  const { format } = useI18n();
  return (
    <p className="months" aria-hidden="true">
      {monthMarks(addDays(weekStart(today), -7 * (weeks - 1)), weeks).map(({ week, date }) => (
        <span key={date} style={{ '--at': week / weeks } as CSSProperties}>{format.monthShort(date)}</span>
      ))}
    </p>
  );
}

function HabitHistory({ habitId, from, weeks }: { habitId: number; from: string; weeks: number }) {
  const { today } = useSession();
  const { t, format } = useI18n();
  const errorText = useErrorText();
  const wide = useMedia(WIDE);
  const history = useHistory(from, today, habitId);
  const habit = history.data?.habits[0];

  if (history.isPending) return <p>{t('app.loading')}</p>;
  if (history.isError) return <p role="alert" className="error">{errorText(history.error)}</p>;
  if (!habit) return null;

  const shown = wide ? weeks : Math.min(weeks, NARROW_WEEKS);
  // The last week ends with today: what comes after it is not history yet
  const dates = Array.from({ length: shown * 7 }, (_, index) => addDays(from, 7 * (WEEKS - shown) + index)).filter((date) => date <= today);
  // A longer period says something new only when there is something in it
  const periods = PERIODS.filter((_, index) => index === 0 || PERIODS[index - 1] < sinceBegun(habit.weeks));

  return (
    <div className="habit-history" style={colorStyle(habit.color)}>
      <section aria-label={habit.name}>
        <h2 id="habit-heading" className="group-title">{t('history.daysOf', { habit: habit.name })}</h2>
        <div className="card">
          <dl className="periods">
            {periods.map((count) => {
              const quota = sum(habit.weeks.slice(-count));
              return (
                <div key={count}>
                  <dt>{t('history.lastWeeks', { count })}</dt>
                  <dd>
                    {quota.due > 0 ? (
                      <><b>{format.percent(quota.done / quota.due)}</b> <span>{t('history.quota', { done: quota.done, due: quota.due })}</span></>
                    ) : (
                      <span>{t('history.nothingDue')}</span>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
          {/* How much a pebble is filled uses today's target; the calendar has the exact amounts */}
          <div className="days-of-year" style={{ '--weeks': shown } as CSSProperties}>
            <PebbleField pebbles={fieldOf(dates, habit.days ?? [], habit.target, habit.at_most ? today : undefined)} />
            <Months weeks={shown} />
          </div>
          <p className="hint">{t('history.daysHint')}</p>
        </div>
      </section>
      <div className="group folds">
        <details>
          <summary>{t('history.calendarNotes')}</summary>
          <Calendar key={habit.id} habit={habit} from={from} />
        </details>
        <WeekTable weeks={habit.weeks.slice(-weeks)} />
      </div>
    </div>
  );
}

function WeekTable({ weeks }: { weeks: HistoryWeek[] }) {
  const { t, format } = useI18n();
  return (
    <details className="week-table">
      <summary>{t('history.trendTable')}</summary>
      <div>
        <table>
          <thead>
            <tr>
              <th scope="col">{t('history.week')}</th>
              <th scope="col">{t('history.done')}</th>
              <th scope="col">{t('history.due')}</th>
            </tr>
          </thead>
          <tbody>
            {weeks.toReversed().map((week) => (
              <tr key={week.week_start}>
                <th scope="row">{format.dateRange(week.week_start, addDays(week.week_start, 6))}</th>
                <td>{week.done}</td>
                <td>{week.due}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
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
  const weeks: string[][] = [];
  for (let day = weekStart(first); day <= last; day = addDays(day, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(day, i)));
  }
  const notes = (habit.days ?? []).filter((day) => day.note && day.date >= first && day.date <= last);
  const canGoBack = addMonths(month, -1) >= monthStart(from);
  const canGoForward = addMonths(month, 1) <= monthStart(today);
  const show = (to: string) => {
    setMonth(to);
    setChosen(null);
  };

  const label = (day: HistoryDay) => {
    let text = t('history.dayLabel', { date: format.longDate(day.date), state: t(stateText({ ...day, at_most: habit.at_most }, today)) });
    if (habit.goal_type === 'quantity' && day.value !== null && day.state !== 'future') {
      text += `, ${t(habit.at_most ? 'history.amountLimit' : 'history.amount', { value: day.value, target: habit.target ?? 1 })}`;
    }
    if (day.note) text += `, ${t('today.hasNote')}`;
    return text;
  };

  return (
    <div className="month">
      <section aria-labelledby="calendar-heading">
        <div className="calendar-head">
          <h3 id="calendar-heading">
            <span className="sr-only">{t('history.calendar')}: </span>{format.monthYear(month)}
          </h3>
          <div className="week-nav">
            <button type="button" className="button icon" aria-label={t('history.previousMonth')} title={t('history.previousMonth')} disabled={!canGoBack} onClick={() => show(addMonths(month, -1))}>
              <ChevronLeftIcon />
            </button>
            <button type="button" className="button icon" aria-label={t('history.nextMonth')} title={t('history.nextMonth')} disabled={!canGoForward} onClick={() => show(addMonths(month, 1))}>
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
                    return <td key={date} aria-hidden={date < first || date > last} />;
                  }
                  return (
                    <td key={date}>
                      <button
                        type="button"
                        className={`calendar-day${day.note ? ' has-note' : ''}${date === today ? ' is-today' : ''}`}
                        aria-label={label(day)}
                        aria-pressed={chosen?.date === date}
                        onClick={() => setChosen(day)}
                      >
                        <span className="calendar-date" aria-hidden="true">{Number(date.slice(8))}</span>
                        <Pebble pebble={dayPebble(day, habit.target, undecided({ ...day, at_most: habit.at_most }, today))} seed={Number(date.slice(8))} />
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="subtle small" aria-live="polite">{chosen ? label(chosen) : t('history.chooseDay')}</p>
      </section>
      <section aria-labelledby="notes-heading">
        <h3 id="notes-heading">{t('history.notes')}</h3>
        {notes.length === 0 && <p className="subtle">{t('history.noNotes')}</p>}
        {notes.length > 0 && (
          <ul className="notes">
            {notes.map((day) => (
              <li key={day.date} className={chosen?.date === day.date ? 'is-chosen' : undefined}>
                <time dateTime={day.date}>{format.longDate(day.date)}</time>
                <p>{day.note}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
