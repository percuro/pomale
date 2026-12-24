import { useI18n } from '../../i18n/context';
import type { PebbleKind } from '../../lib/pebbles';
import type { DayState } from '../../lib/types';
import { Pebble } from './Pebble';

const KEYS: [DayState, PebbleKind, number][] = [
  ['done', 'done', 1],
  ['partial', 'part', 0.45],
  ['open', 'open', 0],
  ['future', 'ahead', 0],
  ['not_planned', 'rest', 0],
  ['extra_done', 'extra', 1],
  ['paused', 'paused', 0],
];
/** What does not come up every week is only explained when it does */
const RARE: DayState[] = ['extra_done', 'paused'];

/** How the pebbles are read. For the eyes only: every day also says its state in words. */
export function Legend({ present }: { present: Set<DayState> }) {
  const { t } = useI18n();
  return (
    <ul className="pebble-key" aria-hidden="true">
      {KEYS.filter(([state]) => !RARE.includes(state) || present.has(state)).map(([state, kind, share], index) => (
        <li key={state}><Pebble pebble={{ kind, share }} seed={index} />{t(`state.${state}`)}</li>
      ))}
    </ul>
  );
}
