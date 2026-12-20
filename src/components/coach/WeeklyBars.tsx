/**
 * A small weekly bar chart: one series, bars anchored to the baseline, the
 * number on hover or focus, and the latest week labelled. The same numbers
 * are listed under the chart for screen readers and copying.
 */

const shortDate = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export function WeeklyBars({ title, unit, data }: { title: string; unit: string; data: { week: string; count: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  const latest = data[data.length - 1];
  return (
    <figure className="space-y-3">
      <figcaption className="flex items-baseline justify-between gap-3">
        <span className="text-sm text-ash">{title}</span>
        <span className="text-sm text-bone">
          {latest.count.toLocaleString()} <span className="text-smoke">this week</span>
        </span>
      </figcaption>
      <div className="flex h-32 items-end gap-1.5 border-b border-white/10" aria-hidden="true">
        {data.map((d) => (
          <div key={d.week} tabIndex={0} className="group relative flex h-full flex-1 items-end outline-none">
            <div
              className="w-full rounded-t bg-gold/80 transition-colors group-hover:bg-gold group-focus:bg-gold"
              style={{ height: `${d.count ? Math.max(3, (d.count / max) * 100) : 0}%` }}
            />
            <span className="pointer-events-none absolute bottom-full left-1/2 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink-950 px-2 py-1 text-xs text-bone ring-1 ring-white/10 group-hover:block group-focus:block">
              {d.count.toLocaleString()} {unit} · w/c {shortDate(d.week)}
            </span>
          </div>
        ))}
      </div>
      <div className="flex justify-between text-xs text-smoke" aria-hidden="true">
        <span>w/c {shortDate(data[0].week)}</span>
        <span>w/c {shortDate(latest.week)}</span>
      </div>
      <ul className="sr-only">
        {data.map((d) => (
          <li key={d.week}>
            Week of {shortDate(d.week)}: {d.count} {unit}
          </li>
        ))}
      </ul>
    </figure>
  );
}
