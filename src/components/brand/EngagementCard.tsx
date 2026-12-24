import Link from "next/link";
import { CalendarClock, CalendarPlus, CreditCard, BadgePercent, Video } from "lucide-react";
import type { ClientEngagement } from "../../lib/consulting";
import { AUDIT_SESSIONS, formatOfferMoney, getNextInstalmentNumber } from "../../lib/offers";

const STATUS_LABELS: Record<string, string> = {
  awaiting_payment: "Awaiting payment",
  awaiting_booking: "Ready to book",
  booked: "Session booked",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

function formatDateTime(value: string | Date) {
  return new Date(value).toLocaleString("en-NG", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Africa/Lagos",
  });
}

function formatDate(value: string | Date) {
  return new Date(value).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Lagos",
  });
}

export default function EngagementCard({
  engagement,
  showDashboardLink = true,
}: {
  engagement: ClientEngagement;
  /** False for guests who haven't set up their dashboard, so account-only links are hidden. */
  showDashboardLink?: boolean;
}) {
  const upcoming = engagement.sessions
    .filter((session) => session.status === "scheduled")
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
  const nextInstalment = showDashboardLink ? getNextInstalmentNumber(engagement) : null;
  const auditSessionsBooked = engagement.sessions.filter((session) => session.status !== "cancelled").length;
  const canBook =
    engagement.status === "awaiting_booking" ||
    engagement.offer === "brand_build" ||
    (engagement.offer === "audit" && auditSessionsBooked < AUDIT_SESSIONS);

  return (
    <article className="rounded-[2rem] bg-ink-900 p-6 ring-1 ring-white/10 sm:p-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-3xl font-semibold text-bone">{engagement.name}</h2>
          <p className="mt-2 text-sm text-ash">
            Paid {formatOfferMoney(engagement.amountPaid, engagement.currency)}
            {engagement.creditApplied > 0 ? ` · ${formatOfferMoney(engagement.creditApplied, engagement.currency)} audit credit` : ""}
            {engagement.plan === "instalments" ? ` · Instalment ${engagement.instalmentsPaid} of ${engagement.instalmentCount}` : ""}
          </p>
        </div>
        <span className="rounded-full bg-gold/10 px-4 py-1.5 text-sm text-gold ring-1 ring-gold/30">
          {STATUS_LABELS[engagement.status] ?? engagement.status}
        </span>
      </div>

      {upcoming.length ? (
        <ul className="mt-8 space-y-3">
          {upcoming.map((session) => (
            <li key={session.id} className="flex flex-wrap items-center gap-4 rounded-2xl bg-ink-950 p-5 ring-1 ring-white/10">
              <CalendarClock className="size-5 text-gold" />
              <span className="flex-1">
                <span className="block text-bone">{formatDateTime(session.startsAt)}</span>
                {session.title ? <span className="block text-sm text-ash">{session.title}</span> : null}
              </span>
              {session.meetingUrl ? (
                <a
                  href={session.meetingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm text-bone ring-1 ring-white/15 hover:ring-gold/60"
                >
                  <Video className="size-4" /> Join call
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-8 flex flex-wrap gap-3">
        {engagement.bookingUrl && canBook ? (
          <a
            href={engagement.bookingUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-12 items-center gap-2 rounded-full bg-gold px-6 font-medium text-on-gold transition-colors hover:bg-gold-bright"
          >
            <CalendarPlus className="size-4" />
            {engagement.offer === "audit"
              ? AUDIT_SESSIONS > 1 && auditSessionsBooked
                ? "Book your next session"
                : "Book your session"
              : upcoming.length
                ? "Book another session"
                : "Book your session"}
          </a>
        ) : null}
        {nextInstalment ? (
          <Link
            href="/checkout?offer=brand_build&plan=instalments"
            className="inline-flex h-12 items-center gap-2 rounded-full px-6 text-bone ring-1 ring-white/15 hover:ring-gold/60"
          >
            <CreditCard className="size-4" /> Pay instalment {nextInstalment}
          </Link>
        ) : null}
      </div>

      {nextInstalment && engagement.nextInstalmentDueAt ? (
        <p className="mt-4 text-sm text-ash">
          Instalment {nextInstalment} of {engagement.instalmentCount} ({formatOfferMoney(engagement.instalmentAmount, engagement.currency)}) is due by{" "}
          {formatDate(engagement.nextInstalmentDueAt)}.
        </p>
      ) : null}

      {showDashboardLink && engagement.auditCredit?.available ? (
        <div className="mt-8 flex flex-wrap items-center gap-4 rounded-2xl bg-gold/10 p-5 ring-1 ring-gold/30">
          <BadgePercent className="size-5 text-gold" />
          <p className="flex-1 text-sm text-bone">
            {engagement.sprint
              ? `You get ${formatOfferMoney(engagement.auditCredit.amount, engagement.currency)} off Brand Build.`
              : `Your audit fee counts toward Brand Build${engagement.auditCredit.deadline ? ` until ${formatDate(engagement.auditCredit.deadline)}` : ""}.`}
          </p>
          <Link href="/checkout?offer=brand_build" className="text-sm font-medium text-gold hover:underline">
            Start Brand Build
          </Link>
        </div>
      ) : null}
    </article>
  );
}
