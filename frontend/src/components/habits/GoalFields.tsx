import { useId, useState } from 'react';
import { useT } from '../../i18n/context';
import type { Goal } from '../../hooks/useHabits';
import { MAX_TARGET, START, WAYS, wayOf, type Way } from '../../lib/goals';
import { WeekdayPicker } from './WeekdayPicker';

/** How often, in the words of a person, and only the field that this way needs. */
export function GoalFields({
  value,
  unit,
  onChange,
  onUnitChange,
}: {
  value: Goal;
  unit: string;
  onChange: (goal: Goal) => void;
  onUnitChange: (unit: string) => void;
}) {
  const t = useT();
  const name = useId();
  // Kept apart from the goal: somebody who ticks all seven days still chooses days
  const [way, setWay] = useState(() => wayOf(value));
  const [before] = useState(value);
  const choose = (next: Way) => {
    setWay(next);
    onChange(next === wayOf(before) ? before : START[next]);
  };

  return (
    <>
      <fieldset className="plain">
        <legend>{t('habits.goal')}</legend>
        <div className="chips" role="radiogroup">
          {WAYS.map((one) => (
            <label key={one} className="chip">
              <input type="radio" name={name} checked={way === one} onChange={() => choose(one)} />
              <span>{one === 'weekly_count' ? t('habits.goal.weekly_count', { count: (way === one && value.target) || 5 }) : t(`habits.goal.${one}`)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {value.goal_type !== 'days' && (
        <div className="field-row">
          <label className="field">
            <span>{t(value.at_most ? 'habits.target.limit' : `habits.target.${value.goal_type}`)}</span>
            <input
              type="number"
              inputMode="numeric"
              required
              min={value.at_most ? 0 : 1}
              max={MAX_TARGET[value.goal_type]}
              value={value.target ?? ''}
              onChange={(e) => onChange({ ...value, target: e.target.value === '' ? null : Math.round(Number(e.target.value)) })}
            />
          </label>
          {value.goal_type === 'quantity' && (
            <label className="field">
              <span>{t('habits.unit')}</span>
              <input maxLength={20} value={unit} placeholder={t('habits.unitPlaceholder')} onChange={(e) => onUnitChange(e.target.value)} />
            </label>
          )}
        </div>
      )}
      {way === 'days' && <WeekdayPicker value={value.weekdays} onChange={(weekdays) => onChange({ ...value, weekdays })} />}
    </>
  );
}
