/** Page heading used inside dashboards. */
export function DashboardHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-6">
      <div className="max-w-2xl">
        {eyebrow ? (
          <p className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.2em] text-gold">
            <span aria-hidden className="h-px w-6 bg-gold/60" />
            {eyebrow}
          </p>
        ) : null}
        <h1 className="mt-4 text-4xl font-semibold leading-[1.02] text-bone sm:text-5xl">{title}</h1>
        {description ? <p className="mt-4 text-lg text-ash">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
