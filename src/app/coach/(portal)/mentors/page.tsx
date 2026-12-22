import type { Metadata } from "next";
import Link from "next/link";
import { Accent } from "../../../../components/brand/primitives";
import { ActionItemsForm, MentorProfileEditor, type MentorProfileForm } from "../../../../components/coach/ShowingUpForms";
import { EmptyState, Panel } from "../../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../../components/portal/DashboardHeading";
import { isCalConfigured } from "../../../../lib/cal-api";
import { isLeadOrAdmin, requireCoach } from "../../../../lib/coaching";
import { formatDateTime } from "../../../../lib/format";
import { MentorBooking } from "../../../../models/MentorBooking";
import { MentorProfile } from "../../../../models/MentorProfile";
import { User } from "../../../../models/User";

export const metadata: Metadata = { title: "Mentors" };

function daysAgo(days: number) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

type CoachRow = { _id: unknown; firstName: string; lastName: string; email: string; coachActive?: boolean };

export default async function MentorsPage() {
  const coach = await requireCoach();
  const lead = isLeadOrAdmin(coach);

  const coaches = lead
    ? await User.find({ role: { $in: ["coach", "mentor"] }, coachActive: { $ne: false } }, { firstName: 1, lastName: 1, email: 1 }).sort({ firstName: 1 }).lean<CoachRow[]>()
    : [{ _id: coach._id, firstName: coach.firstName, lastName: coach.lastName, email: coach.email }];
  const profiles = await MentorProfile.find({ userId: { $in: coaches.map((c) => c._id) } }).lean<(Omit<MentorProfileForm, "userId"> & { userId: unknown })[]>();
  const profileOf = new Map(profiles.map((p) => [String(p.userId), p]));

  const bookings = await MentorBooking.find({
    ...(lead ? {} : { mentorId: coach._id }),
    startsAt: { $gte: daysAgo(14) },
  })
    .sort({ startsAt: 1 })
    .limit(100)
    .lean<{ _id: unknown; userId: unknown; mentorId: unknown; minutes: number; startsAt: Date; endsAt: Date; status: string; meetingUrl: string; kickoff: boolean; rating?: number | null; actionItems: string[] }[]>();
  const people = await User.find({ _id: { $in: bookings.flatMap((b) => [b.userId, b.mentorId]) } }, { firstName: 1, lastName: 1 }).lean<{ _id: unknown; firstName: string; lastName: string }[]>();
  const nameOf = new Map(people.map((p) => [String(p._id), `${p.firstName} ${p.lastName}`]));
  const now = daysAgo(0).getTime();

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Mentors"
        title={
          <>
            Calls and <Accent>profiles.</Accent>
          </>
        }
        description="Members book 15, 30 or 60-minute calls in the app. Each length is a cal.com event type: cal.com holds the calendar and makes the Meet link. Every member gets 2 credits a month; cancelling more than 24 hours ahead gives them back."
      />
      {!isCalConfigured() ? (
        <p className="rounded-2xl bg-red-500/10 p-4 text-sm text-red-300 ring-1 ring-red-400/30">
          CAL_API_KEY isn’t set, so booking in the app is switched off. Add it in Vercel (cal.com → Settings → Developer → API keys).
        </p>
      ) : null}

      <Panel title="Calls (last two weeks and coming up)">
        {bookings.length ? (
          <ul className="space-y-3">
            {bookings.map((b) => {
              const past = new Date(b.endsAt).getTime() < now;
              return (
                <li key={String(b._id)} className="rounded-2xl bg-ink-950 p-4 ring-1 ring-white/10">
                  <div className="flex flex-wrap justify-between gap-2">
                    <Link href={`/coach/members/${String(b.userId)}`} className="text-bone hover:text-gold">
                      {nameOf.get(String(b.userId)) ?? "Member"}
                      {lead ? <span className="text-ash"> with {nameOf.get(String(b.mentorId)) ?? "mentor"}</span> : null}
                    </Link>
                    <span className="text-sm text-ash">
                      {formatDateTime(b.startsAt)} · {b.minutes} min{b.kickoff ? " · kickoff" : ""}
                      {b.status === "cancelled" ? " · cancelled" : ""}
                      {b.rating ? ` · ${b.rating}★` : ""}
                    </span>
                  </div>
                  {b.status === "booked" && !past && b.meetingUrl ? (
                    <a href={b.meetingUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-sm text-gold underline">
                      Join link
                    </a>
                  ) : null}
                  {b.status === "booked" && past ? <ActionItemsForm bookingId={String(b._id)} existing={b.actionItems} /> : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState title="No calls yet" body="Calls members book in the app appear here." />
        )}
      </Panel>

      {coaches.map((c) => {
        const p = profileOf.get(String(c._id));
        return (
          <Panel key={String(c._id)} title={`${c.firstName} ${c.lastName}${p?.published ? " · listed" : ""}`}>
            <MentorProfileEditor
              canPublish={lead}
              profile={{
                userId: String(c._id),
                headline: p?.headline ?? "",
                bio: p?.bio ?? "",
                expertise: p?.expertise ?? [],
                tags: p?.tags ?? [],
                languages: p?.languages ?? ["English"],
                callTypes: p?.callTypes ?? [],
                published: Boolean(p?.published),
                isKickoffMentor: Boolean(p?.isKickoffMentor),
              }}
            />
          </Panel>
        );
      })}
    </div>
  );
}
