import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CommunitiesManager, type CommunityRow } from "../../../../components/admin/CommunitiesManager";
import { isLeadOrAdmin, requireCoach } from "../../../../lib/coaching";
import { communityMemberCounts, ensureCommunities, type CommunityLike } from "../../../../lib/communities";
import { Community } from "../../../../models/Community";
import { User } from "../../../../models/User";

export const metadata: Metadata = { title: "Communities" };
export const dynamic = "force-dynamic";

type Person = { _id: unknown; firstName: string; lastName: string; email: string };

export default async function CommunityAdminPage() {
  const coach = await requireCoach();
  if (!isLeadOrAdmin(coach)) redirect("/coach");
  await ensureCommunities();

  const communities = await Community.find().sort({ position: 1, name: 1 }).lean<(CommunityLike & { published: boolean })[]>();
  const counts = await communityMemberCounts(communities.map((c) => c.slug));
  const people = await User.find(
    { _id: { $in: communities.flatMap((c) => [...(c.moderatorIds ?? []), ...(c.bannedIds ?? [])]) } },
    { firstName: 1, lastName: 1, email: 1 }
  ).lean<Person[]>();
  const byId = new Map(people.map((p) => [String(p._id), p]));

  const rows: CommunityRow[] = communities.map((c) => ({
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
    members: counts.get(c.slug) ?? 0,
    removed: (c.bannedIds ?? []).map((id) => {
      const p = byId.get(String(id));
      return { id: String(id), name: p ? `${p.firstName} ${p.lastName}` : "Former member" };
    }),
  }));

  return <CommunitiesManager communities={rows} />;
}
