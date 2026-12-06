import type { Metadata } from "next";
import CircleFeed from "../../../../components/circle/CircleFeed";
import { CircleHeading, CircleTabs } from "../../../../components/circle/CircleChrome";
import { GiftMembershipForm } from "../../../../components/circle/CircleSessions";
import { Panel } from "../../../../components/dashboard/client/ui";
import { isLeadOrAdmin, requireCoach } from "../../../../lib/coaching";
import { loadFeed } from "../../../../lib/circle-feed";
import { Membership } from "../../../../models/Membership";

export const metadata: Metadata = { title: "Growth Circle" };

export default async function CoachCirclePage() {
  const coach = await requireCoach();
  const viewer = { id: String(coach._id), moderator: true };
  const now = new Date();
  const [feed, activeMembers, paidMembers] = await Promise.all([
    loadFeed({ viewer }),
    Membership.countDocuments({ accessEndsAt: { $gt: now } }),
    Membership.countDocuments({ accessEndsAt: { $gt: now }, paidMonths: { $gt: 0 } }),
  ]);

  return (
    <div className="space-y-8">
      <CircleHeading description="Post announcements, celebrate members and keep the room healthy. You can pin and remove any post." />
      <CircleTabs base="/coach/circle" active="feed" />
      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <CircleFeed
          initialPosts={feed.posts}
          initialNextBefore={feed.nextBefore}
          canAnnounce
          viewerName={`${coach.firstName} ${coach.lastName}`}
        />
        <aside className="space-y-6">
          <Panel title="Members">
            <dl className="grid grid-cols-2 gap-4">
              <div>
                <dt className="text-sm text-smoke">With membership</dt>
                <dd className="mt-1 font-display text-3xl text-bone">{activeMembers}</dd>
              </div>
              <div>
                <dt className="text-sm text-smoke">Paying</dt>
                <dd className="mt-1 font-display text-3xl text-bone">{paidMembers}</dd>
              </div>
            </dl>
            <p className="mt-4 text-sm text-ash">
              Brand Build clients in their programme and existing community members can post too.
            </p>
          </Panel>
          {isLeadOrAdmin(coach) ? (
            <Panel title="Gift membership">
              <p className="mb-4 text-sm text-ash">For sponsored members, partners or making things right.</p>
              <GiftMembershipForm />
            </Panel>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
