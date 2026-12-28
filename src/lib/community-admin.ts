import { Types } from "mongoose";
import { sendPushToUser } from "./app-push";
import { audit } from "./audit";
import { previewOf } from "./chat";
import { isLeadOrAdmin } from "./coaching";
import { managesCommunity } from "./staff";
import { communityConversation, type CommunityLike, removeFromCommunity } from "./communities";
import { chatChannel, publish } from "./realtime";
import { TeamActionError } from "./showing-up-admin";
import { Community } from "../models/Community";
import { Conversation } from "../models/Conversation";
import { Message } from "../models/Message";
import { MessageSeen } from "../models/MessageSeen";
import { Report } from "../models/Report";
import { User } from "../models/User";

/**
 * The team side of community and chat: communities, pods and the reports
 * queue. Only admins and the lead coach can use it.
 */

type Coach = { _id: Types.ObjectId | string; role: string; isLeadCoach?: boolean | null; coachActive?: boolean | null };

export function requireCommunityTeam(coach: Coach) {
  if (!isLeadOrAdmin(coach)) throw new TeamActionError("Only admins and the lead coach can manage communities.", 403);
}

const text = (value: unknown, max: number) => String(value ?? "").trim().slice(0, max);
const lines = (value: unknown) =>
  String(value ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
const emails = (value: unknown) =>
  [...new Set(String(value ?? "").split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean))];

/** Looks people up by email, failing with the addresses that don't match anyone. */
async function usersByEmail(list: string[]) {
  if (!list.length) return [];
  const users = await User.find({ email: { $in: list }, deletedAt: null }, { _id: 1, email: 1 }).lean<{ _id: Types.ObjectId; email: string }[]>();
  const found = new Set(users.map((u) => u.email.toLowerCase()));
  const missing = list.filter((e) => !found.has(e));
  if (missing.length) throw new TeamActionError(`No account for ${missing.join(", ")}.`);
  return users.map((u) => u._id);
}

export function slugify(name: string) {
  return name
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

function communityFields(input: Record<string, unknown>) {
  const name = text(input.name, 80);
  if (!name) throw new TeamActionError("Give the community a name.");
  return {
    name,
    initials: (text(input.initials, 3) || name.replace(/[^A-Za-z ]/g, "").split(" ").filter(Boolean).map((w) => w[0]).join("").slice(0, 2)).toUpperCase(),
    tagline: text(input.tagline, 120),
    kind: input.kind === "campus" || input.kind === "region" ? input.kind : "topic",
    access: input.access === "open" ? "open" : "members",
    description: text(input.description, 1000),
    rules: lines(input.rules).slice(0, 10),
    prompt: { label: text(input.promptLabel, 40), text: text(input.promptText, 200) },
    published: input.published === true || input.published === "on" || input.published === "true",
  };
}

export async function createCommunity(coach: Coach, input: Record<string, unknown>) {
  requireCommunityTeam(coach);
  const fields = communityFields(input);
  const slug = slugify(text(input.slug, 40) || fields.name);
  if (!slug) throw new TeamActionError("Give the community a name.");
  if (await Community.exists({ slug })) throw new TeamActionError("A community with that name already exists.", 409);
  const position = await Community.countDocuments();
  const community = await Community.create({
    ...fields,
    slug,
    position,
    moderatorIds: await usersByEmail(emails(input.moderators)),
  });
  await communityConversation(community);
  await audit({
    actor: coach,
    action: "community.create",
    category: "community",
    summary: `Created the ${community.name} community`,
    target: { type: "community", id: community.slug },
  });
  return community;
}

export async function updateCommunity(coach: Coach, slug: string, input: Record<string, unknown>) {
  requireCommunityTeam(coach);
  const community = await Community.findOne({ slug });
  if (!community) throw new TeamActionError("Community not found.", 404);
  const fields = communityFields(input);
  community.set({ ...fields, moderatorIds: await usersByEmail(emails(input.moderators)) });
  await community.save();
  await Conversation.updateOne({ kind: "community", communityId: community._id }, { $set: { name: community.name } });
  await audit({
    actor: coach,
    action: "community.update",
    category: "community",
    summary: `Edited the ${community.name} community`,
    target: { type: "community", id: community.slug },
  });
  return community;
}

/** Lists or hides a community in the app without touching anything else. */
export async function setCommunityPublished(coach: Coach, slug: string, published: boolean) {
  requireCommunityTeam(coach);
  const community = await Community.findOneAndUpdate({ slug }, { $set: { published } }, { new: true });
  if (!community) throw new TeamActionError("Community not found.", 404);
  await audit({
    actor: coach,
    action: published ? "community.publish" : "community.hide",
    category: "community",
    summary: `${published ? "Listed" : "Hid"} the ${community.name} community in the app`,
    target: { type: "community", id: slug },
  });
  return community;
}

/**
 * Deletes a community. Its chat is archived (messages are kept for reports)
 * and its members go back to choosing a community in the app.
 */
export async function deleteCommunity(coach: Coach, slug: string, confirm: unknown) {
  requireCommunityTeam(coach);
  const community = await Community.findOne({ slug });
  if (!community) throw new TeamActionError("Community not found.", 404);
  if (String(confirm ?? "").trim().toLowerCase() !== community.name.trim().toLowerCase()) {
    throw new TeamActionError("Type the community’s name to confirm.");
  }
  if ((await Community.countDocuments()) <= 1) throw new TeamActionError("Keep at least one community.");
  const moved = await removeFromCommunity({}, slug);
  await Conversation.updateMany({ kind: "community", communityId: community._id }, { $set: { archivedAt: new Date() } });
  await community.deleteOne();
  await audit({
    actor: coach,
    action: "community.delete",
    category: "community",
    severity: "warning",
    summary: `Deleted the ${community.name} community (${moved.modifiedCount} ${moved.modifiedCount === 1 ? "member" : "members"} will choose a new one)`,
    target: { type: "community", id: slug },
  });
  return { members: moved.modifiedCount };
}

/**
 * Deletes every message in a community's chat, for good: { confirm: its name }.
 * Members stay, and the chat carries on empty. Open reports about those
 * messages are closed, since there's nothing left to review.
 */
export async function clearCommunityChat(coach: Coach, slug: string, confirm: unknown) {
  requireCommunityTeam(coach);
  const community = await Community.findOne({ slug });
  if (!community) throw new TeamActionError("Community not found.", 404);
  if (String(confirm ?? "").trim().toLowerCase() !== community.name.trim().toLowerCase()) {
    throw new TeamActionError("Type the community’s name to confirm.");
  }
  const conversation = await Conversation.findOne({ kind: "community", communityId: community._id }, { _id: 1 });
  if (!conversation) return { messages: 0 };

  const ids = (await Message.find({ conversationId: conversation._id }, { _id: 1 }).lean<{ _id: Types.ObjectId }[]>()).map((m) => m._id);
  const [deleted] = await Promise.all([
    Message.deleteMany({ conversationId: conversation._id }),
    MessageSeen.deleteMany({ messageId: { $in: ids } }),
    Report.updateMany(
      { targetType: "message", targetId: { $in: ids.map(String) }, status: "open" },
      { $set: { status: "resolved", resolution: "Chat history cleared" } }
    ),
    Conversation.updateOne(
      { _id: conversation._id },
      { $set: { lastMessageAt: null, lastMessagePreview: "", lastMessageAuthorId: null } }
    ),
  ]);
  await publish(chatChannel(conversation._id), "cleared", {});
  await audit({
    actor: coach,
    action: "community.clear_chat",
    category: "community",
    severity: "warning",
    summary: `Cleared the ${community.name} chat (${deleted.deletedCount} ${deleted.deletedCount === 1 ? "message" : "messages"} deleted)`,
    target: { type: "community", id: slug },
  });
  return { messages: deleted.deletedCount };
}

/** Lets someone back into a community they were removed from. */
export async function unbanFromCommunity(coach: Coach, slug: string, userId: string) {
  const community = await Community.findOne({ slug }, { moderatorIds: 1 });
  if (!community) throw new TeamActionError("Community not found.", 404);
  if (!managesCommunity(coach, community)) throw new TeamActionError("You don’t manage that community.", 403);
  if (!Types.ObjectId.isValid(userId)) throw new TeamActionError("Member not found.", 404);
  await Community.updateOne({ slug }, { $pull: { bannedIds: new Types.ObjectId(userId) } });
  await audit({
    actor: coach,
    action: "community.unban",
    category: "community",
    summary: `Let a member back into ${slug}`,
    target: { type: "user", id: userId },
  });
}

// ---------------------------------------------------------------- pods

async function welcomeToPod(userIds: unknown[], pod: { _id: unknown; name: string }) {
  await Promise.all(
    userIds.map((id) =>
      sendPushToUser(String(id), { title: `You’re in ${pod.name}`, body: "Say hello to your pod.", data: { url: `/chat/${String(pod._id)}` } })
    )
  );
}

export async function createPod(coach: Coach, input: Record<string, unknown>) {
  requireCommunityTeam(coach);
  const name = text(input.name, 80);
  if (!name) throw new TeamActionError("Give the pod a name.");
  const memberIds = await usersByEmail(emails(input.members));
  if (memberIds.length < 2) throw new TeamActionError("Add at least two members by email.");
  if (memberIds.length > 20) throw new TeamActionError("Pods are small: 20 people at most.");
  const pod = await Conversation.create({ kind: "pod", name, checkIn: text(input.checkIn, 160), memberIds, createdBy: coach._id });
  await welcomeToPod(memberIds, pod);
  await audit({
    actor: coach,
    action: "pod.create",
    category: "community",
    summary: `Created the pod ${name} with ${memberIds.length} members`,
    target: { type: "pod", id: pod._id },
  });
  return pod;
}

export async function updatePod(coach: Coach, id: string, input: Record<string, unknown>) {
  requireCommunityTeam(coach);
  if (!Types.ObjectId.isValid(id)) throw new TeamActionError("Pod not found.", 404);
  const pod = await Conversation.findOne({ _id: id, kind: "pod" });
  if (!pod) throw new TeamActionError("Pod not found.", 404);

  if ("name" in input) {
    const name = text(input.name, 80);
    if (!name) throw new TeamActionError("Give the pod a name.");
    pod.name = name;
  }
  if ("checkIn" in input) pod.checkIn = text(input.checkIn, 160);

  const added: Types.ObjectId[] = [];
  if (input.add) {
    for (const userId of await usersByEmail(emails(input.add))) {
      if (!pod.memberIds.some((m: unknown) => String(m) === String(userId))) {
        pod.memberIds.push(userId);
        added.push(userId);
      }
    }
    if (pod.memberIds.length > 20) throw new TeamActionError("Pods are small: 20 people at most.");
  }
  if (input.remove) {
    const remove = String(input.remove);
    pod.memberIds = pod.memberIds.filter((m: unknown) => String(m) !== remove);
  }
  if ("archived" in input) pod.archivedAt = input.archived ? new Date() : null;

  await pod.save();
  if (added.length) await welcomeToPod(added, pod);
  const changes = [
    "name" in input && "renamed",
    "checkIn" in input && "changed the check-in",
    added.length && `added ${added.length}`,
    input.remove && "removed a member",
    "archived" in input && (input.archived ? "archived it" : "restored it"),
  ].filter(Boolean);
  await audit({
    actor: coach,
    action: "archived" in input && input.archived ? "pod.archive" : "pod.update",
    category: "community",
    summary: `Pod ${pod.name}: ${changes.join(", ") || "no change"}`,
    target: { type: "pod", id: pod._id },
  });
  return pod;
}

// ---------------------------------------------------------------- reports

export const REPORT_ACTIONS = ["dismiss", "resolve", "remove_message", "ban"] as const;
export type ReportAction = (typeof REPORT_ACTIONS)[number];

/** Removes a message, keeping a stub so the conversation still makes sense. */
export async function removeMessage(coach: Coach, messageId: string) {
  const message = await Message.findById(messageId);
  if (!message) throw new TeamActionError("Message not found.", 404);
  if (!message.deletedAt) {
    message.deletedAt = new Date();
    message.deletedBy = coach._id;
    await message.save();
    await Conversation.updateOne(
      { _id: message.conversationId, lastMessageAt: message.createdAt },
      { $set: { lastMessagePreview: previewOf(message) } }
    );
    await publish(chatChannel(message.conversationId), "removed", { id: String(message._id) });
  }
  return message;
}

/** Which community a reported person or message belongs to, for a ban. */
export async function communityForReport(report: { targetType: string; targetId: string }) {
  if (report.targetType === "community") return { community: await Community.findOne({ slug: report.targetId }), userId: null };
  let userId = report.targetId;
  if (report.targetType === "message") {
    const message = await Message.findById(report.targetId, { authorId: 1, conversationId: 1 }).lean<{ authorId: unknown; conversationId: unknown }>();
    if (!message) throw new TeamActionError("That message no longer exists.", 404);
    userId = String(message.authorId);
    const conversation = await Conversation.findById(message.conversationId, { kind: 1, communityId: 1 }).lean<{ kind: string; communityId: unknown }>();
    if (conversation?.kind === "community") return { community: await Community.findById(conversation.communityId), userId };
  }
  const user = await User.findById(userId, { communitySlug: 1 }).lean<{ communitySlug?: string | null }>();
  return { community: user?.communitySlug ? await Community.findOne({ slug: user.communitySlug }) : null, userId };
}

export async function resolveReport(coach: Coach, id: string, action: unknown, note: unknown) {
  if (!REPORT_ACTIONS.includes(action as ReportAction)) throw new TeamActionError("Choose what to do.");
  if (!Types.ObjectId.isValid(id)) throw new TeamActionError("Report not found.", 404);
  const report = await Report.findById(id);
  if (!report) throw new TeamActionError("Report not found.", 404);
  // Community managers handle reports from their own communities only.
  if (!isLeadOrAdmin(coach)) {
    const { community } = await communityForReport(report).catch(() => ({ community: null }));
    if (!community || !managesCommunity(coach, community)) throw new TeamActionError("That report isn’t from a community you manage.", 403);
  }

  let resolution = text(note, 300);
  if (action === "remove_message") {
    if (report.targetType !== "message") throw new TeamActionError("Only message reports can remove a message.");
    await removeMessage(coach, report.targetId);
    resolution ||= "Message removed.";
  }
  if (action === "ban") {
    const { community, userId } = await communityForReport(report);
    if (!community || !userId) throw new TeamActionError("They aren’t in a community to be removed from.");
    await Community.updateOne({ _id: community._id }, { $addToSet: { bannedIds: new Types.ObjectId(userId) } });
    await removeFromCommunity({ _id: new Types.ObjectId(userId) }, community.slug);
    if (report.targetType === "message") await removeMessage(coach, report.targetId);
    resolution ||= `Removed from ${community.name}.`;
  }

  report.status = action === "dismiss" ? "dismissed" : "resolved";
  report.resolution = resolution;
  report.resolvedBy = coach._id;
  report.resolvedAt = new Date();
  await report.save();
  await audit({
    actor: coach,
    action: `report.${String(action)}`,
    category: "community",
    severity: action === "ban" ? "warning" : "info",
    summary: `Report on a ${report.targetType}: ${String(action).replace("_", " ")}`,
    target: { type: "report", id: report._id },
  });
  return report;
}

/** What a report points at, for the queue. */
export async function describeReportTargets(reports: { targetType: string; targetId: string }[]) {
  const messageIds = reports.filter((r) => r.targetType === "message" && Types.ObjectId.isValid(r.targetId)).map((r) => r.targetId);
  const messages = await Message.find({ _id: { $in: messageIds } }).lean<
    { _id: unknown; authorId: unknown; conversationId: unknown; kind: string; text: string; deletedAt?: Date | null; resource?: { title?: string } }[]
  >();
  const personIds = [
    ...reports.filter((r) => r.targetType === "person").map((r) => r.targetId),
    ...messages.map((m) => String(m.authorId)),
  ].filter((id) => Types.ObjectId.isValid(id));
  const people = await User.find({ _id: { $in: personIds } }, { firstName: 1, lastName: 1, email: 1 }).lean<
    { _id: unknown; firstName: string; lastName: string; email: string }[]
  >();
  const communities = await Community.find({ slug: { $in: reports.filter((r) => r.targetType === "community").map((r) => r.targetId) } }).lean<CommunityLike[]>();

  const personName = new Map(people.map((p) => [String(p._id), `${p.firstName} ${p.lastName} (${p.email})`]));
  const messageById = new Map(messages.map((m) => [String(m._id), m]));
  const communityName = new Map(communities.map((c) => [c.slug, c.name]));

  return (report: { targetType: string; targetId: string }) => {
    if (report.targetType === "person") return { label: personName.get(report.targetId) ?? "Former member", quote: "" };
    if (report.targetType === "community") return { label: communityName.get(report.targetId) ?? report.targetId, quote: "" };
    const message = messageById.get(report.targetId);
    if (!message) return { label: "Message no longer exists", quote: "" };
    return {
      label: `Message from ${personName.get(String(message.authorId)) ?? "former member"}`,
      quote: message.deletedAt ? "(removed)" : previewOf(message as Parameters<typeof previewOf>[0]),
    };
  };
}
