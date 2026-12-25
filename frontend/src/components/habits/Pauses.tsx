import { useState, type FormEvent } from 'react';
import { useGroupAction, usePauses } from '../../hooks/useGroups';
import { useSession } from '../../hooks/useSession';
import { useErrorText, useI18n } from '../../i18n/context';
import type { Habit } from '../../lib/types';

/** Holidays and days in bed: not due, so they never lower the quota. */
export function Pauses({ habits }: { habits: Habit[] }) {
  const { t, format } = useI18n();
  const errorText = useErrorText();
  const pauses = usePauses();
  const action = useGroupAction();
  const names = new Map(habits.map((habit) => [habit.id, habit.name]));
  return (
    <>
      {pauses.isSuccess && pauses.data.length === 0 && <p className="subtle m-0">{t('pauses.empty')}</p>}
      {!!pauses.data?.length && (
        <ul className="list">
          {pauses.data.map((pause) => {
            const range = format.dateRange(pause.start_on, pause.end_on);
            const whose = pause.habit_id === null ? t('pauses.all') : (names.get(pause.habit_id) ?? '…');
            return (
              <li key={pause.id} className="row wrap">
                <span className="main">
                  <span className="title">{range}</span>
                  <span className="meta">{[whose, pause.reason].filter(Boolean).join(' · ')}</span>
                </span>
                <button
                  type="button"
                  className="button small"
                  disabled={action.isPending}
                  aria-label={t('pauses.deleteLabel', { range })}
                  onClick={() => action.mutate({ type: 'deletePause', id: pause.id })}
                >
                  {t('pauses.delete')}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {action.isError && <p className="error" role="alert">{errorText(action.error)}</p>}
      <NewPause habits={habits.filter((habit) => !habit.archived_on)} />
    </>
  );
}

function NewPause({ habits }: { habits: Habit[] }) {
  const { today } = useSession();
  const { t } = useI18n();
  const errorText = useErrorText();
  const action = useGroupAction();
  const [habitId, setHabitId] = useState<number | null>(null);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [reason, setReason] = useState('');
  const add = (event: FormEvent) => {
    event.preventDefault();
    action.mutate(
      { type: 'createPause', body: { habit_id: habitId, start_on: from, end_on: to, reason: reason || null } },
      { onSuccess: () => setReason('') },
    );
  };
  return (
    <section className="aside" aria-labelledby="new-pause-heading">
      <h3 id="new-pause-heading">{t('pauses.new')}</h3>
      <form className="form" onSubmit={add}>
        <div className="field-row">
          <label className="field">
            <span>{t('pauses.from')}</span>
            <input type="date" required value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="field">
            <span>{t('pauses.to')}</span>
            <input type="date" required min={from} value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
        </div>
        <label className="field">
          <span>{t('pauses.for')}</span>
          <select value={habitId ?? ''} onChange={(e) => setHabitId(e.target.value ? Number(e.target.value) : null)}>
            <option value="">{t('pauses.all')}</option>
            {habits.map((habit) => <option key={habit.id} value={habit.id}>{habit.name}</option>)}
          </select>
        </label>
        <label className="field">
          <span>{t('pauses.reason')}</span>
          <input maxLength={80} value={reason} placeholder={t('pauses.reasonPlaceholder')} onChange={(e) => setReason(e.target.value)} />
        </label>
        {action.isError && <p className="error m-0" role="alert">{errorText(action.error)}</p>}
        <button type="submit" className="button primary" disabled={action.isPending}>{t('pauses.add')}</button>
      </form>
    </section>
  );
}
