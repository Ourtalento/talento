type SkeletonProps = {
  className?: string;
};

export default function Skeleton({ className = "" }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={[
        "relative overflow-hidden rounded-md bg-[#E8DDD2]",
        "before:absolute before:inset-0 before:-translate-x-full before:bg-gradient-to-r before:from-transparent before:via-white/65 before:to-transparent before:animate-[shimmer_1.5s_infinite]",
        className,
      ].join(" ")}
    />
  );
}
