"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Skeleton from "./ui/Skeleton";

type NavItem = { label: string; to: string; end?: boolean };
type AuthUser = {
  firstName: string;
  lastName: string;
  profileImageUrl?: string;
  role: "student" | "admin";
};

const NAV_ITEMS: NavItem[] = [
  { label: "Home", to: "/", end: true },
  { label: "About Us", to: "/about" },
  { label: "Resources", to: "/resources" },
  { label: "Events", to: "/events" },
  { label: "Contact Us", to: "/contact" },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    let active = true;

    async function loadUser() {
      setAuthLoading(true);

      try {
        const response = await fetch("/api/auth/me", { cache: "no-store" });

        if (!response.ok) {
          if (active) {
            setUser(null);
          }
          return;
        }

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message ?? "Could not load session.");
        }

        if (active) {
          setUser(result.data.user);
        }
      } catch {
        if (active) {
          setUser(null);
        }
      } finally {
        if (active) {
          setAuthLoading(false);
        }
      }
    }

    loadUser();

    return () => {
      active = false;
    };
  }, [pathname]);

  async function logout() {
    const nextPath = user?.role === "admin" ? "/admin/login" : "/login";

    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
      setOpen(false);
      router.push(nextPath);
      router.refresh();
    }
  }

  const dashboardHref = user?.role === "admin" ? "/admin/dashboard" : "/dashboard";
  const dashboardLabel = user?.role === "admin" ? "Admin Dashboard" : "Dashboard";
  const initials = user
    ? `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase()
    : "";

  return (
    <header className="sticky top-0 z-50">
      <div className="mx-auto max-w-7xl px-4">
        <div
          className={[
            "mt-8 mb-2 rounded-none sm:rounded-md",
            "border border-b-4 border-r-4 border-navbar-border",
            "bg-white/55 backdrop-blur-md",
            "shadow-[0_10px_30px_rgba(0,0,0,0.06)]",
            "transition-all",
            scrolled ? "translate-y-0" : "translate-y-0",
          ].join(" ")}
        >
          {/* Desktop: 3 columns (logo | centered links | CTA) */}
          <div className="grid grid-cols-2 items-center gap-3 px-4 py-3 md:grid-cols-[auto_1fr_auto]">
            {/* Left */}
            <div className="flex items-center">
              <Link href="/" className="flex items-center gap-2">
                <img src="/logo.svg" alt="Talento" className="h-7 w-auto" />
              </Link>
            </div>

            {/* Center (desktop only) */}
            <div className="hidden min-w-0 md:flex justify-center">
              <div className="relative flex w-max items-center gap-2 bg-white-soft px-2 py-2">
                {NAV_ITEMS.map((item) => (
                  <Link
                    key={item.to}
                    href={item.to}
                    className="relative shrink-0 whitespace-nowrap px-5 py-2 text-sm font-semibold text-primary"
                  >
                    {(() => {
                      const isActive = item.end
                        ? pathname === item.to
                        : pathname.startsWith(item.to);

                      return (
                        <>
                          {isActive && (
                            <motion.span
                              layoutId="navActivePill"
                              className="absolute inset-0 bg-primary"
                              transition={{
                                type: "spring",
                                stiffness: 520,
                                damping: 40,
                              }}
                            />
                          )}
                          <span
                            className={[
                              "relative z-10 whitespace-nowrap transition-colors",
                              isActive ? "text-white" : "text-primary",
                            ].join(" ")}
                          >
                            {item.label}
                          </span>
                        </>
                      );
                    })()}
                  </Link>
                ))}
              </div>
            </div>

            {/* Right */}
            <div className="flex items-center justify-end gap-3">
              <div className="hidden items-center gap-3 md:flex">
                {authLoading ? (
                  <>
                    <Skeleton className="h-11 w-28" />
                    <Skeleton className="h-11 w-32" />
                  </>
                ) : user ? (
                  <>
                    <div className="flex items-center gap-3 border border-navbar-border bg-white-soft px-3 py-2">
                      {user.profileImageUrl ? (
                        <img
                          src={user.profileImageUrl}
                          alt={`${user.firstName} ${user.lastName}`}
                          className="h-9 w-9 rounded-full object-cover"
                        />
                      ) : (
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">
                          {initials}
                        </div>
                      )}
                      <div>
                        <p className="text-sm font-semibold text-primary">
                          {user.firstName} {user.lastName}
                        </p>
                        <p className="text-xs uppercase tracking-[0.18em] text-neutral">
                          {user.role}
                        </p>
                      </div>
                    </div>

                    <Link
                      href={dashboardHref}
                      className="inline-flex items-center bg-primary px-5 py-3 text-sm font-semibold text-white"
                    >
                      {dashboardLabel}
                    </Link>

                    <button
                      type="button"
                      onClick={logout}
                      className="inline-flex items-center border border-primary px-5 py-3 text-sm font-semibold text-primary transition hover:bg-primary hover:text-white"
                    >
                      Logout
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      href="/login"
                      className="inline-flex items-center border border-primary px-5 py-3 text-sm font-semibold text-primary transition hover:bg-primary hover:text-white"
                    >
                      Login
                    </Link>
                    <Link
                      href="/register"
                      className="inline-flex items-center bg-primary px-5 py-3 text-sm font-semibold text-white"
                    >
                      Register
                    </Link>
                  </>
                )}
              </div>

              {/* Mobile hamburger */}
              <button
                type="button"
                className="md:hidden inline-flex h-10 w-10 items-center justify-center border border-navbar-border bg-white/60 backdrop-blur-md"
                onClick={() => setOpen((v) => !v)}
                aria-label="Open menu"
                aria-expanded={open}
              >
                <div className="flex flex-col gap-1.5">
                  <span
                    className={[
                      "block h-0.5 w-5 bg-primary transition-transform",
                      open ? "translate-y-2 rotate-45" : "",
                    ].join(" ")}
                  />
                  <span
                    className={[
                      "block h-0.5 w-5 bg-primary transition-opacity",
                      open ? "opacity-0" : "opacity-100",
                    ].join(" ")}
                  />
                  <span
                    className={[
                      "block h-0.5 w-5 bg-primary transition-transform",
                      open ? "-translate-y-2 -rotate-45" : "",
                    ].join(" ")}
                  />
                </div>
              </button>
            </div>
          </div>

          {/* Mobile dropdown */}
          <AnimatePresence>
            {open && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="md:hidden overflow-hidden border-t border-navbar-border"
              >
                <div className="px-4 py-3">
                  <div className="flex flex-col gap-2 bg-navbar-ash p-2">
                    {NAV_ITEMS.map((item) => (
                      <Link
                        key={item.to}
                        href={item.to}
                        onClick={() => setOpen(false)}
                        className="relative px-4 py-3 text-sm font-semibold"
                      >
                        {(() => {
                          const isActive = item.end
                            ? pathname === item.to
                            : pathname.startsWith(item.to);

                          return (
                            <div className="relative">
                              {isActive && (
                                <motion.span
                                  layoutId="navActivePillMobile"
                                  className="absolute inset-0 bg-primary py-3"
                                  transition={{
                                    type: "spring",
                                    stiffness: 520,
                                    damping: 40,
                                  }}
                                />
                              )}
                              <span
                                className={[
                                  "relative z-10 pt-4 ml-4",
                                  isActive ? "text-white" : "",
                                ].join(" ")}
                              >
                                {item.label}
                              </span>
                            </div>
                          );
                        })()}
                      </Link>
                    ))}
                  </div>

                  <div className="mt-3 grid gap-3">
                    {authLoading ? (
                      <>
                        <Skeleton className="h-11 w-full" />
                        <Skeleton className="h-11 w-full" />
                      </>
                    ) : user ? (
                      <>
                        <div className="flex items-center gap-3 border border-navbar-border bg-white-soft px-4 py-3">
                          {user.profileImageUrl ? (
                            <img
                              src={user.profileImageUrl}
                              alt={`${user.firstName} ${user.lastName}`}
                              className="h-11 w-11 rounded-full object-cover"
                            />
                          ) : (
                            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">
                              {initials}
                            </div>
                          )}
                          <div>
                            <p className="text-sm font-semibold text-primary">
                              {user.firstName} {user.lastName}
                            </p>
                            <p className="text-xs uppercase tracking-[0.18em] text-neutral">
                              {user.role}
                            </p>
                          </div>
                        </div>

                        <Link
                          href={dashboardHref}
                          onClick={() => setOpen(false)}
                          className="inline-flex w-full items-center justify-center bg-primary px-5 py-3 text-sm font-semibold text-white"
                        >
                          {dashboardLabel}
                        </Link>

                        <button
                          type="button"
                          onClick={logout}
                          className="inline-flex w-full items-center justify-center border border-primary px-5 py-3 text-sm font-semibold text-primary transition hover:bg-primary hover:text-white"
                        >
                          Logout
                        </button>
                      </>
                    ) : (
                      <>
                        <Link
                          href="/login"
                          onClick={() => setOpen(false)}
                          className="inline-flex w-full items-center justify-center border border-primary px-5 py-3 text-sm font-semibold text-primary transition hover:bg-primary hover:text-white"
                        >
                          Login
                        </Link>
                        <Link
                          href="/register"
                          onClick={() => setOpen(false)}
                          className="inline-flex w-full items-center justify-center bg-primary px-5 py-3 text-sm font-semibold text-white"
                        >
                          Register
                        </Link>
                      </>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="h-2" />
      </div>
    </header>
  );
}
