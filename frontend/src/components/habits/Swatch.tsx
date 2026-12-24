import { colorStyle } from '../../lib/habit-style';
import type { Pebble as Look } from '../../lib/pebbles';
import type { Habit } from '../../lib/types';
import { Pebble } from '../days/Pebble';

const WHOLE: Look = { kind: 'done', share: 1 };

/** The habit's own pebble, so that it is known again on every page. A picture only. */
export function Swatch({ habit }: { habit: Pick<Habit, 'id' | 'color'> }) {
  return <span className="swatch" style={colorStyle(habit.color)}><Pebble pebble={WHOLE} seed={habit.id} plain /></span>;
}
