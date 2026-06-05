import Link from "next/link";

export type FooterVariant = "site" | "student" | "admin";

const FOOTER_CONFIG: Record<
  FooterVariant,
  {
    primaryAction: { href: string; label: string };
    secondaryAction: { href: string; label: string };
    links: Array<{ href: string; label: string }>;
  }
> = {
  site: {
    primaryAction: { href: "/register", label: "Apply to Join Ourtalento" },
    secondaryAction: { href: "/contact", label: "Contact Us" },
    links: [
      { href: "/", label: "Home" },
      { href: "/about", label: "About Us" },
      { href: "/resources", label: "Resources" },
      { href: "/events", label: "Events" },
      { href: "/contact", label: "Contact Us" },
    ],
  },
  student: {
    primaryAction: { href: "/dashboard/lessons", label: "Go to Lessons" },
    secondaryAction: { href: "/contact", label: "Contact Support" },
    links: [
      { href: "/dashboard", label: "Overview" },
      { href: "/dashboard/lessons", label: "Lessons" },
      { href: "/dashboard/account-settings", label: "Account Settings" },
      { href: "/", label: "Homepage" },
    ],
  },
  admin: {
    primaryAction: { href: "/silencekeepsitgoingtalentoprecious/dashboard/users", label: "Manage Users" },
    secondaryAction: { href: "/contact", label: "Contact Us" },
    links: [
      { href: "/silencekeepsitgoingtalentoprecious/dashboard", label: "Overview" },
      { href: "/silencekeepsitgoingtalentoprecious/dashboard/users", label: "Users" },
      { href: "/silencekeepsitgoingtalentoprecious/dashboard/lessons", label: "Lessons" },
      { href: "/silencekeepsitgoingtalentoprecious/dashboard/admin-manager", label: "Admin Manager" },
      { href: "/", label: "Homepage" },
    ],
  },
};

type FooterProps = {
  variant?: FooterVariant;
};

export default function Footer({ variant = "site" }: FooterProps) {
  const config = FOOTER_CONFIG[variant];

  return (
    <footer className="mt-10 border-t border-[rgba(76,76,76,0.25)] bg-white-soft">
      <div className="mx-auto max-w-7xl lg:max-w-[80%] px-4 py-10">
        <div className="flex flex-col gap-8">
          <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <img src="/logo.svg" alt="Talento" className="h-7 w-auto" />
              <p className="mt-4 max-w-lg text-sm leading-relaxed text-[rgba(37,37,37,0.7)]">
                A space for young people to discover their path & build valuable skills. Built on purpose, identity & influence.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                href={config.secondaryAction.href}
                className="rounded-full border border-primary px-6 py-3 text-sm font-semibold text-primary transition hover:bg-primary hover:text-white"
              >
                {config.secondaryAction.label}
              </Link>
              <Link
                href={config.primaryAction.href}
                className="rounded-full bg-primary px-6 py-3 text-sm font-semibold text-white"
              >
                {config.primaryAction.label}
              </Link>
            </div>
          </div>

          <div className="flex flex-col items-start justify-between gap-5 border-t border-primary/10 pt-6 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-4 text-sm font-semibold text-primary">
              {config.links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="transition hover:opacity-70"
                >
                  {link.label}
                </Link>
              ))}
            </div>

            <p className="text-sm text-[rgba(37,37,37,0.7)]">
              Copyright © 2026 Ourtalento | All Rights Reserved
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
