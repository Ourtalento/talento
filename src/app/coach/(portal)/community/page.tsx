import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Accent } from "../../../../components/brand/primitives";
import { CommunityEditor, PodCreator, PodMemberControls, UnbanButton } from "../../../../components/coach/CommunityForms";
import { EmptyState, Panel } from "../../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../../components/portal/DashboardHeading";
import { isLeadOrAdmin, requireCoach } from "../../../../lib/coaching";
import { communityMemberCounts, ensureCommunities, type CommunityLike } from "../../../../lib/communities";
import { Community } from "../../../../models/Community";
import { Conversation } from "../../../../models/Conversation";
import { User } from "../../../../models/User";

export const metadata: Metadata = { title: "Communities and pods" };

type Person = { _id: unknown; firstName: string; lastName: string; email: string };

export default async function CommunityAdminPage() {
  const coach = await requireCoach();
  if (!isLeadOrAdmin(coach)) redirect("/coach");
  await ensureCommunities();

  const communities = await Community.find().sort({ position: 1, name: 1 }).lean<(CommunityLike & { published: boolean })[]>();
  const pods = await Conversation.find({ kind: "pod", archivedAt: null }).sort({ createdAt: -1 }).lean<
    { _id: unknown; name: string; checkIn?: string; memberIds: unknown[] }[]
  >();
  const counts = await communityMemberCounts(communities.map((c) => c.slug));
  const peopleIds = [
    ...communities.flatMap((c) => [...(c.moderatorIds ?? []), ...(c.bannedIds ?? [])]),
    ...pods.flatMap((p) => p.memberIds),
  ];
  const people = await User.find({ _id: { $in: peopleIds } }, { firstName: 1, lastName: 1, email: 1 }).lean<Person[]>();
  const byId = new Map(people.map((p) => [String(p._id), p]));
  const nameOf = (id: unknown) => {
    const p = byId.get(String(id));
    return p ? `${p.firstName} ${p.lastName}` : "Former member";
  };

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Community"
        title={
          <>
            Communities and <Accent>pods.</Accent>
          </>
        }
        description="Each member picks one home community in the app and chats there. Pods are small groups you put together; their members get a push when they’re added."
      />

      <Panel title="Pods">
        <div className="space-y-6">
          <PodCreator />
          {pods.length ? (
            <ul className="space-y-4">
              {pods.map((pod) => (
                <li key={String(pod._id)} className="space-y-3 rounded-2xl bg-ink-950 p-5 ring-1 ring-white/10">
                  <div>
                    <p className="text-bone">{pod.name}</p>
                    <p className="text-sm text-ash">
                      {pod.memberIds.length} members{pod.checkIn ? ` · ${pod.checkIn}` : ""}
                    </p>
                  </div>
                  <PodMemberControls
                    podId={String(pod._id)}
                    members={pod.memberIds.map((id) => ({ id: String(id), name: nameOf(id) }))}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No pods yet" body="Create one above with at least two members." />
          )}
        </div>
      </Panel>

      {communities.map((c) => (
        <Panel key={c.slug} title={`${c.name} · ${counts.get(c.slug) ?? 0} ${(counts.get(c.slug) ?? 0) === 1 ? "member" : "members"} · ${c.access === "open" ? "open to all" : "members post"}${c.published ? "" : " · hidden"}`}>
          <div className="space-y-5">
            <CommunityEditor
              community={{
                slug: c.slug,
                name: c.name,
                initials: c.initials,
                tagline: c.tagline ?? "",
                kind: c.kind === "campus" || c.kind === "region" ? c.kind : "topic",
                access: c.access === "open" ? "open" : "members",
                description: c.description ?? "",
                rules: c.rules ?? [],
                promptLabel: c.prompt?.label ?? "",
                promptText: c.prompt?.text ?? "",
                moderators: (c.moderatorIds ?? []).map((id) => byId.get(String(id))?.email ?? "").filter(Boolean),
                published: c.published,
              }}
            />
            {(c.bannedIds ?? []).length > 0 && (
              <div className="space-y-2">
                <p className="text-sm text-ash">Removed from this community</p>
                <ul className="space-y-1 text-sm text-bone">
                  {(c.bannedIds ?? []).map((id) => (
                    <li key={String(id)} className="flex items-center justify-between gap-3">
                      {nameOf(id)}
                      <UnbanButton slug={c.slug} userId={String(id)} name={nameOf(id)} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Panel>
      ))}

      <Panel title="New community">
        <CommunityEditor />
      </Panel>
    </div>
  );
}
