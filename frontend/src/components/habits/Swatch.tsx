import type { Habit } from '../../lib/types';
import type { Patch } from '../../lib/weave';
import { Weave } from '../days/Weave';

const WHOLE: Patch[][] = [[{ share: 1, ground: 'none' }]];

/** A patch of the habit's own cloth, so that it is known again on every page. A picture only. */
export function Swatch({ habit }: { habit: Pick<Habit, 'id' | 'color'> }) {
  return <Weave habitId={habit.id} color={habit.color} rows={WHOLE} />;
}
