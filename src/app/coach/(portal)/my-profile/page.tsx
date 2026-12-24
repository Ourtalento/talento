import type { Metadata } from "next";
import { Accent } from "../../../../components/brand/primitives";
import { MentorProfileEditor } from "../../../../components/coach/ShowingUpForms";
import { Panel } from "../../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../../components/portal/DashboardHeading";
import { connectToDatabase } from "../../../../lib/db";
import { requirePortalUser } from "../../../../lib/staff";
import { MentorProfile } from "../../../../models/MentorProfile";

export const metadata: Metadata = { title: "My mentor profile" };

export default async function MyMentorProfilePage() {
  const user = await requirePortalUser(["coach", "mentor"]);
  await connectToDatabase();
  const p = await MentorProfile.findOne({ userId: user._id }).lean<{
    headline?: string;
    bio?: string;
    expertise?: string[];
    tags?: string[];
    languages?: string[];
    callTypes?: { minutes: number; credits: number }[];
    meetingUrl?: string;
    availability?: { day: number; start: string; end: string }[];
    timeOff?: { from: string; to: string; note?: string }[];
    bufferMinutes?: number;
    minNoticeHours?: number;
    published?: boolean;
    isKickoffMentor?: boolean;
  }>();

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="My mentor profile"
        title={
          <>
            How members <Accent>see you.</Accent>
          </>
        }
        description={
          p?.published
            ? "You’re listed in the app. Changes show straight away."
            : "You’re not listed in the app yet. Fill this in, with your meeting link and the hours you take calls; an admin lists you."
        }
      />
      <Panel>
        <MentorProfileEditor
          canPublish={false}
          profile={{
            userId: String(user._id),
            headline: p?.headline ?? "",
            bio: p?.bio ?? "",
            expertise: p?.expertise ?? [],
            tags: p?.tags ?? [],
            languages: p?.languages ?? ["English"],
            callTypes: p?.callTypes ?? [],
            meetingUrl: p?.meetingUrl ?? "",
            availability: p?.availability ?? [],
            timeOff: (p?.timeOff ?? []).map((t) => ({ from: t.from, to: t.to, note: t.note ?? "" })),
            bufferMinutes: p?.bufferMinutes ?? 15,
            minNoticeHours: p?.minNoticeHours ?? 12,
            published: Boolean(p?.published),
            isKickoffMentor: Boolean(p?.isKickoffMentor),
          }}
        />
      </Panel>
    </div>
  );
}
