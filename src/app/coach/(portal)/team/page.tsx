import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Accent } from "../../../../components/brand/primitives";
import { TeamManager } from "../../../../components/coach/CoachForms";
import { Panel } from "../../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../../components/portal/DashboardHeading";
import { getCoachDirectory, isLeadOrAdmin, requireCoach } from "../../../../lib/coaching";

export const metadata: Metadata = { title: "Coaching team" };

export default async function CoachTeamPage() {
  const coach = await requireCoach();
  if (!isLeadOrAdmin(coach)) redirect("/coach");
  const coaches = await getCoachDirectory();

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Coaching team"
        title={
          <>
            Who delivers <Accent>greatness.</Accent>
          </>
        }
        description="Coaches only see the clients you assign to them. You see everyone."
      />
      <Panel>
        <TeamManager coaches={coaches} />
      </Panel>
    </div>
  );
}
