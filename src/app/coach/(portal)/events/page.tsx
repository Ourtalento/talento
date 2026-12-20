import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Accent } from "../../../../components/brand/primitives";
import { CancelEventButton, CheckInForm, EventForm } from "../../../../components/coach/CatalogueForms";
import { EmptyState, Panel } from "../../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../../components/portal/DashboardHeading";
import { toLagosInput } from "../../../../lib/catalogue/admin";
import { naira } from "../../../../lib/catalogue/common";
import { isLeadOrAdmin, requireCoach } from "../../../../lib/coaching";
import { formatDateTime } from "../../../../lib/format";
import { Event } from "../../../../models/Event";
import { EventBooking } from "../../../../models/EventBooking";

export const metadata: Metadata = { title: "Events" };

type EventRow = {
  _id: unknown;
  slug: string;
  title: string;
  description?: string;
  coverUrl?: string;
  mode: string;
  venue?: string;
  joinUrl?: string;
  startsAt: Date;
  endsAt: Date;
  capacity: number;
  priceNgn: number;
  pricePoints: number;
  registrationOpen: boolean;
  published: boolean;
  cancelledAt?: Date | null;
};

export default async function EventsAdminPage() {
  const coach = await requireCoach();
  if (!isLeadOrAdmin(coach)) redirect("/coach");

  const now = new Date();
  const [upcoming, past] = await Promise.all([
    Event.find({ endsAt: { $gte: now } }).sort({ startsAt: 1 }).limit(50).lean<EventRow[]>(),
    Event.find({ endsAt: { $lt: now } }).sort({ startsAt: -1 }).limit(10).lean<EventRow[]>(),
  ]);
  const counts = await EventBooking.aggregate<{ _id: unknown; booked: number; checkedIn: number }>([
    { $match: { eventId: { $in: [...upcoming, ...past].map((e) => e._id) }, status: "confirmed" } },
    { $group: { _id: "$eventId", booked: { $sum: 1 }, checkedIn: { $sum: { $cond: [{ $ifNull: ["$checkedInAt", false] }, 1, 0] } } } },
  ]);
  const countOf = new Map(counts.map((c) => [String(c._id), c]));

  const row = (e: EventRow) => {
    const c = countOf.get(String(e._id));
    const status = e.cancelledAt ? "Cancelled" : e.published ? (e.registrationOpen ? "Open" : "Closed") : "Draft";
    return (
      <li key={e.slug} className="space-y-3 rounded-2xl bg-ink-950 p-5 ring-1 ring-white/10">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-bone">{e.title}</p>
            <p className="text-sm text-ash">
              {formatDateTime(e.startsAt)} · {e.mode === "online" ? "Online" : e.venue} · {naira(e.priceNgn)} · {status}
            </p>
            <p className="text-sm text-ash">
              {c?.booked ?? 0} booked{e.capacity ? ` of ${e.capacity}` : ""} · {c?.checkedIn ?? 0} checked in
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a href={`/api/coach/catalogue/events/${e.slug}/attendees`} className="text-sm text-gold underline">
              Attendees (CSV)
            </a>
            {!e.cancelledAt && e.endsAt > now && <CancelEventButton slug={e.slug} title={e.title} />}
          </div>
        </div>
        {!e.cancelledAt && (
          <details>
            <summary className="cursor-pointer text-sm text-gold">Edit</summary>
            <div className="mt-4">
              <EventForm
                event={{
                  slug: e.slug,
                  title: e.title,
                  description: e.description ?? "",
                  coverUrl: e.coverUrl ?? "",
                  mode: e.mode,
                  venue: e.venue ?? "",
                  joinUrl: e.joinUrl ?? "",
                  startsAt: toLagosInput(e.startsAt),
                  endsAt: toLagosInput(e.endsAt),
                  capacity: e.capacity,
                  priceNgn: e.priceNgn,
                  pricePoints: e.pricePoints,
                  registrationOpen: e.registrationOpen,
                  published: e.published,
                }}
              />
            </div>
          </details>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Events"
        title={
          <>
            Events and <Accent>tickets.</Accent>
          </>
        }
        description="Workshops, mixers and clinics people book in the app. Free events book straight away; paid ones go through Paystack. Ticket holders get a QR code and a reminder the day before."
      />
      <Panel title="Check in at the door">
        <CheckInForm />
      </Panel>
      <Panel title={`Upcoming (${upcoming.length})`}>
        {upcoming.length ? <ul className="space-y-4">{upcoming.map(row)}</ul> : <EmptyState title="No upcoming events" body="Create one below." />}
      </Panel>
      <Panel title="New event">
        <EventForm />
      </Panel>
      {past.length > 0 && (
        <Panel title="Past events">
          <ul className="space-y-4">{past.map(row)}</ul>
        </Panel>
      )}
    </div>
  );
}
