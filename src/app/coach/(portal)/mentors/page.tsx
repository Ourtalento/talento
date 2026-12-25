import type { Metadata } from "next";
import { Accent } from "../../../../components/brand/primitives";
import { CallsTable, MentorsTable } from "../../../../components/coach/MentorsTables";
import type { MentorProfileForm } from "../../../../components/coach/ShowingUpForms";
import { Panel } from "../../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../../components/portal/DashboardHeading";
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
    ? await User.find(
        {
          // Admins can host calls too, and anyone who already has a profile stays listed.
          $or: [{ role: { $in: ["coach", "mentor", "admin"] } }, { _id: { $in: await MentorProfile.distinct("userId") } }],
          coachActive: { $ne: false },
          deletedAt: null,
        },
        { firstName: 1, lastName: 1, email: 1 }
      )
        .sort({ firstName: 1 })
        .lean<CoachRow[]>()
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
        description="Members book 15, 30 or 60-minute calls in the app. Each person sets their meeting link and weekly hours here; the app shows members only the times they’re free. Every member gets 2 credits a month; cancelling more than 24 hours ahead gives them back."
      />

      <Panel title={lead ? "Mentors" : "Your profile and hours"}>
        <p className="mb-4 text-sm text-ash">Click a name to set their days, hours, meeting link and profile.</p>
        <MentorsTable
          canPublish={lead}
          rows={coaches.map((c) => {
            const p = profileOf.get(String(c._id));
            return {
              id: String(c._id),
              name: `${c.firstName} ${c.lastName}`.trim(),
              email: c.email,
              profile: {
                userId: String(c._id),
                headline: p?.headline ?? "",
                bio: p?.bio ?? "",
                expertise: p?.expertise ?? [],
                tags: p?.tags ?? [],
                languages: p?.languages ?? ["English"],
                callTypes: (p?.callTypes ?? []).map((t) => ({ minutes: t.minutes, credits: t.credits })),
                meetingUrl: p?.meetingUrl ?? "",
                availability: (p?.availability ?? []).map((a) => ({ day: a.day, start: a.start, end: a.end })),
                timeOff: (p?.timeOff ?? []).map((t) => ({ from: t.from, to: t.to, note: t.note ?? "" })),
                bufferMinutes: p?.bufferMinutes ?? 15,
                minNoticeHours: p?.minNoticeHours ?? 12,
                published: Boolean(p?.published),
                isKickoffMentor: Boolean(p?.isKickoffMentor),
              },
            };
          })}
        />
      </Panel>

      <Panel title="Calls (last two weeks and coming up)">
        <CallsTable
          showHost={lead}
          rows={bookings.map((b) => ({
            id: String(b._id),
            memberId: String(b.userId),
            member: nameOf.get(String(b.userId)) ?? "Member",
            host: nameOf.get(String(b.mentorId)) ?? "Mentor",
            when: formatDateTime(b.startsAt),
            minutes: b.minutes,
            kickoff: b.kickoff,
            status: b.status,
            past: new Date(b.endsAt).getTime() < now,
            meetingUrl: b.meetingUrl ?? "",
            rating: b.rating ?? null,
            actionItems: [...(b.actionItems ?? [])],
          }))}
        />
      </Panel>
    </div>
  );
}
