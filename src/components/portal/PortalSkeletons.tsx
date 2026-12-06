import Skeleton from "../ui/Skeleton";

type PortalHeroSkeletonProps = {
  descriptionWidthClassName?: string;
};

type PortalGridSkeletonProps = {
  count?: number;
  columnsClassName?: string;
};

type PortalFormSkeletonProps = {
  fieldCount?: number;
  columnsClassName?: string;
  includeTextarea?: boolean;
};

type PortalTableSkeletonProps = {
  columns?: number;
  rows?: number;
};

type PortalMediaListSkeletonProps = {
  count?: number;
};

export function PortalHeroSkeleton({
  descriptionWidthClassName = "max-w-3xl",
}: PortalHeroSkeletonProps) {
  return (
    <section className="border-2 border-white/20 bg-ink-950 p-6 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)] sm:p-8">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-4 h-10 w-full max-w-xl" />
      <Skeleton className={`mt-4 h-4 w-full ${descriptionWidthClassName}`} />
      <Skeleton className={`mt-2 h-4 w-4/5 ${descriptionWidthClassName}`} />
    </section>
  );
}

export function PortalStatGridSkeleton({
  columnsClassName = "md:grid-cols-3",
  count = 3,
}: PortalGridSkeletonProps) {
  return (
    <section className={`grid gap-5 ${columnsClassName}`}>
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="border-2 border-white/20 bg-ink-950 p-5">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-4 h-9 w-20" />
        </div>
      ))}
    </section>
  );
}

export function PortalPanelGridSkeleton({
  columnsClassName = "md:grid-cols-2",
  count = 2,
}: PortalGridSkeletonProps) {
  return (
    <section className={`grid gap-5 ${columnsClassName}`}>
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="border-2 border-white/20 bg-ink-950 p-6 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)]"
        >
          <Skeleton className="h-3 w-28" />
          <Skeleton className="mt-4 h-10 w-full max-w-sm" />
        </div>
      ))}
    </section>
  );
}

export function PortalFormSkeleton({
  columnsClassName = "md:grid-cols-2",
  fieldCount = 6,
  includeTextarea = false,
}: PortalFormSkeletonProps) {
  return (
    <section className="border-2 border-white/20 bg-ink-950 p-6 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)] sm:p-8">
      <div className={`grid gap-5 ${columnsClassName}`}>
        {Array.from({ length: fieldCount }).map((_, index) => (
          <div key={index}>
            <Skeleton className="h-3 w-20" />
            <Skeleton className="mt-3 h-12 w-full" />
          </div>
        ))}
      </div>

      {includeTextarea ? (
        <div className="mt-5">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="mt-3 h-28 w-full" />
        </div>
      ) : null}

      <Skeleton className="mt-6 h-12 w-40" />
    </section>
  );
}

export function PortalTableSkeleton({
  columns = 6,
  rows = 5,
}: PortalTableSkeletonProps) {
  const gridClassName =
    {
      4: "md:grid-cols-4",
      5: "md:grid-cols-5",
      6: "md:grid-cols-6",
      7: "md:grid-cols-7",
    }[columns] ?? "md:grid-cols-6";

  return (
    <section className="overflow-hidden border-2 border-white/20 bg-ink-950 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)]">
      <div className={`grid gap-4 border-b border-white/10 p-5 ${gridClassName}`}>
        {Array.from({ length: columns }).map((_, index) => (
          <Skeleton key={index} className="h-4 w-full" />
        ))}
      </div>

      <div className="space-y-4 p-5">
        {Array.from({ length: rows }).map((_, rowIndex) => (
          <div key={rowIndex} className={`grid gap-4 ${gridClassName} md:items-center`}>
            {Array.from({ length: columns }).map((_, cellIndex) => (
              <Skeleton
                key={cellIndex}
                className={cellIndex === 0 ? "h-10 w-full" : "h-6 w-full"}
              />
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

export function PortalMediaListSkeleton({
  count = 2,
}: PortalMediaListSkeletonProps) {
  return (
    <section className="grid gap-6 xl:grid-cols-2">
      {Array.from({ length: count }).map((_, index) => (
        <article
          key={index}
          className="overflow-hidden border-2 border-white/20 bg-ink-950 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)]"
        >
          <Skeleton className="h-72 w-full rounded-none" />
          <div className="space-y-4 p-6">
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
          </div>
        </article>
      ))}
    </section>
  );
}

export function PortalMiniCardListSkeleton({
  count = 4,
}: PortalMediaListSkeletonProps) {
  return (
    <section className="grid gap-4 md:grid-cols-2">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="border border-white/20 bg-ink-850 p-5">
          <Skeleton className="h-7 w-2/3" />
          <Skeleton className="mt-3 h-4 w-4/5" />
          <Skeleton className="mt-3 h-3 w-24" />
        </div>
      ))}
    </section>
  );
}
