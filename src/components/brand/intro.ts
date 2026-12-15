/** How long the first-visit intro (IntroLoader) covers the page, in ms. */
export const INTRO_COVER_MS = 1500;

/**
 * Seconds an entrance animation should wait so it plays once the intro has
 * lifted. Zero when the intro is not playing (or has already finished).
 */
export function introDelay(): number {
  if (typeof window === "undefined") return 0;
  const end = (window as Window & { __otIntroEnd?: number }).__otIntroEnd;
  return end ? Math.max(0, end - performance.now()) / 1000 : 0;
}
