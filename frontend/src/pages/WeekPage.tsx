import { useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { AmountDialog } from '../components/days/AmountDialog';
import { addDays, weekStart } from '../lib/dates';
import { byGroup, colorStyle } from '../lib/habit-style';
import { Legend } from '../components/days/Legend';
import { Pebble } from '../components/days/Pebble';
import { ChevronLeftIcon, ChevronRightIcon } from '../components/Icons';
import { useErrorText, useI18n } from '../i18n/context';
import type { Translate } from '../i18n/core';
import type { Day, HabitDays } from '../lib/types';
import { stateText, undecided } from '../lib/limits';
import { dayPebble } from '../lib/pebbles';
import { weekFigures, type WeekFigures } from '../lib/week-figures';
import { setDay, useDays } from '../hooks/useDays';
import { useSession } from '../hooks/useSession';

export function WeekPage() {
  const { today } = useSession();
  const { t, format } = useI18n();
  const errorText = useErrorText();
  const currentWeek = weekStart(today);
  const [start, setStart] = useState(currentWeek);
  const end = addDays(start, 6);
  const days = useDays(start, end);
  const [active, setActive] = useState<[number, number]>([0, 0]);
  const gridRef = useRef<HTMLDivElement>(null);
  const previousRef = useRef<HTMLButtonElement>(null);

  const [amountFor, setAmountFor] = useState<{ habit: HabitDays; day: Day } | null>(null);

  const dates = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const sections = byGroup(days.data?.habits ?? [], days.data?.groups ?? []);
  const showGroupNames = sections.some((section) => section.id !== null);
  // Flat order for keyboard navigation across groups
  const habits = sections.flatMap((section) => section.items);
  const figures = weekFigures(habits, today);
  const now = dates.indexOf(today);

  const focusCell = (row: number, col: number) => {
    const r = Math.max(0, Math.min(habits.length - 1, row));
    const c = Math.max(0, Math.min(6, col));
    setActive([r, c]);
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-cell="${r}-${c}"]`)?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const [r, c] = active;
    const moves: Record<string, [number, number]> = {
      ArrowUp: [r - 1, c],
      ArrowDown: [r + 1, c],
      ArrowLeft: [r, c - 1],
      ArrowRight: [r, c + 1],
      Home: [r, 0],
      End: [r, 6],
    };
    const target = moves[event.key];
    if (target && (event.target as HTMLElement).dataset.cell) {
      event.preventDefault();
      focusCell(...target);
    }
  };

  const toggle = (habit: HabitDays, day: Day) => {
    if (day.state === 'future') return;
    if (day.goal_type === 'quantity') setAmountFor({ habit, day });
    else setDay(habit.id, day.date, !day.done, day.version);
  };

  const quotaText = (habit: HabitDays) => {
    if (habit.goal_type === 'weekly_count' && habit.week && start === currentWeek) {
      return t('week.weekQuota', { done: habit.week.done, target: habit.week.target });
    }
    return habit.quota.due > 0 ? t('week.quota', { done: habit.quota.done, due: habit.quota.due }) : t('week.nothingDue');
  };

  const cellLabel = (habit: HabitDays, day: Day, c: number) => {
    const dayText = `${format.weekdayLong(c)} ${format.shortDate(day.date)}`;
    const state = t(stateText(day, today));
    const base =
      day.goal_type === 'quantity' && day.state !== 'future'
        ? t(day.at_most ? 'week.cellLimit' : 'week.cellValue', { habit: habit.name, day: dayText, value: day.value ?? 0, target: day.target ?? 1, state })
        : t('week.cellLabel', { habit: habit.name, day: dayText, state });
    return (
      base +
      (day.note ? t('week.cellNote') : '') +
      (day.conflict ? t('week.cellConflict') : day.pending ? t('week.cellPending') : '')
    );
  };

  return (
    <>
      <div className="page-head stands week-head">
        <div>
          <p className="subtle">{format.dateRange(start, end)}</p>
          {/* How the week stands is the headline, as on Today */}
          <h1 data-title={t('week.title')}>
            {figures.due > 0 ? <><span className="sr-only">{t('week.title')}: </span>{t('week.quota', { done: figures.done, due: figures.due })}</> : t('week.title')}
          </h1>
        </div>
        <div className="week-nav" role="group" aria-label={t('week.choose')}>
          <button type="button" ref={previousRef} className="button icon" aria-label={t('week.previous')} title={t('week.previous')} onClick={() => setStart(addDays(start, -7))}>
            <ChevronLeftIcon />
          </button>
          {start !== currentWeek && (
            <button
              type="button"
              className="button"
              onClick={() => {
                setStart(currentWeek);
                // This button is gone then
                previousRef.current?.focus();
              }}
            >
              {t('week.current')}
            </button>
          )}
          <button
            type="button"
            className="button icon"
            aria-label={t('week.next')}
            title={t('week.next')}
            disabled={start >= currentWeek}
            onClick={() => setStart(addDays(start, 7))}
          >
            <ChevronRightIcon />
          </button>
        </div>
        {habits.length > 0 && <p className="says">{sentence(figures, start === currentWeek, t)}</p>}
      </div>

      {days.data?.offline && (
        <p className="subtle" role="status">{t('week.offline')}</p>
      )}
      {days.isPending && <p>{t('app.loading')}</p>}
      {days.isError && !days.data && <p role="alert" className="error">{errorText(days.error)}</p>}
      {days.isSuccess && habits.length === 0 && (
        <p className="empty">
          {t('week.empty')} <Link to="/habits">{t('today.createHabit')}</Link>
        </p>
      )}

      {habits.length > 0 && (
        <div
          className="week-grid"
          role="grid"
          aria-label={t('week.gridLabel', { date: format.longDate(start) })}
          aria-describedby="week-help"
          ref={gridRef}
          onKeyDown={onKeyDown}
        >
          <div role="row" className="week-row week-columns">
            <span role="columnheader" className="week-name">{t('week.habit')}</span>
            {dates.map((date, i) => (
              <span
                role="columnheader"
                key={date}
                className={date === today ? 'week-day is-today' : 'week-day'}
                aria-label={format.longDate(date)}
              >
                <small>{format.weekdayShort(i)}</small>
                {Number(date.slice(8))}
              </span>
            ))}
            <span role="columnheader" className="quota">{t('week.quotaHead')}</span>
          </div>
          {sections.map((section) => (
            <div role="rowgroup" key={section.id ?? 'none'}>
              {showGroupNames && (
                <div role="row" className="week-group">
                  <span role="rowheader" aria-colspan={9}>
                    {section.name ?? t('week.groupOther')}
                  </span>
                </div>
              )}
              {section.items.map((habit) => {
                const r = habits.indexOf(habit);
                return (
                  <div role="row" className="week-row" key={habit.id} style={colorStyle(habit.color)}>
                    <span role="rowheader" className="week-name">
                      {habit.name}
                      {habit.archived && <small> {t('week.archived')}</small>}
                    </span>
                    {habit.days.map((day, c) => (
                      <span role="gridcell" key={day.date} className={day.date === today ? 'is-today' : undefined} style={{ '--day': c } as CSSProperties}>
                        <button
                          type="button"
                          data-cell={`${r}-${c}`}
                          className={`cell state-${day.state}${day.pending ? ' is-pending' : ''}${day.conflict ? ' is-conflict' : ''}${day.note ? ' has-note' : ''}`}
                          tabIndex={active[0] === r && active[1] === c ? 0 : -1}
                          aria-pressed={day.state === 'future' || day.goal_type === 'quantity' ? undefined : day.done}
                          aria-haspopup={day.goal_type === 'quantity' && day.state !== 'future' ? 'dialog' : undefined}
                          aria-disabled={day.state === 'future'}
                          aria-label={cellLabel(habit, day, c)}
                          title={
                            (day.pending
                              ? t('week.cellPendingTitle', { state: t(stateText(day, today)) })
                              : t(stateText(day, today))) + (day.note ? ` – ${day.note}` : '')
                          }
                          onFocus={() => setActive([r, c])}
                          onClick={() => toggle(habit, day)}
                        >
                          <Pebble pebble={dayPebble(day, day.target, undecided(day, today))} seed={habit.id + c} rises={day.goal_type === 'quantity'} />
                        </button>
                      </span>
                    ))}
                    <span role="gridcell" className="quota">{quotaText(habit)}</span>
                  </div>
                );
              })}
            </div>
          ))}
          <div role="row" className="week-row week-sum">
            <span role="rowheader" className="week-name">{t('week.perDay')}</span>
            {dates.map((date, i) => {
              const ahead = date > today;
              const count = figures.perDay[i] ?? 0;
              return (
                <span role="gridcell" key={date} className={date === today ? 'week-day is-today' : 'week-day'}>
                  <span className="sr-only">{ahead ? t('week.dayAhead', { day: format.weekdayLong(i) }) : t('week.dayCount', { day: format.weekdayLong(i), count })}</span>
                  <span className={ahead ? 'ahead' : undefined} aria-hidden="true">{ahead ? '–' : count}</span>
                </span>
              );
            })}
            <span role="gridcell" className="quota">
              <span className="sr-only">{t('week.total')}: </span>{t('week.quota', { done: figures.done, due: figures.due })}
            </span>
          </div>
          {now >= 0 && <span className="now-ground" style={{ '--now': now } as CSSProperties} aria-hidden="true" />}
        </div>
      )}
      {habits.length > 0 && (
        <>
          <Legend present={new Set(habits.flatMap((habit) => habit.days.map((day) => day.state)))} />
          <details className="how">
            <summary>{t('week.how')}</summary>
            <p id="week-help" className="subtle small">{t('week.help')}</p>
          </details>
        </>
      )}
      {amountFor && (
        <AmountDialog
          habitName={amountFor.habit.name}
          date={amountFor.day.date}
          value={amountFor.day.value ?? 0}
          target={amountFor.day.target ?? 1}
          atMost={amountFor.day.at_most}
          unit={amountFor.habit.unit}
          onSave={(value) => setDay(amountFor.habit.id, amountFor.day.date, { value }, amountFor.day.version)}
          onClose={() => setAmountFor(null)}
        />
      )}
    </>
  );
}

/** What the numbers say, and no more: what stayed open before today, and what is open today. */
function sentence(week: WeekFigures, current: boolean, t: Translate): string {
  if (!current) return week.due === 0 ? t('week.nothingDuePast') : week.missed > 0 ? t('week.missed', { count: week.missed }) : t('week.nothingMissedPast');
  const parts = [
    week.missed > 0 ? t('week.missedSoFar', { count: week.missed }) : week.begun && t('week.nothingMissed'),
    week.openToday > 0 ? t('week.openToday', { count: week.openToday }) : week.doneToday > 0 && t('week.allDoneToday'),
  ].filter(Boolean);
  return parts.join(' ') || t('week.nothingDueYet');
}
