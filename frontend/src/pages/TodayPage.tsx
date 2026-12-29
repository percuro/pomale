import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { loadChunk } from '../app/lazy';
import { addDays, dayEndTime, weekStart } from '../lib/dates';
import { byGroup, colorStyle } from '../lib/habit-style';
import { amountText, stateText, undecided } from '../lib/limits';
import { dayPebble } from '../lib/pebbles';
import type { Paused } from '../components/days/PauseNotice';
import { Pebble } from '../components/days/Pebble';
import { WeekPebbles } from '../components/days/WeekPebbles';
import { MinusIcon, MoreIcon, PlusIcon, UndoIcon } from '../components/Icons';
import { useErrorText, useI18n } from '../i18n/context';
import type { Translate } from '../i18n/core';
import type { Day, HabitDays } from '../lib/types';
import { setDay, useDays } from '../hooks/useDays';
import { useOnline } from '../hooks/useOnline';
import { useSession } from '../hooks/useSession';

// Not needed to check off: loaded when asked for
const HabitDaySheet = lazy(() => loadChunk(() => import('../components/days/HabitDaySheet')).then((m) => ({ default: m.HabitDaySheet })));
const PauseNotice = lazy(() => loadChunk(() => import('../components/days/PauseNotice')).then((m) => ({ default: m.PauseNotice })));
const WelcomeBack = lazy(() => loadChunk(() => import('../components/days/WelcomeBack')).then((m) => ({ default: m.WelcomeBack })));

interface Row {
  habit: HabitDays;
  day: Day;
}

type Section = 'main' | 'doneThisWeek' | 'paused' | 'unplanned';

/** Where a habit appears today. Rows never jump while checking off: a weekly goal
 *  reached today stays in the main list; only on later days it moves to "done this week". */
function sectionOf({ habit, day }: Row): Section {
  if (day.paused && (day.at_most || (!day.done && !day.value))) return 'paused';
  if (habit.goal_type === 'weekly_count' && day.goal_type === 'weekly_count') {
    const week = habit.week;
    if (!day.planned) return 'unplanned';
    if (week && week.target > 0 && week.done >= week.target && !day.done) return 'doneThisWeek';
    return 'main';
  }
  return day.planned ? 'main' : 'unplanned';
}

export function TodayPage() {
  const { me, today, beforeDayEnd } = useSession();
  const { t, format } = useI18n();
  const errorText = useErrorText();
  // Load the whole week: shares the offline cache with the week view, keeps working
  // across midnight while offline, and weekly goals need their week
  const start = weekStart(today);
  const days = useDays(start, addDays(start, 6));
  /** The habit whose sheet is open */
  const [chosen, setChosen] = useState<number | null>(null);
  const [paused, setPaused] = useState<Paused | null>(null);
  const online = useOnline();
  // Sent within milliseconds when the server answers: only say so when it takes longer
  const slow = useSlow(days.data?.habits.some((habit) => habit.days.some((day) => day.pending)) ?? false);

  if (days.isPending) return <p>{t('app.loading')}</p>;
  if (!days.data) {
    return (
      <p role="alert" className="error">
        {days.error instanceof TypeError ? t('today.offlineNoData') : errorText(days.error)}
      </p>
    );
  }

  const rows = days.data.habits
    .filter((habit) => !habit.archived)
    .map((habit) => ({ habit, day: habit.days.find((d) => d.date === today) }))
    .filter((row): row is Row => Boolean(row.day));
  const bySection = (section: Section) => rows.filter((row) => sectionOf(row) === section);
  const main = bySection('main');
  const groups = byGroup(
    main.map((row) => ({ ...row, group_id: row.habit.group_id })),
    days.data.groups,
  );
  const showGroupNames = groups.some((group) => group.id !== null);
  const aside = (['doneThisWeek', 'unplanned', 'paused'] as const).map((section) => ({ section, items: bySection(section) }));

  const chosenRow = rows.find((row) => row.habit.id === chosen);
  const headline = sentence(main, today, t);

  const rowProps = { today, onMore: setChosen, showPending: slow || !online };

  return (
    <div className="today">
      <div className="page-head stands today-head">
        <p className="subtle">{format.longDate(today)}</p>
        {/* How the day stands is the headline; "Today" stays in the name of the page and of the window */}
        <h1 data-title={t('today.title')}>
          {rows.length > 0 && headline ? <><span className="sr-only">{t('today.title')}: </span>{headline}</> : t('today.title')}
        </h1>
        {/* After midnight it still says "yesterday's" date: say why */}
        {beforeDayEnd && <p className="subtle small">{t('today.dayRunsUntil', { time: dayEndTime(me.day_end_hour) })}</p>}
        {rows.length > 0 && <WeekPebbles habits={rows.map((row) => row.habit)} today={today} />}
      </div>

      <div className="today-lists">
      <Suspense fallback={null}>
        {paused && <PauseNotice paused={paused} onGone={() => setPaused(null)} />}
        {days.data.quiet_since && !paused && <WelcomeBack since={days.data.quiet_since} onPaused={setPaused} />}
      </Suspense>
      {rows.length === 0 && (
        <p className="empty">
          {t('today.empty')} <Link to="/habits">{t('today.createHabit')}</Link>
        </p>
      )}

      {groups.map((group) => (
        <section key={group.id ?? 'none'} className="today-group" aria-label={group.name ?? t('today.otherGroup')}>
          {showGroupNames && <h2 className="group-title">{group.name ?? t('today.otherGroup')}</h2>}
          <ul className="group">
            {group.items.map((row) => (
              <TodayRow key={row.habit.id} {...row} {...rowProps} />
            ))}
          </ul>
        </section>
      ))}

      {aside.map(({ section, items }) => {
        if (!items.length) return null;
        const title = {
          doneThisWeek: t('today.doneThisWeek', { count: items.length }),
          unplanned: t('today.unplanned', { count: items.length }),
          paused: t('today.pausedSection', { count: items.length }),
        }[section];
        return (
          <details className="unplanned" key={section}>
            <summary>{title}</summary>
            <ul className="group">
              {items.map((row) => (
                <TodayRow key={row.habit.id} {...row} {...rowProps} />
              ))}
            </ul>
          </details>
        );
      })}

      </div>

      <Suspense fallback={null}>
        {chosenRow && <HabitDaySheet key={chosenRow.habit.id} {...chosenRow} onPaused={setPaused} onClose={() => setChosen(null)} />}
      </Suspense>
    </div>
  );
}

/** The day in a few words; what is begun is seen in its pebble. A limit is nothing one could finish. */
function sentence(rows: Row[], today: string, t: Translate): string | null {
  const due = rows.filter((row) => !row.day.at_most);
  if (due.length > 0) {
    const open = due.filter((row) => !row.day.done).length;
    return open === 0 ? t('today.allDone') : t('today.left', { count: open });
  }
  if (rows.length === 0) return t('today.nothingDue');
  return rows.every((row) => undecided(row.day, today)) ? t('state.limitSoFar') : null;
}

/**
 * A row that is done with a tap anywhere on it. A second tap changes nothing: taking it back has its
 * own button, so a day is never undone by accident. A limit has nothing to finish: there only more and less.
 */
function TodayRow({ habit, day, today, onMore, showPending }: Row & { today: string; onMore: (habitId: number) => void; showPending: boolean }) {
  const { t } = useI18n();
  const quantity = day.goal_type === 'quantity';
  const value = day.value ?? 0;
  const target = day.target ?? 1;
  const amount = quantity
    ? t(...amountText(day, habit.unit))
    : habit.week && day.goal_type === 'weekly_count'
      ? t('today.weekProgress', { done: habit.week.done, target: habit.week.target })
      : null;

  const change = (next: boolean | number) => {
    setDay(habit.id, day.date, typeof next === 'number' ? { value: Math.max(0, Math.min(9999, next)) } : next, day.version);
  };
  const finish = () => {
    if (quantity ? value < target : !day.done) change(quantity ? target : true);
  };

  const inside = (
    <>
      <Pebble pebble={dayPebble(day, day.target, undecided(day, today))} seed={habit.id} rises={quantity} />
      <span className="main">
        <span className="title">{habit.name}</span>
        {habit.cue && <span className="meta">{habit.cue}</span>}
        {amount && <span className="meta">{amount}</span>}
        {/* Whoever does not see it reads it in the sheet of the row, whose button says that there is one */}
        {day.note && <span className="meta note" aria-hidden="true">{day.note}</span>}
        {/* The pebble shows it, this says it */}
        <span className="sr-only">{t(stateText(day, today))}</span>
        {day.conflict ? (
          <span className="meta pending">{t('today.conflict')}</span>
        ) : (
          day.pending && showPending && <span className="meta pending">{t('today.pending')}</span>
        )}
        {/* The name of the button contains what is visible, then says what a tap does */}
        {quantity && !day.at_most && <span className="sr-only">{t('today.reach', { name: habit.name })}</span>}
      </span>
    </>
  );

  return (
    <li className={`today-row${quantity ? ' quantity' : ''} state-${day.state}`} style={colorStyle(habit.color)}>
      {day.at_most ? (
        <div className="row">{inside}</div>
      ) : (
        <button type="button" className={day.done ? 'row today-main done' : 'row today-main'} aria-pressed={day.done} onClick={finish}>{inside}</button>
      )}
      {quantity ? (
        <div className="stepper" role="group" aria-label={amount ?? undefined}>
          <button type="button" className="button icon" aria-label={t('today.less', { name: habit.name })} disabled={value <= 0} onClick={() => change(value - 1)}>
            <MinusIcon />
          </button>
          <span className="stepper-value sr-only" aria-live="polite">{value}</span>
          <button type="button" className="button icon" aria-label={t('today.more', { name: habit.name })} onClick={() => change(value + 1)}>
            <PlusIcon />
          </button>
        </div>
      ) : (
        /* Space stays reserved so the row does not jump when checking off */
        <button type="button" className="icon-button undo" hidden={!day.done} aria-label={t('today.undoLabel', { name: habit.name })} title={t('today.undo')} onClick={() => change(false)}>
          <UndoIcon />
        </button>
      )}
      <button
        type="button"
        className="icon-button row-more"
        aria-label={t('today.menuLabel', { name: habit.name }) + (day.note ? ` (${t('today.hasNote')})` : '')}
        onClick={() => onMore(habit.id)}
      >
        <MoreIcon />
      </button>
    </li>
  );
}

/** True once `active` has lasted a second. */
function useSlow(active: boolean): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => setSlow(true), 1000);
    return () => {
      window.clearTimeout(timer);
      setSlow(false);
    };
  }, [active]);
  return active && slow;
}
