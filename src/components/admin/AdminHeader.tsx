import Link from "next/link";

/** The top of every admin page: a title, a line of help, and buttons on the right. */
export function AdminHeader({
  title,
  description,
  actions,
  crumb,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  crumb?: { label: string; href: string };
}) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {crumb ? (
          <Link href={crumb.href} className="text-xs font-medium uppercase tracking-[0.18em] text-gold hover:text-gold-bright">
            {crumb.label}
          </Link>
        ) : null}
        <h1 className="mt-1 text-2xl font-semibold text-bone sm:text-3xl">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-sm text-ash">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2 sm:justify-end">{actions}</div> : null}
    </header>
  );
}

export type Stat = { label: string; value: number | string; hint?: string; tone?: "default" | "good" | "warn" | "bad"; href?: string };

const TONES: Record<NonNullable<Stat["tone"]>, string> = {
  default: "text-bone",
  good: "text-emerald-300",
  warn: "text-amber-300",
  bad: "text-red-300",
};

/** A row of numbers at the top of a page. */
export function StatGrid({ stats, compact }: { stats: Stat[]; compact?: boolean }) {
  return (
    <div className={compact ? "grid grid-cols-2 gap-3" : "grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5"}>
      {stats.map((stat) => {
        const body = (
          <>
            <p className="text-xs text-ash">{stat.label}</p>
            <p className={`mt-1 text-2xl font-semibold tabular-nums ${TONES[stat.tone ?? "default"]}`}>
              {typeof stat.value === "number" ? stat.value.toLocaleString() : stat.value}
            </p>
            {stat.hint ? <p className="mt-0.5 text-xs text-smoke">{stat.hint}</p> : null}
          </>
        );
        return stat.href ? (
          <Link
            key={stat.label}
            href={stat.href}
            className="rounded-2xl bg-ink-900 p-4 ring-1 ring-white/10 transition hover:ring-gold/50"
          >
            {body}
          </Link>
        ) : (
          <div key={stat.label} className="rounded-2xl bg-ink-900 p-4 ring-1 ring-white/10">
            {body}
          </div>
        );
      })}
    </div>
  );
}
