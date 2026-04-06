"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

const ITEMS = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/lessons", label: "Lessons" },
  { href: "/dashboard/account-settings", label: "Account Settings" },
];

export default function StudentShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function logout() {
    setBusy(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 pb-12 pt-4 lg:flex-row lg:items-start">
      <aside className="w-full border-2 border-primary bg-white-soft p-5 shadow-[8px_8px_0_0_rgba(37,37,37,0.15)] lg:sticky lg:top-28 lg:w-72 lg:shrink-0">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-neutral">
            Student Portal
          </p>
          <h2 className="mt-3 text-3xl text-primary">Talento Dashboard</h2>
          <p className="mt-3 text-sm leading-relaxed text-[rgba(37,37,37,0.68)]">
            Track your progress, access lessons, and keep your account details
            up to date.
          </p>
        </div>

        <nav className="mt-8 flex flex-col gap-3">
          {ITEMS.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={[
                  "border-2 px-4 py-3 text-sm font-semibold transition",
                  active
                    ? "border-primary bg-primary text-white"
                    : "border-primary bg-transparent text-primary hover:bg-primary hover:text-white",
                ].join(" ")}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={logout}
          disabled={busy}
          className="mt-8 w-full bg-primary px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Logging Out..." : "Logout"}
        </button>
      </aside>

      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
