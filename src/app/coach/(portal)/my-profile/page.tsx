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
    callTypes?: { minutes: number; calEventTypeId: number; credits: number }[];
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
            : "You’re not listed in the app yet. Fill this in; an admin adds your booking calendar and lists you."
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
            published: Boolean(p?.published),
            isKickoffMentor: Boolean(p?.isKickoffMentor),
          }}
        />
      </Panel>
    </div>
  );
}
