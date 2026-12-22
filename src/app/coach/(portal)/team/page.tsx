import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Accent } from "../../../../components/brand/primitives";
import { TeamManager } from "../../../../components/coach/TeamForms";
import { Panel } from "../../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../../components/portal/DashboardHeading";
import { isLeadOrAdmin } from "../../../../lib/coaching";
import { connectToDatabase } from "../../../../lib/db";
import { requirePortalUser } from "../../../../lib/staff";
import { getTeamDirectory } from "../../../../lib/team-admin";
import { Community } from "../../../../models/Community";

export const metadata: Metadata = { title: "Team" };

export default async function CoachTeamPage() {
  const user = await requirePortalUser();
  if (!isLeadOrAdmin(user)) redirect("/coach");
  await connectToDatabase();
  const [team, communities] = await Promise.all([
    getTeamDirectory(),
    Community.find({}, { slug: 1, name: 1 }).sort({ name: 1 }).lean<{ slug: string; name: string }[]>(),
  ]);

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Team"
        title={
          <>
            Who delivers <Accent>greatness.</Accent>
          </>
        }
        description="Coaches see the clients you assign them. Mentors see their own calls. Community managers run the communities you give them."
      />
      <Panel>
        <TeamManager team={team} communities={communities.map((c) => ({ slug: c.slug, name: c.name }))} />
      </Panel>
    </div>
  );
}
