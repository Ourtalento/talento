"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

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

  const dashboardHref = user?.role === "admin" ? "/silencekeepsitgoingtalentoprecious/dashboard" : "/dashboard";

  const isActiveNavItem = (item: NavItem) => {
    if (item.match) {
      return item.match.some((path) => pathname === path || pathname.startsWith(`${path}/`));
    }

    return item.end ? pathname === item.to : pathname.startsWith(item.to);
  };

  return (
    <header className="sticky top-0 z-50">
      <div className="mx-auto max-w-7xl lg:max-w-[80%] px-3 sm:px-4">
        <div
          className={[
            "mt-6 mb-2 rounded-md px-4 md:rounded-4xl bg-white-soft/85 backdrop-blur-md transition-all",
            scrolled ? "shadow-[0_10px_30px_rgba(0,0,0,0.05)]" : "",
          ].join(" ")}
        >
          {/* Desktop: 3 columns (logo | centered links | CTA) */}
          <div className="grid grid-cols-2 items-center gap-3 px-1 py-3 md:grid-cols-[auto_1fr_auto] md:px-2 md:py-4">
            {/* Left */}
            <div className="flex items-center">
              <Link href="/" className="flex items-center gap-2 -ml-4 md:ml-0">
                <img src="/logo.png" alt="Talento" className="h-16 w-auto md:h-24" />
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
                    <Link
                      href={dashboardHref}
                      className="flex items-center gap-3 rounded-full border border-navbar-border bg-white-soft px-3 py-2 transition hover:border-primary"
                    >
                      {user.profileImageUrl ? (
                        <img
                          src={user.profileImageUrl}
                          alt={`${user.firstName} ${user.lastName}`}
                          className="h-9 w-9 rounded-full object-cover"
                        />
                      ) : (
                        <div className="h-9 w-9 rounded-full bg-[#D9D9D9]" aria-hidden="true" />
                      )}
                      <div>
                        <p className="text-sm font-semibold text-primary">
                          {user.firstName} {user.lastName}
                        </p>
                      </div>
                    </Link>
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
                className="inline-flex size-10 items-center justify-center rounded-full bg-primary md:hidden"
                onClick={() => setOpen(true)}
                aria-label="Open menu"
                aria-expanded={open}
              >
                <div className="flex flex-col gap-1.5">
                  <span className="block h-0.5 w-5 bg-white" />
                  <span className="block h-0.5 w-5 bg-white" />
                  <span className="block h-0.5 w-5 bg-white" />
                </div>
              </button>
            </div>
          </div>

        </div>

        <div className="h-2" />
      </div>

      {/* Mobile drawer */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-80 bg-black/35 md:hidden"
            onClick={() => setOpen(false)}
          >
            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 34 }}
              className="ml-auto flex h-dvh max-h-dvh w-[min(86vw,360px)] flex-col overflow-y-auto overscroll-contain border-l border-primary/15 bg-white-soft px-6 py-8 shadow-[-18px_0_45px_rgba(0,0,0,0.16)]"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-4">
                <Link href="/" onClick={() => setOpen(false)}>
                  <img src="/logo.png" alt="Talento" className="h-14 w-auto" />
                </Link>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="grid h-10 w-10 place-items-center rounded-xl border border-neutral/30 text-neutral"
                  aria-label="Close menu"
                >
                  <span className="relative block h-5 w-5">
                    <span className="absolute left-0 top-1/2 h-0.5 w-5 -translate-y-1/2 rotate-45 bg-current" />
                    <span className="absolute left-0 top-1/2 h-0.5 w-5 -translate-y-1/2 -rotate-45 bg-current" />
                  </span>
                </button>
              </div>

              <nav className="mt-12 flex flex-col gap-2">
                {NAV_ITEMS.map((item) => (
                  <Link
                    key={item.to}
                    href={item.to}
                    onClick={() => setOpen(false)}
                    className="relative rounded-[18px] px-5 py-4 text-xs md:text-sm font-semibold transition"
                  >
                    {(() => {
                      const isActive = isActiveNavItem(item);

                      return (
                        <span
                          className={[
                            "block rounded-[18px] px-1",
                            isActive ? "text-white" : "text-primary",
                          ].join(" ")}
                        >
                          {isActive && (
                            <motion.span
                              layoutId="navActivePillMobile"
                              className="absolute inset-0 rounded-[18px] bg-primary"
                              transition={{
                                type: "spring",
                                stiffness: 520,
                                damping: 40,
                              }}
                            />
                          )}
                          <span className="relative z-10">{item.label}</span>
                        </span>
                      );
                    })()}
                  </Link>
                ))}
              </nav>

              <div className="mt-auto grid gap-3 pt-10">
                {authLoading ? (
                  <>
                    <Skeleton className="h-16 w-full rounded-[18px]" />
                  </>
                ) : user ? (
                  <>
                    <Link
                      href={dashboardHref}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-4 rounded-[18px] border border-primary/20 px-4 py-3 transition hover:border-primary"
                    >
                      {user.profileImageUrl ? (
                        <img
                          src={user.profileImageUrl}
                          alt={`${user.firstName} ${user.lastName}`}
                          className="size-11 rounded-full object-cover"
                        />
                      ) : (
                        <div className="size-11 rounded-full bg-[#D9D9D9]" aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-primary">
                          {user.firstName} {user.lastName}
                        </p>
                        <p className="mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-neutral/55">
                          Dashboard
                        </p>
                      </div>
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      href="/register"
                      onClick={() => setOpen(false)}
                      className="inline-flex w-full items-center justify-center rounded-[18px] bg-primary px-5 py-4 text-xs md:text-sm font-semibold text-white transition hover:bg-black"
                    >
                      Sign Up
                    </Link>
                  </>
                )}
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
