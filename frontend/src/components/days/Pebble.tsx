import type { CSSProperties } from 'react';
import type { Pebble as Look } from '../../lib/pebbles';

const CHECK = 'M5 12.5l4.5 4.5L19 7.5';
const PLUS = 'M12 5v14M5 12h14';

/**
 * One day as a pebble in the colour of the habit around it (`--habit-color`), otherwise in the
 * app's green. Decoration only: the state is always named next to it (t(`state.${state}`)).
 *
 * `seed` picks one of four shapes, so that a row looks gathered and not printed. `rises`: an amount
 * fills from below; everything else is one stone, laid at once. The check is always there and only
 * drawn when done, so it appears when a day is checked off, not when a page opens.
 */
export function Pebble({ pebble, seed, rises = false, plain = false }: { pebble: Look; seed: number; rises?: boolean; plain?: boolean }) {
  return (
    <span
      className={`pebble s${seed % 4} is-${pebble.kind}${rises || pebble.kind === 'part' ? ' rises' : ''}`}
      style={{ '--level': pebble.share } as CSSProperties}
      aria-hidden="true"
    >
      <span className="stone" />
      {!plain && <svg viewBox="0 0 24 24"><path d={pebble.kind === 'extra' ? PLUS : CHECK} /></svg>}
    </span>
  );
}
