import Link from "next/link";
import type { ReactNode } from "react";
import { Container, Eyebrow } from "../primitives";

export type LegalSection = { id: string; title: string; body: ReactNode };

const OTHERS = [
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/data-protection", label: "Data Protection" },
  { href: "/terms", label: "Terms of Use" },
  { href: "/community-guidelines", label: "Community Guidelines" },
];

/** Shared layout for the legal pages: title, last-updated date, contents list and sections. */
export default function LegalPage({
  eyebrow,
  title,
  updated,
  intro,
  sections,
  path,
}: {
  eyebrow: string;
  title: string;
  updated: string;
  intro: ReactNode;
  sections: LegalSection[];
  path: string;
}) {
  return (
    <>
      <section className="relative overflow-hidden pb-10 pt-32 sm:pt-44">
        <div aria-hidden className="brand-grid-bg absolute inset-0" />
        <div aria-hidden className="absolute -top-48 left-1/3 h-[30rem] w-[44rem] -translate-x-1/2 rounded-full bg-gold/10 blur-[140px]" />
        <Container className="relative">
          <Eyebrow>{eyebrow}</Eyebrow>
          <h1 className="mt-6 max-w-4xl text-[clamp(2.5rem,6vw,4.5rem)] font-semibold leading-[0.95] text-bone">{title}</h1>
          <p className="mt-6 text-sm text-smoke">Last updated {updated}</p>
          <div className="mt-8 max-w-3xl space-y-4 text-lg leading-relaxed text-ash">{intro}</div>
        </Container>
      </section>

      <section className="pb-28">
        <Container className="grid gap-14 lg:grid-cols-[16rem_1fr]">
          <nav aria-label="On this page" className="lg:sticky lg:top-28 lg:self-start">
            <p className="text-xs uppercase tracking-[0.2em] text-smoke">On this page</p>
            <ol className="mt-4 space-y-2 text-sm">
              {sections.map((section, i) => (
                <li key={section.id}>
                  <a href={`#${section.id}`} className="text-ash hover:text-gold">
                    {i + 1}. {section.title}
                  </a>
                </li>
              ))}
            </ol>
            <p className="mt-10 text-xs uppercase tracking-[0.2em] text-smoke">Also read</p>
            <ul className="mt-4 space-y-2 text-sm">
              {OTHERS.filter((o) => o.href !== path).map((other) => (
                <li key={other.href}>
                  <Link href={other.href} className="text-ash hover:text-gold">
                    {other.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="max-w-3xl space-y-14">
            {sections.map((section, i) => (
              <section key={section.id} id={section.id} className="scroll-mt-28">
                <h2 className="text-2xl font-semibold text-bone sm:text-3xl">
                  <span className="mr-3 font-serif-accent italic text-gold/70">{i + 1}.</span>
                  {section.title}
                </h2>
                <div className="legal-body mt-5 space-y-4 leading-relaxed text-ash">{section.body}</div>
              </section>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}

/** A bulleted list in legal copy. */
export function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc space-y-2 pl-5 marker:text-gold/70">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

/** A two-column table in legal copy. */
export function InfoTable({ head, rows }: { head: [string, string]; rows: [ReactNode, ReactNode][] }) {
  return (
    <div className="overflow-x-auto rounded-2xl ring-1 ring-white/10">
      <table className="w-full text-left text-sm">
        <thead className="bg-ink-900 text-bone">
          <tr>
            <th className="px-4 py-3 font-medium">{head[0]}</th>
            <th className="px-4 py-3 font-medium">{head[1]}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10">
          {rows.map(([a, b], i) => (
            <tr key={i} className="align-top">
              <td className="px-4 py-3 text-bone">{a}</td>
              <td className="px-4 py-3">{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A mailto link styled for legal copy. */
export function Mail({ to }: { to: string }) {
  return (
    <a href={`mailto:${to}`} className="text-gold underline-offset-4 hover:underline">
      {to}
    </a>
  );
}
