/** A round bar per week, as high as its share; a small dot where nothing was due. A picture only. */
export function WeekBars({ shares }: { shares: (number | null)[] }) {
  const height = 28;
  // Fewer weeks have thicker bars; a round end reaches half its thickness beyond the line
  const thick = shares.length > 30 ? 3.75 : shares.length > 16 ? 5 : 7;
  const foot = height - thick / 2;
  return (
    <svg className="week-bars" height={height} strokeWidth={thick} aria-hidden="true">
      {shares.map((share, week) => {
        const x = `${((week + 0.5) / shares.length) * 100}%`;
        return share === null ? (
          <circle key={week} cx={x} cy={foot} r="1.25" />
        ) : (
          <line key={week} x1={x} x2={x} y1={foot} y2={foot - Math.max(0.01, share * (height - thick))} />
        );
      })}
    </svg>
  );
}
