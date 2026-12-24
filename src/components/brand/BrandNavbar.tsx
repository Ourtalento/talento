"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { ButtonLink } from "./primitives";
import BrandLogo from "./BrandLogo";

const LINKS = [
  { href: "/brand-sprint", label: "Brand Sprint" },
  { href: "/brand-build", label: "Brand Build" },
  { href: "/growth-circle", label: "Growth Circle" },
  { href: "/workshops", label: "Workshops" },
  { href: "/app", label: "App" },
  { href: "/about", label: "About" },
];

type SessionUser = { role: "student" | "admin" | "coach" | "mentor" | "manager" | "support" };

export default function BrandNavbar() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  // The menu remembers the page it was opened on, so navigating closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (value: boolean) => setOpenOn(value ? pathname : null);
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpenOn(null);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((result) => active && setUser(result?.data?.user ?? null))
      .catch(() => active && setUser(null));
    return () => {
      active = false;
    };
  }, []);

  const dashboardHref =
    user?.role === "admin" ? "/silencekeepsitgoingtalentoprecious/dashboard" : "/dashboard";

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <div
        className={`mx-auto mt-3 flex max-w-7xl items-center justify-between gap-6 px-5 transition-all duration-300 sm:px-8 ${
          scrolled ? "py-2" : "py-4"
        }`}
      >
        <div
          className={`flex w-full items-center justify-between gap-6 rounded-full py-2 pl-5 pr-2 transition-all duration-300 ${
            scrolled
              ? "bg-ink-900/75 ring-1 ring-white/10 backdrop-blur-xl"
              : "bg-transparent ring-1 ring-transparent"
          }`}
        >
          <Link href="/" aria-label="Ourtalento home" className="shrink-0">
            <BrandLogo className="h-7 sm:h-8" />
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-1 xl:flex">
            {LINKS.map((link) => {
              const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`whitespace-nowrap rounded-full px-3 py-2 text-sm transition-colors ${
                    active ? "text-bone" : "text-ash hover:text-bone"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden items-center gap-2 xl:flex">
            {user ? (
              <Link href={dashboardHref} className="whitespace-nowrap px-4 text-sm text-ash hover:text-bone">
                Dashboard
              </Link>
            ) : (
              <Link href="/login" className="whitespace-nowrap px-4 text-sm text-ash hover:text-bone">
                Log in
              </Link>
            )}
            <ButtonLink href="/brand-doctor">Visit the Brand Doctor</ButtonLink>
          </div>

          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            className="grid size-11 place-items-center rounded-full text-bone ring-1 ring-white/15 xl:hidden"
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 top-0 -z-10 flex flex-col bg-ink-950/95 px-6 pb-10 pt-28 backdrop-blur-xl xl:hidden"
          >
            <nav aria-label="Mobile" className="flex flex-col">
              {LINKS.map((link, index) => (
                <motion.div
                  key={link.href}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.04 * index }}
                >
                  <Link
                    href={link.href}
                    className="block border-b border-white/10 py-5 font-display text-3xl text-bone"
                  >
                    {link.label}
                  </Link>
                </motion.div>
              ))}
            </nav>
            <div className="mt-auto flex flex-col gap-3">
              <ButtonLink href="/brand-doctor" size="lg">
                Visit the Brand Doctor
              </ButtonLink>
              <ButtonLink href={user ? dashboardHref : "/login"} variant="ghost" size="lg" arrow={false}>
                {user ? "Dashboard" : "Log in"}
              </ButtonLink>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
