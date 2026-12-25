import { useId } from 'react';
import { filled, type Pebble } from '../../lib/pebbles';

const CELL = 10;
const R = 4;

/**
 * Many days at once: a column is a week, Monday on top. Drawn in one picture instead of hundreds of
 * elements; the figures above it and the calendar say the same in words.
 */
export function PebbleField({ pebbles }: { pebbles: Pebble[] }) {
  const id = useId();
  return (
    <svg className="pebble-field" viewBox={`0 0 ${Math.ceil(pebbles.length / 7) * CELL} ${7 * CELL}`} aria-hidden="true">
      <defs>
        <linearGradient id={id} x2="0" y2="1"><stop className="top" /><stop offset="0.4" className="mid" /><stop offset="1" className="low" /></linearGradient>
      </defs>
      {pebbles.map(({ kind, share }, index) => {
        const x = (Math.floor(index / 7) + 0.5) * CELL;
        const y = ((index % 7) + 0.5) * CELL;
        if (kind === 'rest') return <circle key={index} className="dot" cx={x} cy={y} r="0.9" />;
        if (kind === 'paused') return <path key={index} className="dash" d={`M${x - 1.5} ${y}h3`} />;
        if (kind === 'done' || kind === 'extra') return <ellipse key={index} fill={`url(#${id})`} cx={x} cy={y} rx={R} ry={R - 0.25} />;
        return (
          <g key={index}>
            <circle className={kind} cx={x} cy={y} r={kind === 'ahead' ? R - 0.1 : R - 0.4} />
            {kind === 'part' && <path className="level" d={filled(x, y, R - 0.4, share)} />}
          </g>
        );
      })}
    </svg>
  );
}
