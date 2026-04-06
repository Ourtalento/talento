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
    <section className="border-2 border-primary bg-white-soft p-6 shadow-[8px_8px_0_0_rgba(37,37,37,0.12)] sm:p-8">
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
        <div key={index} className="border-2 border-primary bg-white-soft p-5">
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
          className="border-2 border-primary bg-white-soft p-6 shadow-[8px_8px_0_0_rgba(37,37,37,0.12)]"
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
    <section className="border-2 border-primary bg-white-soft p-6 shadow-[8px_8px_0_0_rgba(37,37,37,0.12)] sm:p-8">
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
    <section className="overflow-hidden border-2 border-primary bg-white-soft shadow-[8px_8px_0_0_rgba(37,37,37,0.12)]">
      <div className={`grid gap-4 border-b border-primary/10 p-5 ${gridClassName}`}>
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
          className="overflow-hidden border-2 border-primary bg-white-soft shadow-[8px_8px_0_0_rgba(37,37,37,0.12)]"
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
        <div key={index} className="border border-primary/20 bg-[#FFF7F0] p-5">
          <Skeleton className="h-7 w-2/3" />
          <Skeleton className="mt-3 h-4 w-4/5" />
          <Skeleton className="mt-3 h-3 w-24" />
        </div>
      ))}
    </section>
  );
}
