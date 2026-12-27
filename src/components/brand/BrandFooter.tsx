import Link from "next/link";
import { Container } from "./primitives";
import BrandLogo from "./BrandLogo";

const COLUMNS = [
  {
    title: "Work with us",
    links: [
      { href: "/brand-sprint", label: "Brand Sprint" },
      { href: "/brand-doctor", label: "Brand Doctor" },
      { href: "/brand-build", label: "Brand Build" },
      { href: "/growth-circle", label: "Growth Circle" },
      { href: "/workshops", label: "Workshops for institutions" },
    ],
  },
  {
    title: "Ourtalento",
    links: [
      { href: "/about", label: "About" },
      { href: "/events", label: "Events" },
      { href: "/resources", label: "Resources" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    title: "The app",
    links: [
      { href: "/app", label: "Ourtalento app" },
      { href: "/help", label: "Help Center" },
      { href: "/brand-doctor", label: "Brand Doctor" },
      { href: "/delete-account", label: "Delete your account" },
    ],
  },
  {
    title: "Account",
    links: [
      { href: "/login", label: "Log in" },
      { href: "/europe", label: "Spain Community (Europe)" },
      { href: "https://preciousevans.com", label: "Precious Evans" },
    ],
  },
];

const LEGAL = [
  { href: "/privacy", label: "Privacy" },
  { href: "/data-protection", label: "Data protection" },
  { href: "/terms", label: "Terms" },
  { href: "/community-guidelines", label: "Community guidelines" },
];

export default function BrandFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-white/10 bg-ink-950 pt-20">
      <Container>
        <div className="grid gap-14 lg:grid-cols-[1.3fr_2fr]">
          <div>
            <BrandLogo className="h-9" />
            <p className="mt-6 max-w-sm text-ash">
              A brand consulting and coaching firm for founders, small business owners and
              creatives.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-10 sm:grid-cols-4">
            {COLUMNS.map((column) => (
              <div key={column.title}>
                <p className="text-xs uppercase tracking-[0.2em] text-smoke">{column.title}</p>
                <ul className="mt-5 space-y-3">
                  {column.links.map((link) => (
                    <li key={link.href}>
                      <Link href={link.href} className="text-sm text-ash transition-colors hover:text-gold">
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <p
          aria-hidden
          className="pointer-events-none mt-20 select-none whitespace-nowrap text-center font-display text-[17vw] font-semibold leading-[0.8] tracking-[-0.06em] text-white/[0.04]"
        >
          ourtalento
        </p>

        <div className="flex flex-col gap-3 border-t border-white/10 py-8 text-xs text-smoke sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} Ourtalento Limited. All rights reserved.</p>
          <nav aria-label="Legal" className="flex flex-wrap gap-x-5 gap-y-2">
            {LEGAL.map((link) => (
              <Link key={link.href} href={link.href} className="hover:text-gold">
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      </Container>
    </footer>
  );
}
