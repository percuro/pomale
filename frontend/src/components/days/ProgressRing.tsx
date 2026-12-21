import { useId, type ReactNode } from 'react';

/**
 * The ring, large: how much of a day, a week or a period is done. `finished` lights it and draws
 * the check of a done day. The number or a share stands inside (`children`), or right next to it.
 */
export function ProgressRing({ done, total, finished = false, children }: { done: number; total: number; finished?: boolean; children?: ReactNode }) {
  const light = useId();
  const share = total > 0 ? Math.min(100, (done / total) * 100) : 0;
  return (
    <div className={finished ? 'progress-ring is-done' : 'progress-ring'}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <linearGradient id={light} x1="0" y1="0" x2="1" y2="1">
          <stop className="from" />
          <stop offset="1" className="to" />
        </linearGradient>
        <circle className="disc" cx="60" cy="60" r="59" fill={`url(#${light})`} />
        <circle className="track" cx="60" cy="60" r="53" />
        {/* A round end would leave a dot where nothing is done yet */}
        <circle className="value" cx="60" cy="60" r="53" pathLength="100" stroke={`url(#${light})`} style={{ strokeDasharray: `${share} 100`, opacity: share > 0 ? 1 : 0 }} />
        <path className="check" d="M38 62l15 15 30-34" pathLength="100" />
      </svg>
      {!finished && children && <div className="inside">{children}</div>}
    </div>
  );
}
