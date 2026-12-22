import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Accent } from "../../../../../components/brand/primitives";
import { ManagedCommunityForm, RemoveMemberButton, RemoveMessageButton, UnbanButton } from "../../../../../components/coach/ManagerForms";
import { EmptyState, Panel } from "../../../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../../../components/portal/DashboardHeading";
import { managerCommunityDetail } from "../../../../../lib/community-manager";
import { connectToDatabase } from "../../../../../lib/db";
import { formatDateTime } from "../../../../../lib/format";
import { requirePortalUser } from "../../../../../lib/staff";

export const metadata: Metadata = { title: "Community" };

export default async function ManagedCommunityPage({ params }: { params: Promise<{ slug: string }> }) {
  const user = await requirePortalUser(["manager"]);
  await connectToDatabase();
  const { slug } = await params;
  const detail = await managerCommunityDetail(user, slug).catch(() => null);
  if (!detail) notFound();
  const { community, members, banned, messages } = detail;

  return (
    <div className="space-y-8">
      <DashboardHeading eyebrow="My communities" title={<Accent>{community.name}</Accent>} description={community.tagline} />

      <Panel title="What members see">
        <ManagedCommunityForm community={community} />
      </Panel>

      <Panel title={`Recent chat (${messages.length})`}>
        {messages.length ? (
          <ul className="divide-y divide-white/10">
            {messages.map((m) => (
              <li key={m.id} className="flex items-start gap-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm text-bone">{m.author}</span>
                  <span className="block whitespace-pre-wrap break-words text-sm text-ash">{m.text || "(no text)"}</span>
                  <span className="block text-xs text-smoke">{formatDateTime(new Date(m.createdAt))}</span>
                </span>
                <RemoveMessageButton messageId={m.id} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="Quiet so far" body="Nobody has posted in this community yet." />
        )}
      </Panel>

      <Panel title={`Members (${members.length})`}>
        {members.length ? (
          <ul className="divide-y divide-white/10">
            {members.map((m) => (
              <li key={m.id} className="flex items-center gap-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-bone">{m.name}</span>
                  <span className="block truncate text-sm text-ash">{m.username ? `@${m.username} · ` : ""}{m.email}</span>
                </span>
                <RemoveMemberButton slug={community.slug} userId={m.id} name={m.name} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No members yet" body="Members who pick this community in the app show up here." />
        )}
      </Panel>

      {banned.length ? (
        <Panel title={`Removed (${banned.length})`}>
          <ul className="divide-y divide-white/10">
            {banned.map((m) => (
              <li key={m.id} className="flex items-center gap-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-bone">{m.name}</span>
                  <span className="block truncate text-sm text-ash">{m.email}</span>
                </span>
                <UnbanButton slug={community.slug} userId={m.id} />
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
    </div>
  );
}
