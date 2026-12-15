"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { USD_COOKIE } from "../../lib/offers";

const noop = () => () => {};
const readCookie = () => document.cookie.split(/;\s*/).includes(`${USD_COOKIE}=1`);

/** True for visitors from countries that use the US dollar (set by the proxy). */
export function useShowsDollars() {
  return useSyncExternalStore(noop, readCookie, () => false);
}

/**
 * The dollar price, shown under the naira price only to visitors from
 * countries that use the US dollar. Everyone else sees nothing.
 */
export default function DollarPrice({ children, className = "" }: { children: ReactNode; className?: string }) {
  const show = useShowsDollars();
  if (!show) return null;
  return (
    <span className={className}>
      {children}
      <span className="sr-only"> (US dollars)</span>
    </span>
  );
}
