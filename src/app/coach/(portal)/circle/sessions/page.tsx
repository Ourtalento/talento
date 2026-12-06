import type { Metadata } from "next";
import { CircleHeading, CircleTabs } from "../../../../../components/circle/CircleChrome";
import { SessionCard, SessionComposer } from "../../../../../components/circle/CircleSessions";
import { Panel } from "../../../../../components/dashboard/client/ui";
import { loadEvents } from "../../../../../lib/circle-feed";
import { requireCoach } from "../../../../../lib/coaching";

export const metadata: Metadata = { title: "Circle sessions" };

export default async function CoachCircleSessionsPage() {
  const coach = await requireCoach();
  const events = await loadEvents(String(coach._id));

  return (
    <div className="space-y-8">
      <CircleHeading description="Schedule group coaching and trainings. Members see them, RSVP, and get the join link 30 minutes before." />
      <CircleTabs base="/coach/circle" active="sessions" />
      <Panel title="Schedule a session">
        <SessionComposer />
      </Panel>
      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-bone">Coming up</h2>
        {events.upcoming.length ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {events.upcoming.map((event) => (
              <SessionCard key={event.id} event={event} moderator />
            ))}
          </div>
        ) : (
          <p className="text-ash">Nothing scheduled yet.</p>
        )}
      </section>
      {events.past.length ? (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-bone">Past sessions</h2>
          <p className="text-sm text-ash">Add a recording link so members can catch up.</p>
          <div className="grid gap-4 lg:grid-cols-2">
            {events.past.map((event) => (
              <SessionCard key={event.id} event={event} moderator />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
