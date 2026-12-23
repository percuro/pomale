import type { DayState, GoalType, HabitColor } from '../../lib/types';
import { dayPatch } from '../../lib/weave';
import { Weave } from './Weave';

const CHECK = 'M5 12.5l4.5 4.5L19 7.5';
const PLUS = 'M12 5v14M5 12h14';

interface Props {
  habit: { id: number; color: HabitColor | null; goal_type: GoalType };
  day: { state: DayState; value: number | null };
  target: number | null;
}

/**
 * One day as a swatch: bare threads when open, woven up to the amount, whole with a stitched mark
 * when done. Decoration only: the state is always written or named next to it
 * (t(`state.${state}`)). The mark is always there and only drawn when done (styles/app.css), so it
 * appears when a day is checked off, not when a page opens.
 */
export function StateIcon({ habit, day, target }: Props) {
  const mark = day.state === 'extra_done' ? PLUS : CHECK;
  return (
    <span className={`state-icon is-${day.state}`} aria-hidden="true">
      <Weave habitId={habit.id} color={habit.color} rows={[[dayPatch(day, habit.goal_type, target)]]} />
      <svg className="stitch" viewBox="0 0 24 24"><path className="under" d={mark} /><path d={mark} /></svg>
    </span>
  );
}
