import Link from "next/link";
import { ArrowUpRight, CalendarClock, CalendarPlus, Check, Download, ExternalLink, Video } from "lucide-react";
import type { ClientDeliverable } from "../../../lib/coaching";
import { formatDate, formatDateTime } from "../../../lib/format";

export function Panel({
  title,
  action,
  children,
  className = "",
}: {
  title?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-[1.75rem] bg-ink-900 p-6 ring-1 ring-white/10 sm:p-8 ${className}`}>
      {title || action ? (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          {title ? <h2 className="text-xl font-semibold text-bone">{title}</h2> : <span />}
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: { label: string; href: string };
}) {
  return (
    <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center">
      <p className="font-display text-xl text-bone">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-ash">{body}</p>
      {action ? (
        <Link
          href={action.href}
          className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-gold px-5 text-sm font-medium text-on-gold hover:bg-gold-bright"
        >
          {action.label} <ArrowUpRight className="size-4" />
        </Link>
      ) : null}
    </div>
  );
}

export function GoldLink({ href, children, external = false }: { href: string; children: React.ReactNode; external?: boolean }) {
  const className =
    "inline-flex h-11 items-center gap-2 rounded-full bg-gold px-5 text-sm font-medium text-on-gold transition-colors hover:bg-gold-bright";
  return external ? (
    <a href={href} target="_blank" rel="noreferrer" className={className}>
      {children}
    </a>
  ) : (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

export function GhostLink({ href, children, external = false }: { href: string; children: React.ReactNode; external?: boolean }) {
  const className =
    "inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm text-bone ring-1 ring-white/15 transition hover:ring-gold/60";
  return external ? (
    <a href={href} target="_blank" rel="noreferrer" className={className}>
      {children}
    </a>
  ) : (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

type PathStep = { name: string; detail: string; state: "done" | "current" | "next"; href?: string };

/** Audit → Brand Build → Growth Circle, with where the client is now. */
export function PathTracker({ steps }: { steps: PathStep[] }) {
  return (
    <ol className="grid gap-3 md:grid-cols-3">
      {steps.map((step, index) => (
        <li
          key={step.name}
          className={`relative rounded-2xl p-5 ring-1 ${
            step.state === "current"
              ? "bg-gradient-to-b from-gold/[0.14] to-ink-850 ring-gold/50"
              : step.state === "done"
                ? "bg-ink-850 ring-white/10"
                : "bg-ink-950 ring-white/5"
          }`}
        >
          <div className="flex items-center gap-3">
            <span
              className={`grid size-8 place-items-center rounded-full text-sm font-medium ${
                step.state === "done"
                  ? "bg-gold text-on-gold"
                  : step.state === "current"
                    ? "bg-gold/15 text-gold ring-1 ring-gold/50"
                    : "bg-white/5 text-smoke"
              }`}
            >
              {step.state === "done" ? <Check className="size-4" strokeWidth={3} /> : index + 1}
            </span>
            <span className={`font-display text-lg ${step.state === "next" ? "text-ash" : "text-bone"}`}>{step.name}</span>
          </div>
          <p className={`mt-3 text-sm ${step.state === "next" ? "text-smoke" : "text-ash"}`}>{step.detail}</p>
          {step.href ? (
            <Link href={step.href} className="mt-3 inline-block text-sm text-gold hover:underline">
              Open
            </Link>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

const PILLAR_NAMES = [
  ["identity", "Identity"],
  ["visibility", "Visibility"],
  ["value", "Value"],
  ["accountability", "Accountability"],
] as const;

export function PillarBars({ progress }: { progress: Record<(typeof PILLAR_NAMES)[number][0], number> }) {
  return (
    <ul className="space-y-5">
      {PILLAR_NAMES.map(([key, name]) => (
        <li key={key}>
          <div className="flex items-baseline justify-between text-sm">
            <span className="text-bone">{name}</span>
            <span className="text-ash">{progress[key]}%</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/5" role="progressbar" aria-label={name} aria-valuenow={progress[key]} aria-valuemin={0} aria-valuemax={100}>
            <div
              className="h-full rounded-full bg-gradient-to-r from-gold-deep via-gold to-gold-bright"
              style={{ width: `${Math.max(progress[key], 2)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export type SessionRow = {
  id: string;
  title: string;
  programme: string;
  startsAt: string | Date;
  status: string;
  meetingUrl: string;
  /** Booked on our own calendar: can be moved or cancelled from the dashboard. */
  bookingId?: string;
  /** Set by the data loader; components stay pure. */
  isPast?: boolean;
};

export function SessionList({ sessions, empty }: { sessions: SessionRow[]; empty?: React.ReactNode }) {
  if (!sessions.length) return <>{empty ?? null}</>;
  return (
    <ul className="space-y-3">
      {sessions.map((session) => {
        const past = Boolean(session.isPast);
        return (
          <li key={session.id} className="flex flex-wrap items-center gap-4 rounded-2xl bg-ink-950 p-4 ring-1 ring-white/10 sm:p-5">
            <span className="grid size-11 place-items-center rounded-xl bg-gold/10 text-gold ring-1 ring-gold/20">
              <CalendarClock className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-bone">{formatDateTime(session.startsAt)}</span>
              <span className="block truncate text-sm text-ash">
                {session.title || session.programme}
                {session.status === "cancelled" ? " · Cancelled" : session.status === "completed" ? " · Completed" : ""}
              </span>
            </span>
            {session.meetingUrl && session.status === "scheduled" && !past ? (
              <a
                href={session.meetingUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm text-bone ring-1 ring-white/15 hover:ring-gold/60"
              >
                <Video className="size-4" /> Join call
              </a>
            ) : null}
            {session.bookingId && session.status === "scheduled" && !past ? (
              <a
                href={`/dashboard/book?booking=${session.bookingId}`}
                className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm text-ash ring-1 ring-white/15 hover:text-bone"
              >
                Change
              </a>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export function BookButton({ href, label = "Book a session" }: { href: string; label?: string }) {
  return (
    <GoldLink href={href}>
      <CalendarPlus className="size-4" /> {label}
    </GoldLink>
  );
}

export function DeliverableCard({ deliverable }: { deliverable: ClientDeliverable }) {
  const paragraphs = deliverable.body.split(/\n{2,}/).filter(Boolean);
  return (
    <article className="flex h-full flex-col rounded-[1.75rem] bg-ink-900 p-6 ring-1 ring-white/10 transition hover:ring-gold/30">
      <p className="text-xs uppercase tracking-[0.2em] text-gold">{deliverable.typeLabel}</p>
      <h3 className="mt-3 text-xl font-semibold text-bone">{deliverable.title}</h3>
      <p className="mt-1 text-xs text-smoke">Added {formatDate(deliverable.createdAt)}</p>
      {paragraphs.length ? (
        <details className="group mt-5 flex-1">
          <summary className="cursor-pointer list-none text-sm text-ash [&::-webkit-details-marker]:hidden">
            <span className="line-clamp-3 whitespace-pre-line group-open:hidden">{deliverable.body}</span>
            <span className="mt-2 inline-block text-gold group-open:hidden">Read more</span>
          </summary>
          <div className="space-y-3 whitespace-pre-line text-sm leading-relaxed text-bone/85">
            {paragraphs.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
        </details>
      ) : (
        <div className="flex-1" />
      )}
      {deliverable.linkUrl || deliverable.fileUrl ? (
        <div className="mt-6 flex flex-wrap gap-2">
          {deliverable.fileUrl ? (
            <a
              href={deliverable.fileUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-gold px-4 py-2 text-sm font-medium text-on-gold hover:bg-gold-bright"
            >
              <Download className="size-4" /> {deliverable.fileName || "Download"}
            </a>
          ) : null}
          {deliverable.linkUrl ? (
            <a
              href={deliverable.linkUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm text-bone ring-1 ring-white/15 hover:ring-gold/60"
            >
              <ExternalLink className="size-4" /> Open
            </a>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

export function StatusPill({ children, tone = "gold" }: { children: React.ReactNode; tone?: "gold" | "muted" | "green" | "red" }) {
  const tones = {
    gold: "bg-gold/10 text-gold ring-gold/30",
    muted: "bg-white/5 text-ash ring-white/10",
    green: "bg-emerald-500/10 text-emerald-300 ring-emerald-500/30",
    red: "bg-red-500/10 text-red-300 ring-red-500/30",
  };
  return <span className={`inline-flex rounded-full px-3 py-1 text-xs ring-1 ${tones[tone]}`}>{children}</span>;
}
