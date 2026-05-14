"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from "@mui/material";
import {
  Bell,
  BookOpen,
  CalendarDays,
  Folder,
  Grid2X2,
  LayoutDashboard,
  LogOut,
  Menu,
  Phone,
  Search,
  Settings,
  Star,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";

const ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/lessons", label: "Lessons", icon: Folder },
  { href: "/dashboard/resources", label: "Resources", icon: Grid2X2 },
  { href: "/dashboard/live-classes", label: "Live Classes", icon: CalendarDays },
  { href: "/dashboard/starred-lessons", label: "Starred Lessons", icon: Star },
  { href: "/api/student/book-call", label: "Book A Free Call", icon: Phone, external: true },
  // { href: "/dashboard/notifications", label: "Notifications", icon: Bell },
  { href: "/dashboard/account-settings", label: "Settings", icon: Settings },
];

type UserPayload = {
  firstName: string;
  lastName: string;
  profileImageUrl: string;
  hasDashboardAccess?: boolean;
  requiresCoreOnboarding?: boolean;
  onboardingStatus?: string;
  canAccessBookCall?: boolean;
};

export default function StudentShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [user, setUser] = useState<UserPayload | null>(null);

  useEffect(() => {
    let mounted = true;
    fetch("/api/auth/me")
      .then((response) => response.json())
      .then((result) => {
        if (mounted && result.success) setUser(result.data.user);
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, []);

  async function logout() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setLogoutDialogOpen(false);
      router.replace("/login");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  function closeSidebar() {
    setSidebarOpen(false);
  }

  const sidebar = (
    <aside className="flex h-dvh min-h-dvh w-[280px] shrink-0 flex-col overflow-y-auto overscroll-contain border-r border-[#252525]/20 bg-white-soft px-8 py-10 lg:sticky lg:top-0">
      <div className="flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-2">
          <Image src="/logo.svg" alt="Talento" width={118} height={36} />
        </Link>
        <button
          type="button"
          className="grid h-8 w-8 place-items-center rounded-lg border border-neutral text-neutral lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="mt-16 flex flex-col gap-2">
        {ITEMS.filter((item) => {
          if (user?.requiresCoreOnboarding && !user.hasDashboardAccess) {
            return ["/dashboard", "/dashboard/account-settings"].includes(item.href);
          }

          if (item.external && item.label === "Book A Free Call") {
            return Boolean(user?.canAccessBookCall);
          }

          return true;
        }).map((item) => {
          const active =
            !item.external &&
            (item.href === "/dashboard"
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`));
          const Icon = item.icon;
          const className = [
            "flex items-center gap-4 rounded-[18px] px-5 py-4 text-sm md:text-base transition",
            active
              ? "bg-primary text-white"
              : "text-primary hover:bg-[#252525]/8",
          ].join(" ");

          if (item.external) {
            return (
              <a
                key={item.label}
                href={item.href}
                target="_blank"
                rel="noreferrer"
                className={className}
                onClick={closeSidebar}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </a>
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              className={className}
              onClick={closeSidebar}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <button
        type="button"
        onClick={() => setLogoutDialogOpen(true)}
        disabled={busy}
        className="mt-auto flex w-fit items-center gap-3 rounded-[18px] border border-[#252525]/25 px-5 py-3 text-sm md:text-base font-semibold text-neutral disabled:opacity-60"
      >
        <LogOut className="h-5 w-5" />
        {busy ? "Signing Out..." : "Sign Out"}
      </button>
    </aside>
  );

  return (
    <div className="min-h-screen bg-white-soft lg:flex">
      <div className="hidden lg:block">{sidebar}</div>

      {sidebarOpen ? (
        <div className="fixed inset-0 z-50 bg-black/25 lg:hidden">
          <div className="h-dvh overflow-y-auto">{sidebar}</div>
        </div>
      ) : null}

      <div className="min-w-0 flex-1">
        <header className="flex min-h-[118px] items-center gap-4 border-b border-[#252525]/20 px-5 py-5 sm:px-8 lg:px-12">
          <button
            type="button"
            className="grid h-11 w-11 place-items-center rounded-2xl bg-primary text-white lg:hidden"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <label className="flex h-12 max-w-130 flex-1 items-center gap-3 rounded-2xl bg-[#ededed] px-4 text-neutral">
            <Search className="h-5 w-5" />
            <input
              className="w-full bg-transparent text-base outline-none placeholder:text-neutral"
              placeholder="Search"
            />
          </label>

          <div className="ml-auto flex shrink-0 items-center justify-end gap-3">
            <div className="hidden items-center gap-3 rounded-[16px] border border-[#252525]/15 px-4 py-3 sm:flex">
              <div className="grid h-7 w-7 place-items-center overflow-hidden rounded-full bg-[#dfefff] text-xs">
                {user?.profileImageUrl ? (
                  <img
                    src={user.profileImageUrl}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <BookOpen className="h-4 w-4" />
                )}
              </div>
              <span className="max-w-[180px] truncate font-semibold">
                {user ? `${user.firstName} ${user.lastName}` : "Student"}
              </span>
            </div>

            <Link
              href="/dashboard/notifications"
              className="grid size-12 place-items-center rounded-[16px] bg-primary text-white"
              aria-label="Notifications"
            >
              <Bell className="size-5" />
            </Link>
          </div>
        </header>

        <main className="px-5 py-8 sm:px-8 lg:px-12">{children}</main>
      </div>

      <Dialog
        open={logoutDialogOpen}
        onClose={() => {
          if (!busy) setLogoutDialogOpen(false);
        }}
        fullWidth
        maxWidth="xs"
        PaperProps={{
          sx: {
            borderRadius: "18px",
            padding: "8px",
          },
        }}
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Sign out?</DialogTitle>
        <DialogContent sx={{ color: "#555", paddingTop: "4px !important" }}>
          You will be returned to the login page.
        </DialogContent>
        <DialogActions sx={{ padding: "16px 24px 20px" }}>
          <Button
            onClick={() => setLogoutDialogOpen(false)}
            disabled={busy}
            sx={{ color: "#252525", textTransform: "none", fontWeight: 600 }}
          >
            Cancel
          </Button>
          <Button
            onClick={logout}
            disabled={busy}
            variant="contained"
            sx={{
              minWidth: 112,
              backgroundColor: "#252525",
              borderRadius: "10px",
              textTransform: "none",
              fontWeight: 700,
              "&:hover": { backgroundColor: "#000" },
            }}
          >
            {busy ? <CircularProgress size={18} color="inherit" /> : "Sign Out"}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}
