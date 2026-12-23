import { Types } from "mongoose";
import { audit } from "./audit";
import { isLeadOrAdmin } from "./coaching";
import { communityConversation, communityMemberFilter, type CommunityLike } from "./communities";
import { communityForReport, describeReportTargets, removeMessage } from "./community-admin";
import { TeamActionError } from "./showing-up-admin";
import { managesCommunity } from "./staff";
import { Community } from "../models/Community";
import { Conversation } from "../models/Conversation";
import { Message } from "../models/Message";
import { Report } from "../models/Report";
import { User } from "../models/User";

/**
 * What a community manager can do with the communities they're given: see how
 * each is doing, edit its words, look after members and chat, and handle its
 * reports. Admins and the lead coach can do the same for every community.
 */

type Manager = { _id: Types.ObjectId | string; role: string; isLeadCoach?: boolean | null; coachActive?: boolean | null };

const text = (value: unknown, max: number) => String(value ?? "").trim().slice(0, max);
const DAY = 86_400_000;

/** The communities this person runs, as full documents. */
export async function managedCommunities(user: Manager) {
  const filter = isLeadOrAdmin(user) ? {} : { moderatorIds: new Types.ObjectId(String(user._id)) };
  if (user.role === "manager" && user.coachActive === false) return [];
  return Community.find(filter).sort({ position: 1, name: 1 });
}

export async function requireManagedCommunity(user: Manager, slug: string) {
  const community = await Community.findOne({ slug });
  if (!community || !managesCommunity(user, community)) throw new TeamActionError("Community not found.", 404);
  return community;
}

/** Open reports that point into one of these communities. */
async function openReportsByCommunity(slugs: string[]) {
  const reports = await Report.find({ status: "open" }).sort({ createdAt: -1 }).limit(500);
  const bySlug = new Map<string, typeof reports>();
  for (const report of reports) {
    const { community } = await communityForReport(report).catch(() => ({ community: null }));
    if (!community || !slugs.includes(community.slug)) continue;
    bySlug.set(community.slug, [...(bySlug.get(community.slug) ?? []), report]);
  }
  return bySlug;
}

/** A card per community: members, chat activity this week and open reports. */
export async function managerOverview(user: Manager) {
  const communities = await managedCommunities(user);
  const slugs = communities.map((c) => c.slug);
  const reports = await openReportsByCommunity(slugs);
  const weekAgo = new Date(Date.now() - 7 * DAY);
  return Promise.all(
    communities.map(async (community) => {
      const conversation = await communityConversation(community as unknown as CommunityLike);
      const [members, messagesThisWeek] = await Promise.all([
        User.countDocuments({ ...(await communityMemberFilter(community.slug)), deletedAt: null }),
        Message.countDocuments({ conversationId: conversation._id, createdAt: { $gte: weekAgo }, deletedAt: null }),
      ]);
      return {
        slug: community.slug,
        name: community.name,
        initials: community.initials,
        tagline: community.tagline,
        conversationId: String(conversation._id),
        members,
        messagesThisWeek,
        openReports: reports.get(community.slug)?.length ?? 0,
      };
    })
  );
}
export type ManagedCommunityCard = Awaited<ReturnType<typeof managerOverview>>[number];

/** Everything on one community's page. */
export async function managerCommunityDetail(user: Manager, slug: string) {
  const community = await requireManagedCommunity(user, slug);
  const conversation = await communityConversation(community as unknown as CommunityLike);
  const [members, banned, recent] = await Promise.all([
    User.find({ ...(await communityMemberFilter(slug)), deletedAt: null }, { firstName: 1, lastName: 1, username: 1, email: 1, createdAt: 1 })
      .sort({ firstName: 1 })
      .limit(300)
      .lean<{ _id: Types.ObjectId; firstName: string; lastName: string; username?: string; email: string }[]>(),
    User.find({ _id: { $in: community.bannedIds ?? [] } }, { firstName: 1, lastName: 1, email: 1 }).lean<
      { _id: Types.ObjectId; firstName: string; lastName: string; email: string }[]
    >(),
    Message.find({ conversationId: conversation._id, deletedAt: null }).sort({ createdAt: -1 }).limit(40).lean<
      { _id: Types.ObjectId; authorId: Types.ObjectId; kind: string; text: string; createdAt: Date }[]
    >(),
  ]);
  const authors = await User.find({ _id: { $in: recent.map((m) => m.authorId) } }, { firstName: 1, lastName: 1 }).lean<
    { _id: Types.ObjectId; firstName: string; lastName: string }[]
  >();
  const nameOf = new Map(authors.map((a) => [String(a._id), `${a.firstName} ${a.lastName}`.trim()]));
  const person = (u: { _id: Types.ObjectId; firstName: string; lastName: string; email: string; username?: string }) => ({
    id: String(u._id),
    name: `${u.firstName} ${u.lastName}`.trim(),
    email: u.email,
    username: u.username ?? "",
  });

  return {
    community: {
      slug: community.slug,
      name: community.name,
      initials: community.initials,
      tagline: community.tagline,
      description: community.description,
      rules: community.rules ?? [],
      promptLabel: community.prompt?.label ?? "",
      promptText: community.prompt?.text ?? "",
      conversationId: String(conversation._id),
    },
    members: members.map(person),
    banned: banned.map(person),
    messages: recent.map((m) => ({
      id: String(m._id),
      author: nameOf.get(String(m.authorId)) ?? "Former member",
      kind: m.kind,
      text: m.kind === "voice" ? "Voice note" : m.kind === "photo" ? `Photo${m.text ? `: ${m.text}` : ""}` : m.text,
      createdAt: m.createdAt.toISOString(),
    })),
  };
}

/** Managers edit the words members see; name, access and listing stay with admins. */
export async function updateManagedCommunity(user: Manager, slug: string, input: Record<string, unknown>) {
  const community = await requireManagedCommunity(user, slug);
  community.set({
    tagline: text(input.tagline, 120),
    description: text(input.description, 1000),
    rules: String(input.rules ?? "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 10),
    prompt: { label: text(input.promptLabel, 40), text: text(input.promptText, 200) },
  });
  await community.save();
  await audit({ actor: user, action: "community.manager_update", category: "community", summary: `Edited the ${community.name} community`, target: { type: "community", id: slug } });
  return community;
}

/** Takes a member out of a community and keeps them out until let back in. */
export async function removeFromManagedCommunity(user: Manager, slug: string, userId: string) {
  const community = await requireManagedCommunity(user, slug);
  if (!Types.ObjectId.isValid(userId)) throw new TeamActionError("Member not found.", 404);
  if (String(userId) === String(user._id)) throw new TeamActionError("You can’t remove yourself.");
  const target = await User.findById(userId, { role: 1 });
  if (!target) throw new TeamActionError("Member not found.", 404);
  if (target.role !== "student") throw new TeamActionError("Team members can’t be removed from here.", 403);
  await Community.updateOne({ _id: community._id }, { $addToSet: { bannedIds: target._id } });
  await User.updateOne({ _id: target._id, communitySlug: slug }, { $set: { communitySlug: null } });
  await audit({ actor: user, action: "community.remove_member", category: "community", severity: "warning", summary: `Removed a member from ${community.name}`, target: { type: "user", id: target._id } });
}

/** Removes a message from one of this person's community chats. */
export async function removeManagedMessage(user: Manager, messageId: string) {
  if (!Types.ObjectId.isValid(messageId)) throw new TeamActionError("Message not found.", 404);
  const message = await Message.findById(messageId, { conversationId: 1 });
  if (!message) throw new TeamActionError("Message not found.", 404);
  const conversation = await Conversation.findById(message.conversationId, { kind: 1, communityId: 1 }).lean<{ kind: string; communityId: unknown }>();
  const community = conversation?.kind === "community" ? await Community.findById(conversation.communityId) : null;
  if (!community || !managesCommunity(user, community)) throw new TeamActionError("That message isn’t in a community you manage.", 403);
  await removeMessage(user, messageId);
  await audit({ actor: user, action: "community.remove_message", category: "community", summary: `Removed a message in ${community.name}`, target: { type: "message", id: messageId } });
}

/** The open reports from this person's communities, newest first. */
export async function managerReports(user: Manager) {
  const communities = await managedCommunities(user);
  const bySlug = await openReportsByCommunity(communities.map((c) => c.slug));
  const reports = [...bySlug.entries()].flatMap(([slug, list]) => list.map((report) => ({ slug, report })));
  reports.sort((a, b) => +b.report.createdAt - +a.report.createdAt);
  const describe = await describeReportTargets(reports.map((r) => r.report));
  const nameOf = new Map(communities.map((c) => [c.slug, c.name]));
  return reports.map(({ slug, report }) => ({
    id: String(report._id),
    community: nameOf.get(slug) ?? slug,
    targetType: report.targetType,
    reason: report.reason,
    details: report.details ?? "",
    createdAt: report.createdAt.toISOString(),
    ...describe(report),
  }));
}
export type ManagerReport = Awaited<ReturnType<typeof managerReports>>[number];
