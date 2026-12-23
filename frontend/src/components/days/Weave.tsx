import { useEffect, useId, useRef, type ReactNode } from 'react';
import { colorStyle } from '../../lib/habit-style';
import { calm } from '../../lib/touch';
import type { HabitColor } from '../../lib/types';
import { grown, patternOf, stretches, type Patch, type Pattern } from '../../lib/weave';

/** The five weaves on whole pixels, so neighbouring days join without a seam (colours: styles/app.css) */
const TILES: Record<Pattern, { width: number; height: number; marks: ReactNode }> = {
  plain: { width: 4, height: 4, marks: <><rect width="2" height="2" /><rect x="2" y="2" width="2" height="2" /></> },
  twill: { width: 5, height: 5, marks: <path d="M-1 1l2-2M-1 6L6-1M4 6l2-2" /> },
  dots: { width: 6, height: 6, marks: <circle cx="3" cy="3" r="1.1" /> },
  stripes: { width: 4, height: 4, marks: <rect x="3" width="1" height="4" /> },
  herringbone: { width: 8, height: 4, marks: <path d="M-1 5L4 0l5 5M-1 1l1-1 4-4M9 1L8 0 4-4M-1 9l5-5 5 5" /> },
};

const share = (part: number, whole: number) => `${(part / whole) * 100}%`;

/**
 * The cloth of one habit: a ribbon of days, a year of weeks, or a year of days in seven rows. The
 * threads run through behind everything; what is done is woven in with the habit's own colour and
 * pattern. A patch that grows while one looks is woven in from the left.
 *
 * A picture only: whoever uses it says the same in words. The height comes from the styles and
 * should be a multiple of 4 px per row, so that the threads lie evenly.
 */
export function Weave({ habitId, color, rows, upright = false }: { habitId: number; color: HabitColor | null; rows: Patch[][]; upright?: boolean }) {
  const id = useId();
  const svg = useRef<SVGSVGElement>(null);
  const before = useRef(rows);
  const pattern = patternOf(habitId);
  const tile = TILES[pattern];
  const columns = Math.max(1, ...rows.map((row) => row.length));

  useEffect(() => {
    const cells = grown(before.current, rows);
    before.current = rows;
    if (cells.length === 0 || calm()) return;
    for (const cell of cells) {
      svg.current
        ?.querySelector(`[data-patch="${cell}"]`)
        ?.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 280, easing: 'cubic-bezier(.3,.1,.3,1)' });
    }
  }, [rows]);

  return (
    <svg ref={svg} className={`weave ${pattern}`} style={colorStyle(color)} aria-hidden="true">
      <defs>
        <pattern id={`${id}w`} patternUnits="userSpaceOnUse" width={upright ? 6 : 4} height="4">
          {upright ? <rect className="thread" x="2" width="1" height="4" /> : <rect className="thread" y="2" width="4" height="1" />}
        </pattern>
        <pattern id={`${id}c`} patternUnits="userSpaceOnUse" width={tile.width} height={tile.height}>
          <rect className="yarn" width={tile.width} height={tile.height} />
          <g className="weft">{tile.marks}</g>
        </pattern>
      </defs>
      {rows.map((row, r) =>
        stretches(row).map(({ ground, from, to }) => {
          if (ground === 'none') return null;
          if (ground === 'paused') return <Tied key={from} row={r} rows={rows.length} from={from} to={to} columns={columns} upright={upright} />;
          return (
            <rect key={from} className={ground} fill={`url(#${id}w)`} x={share(from, columns)} y={share(r, rows.length)} width={share(to - from, columns)} height={share(1, rows.length)} />
          );
        }),
      )}
      {rows.map((row, r) =>
        row.map((patch, c) =>
          patch.share > 0 ? (
            <rect
              key={`${r}-${c}`}
              data-patch={`${r}-${c}`}
              fill={`url(#${id}c)`}
              x={share(c, columns)}
              y={share(r + (upright ? 0 : 1 - patch.share), rows.length)}
              width={share(upright ? patch.share : 1, columns)}
              height={share(upright ? 1 : patch.share, rows.length)}
            />
          ) : null,
        ),
      )}
    </svg>
  );
}

/** A pause: one thread goes on alone, with a knot in it where there is room */
function Tied({ row, rows, from, to, columns, upright }: { row: number; rows: number; from: number; to: number; columns: number; upright: boolean }) {
  const middle = share(row + 0.5, rows);
  if (upright) {
    return Array.from({ length: to - from }, (_, index) => {
      const x = share(from + index + 0.5, columns);
      return <line key={index} className="tied" x1={x} x2={x} y1={share(row, rows)} y2={share(row + 1, rows)} />;
    });
  }
  return (
    <>
      <line className="tied" x1={share(from, columns)} x2={share(to, columns)} y1={middle} y2={middle} />
      {rows === 1 && <circle className="knot" cx={share((from + to) / 2, columns)} cy={middle} r="2.5" />}
    </>
  );
}
