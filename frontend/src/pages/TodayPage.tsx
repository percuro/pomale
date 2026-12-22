import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { NoteDialog } from '../components/days/NoteDialog';
import { addDays, dayEndTime, weekStart } from '../lib/dates';
import { byGroup, colorStyle } from '../lib/habit-style';
import { ProgressRing } from '../components/days/ProgressRing';
import { StateIcon } from '../components/days/StateIcon';
import { MinusIcon, PencilIcon, PlusIcon, UndoIcon } from '../components/Icons';
import { useErrorText, useI18n } from '../i18n/context';
import type { Translate } from '../i18n/core';
import { sparks } from '../lib/touch';
import type { Day, HabitDays } from '../lib/types';
import { setDay, useDays } from '../hooks/useDays';
import { useOnline } from '../hooks/useOnline';
import { useSession } from '../hooks/useSession';

interface Row {
  habit: HabitDays;
  day: Day;
}

type Section = 'main' | 'doneThisWeek' | 'paused' | 'unplanned';

/** Where a habit appears today. Rows never jump while checking off: a weekly goal
 *  reached today stays in the main list; only on later days it moves to "done this week". */
function sectionOf({ habit, day }: Row): Section {
  if (day.paused && !day.done && !(day.value && day.value > 0)) return 'paused';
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
  const [noteFor, setNoteFor] = useState<Row | null>(null);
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
  const doneCount = main.filter((row) => row.day.done).length;
  const groups = byGroup(
    main.map((row) => ({ ...row, group_id: row.habit.group_id })),
    days.data.groups,
  );
  const showGroupNames = groups.some((group) => group.id !== null);

  const finished = main.length > 0 && doneCount === main.length;
  const rowProps = { onNote: setNoteFor, showPending: slow || !online };

  return (
    <div className="today">
      <div className="page-head today-head">
        {main.length > 0 && (
          <ProgressRing done={doneCount} total={main.length} finished={finished}>
            <span className="sr-only">{t('today.progress', { done: doneCount, total: main.length })}</span>
            <b aria-hidden="true">{doneCount}</b>
            <small aria-hidden="true">{t('figure.of', { total: main.length })}</small>
          </ProgressRing>
        )}
        <div>
          <h1>{t('today.title')}</h1>
          <p className="subtle">{format.longDate(today)}</p>
          {rows.length > 0 && <p className="says">{sentence(main, t)}</p>}
          {/* After midnight it still says "yesterday's" date: say why */}
          {beforeDayEnd && <p className="subtle small">{t('today.dayRunsUntil', { time: dayEndTime(me.day_end_hour) })}</p>}
        </div>
      </div>

      <div className="today-lists">
      {rows.length === 0 && (
        <p className="empty">
          {t('today.empty')} <Link to="/habits">{t('today.createHabit')}</Link>
        </p>
      )}

      {groups.map((group) => (
        <section key={group.id ?? 'none'} className="today-group" aria-label={group.name ?? t('today.otherGroup')}>
          {showGroupNames && <h2 className="group-title">{group.name ?? t('today.otherGroup')}</h2>}
          <ul className="group today-list">
            {group.items.map((row) => (
              <TodayRow key={row.habit.id} {...row} {...rowProps} />
            ))}
          </ul>
        </section>
      ))}

      {(['doneThisWeek', 'unplanned', 'paused'] as const).map((section) => {
        const items = bySection(section);
        if (!items.length) return null;
        const title = {
          doneThisWeek: t('today.doneThisWeek', { count: items.length }),
          unplanned: t('today.unplanned', { count: items.length }),
          paused: t('today.pausedSection', { count: items.length }),
        }[section];
        return (
          <details className="unplanned" key={section}>
            <summary>{title}</summary>
            <ul className="group today-list">
              {items.map((row) => (
                <TodayRow key={row.habit.id} {...row} {...rowProps} />
              ))}
            </ul>
          </details>
        );
      })}

      </div>

      {noteFor && (
        <NoteDialog
          habitId={noteFor.habit.id}
          habitName={noteFor.habit.name}
          date={today}
          note={noteFor.day.note}
          onClose={() => setNoteFor(null)}
        />
      )}
    </div>
  );
}

/** The day in one sentence: what is still open, and how much of that is begun. */
function sentence(rows: Row[], t: Translate): string {
  const open = rows.filter((row) => !row.day.done);
  const started = open.filter((row) => row.day.state === 'partial').length;
  if (rows.length === 0) return t('today.nothingDue');
  if (open.length === 0) return t('today.allDone', { count: rows.length });
  if (started > 0) return t('today.leftStarted', { count: open.length, started });
  return open.length === rows.length ? t('today.allOpen', { count: rows.length }) : t('today.left', { count: open.length });
}

/**
 * A row that is done with a tap anywhere on it. A second tap changes nothing: taking it back has its
 * own button, so a day is never undone by accident.
 */
function TodayRow({ habit, day, onNote, showPending }: Row & { onNote: (row: Row) => void; showPending: boolean }) {
  const { t } = useI18n();
  const row = useRef<HTMLLIElement>(null);
  const quantity = day.goal_type === 'quantity';
  const value = day.value ?? 0;
  const target = day.target ?? 1;
  const amount = quantity
    ? habit.unit
      ? t('today.amountUnit', { value, target, unit: habit.unit })
      : t('today.amount', { value, target })
    : habit.week && day.goal_type === 'weekly_count'
      ? t('today.weekProgress', { done: habit.week.done, target: habit.week.target })
      : null;

  // The line keeps room for the longest word it can turn into, so a tap never changes the height of a row
  const longest = quantity ? 'partial' : day.planned ? 'done' : 'extra_done';

  const change = (next: boolean | number) => {
    const done = typeof next === 'number' ? next >= target : next;
    const ring = row.current?.querySelector('.state-icon');
    if (done && !day.done && ring) sparks(ring);
    setDay(habit.id, day.date, typeof next === 'number' ? { value: Math.max(0, Math.min(9999, next)) } : next, day.version);
  };
  const finish = () => {
    if (quantity ? value < target : !day.done) change(quantity ? target : true);
  };

  return (
    <li ref={row} className={`today-row${quantity ? ' quantity' : ''} state-${day.state}`} style={colorStyle(habit.color)}>
      <button type="button" className={day.done ? 'row today-main done' : 'row today-main'} aria-pressed={day.done} onClick={finish}>
        <StateIcon state={day.state} value={day.value} target={day.target} />
        <span className="main">
          <span className="title today-name">{habit.name}</span>
          {habit.cue && <span className="meta">{habit.cue}</span>}
          <span className="meta">
            {amount && <><span className="today-amount">{amount}</span> · </>}
            <span className="state-word" data-room={t(`state.${longest}`)}>{t(`state.${day.state}`)}</span>
            {day.conflict ? (
              <span className="pending"> · {t('today.conflict')}</span>
            ) : (
              day.pending && showPending && <span className="pending"> · {t('today.pending')}</span>
            )}
          </span>
          {/* The name of the button contains what is visible, then says what a tap does */}
          {quantity && <span className="sr-only">{t('today.reach', { name: habit.name })}</span>}
        </span>
      </button>
      {quantity ? (
        <div className="stepper" role="group" aria-label={amount ?? undefined}>
          <button type="button" className="button icon" aria-label={t('today.less', { name: habit.name })} disabled={value <= 0} onClick={() => change(value - 1)}>
            <MinusIcon />
          </button>
          <span className="stepper-value" aria-live="polite">{value}</span>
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
        className={`icon-button note-button${day.note ? ' has-note' : ''}`}
        aria-label={t('today.noteLabel', { name: habit.name }) + (day.note ? ` (${t('today.hasNote')})` : '')}
        title={day.note ?? t('today.note')}
        onClick={() => onNote({ habit, day })}
      >
        <PencilIcon />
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
