import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Flag, MessagesSquare, Users } from "lucide-react";
import { Accent } from "../../../../components/brand/primitives";
import { EmptyState } from "../../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../../components/portal/DashboardHeading";
import { managerOverview } from "../../../../lib/community-manager";
import { connectToDatabase } from "../../../../lib/db";
import { requirePortalUser } from "../../../../lib/staff";

export const metadata: Metadata = { title: "My communities" };

export default async function MyCommunitiesPage() {
  const user = await requirePortalUser(["manager"]);
  await connectToDatabase();
  const communities = await managerOverview(user);

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="My communities"
        title={
          <>
            Keep them <Accent>alive.</Accent>
          </>
        }
        description="The communities you look after. Edit what members see, keep the chat kind, and handle what members report."
      />
      {communities.length ? (
        <ul className="grid gap-4 md:grid-cols-2">
          {communities.map((c) => (
            <li key={c.slug}>
              <Link href={`/coach/my-communities/${c.slug}`} className="block space-y-4 rounded-[1.75rem] bg-ink-900 p-6 ring-1 ring-white/10 transition hover:ring-gold/50">
                <div className="flex items-center gap-4">
                  <span className="grid size-12 place-items-center rounded-2xl bg-gold/15 font-display text-gold">{c.initials}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg text-bone">{c.name}</span>
                    <span className="block truncate text-sm text-ash">{c.tagline}</span>
                  </span>
                  <ArrowUpRight className="size-5 text-ash" />
                </div>
                <div className="grid grid-cols-3 gap-2 text-sm">
                  <span className="rounded-2xl bg-ink-950 p-3 text-ash">
                    <Users className="mb-1 size-4 text-gold" />
                    <span className="block text-lg text-bone">{c.members}</span> members
                  </span>
                  <span className="rounded-2xl bg-ink-950 p-3 text-ash">
                    <MessagesSquare className="mb-1 size-4 text-gold" />
                    <span className="block text-lg text-bone">{c.messagesThisWeek}</span> messages this week
                  </span>
                  <span className="rounded-2xl bg-ink-950 p-3 text-ash">
                    <Flag className="mb-1 size-4 text-gold" />
                    <span className="block text-lg text-bone">{c.openReports}</span> open reports
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="No communities yet" body="An admin hasn’t given you a community to manage yet. Once they do, it shows here." />
      )}
    </div>
  );
}
