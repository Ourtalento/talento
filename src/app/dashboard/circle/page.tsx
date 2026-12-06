import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock } from "lucide-react";
import CircleFeed from "../../../components/circle/CircleFeed";
import { CircleHeading, CircleTabs, JoinCircle } from "../../../components/circle/CircleChrome";
import { Panel } from "../../../components/dashboard/client/ui";
import { loadEvents, loadFeed } from "../../../lib/circle-feed";
import { getCircleContext } from "../../../lib/circle-page";
import { formatDate, formatDateTime } from "../../../lib/format";

export const metadata: Metadata = { title: "Growth Circle" };

const ACCESS_NOTES: Record<string, string> = {
  team: "You're here as part of the team.",
  member: "Member",
  programme: "Included while your Brand Build runs.",
  community: "Included with your community membership.",
};

export default async function CirclePage() {
  const { access, viewer, viewerName } = await getCircleContext();
  if (!access.hasAccess) return <JoinCircle />;

  const [feed, events] = await Promise.all([loadFeed({ viewer }), loadEvents(viewer.id)]);
  const next = events.upcoming.find((event) => !event.cancelled) ?? null;

  return (
    <div className="space-y-8">
      <CircleHeading />
      <CircleTabs base="/dashboard/circle" active="feed" />
      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <CircleFeed
          initialPosts={feed.posts}
          initialNextBefore={feed.nextBefore}
          canAnnounce={viewer.moderator}
          viewerName={viewerName}
        />
        <aside className="space-y-6">
          <Panel title="Next live session">
            {next ? (
              <div>
                <p className="font-display text-xl text-bone">{next.title}</p>
                <p className="mt-2 flex items-center gap-2 text-sm text-ash">
                  <CalendarClock className="size-4 text-gold" /> {formatDateTime(next.startsAt)}
                </p>
                <Link href="/dashboard/circle/sessions" className="mt-4 inline-block text-sm text-gold hover:underline">
                  RSVP and details
                </Link>
              </div>
            ) : (
              <p className="text-ash">The next session will be announced here.</p>
            )}
          </Panel>
          <Panel title="Your membership">
            <p className="text-bone">
              {access.kind === "member"
                ? `Active until ${formatDate(access.accessEndsAt)}`
                : ACCESS_NOTES[access.kind]}
            </p>
            <Link href="/dashboard/circle/membership" className="mt-3 inline-block text-sm text-gold hover:underline">
              Manage membership
            </Link>
          </Panel>
          <Panel title="House rules">
            <ul className="space-y-2 text-sm text-ash">
              <li>Celebrate loudly. Every win counts.</li>
              <li>Ask the question. Someone here has the answer.</li>
              <li>Give before you ask. Share opportunities.</li>
              <li>Keep it kind. No spam, no selling in posts.</li>
            </ul>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
