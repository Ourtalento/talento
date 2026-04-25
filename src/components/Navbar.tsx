"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Skeleton from "./ui/Skeleton";

type NavItem = { label: string; to: string; end?: boolean; match?: string[] };
type AuthUser = {
  firstName: string;
  lastName: string;
  profileImageUrl?: string;
  role: "student" | "admin";
};

const NAV_ITEMS: NavItem[] = [
  { label: "Home", to: "/", end: true },
  { label: "About Us", to: "/about" },
  { label: "Resources/Events", to: "/resources", match: ["/resources", "/events"] },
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

  const isActiveNavItem = (item: NavItem) => {
    if (item.match) {
      return item.match.some((path) => pathname === path || pathname.startsWith(`${path}/`));
    }

    return item.end ? pathname === item.to : pathname.startsWith(item.to);
  };

  return (
    <header className="sticky top-0 z-50">
      <div className="mx-auto max-w-7xl px-4">
        <div
          className={[
            "mt-6 mb-2 rounded-[2rem] bg-white-soft/85 backdrop-blur-md transition-all",
            scrolled ? "shadow-[0_10px_30px_rgba(0,0,0,0.05)]" : "",
          ].join(" ")}
        >
          {/* Desktop: 3 columns (logo | centered links | CTA) */}
          <div className="grid grid-cols-2 items-center gap-3 px-1 py-3 md:grid-cols-[auto_1fr_auto] md:px-2 md:py-4">
            {/* Left */}
            <div className="flex items-center">
              <Link href="/" className="flex items-center gap-2">
                <img src="/logo.svg" alt="Talento" className="h-9 w-auto md:h-10" />
              </Link>
            </div>

            {/* Center (desktop only) */}
            <div className="hidden min-w-0 justify-center md:flex">
              <div className="relative flex w-max items-center gap-2 rounded-full bg-[#E9E9E9] px-5 py-4">
                {NAV_ITEMS.map((item) => (
                  <Link
                    key={item.to}
                    href={item.to}
                    className="relative shrink-0 whitespace-nowrap rounded-full px-5 py-2.5 text-base font-semibold text-neutral"
                  >
                    {(() => {
                      const isActive = isActiveNavItem(item);

                      return (
                        <>
                          {isActive && (
                            <motion.span
                              layoutId="navActivePill"
                              className="absolute inset-0 rounded-full bg-primary"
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
                              isActive ? "text-white" : "text-neutral",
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
                    <div className="flex items-center gap-3 rounded-full border border-navbar-border bg-white-soft px-3 py-2">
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
                      className="inline-flex items-center rounded-full bg-primary px-5 py-3 text-sm font-semibold text-white"
                    >
                      {dashboardLabel}
                    </Link>

                    <button
                      type="button"
                      onClick={logout}
                      className="inline-flex items-center rounded-full border border-primary px-5 py-3 text-sm font-semibold text-primary transition hover:bg-primary hover:text-white"
                    >
                      Logout
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      href="/register"
                      className="inline-flex items-center rounded-full bg-primary px-12 py-5 text-base font-semibold text-white transition hover:bg-black"
                    >
                      Sign Up
                    </Link>
                  </>
                )}
              </div>

              {/* Mobile hamburger */}
              <button
                type="button"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-primary md:hidden"
                onClick={() => setOpen((v) => !v)}
                aria-label="Open menu"
                aria-expanded={open}
              >
                <div className="flex flex-col gap-1.5">
                  <span
                    className={[
                      "block h-0.5 w-5 bg-white transition-transform",
                      open ? "translate-y-2 rotate-45" : "",
                    ].join(" ")}
                  />
                  <span
                    className={[
                      "block h-0.5 w-5 bg-white transition-opacity",
                      open ? "opacity-0" : "opacity-100",
                    ].join(" ")}
                  />
                  <span
                    className={[
                      "block h-0.5 w-5 bg-white transition-transform",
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
                  <div className="flex flex-col gap-2 rounded-[1.5rem] bg-[#E9E9E9] p-2">
                    {NAV_ITEMS.map((item) => (
                      <Link
                        key={item.to}
                        href={item.to}
                        onClick={() => setOpen(false)}
                        className="relative px-4 py-3 text-sm font-semibold"
                      >
                        {(() => {
                          const isActive = isActiveNavItem(item);

                          return (
                            <div className="relative">
                              {isActive && (
                                <motion.span
                                  layoutId="navActivePillMobile"
                                  className="absolute inset-0 rounded-full bg-primary py-3"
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
                                  isActive ? "text-white" : "text-neutral",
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
                        <div className="flex items-center gap-3 rounded-[1.25rem] border border-navbar-border bg-white-soft px-4 py-3">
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
                          className="inline-flex w-full items-center justify-center rounded-full bg-primary px-5 py-3 text-sm font-semibold text-white"
                        >
                          {dashboardLabel}
                        </Link>

                        <button
                          type="button"
                          onClick={logout}
                          className="inline-flex w-full items-center justify-center rounded-full border border-primary px-5 py-3 text-sm font-semibold text-primary transition hover:bg-primary hover:text-white"
                        >
                          Logout
                        </button>
                      </>
                    ) : (
                      <>
                        <Link
                          href="/register"
                          onClick={() => setOpen(false)}
                          className="inline-flex w-full items-center justify-center rounded-full bg-primary px-5 py-4 text-sm font-semibold text-white"
                        >
                          Sign Up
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
