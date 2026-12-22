import type { CSSProperties } from 'react';
import type { DayState } from '../../lib/types';
import { CheckIcon, PlusIcon } from '../Icons';

/**
 * The state of a day as a ring: empty when open, partly filled with the amount inside, lit with
 * a check when done. Decoration only: the state is always written or named next to it
 * (t(`state.${state}`)). The check is always there and only drawn when done (styles/app.css), so
 * it appears stroke by stroke when a day is checked off, not when a page opens.
 */
export function StateIcon({ state, value, target }: { state: DayState; value?: number | null; target?: number | null }) {
  const partial = state === 'partial';
  const share = target && target > 0 ? Math.min(100, Math.round(((value ?? 0) / target) * 100)) : 50;
  return (
    <span className={`state-icon ring is-${state}`} style={partial ? ({ '--p': `${share}%` } as CSSProperties) : undefined} aria-hidden="true">
      {state === 'extra_done' ? <PlusIcon /> : state === 'paused' ? <span className="pause-bars" /> : <CheckIcon />}
      {partial && <span>{value ?? ''}</span>}
    </span>
  );
}
