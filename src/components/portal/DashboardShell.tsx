"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  Archive,
  Bell,
  Boxes,
  Lock,
  MonitorSmartphone,
  BarChart3,
  BookOpen,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  Flag,
  CreditCard,
  ExternalLink,
  Folder,
  GraduationCap,
  Grid2X2,
  Kanban,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Mail,
  MessagesSquare,
  Menu,
  Phone,
  Radio,
  CircleDot,
  Route,
  Settings,
  ShieldCheck,
  Star,
  Ticket,
  Users,
  X,
} from "lucide-react";
import BrandLogo from "../brand/BrandLogo";

// Icons are referenced by name so server components can configure the nav.
const ICONS = {
  activity: Activity,
  bell: Bell,
  boxes: Boxes,
  lock: Lock,
  devices: MonitorSmartphone,
  archive: Archive,
  chart: BarChart3,
  book: BookOpen,
  sessions: CalendarClock,
  calendar: CalendarDays,
  circle: CircleDot,
  live: Radio,
  checkin: ClipboardCheck,
  chat: MessagesSquare,
  flag: Flag,
  billing: CreditCard,
  folder: Folder,
  cap: GraduationCap,
  grid: Grid2X2,
  pipeline: Kanban,
  overview: LayoutDashboard,
  list: ListChecks,
  mail: Mail,
  phone: Phone,
  route: Route,
  settings: Settings,
  shield: ShieldCheck,
  star: Star,
  ticket: Ticket,
  users: Users,
} as const;

export type ShellIcon = keyof typeof ICONS;

export type ShellNavItem = {
  href: string;
  label: string;
  icon: ShellIcon;
  external?: boolean;
  exact?: boolean;
};

export type ShellNavSection = { title?: string; items: ShellNavItem[] };

export type ShellUser = {
  name: string;
  subtitle?: string;
  imageUrl?: string;
};

export default function DashboardShell({
  area,
  homeHref,
  sections,
  user,
  logoutRedirect = "/",
  children,
}: {
  area: string;
  homeHref: string;
  sections: ShellNavSection[];
  user: ShellUser | null;
  logoutRedirect?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  // The drawer remembers the page it was opened on, so navigating closes it.
  const [drawerOn, setDrawerOn] = useState<string | null>(null);
  const drawerOpen = drawerOn === pathname;
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setDrawerOn(null);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [drawerOpen]);

  async function logout() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.replace(logoutRedirect);
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const isActive = (item: ShellNavItem) =>
    !item.external &&
    (item.exact || item.href === homeHref
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(`${item.href}/`));

  const sidebar = (
    <aside className="flex h-dvh w-72 shrink-0 flex-col border-r border-white/10 bg-ink-950 px-5 py-7">
      <div className="flex items-center justify-between px-3">
        <Link href={homeHref} className="flex items-center gap-3" aria-label={`${area} home`}>
          <BrandLogo className="h-7" />
          <span className="rounded-full bg-gold/10 px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-[0.15em] text-gold ring-1 ring-gold/25">
            {area}
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setDrawerOn(null)}
          aria-label="Close menu"
          className="grid size-9 place-items-center rounded-full text-ash ring-1 ring-white/10 lg:hidden"
        >
          <X className="size-4" />
        </button>
      </div>

      <nav aria-label={`${area} navigation`} className="mt-8 flex-1 space-y-6 overflow-y-auto pr-1">
        {sections.map((section, index) => (
          <div key={section.title ?? index}>
            {section.title ? (
              <p className="px-3 text-[11px] uppercase tracking-[0.2em] text-smoke">{section.title}</p>
            ) : null}
            <ul className="mt-3 space-y-1">
              {section.items.map((item) => {
                const Icon = ICONS[item.icon];
                const active = isActive(item);
                const className = `group flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm transition-colors ${
                  active ? "bg-gold/10 text-bone ring-1 ring-gold/25" : "text-ash hover:bg-white/5 hover:text-bone"
                }`;
                const content = (
                  <>
                    <Icon className={`size-[18px] ${active ? "text-gold" : "text-smoke group-hover:text-ash"}`} />
                    <span className="flex-1">{item.label}</span>
                    {item.external ? <ExternalLink className="size-3.5 text-smoke" /> : null}
                  </>
                );
                return (
                  <li key={item.href}>
                    {item.external ? (
                      <a href={item.href} target="_blank" rel="noreferrer" className={className}>
                        {content}
                      </a>
                    ) : (
                      <Link href={item.href} className={className} aria-current={active ? "page" : undefined}>
                        {content}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="mt-6 rounded-2xl bg-ink-900 p-3 ring-1 ring-white/10">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-gold/15 font-display text-sm text-gold ring-1 ring-gold/25">
            {user?.imageUrl ? (
              <img src={user.imageUrl} alt="" className="size-full object-cover" />
            ) : (
              (user?.name ?? "·").slice(0, 1).toUpperCase()
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm text-bone">{user?.name ?? "Loading…"}</span>
            {user?.subtitle ? <span className="block truncate text-xs text-smoke">{user.subtitle}</span> : null}
          </span>
          <button
            type="button"
            onClick={() => setConfirmLogout(true)}
            aria-label="Sign out"
            className="grid size-9 place-items-center rounded-full text-ash transition hover:bg-white/5 hover:text-bone"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <div className="min-h-screen bg-ink-950 text-bone lg:flex">
      <div className="hidden lg:sticky lg:top-0 lg:block lg:h-dvh">{sidebar}</div>

      <AnimatePresence>
        {drawerOpen ? (
          <motion.div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDrawerOn(null)}
          >
            <motion.div
              initial={{ x: -40 }}
              animate={{ x: 0 }}
              exit={{ x: -40 }}
              className="h-dvh w-fit"
              onClick={(event) => event.stopPropagation()}
            >
              {sidebar}
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div className="relative min-w-0 flex-1">
        <div aria-hidden className="pointer-events-none absolute -top-40 right-0 h-96 w-[40rem] rounded-full bg-gold/[0.07] blur-[120px]" />
        <header className="sticky top-0 z-30 flex items-center gap-4 border-b border-white/10 bg-ink-950/80 px-5 py-4 backdrop-blur-xl sm:px-8 lg:hidden">
          <button
            type="button"
            onClick={() => setDrawerOn(pathname)}
            aria-label="Open menu"
            className="grid size-10 place-items-center rounded-full text-bone ring-1 ring-white/15"
          >
            <Menu className="size-5" />
          </button>
          <BrandLogo className="h-7" />
        </header>
        <main className="relative px-5 py-8 sm:px-8 lg:px-12 lg:py-12">{children}</main>
      </div>

      {confirmLogout ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-title"
          className="fixed inset-0 z-[60] grid place-items-center bg-black/70 p-5 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-[2rem] bg-ink-900 p-8 ring-1 ring-white/10">
            <h2 id="logout-title" className="text-2xl font-semibold text-bone">
              Sign out?
            </h2>
            <p className="mt-2 text-ash">You can sign back in any time.</p>
            <div className="mt-8 flex gap-3">
              <button
                type="button"
                onClick={() => setConfirmLogout(false)}
                className="h-11 flex-1 rounded-full text-bone ring-1 ring-white/15 hover:ring-white/30"
              >
                Stay
              </button>
              <button
                type="button"
                onClick={logout}
                disabled={signingOut}
                className="h-11 flex-1 rounded-full bg-gold font-medium text-on-gold hover:bg-gold-bright disabled:opacity-70"
              >
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
