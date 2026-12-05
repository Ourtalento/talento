import Link from "next/link";
import { Container } from "./primitives";

const COLUMNS = [
  {
    title: "Work with us",
    links: [
      { href: "/audit", label: "Brand Clarity Audit" },
      { href: "/brand-build", label: "Brand Build Programme" },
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
    title: "Account",
    links: [
      { href: "/login", label: "Log in" },
      { href: "/register?offer=audit", label: "Create account" },
      { href: "https://preciousevans.com", label: "Precious Evans" },
    ],
  },
];

export default function BrandFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-white/10 bg-ink-950 pt-20">
      <Container>
        <div className="grid gap-14 lg:grid-cols-[1.3fr_2fr]">
          <div>
            <img src="/logo.svg" alt="Ourtalento" className="h-6 w-auto invert" />
            <p className="mt-6 max-w-sm text-ash">
              A personal brand consulting firm for professionals, emerging talent and
              founders. Built on the T.R.U.E. Method™.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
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
          <p>© {new Date().getFullYear()} Ourtalento. All rights reserved.</p>
          <p>Impossible not to be great.</p>
        </div>
      </Container>
    </footer>
  );
}
