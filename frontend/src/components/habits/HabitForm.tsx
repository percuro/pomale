import { useState, type FormEvent } from 'react';
import { useGroups } from '../../hooks/useGroups';
import { useHabitAction, type Goal } from '../../hooks/useHabits';
import { useSession } from '../../hooks/useSession';
import { useErrorText, useI18n } from '../../i18n/context';
import { goalValid, sameGoal } from '../../lib/goals';
import { normalizeTimes, sameTimes, timesValid } from '../../lib/reminder-times';
import type { Habit, HabitColor } from '../../lib/types';
import { ColorPicker } from './ColorPicker';
import { GoalFields } from './GoalFields';
import { ReminderTimes } from './ReminderTimes';

const DAILY: Goal = { goal_type: 'days', target: null, weekdays: 127 };

/** A new habit asks for its name and its goal; the rest waits behind one line. An existing one shows all of it. */
export function HabitForm({ habit, onDone }: { habit?: Habit; onDone: (name: string) => void }) {
  const { today } = useSession();
  const { t } = useI18n();
  const errorText = useErrorText();
  const action = useHabitAction();
  const current: Goal = habit ? { goal_type: habit.goal_type, target: habit.target, weekdays: habit.weekdays } : DAILY;
  const [name, setName] = useState(habit?.name ?? '');
  const [cue, setCue] = useState(habit?.cue ?? '');
  const [goal, setGoal] = useState(current);
  const [unit, setUnit] = useState(habit?.unit ?? '');
  const [color, setColor] = useState<HabitColor | null>(habit?.color ?? null);
  const [groupId, setGroupId] = useState<number | null>(habit?.group_id ?? null);
  const [reminders, setReminders] = useState(habit?.reminders ?? []);
  /** The first day of a new habit, or of a changed goal */
  const [from, setFrom] = useState(today);
  const valid = goalValid(goal) && timesValid(reminders);
  const goalChanged = !!habit && !sameGoal(goal, current);

  const save = async () => {
    const details = { name, cue: cue || null, color, group_id: groupId, reminders: normalizeTimes(reminders) };
    const counted = goal.goal_type === 'quantity' ? unit || null : null;
    if (!habit) {
      await action.mutateAsync({ type: 'create', body: { ...details, ...goal, unit: counted, start_on: from } });
      return;
    }
    const body = { ...details, unit: goal.goal_type === 'quantity' ? counted : habit.unit };
    const changed =
      body.name !== habit.name ||
      body.cue !== habit.cue ||
      body.unit !== habit.unit ||
      body.color !== habit.color ||
      body.group_id !== habit.group_id ||
      !sameTimes(body.reminders, habit.reminders);
    if (changed) await action.mutateAsync({ type: 'update', id: habit.id, body });
    if (goalChanged) await action.mutateAsync({ type: 'schedule', id: habit.id, body: { ...goal, valid_from: from } });
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!valid) return;
    try {
      await save();
      onDone(name.trim());
    } catch {
      // action.error is shown below
    }
  };

  const rest = (
    <>
      <ColorPicker value={color} onChange={setColor} />
      <GroupSelect value={groupId} onChange={setGroupId} />
      <ReminderTimes value={reminders} onChange={setReminders} />
    </>
  );
  return (
    <form className="form" onSubmit={(event) => void submit(event)}>
      <label className="field">
        <span>{t('habits.name')}</span>
        <input required maxLength={120} value={name} placeholder={t('habits.namePlaceholder')} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="field">
        <span>{t('habits.cue')}</span>
        <input maxLength={200} value={cue} placeholder={t('habits.cuePlaceholder')} onChange={(e) => setCue(e.target.value)} />
      </label>
      <GoalFields value={goal} unit={unit} onChange={setGoal} onUnitChange={setUnit} />
      {goalChanged && (
        <label className="field">
          <span>{t('habits.newPlanFrom')}</span>
          <input type="date" required value={from} onChange={(e) => setFrom(e.target.value)} />
          <small className="subtle">{t('habits.newPlanHint')}</small>
        </label>
      )}
      {habit ? rest : (
        <details className="more">
          <summary>{t('habits.more')}</summary>
          <div className="form">
            {rest}
            <label className="field">
              <span>{t('habits.startsOn')}</span>
              <input type="date" required value={from} onChange={(e) => setFrom(e.target.value)} />
            </label>
          </div>
        </details>
      )}
      {action.isError && <p className="error m-0" role="alert">{errorText(action.error)}</p>}
      <button type="submit" className="button primary" disabled={action.isPending || !valid}>
        {t(habit ? 'common.save' : 'habits.create')}
      </button>
    </form>
  );
}

function GroupSelect({ value, onChange }: { value: number | null; onChange: (id: number | null) => void }) {
  const { t } = useI18n();
  const groups = useGroups().data ?? [];
  if (groups.length === 0) return null;
  return (
    <label className="field">
      <span>{t('habits.group')}</span>
      <select value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
        <option value="">{t('habits.group.none')}</option>
        {groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
      </select>
    </label>
  );
}
