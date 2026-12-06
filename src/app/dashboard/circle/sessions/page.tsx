import type { Metadata } from "next";
import { CircleHeading, CircleTabs, JoinCircle } from "../../../../components/circle/CircleChrome";
import { SessionCard } from "../../../../components/circle/CircleSessions";
import { EmptyState, Panel } from "../../../../components/dashboard/client/ui";
import { loadEvents } from "../../../../lib/circle-feed";
import { getCircleContext } from "../../../../lib/circle-page";

export const metadata: Metadata = { title: "Live sessions" };

export default async function CircleSessionsPage() {
  const { access, viewer } = await getCircleContext("/dashboard/circle/sessions");
  if (!access.hasAccess) return <JoinCircle />;
  const events = await loadEvents(viewer.id);

  return (
    <div className="space-y-8">
      <CircleHeading description="Monthly group coaching, trainings and hot seats, live with Precious and the team." />
      <CircleTabs base="/dashboard/circle" active="sessions" />
      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-bone">Coming up</h2>
        {events.upcoming.length ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {events.upcoming.map((event) => (
              <SessionCard key={event.id} event={event} moderator={viewer.moderator} />
            ))}
          </div>
        ) : (
          <Panel>
            <EmptyState title="Nothing scheduled yet" body="New sessions are announced in the feed. You'll get the join link here." />
          </Panel>
        )}
      </section>
      {events.past.length ? (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-bone">Replays</h2>
          <div className="grid gap-4 lg:grid-cols-2">
            {events.past.map((event) => (
              <SessionCard key={event.id} event={event} moderator={viewer.moderator} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
