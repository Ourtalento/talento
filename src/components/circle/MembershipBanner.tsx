"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * A banner across the dashboard for people without an active Growth Circle
 * membership, most of them app members (the iPhone app can't sell it).
 * Hidden on the membership page and checkout, where the pay button already is.
 */
export function MembershipBanner({ ended }: { ended: boolean }) {
  const pathname = usePathname();
  if (pathname.startsWith("/dashboard/circle/membership")) return null;
  return (
    <div className="mb-6 flex flex-col gap-4 rounded-3xl bg-gold/[0.12] p-5 ring-1 ring-gold/40 sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div>
        <p className="font-semibold text-bone">{ended ? "Your Growth Circle membership has ended" : "Get your Growth Circle membership"}</p>
        <p className="mt-1 text-sm text-ash">
          Pay securely here with Paystack. It unlocks everything in the Ourtalento app too: just sign in there with this same account.
        </p>
      </div>
      <Link
        href="/dashboard/circle/membership"
        className="inline-flex h-11 shrink-0 items-center justify-center rounded-full bg-gold px-5 text-sm font-medium text-on-gold transition-colors hover:bg-gold-bright"
      >
        {ended ? "Renew membership" : "Get membership"}
      </Link>
    </div>
  );
}
