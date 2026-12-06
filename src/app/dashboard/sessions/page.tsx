import type { Metadata } from "next";
import { Accent } from "../../../components/brand/primitives";
import { BookButton, Panel, SessionList } from "../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../components/portal/DashboardHeading";
import { getClientDashboard } from "../../../lib/client-dashboard";

export const metadata: Metadata = { title: "Sessions" };

export default async function SessionsPage() {
  const data = await getClientDashboard();
  const bookable = data.engagements.find((engagement) => engagement.bookingUrl && engagement.status !== "completed");

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Sessions"
        title={
          <>
            Time with <Accent>Precious.</Accent>
          </>
        }
        description="Every call you've booked, with links to join. Reschedule from your cal.com confirmation email."
        action={bookable?.bookingUrl ? <BookButton href={bookable.bookingUrl} /> : null}
      />
      <Panel title="Upcoming">
        <SessionList sessions={data.upcomingSessions} empty={<p className="text-ash">Nothing booked yet.</p>} />
      </Panel>
      <Panel title="Past">
        <SessionList sessions={data.pastSessions} empty={<p className="text-ash">Your completed sessions will show here.</p>} />
      </Panel>
    </div>
  );
}
