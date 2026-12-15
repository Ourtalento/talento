/**
 * The Ourtalento logo: the gold brain icon with the white wordmark ("Frame 1"),
 * made for dark backgrounds. Set the height with a class; the width follows.
 */
export default function BrandLogo({ className = "h-8" }: { className?: string }) {
  return (
    <img
      src="/brand/ourtalento-logo.svg"
      alt="Ourtalento"
      width={1957}
      height={471}
      className={`w-auto ${className}`}
    />
  );
}
