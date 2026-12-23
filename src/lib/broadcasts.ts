import { graceStart } from "./circle-grace";
import { Types } from "mongoose";
import { audit } from "./audit";
import { sendPushToUser } from "./app-push";
import { isLeadOrAdmin, requireCoach } from "./coaching";
import { coachRouteError } from "./coach-route";
import { unsubscribeApiUrl, unsubscribePageUrl } from "./email-optout";
import { fail } from "./http";
import { sendAnnouncementEmail } from "./mailer";
import { hasActivePaidAccess } from "./programs";
import { Broadcast, BROADCAST_AUDIENCES, type BroadcastAudience } from "../models/Broadcast";
import { BroadcastRecipient } from "../models/BroadcastRecipient";
import { DeviceToken } from "../models/DeviceToken";
import { EmailOptOut } from "../models/EmailOptOut";
import { Engagement } from "../models/Engagement";
import { Membership } from "../models/Membership";
import { User } from "../models/User";

/**
 * Announcements from the coach portal: one message, by email, push or both,
 * to everyone, paying members, non-paying members, chosen people, or typed
 * email addresses. Admins and the lead coach only.
 */

export const BATCH_SIZE = 20;
const LEASE_MS = 2 * 60 * 1000;
const MAX_ATTEMPTS = 3;
const MAX_TITLE = 120;
const MAX_MESSAGE = 1500;
const MAX_EMAILS = 2000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class BroadcastError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export function broadcastRouteError(error: unknown) {
  if (error instanceof BroadcastError) return fail(error.message, error.status);
  return coachRouteError(error);
}

/** The signed-in admin or lead coach. Other coaches can't send announcements. */
export async function requireBroadcaster() {
  const coach = await requireCoach();
  if (!isLeadOrAdmin(coach)) throw new BroadcastError("Only admins and the lead coach can send announcements.", 403);
  return coach;
}

export type BroadcastInput = {
  title: string;
  message: string;
  url: string;
  push: boolean;
  email: boolean;
  audience: BroadcastAudience;
  userIds: string[];
  emails: string[];
};

/** Splits pasted addresses on commas, semicolons, spaces or new lines. */
export function parseEmailList(text: string) {
  const valid = new Set<string>();
  const invalid: string[] = [];
  for (const part of text.split(/[\s,;]+/)) {
    const address = part.trim().replace(/^<|>$/g, "").toLowerCase();
    if (!address) continue;
    if (EMAIL_PATTERN.test(address)) valid.add(address);
    else invalid.push(part.trim());
  }
  return { valid: [...valid], invalid };
}

/** Checks and tidies what the portal form sent. */
export function readBroadcastInput(body: Record<string, unknown>, { forPreview = false } = {}): BroadcastInput & { invalidEmails: string[] } {
  const audience = String(body.audience ?? "") as BroadcastAudience;
  if (!BROADCAST_AUDIENCES.includes(audience)) throw new BroadcastError("Choose who it goes to.");

  const push = body.push === true;
  const email = body.email === true;
  if (!push && !email) throw new BroadcastError("Choose email, push or both.");

  const title = String(body.title ?? "").trim();
  const message = String(body.message ?? "").trim();
  if (!forPreview && (!title || !message)) throw new BroadcastError("Write a title and a message.");
  if (title.length > MAX_TITLE) throw new BroadcastError(`Keep the title under ${MAX_TITLE} characters.`);
  if (message.length > MAX_MESSAGE) throw new BroadcastError(`Keep the message under ${MAX_MESSAGE} characters.`);

  const url = String(body.url ?? "").trim();
  if (url && !/^\/[\w\-/]*$/.test(url)) throw new BroadcastError("The app link should be a screen path, like /library.");

  const userIds = Array.isArray(body.userIds) ? [...new Set(body.userIds.map(String))] : [];
  if (audience === "users") {
    if (!userIds.length) throw new BroadcastError("Pick at least one person.");
    if (userIds.some((id) => !Types.ObjectId.isValid(id))) throw new BroadcastError("One of those people wasn't found.");
  }

  const { valid: emails, invalid: invalidEmails } = parseEmailList(String(body.emails ?? ""));
  if (audience === "emails") {
    if (!emails.length) throw new BroadcastError("Type or paste at least one email address.");
    if (emails.length > MAX_EMAILS) throw new BroadcastError(`Send to at most ${MAX_EMAILS} addresses at a time.`);
    if (!forPreview && invalidEmails.length) {
      throw new BroadcastError(`These don't look like email addresses: ${invalidEmails.slice(0, 5).join(", ")}`);
    }
  }

  return { title, message, url, push, email, audience, userIds, emails, invalidEmails };
}

type AudienceUser = {
  _id: Types.ObjectId;
  email: string;
  firstName: string;
  role: string;
  coachActive?: boolean | null;
  paymentStatus?: boolean | null;
  accessStatus?: string | null;
  accessEndDate?: Date | null;
  subscriptionExpiresAt?: Date | null;
  announcementPrefs?: { push?: boolean | null; email?: boolean | null } | null;
};

const AUDIENCE_FIELDS = "email firstName role coachActive paymentStatus accessStatus accessEndDate subscriptionExpiresAt announcementPrefs";

/**
 * Which of these people have Growth Circle access right now. The same rules
 * as getCircleAccess, worked out for everyone at once instead of one by one.
 */
export async function withCircleAccess(users: AudienceUser[], now = new Date()) {
  const ids = users.map((u) => u._id);
  const [members, programmes] = await Promise.all([
    Membership.find({ userId: { $in: ids }, accessEndsAt: { $gt: graceStart(now) } }).select("userId").lean<{ userId: Types.ObjectId }[]>(),
    Engagement.find({
      userId: { $in: ids },
      offer: "brand_build",
      status: { $in: ["awaiting_booking", "booked", "in_progress"] },
      paidAt: { $ne: null },
    })
      .select("userId")
      .lean<{ userId: Types.ObjectId }[]>(),
  ]);
  const paid = new Set([...members, ...programmes].map((row) => String(row.userId)));
  return new Set(
    users
      .filter(
        (u) =>
          u.role === "admin" ||
          (u.role === "coach" && u.coachActive !== false) ||
          paid.has(String(u._id)) ||
          hasActivePaidAccess(u)
      )
      .map((u) => String(u._id))
  );
}

type Recipient = { userId: Types.ObjectId | null; email: string; user: AudienceUser | null };

/** Everyone the announcement goes to, one entry per email address. */
export async function resolveAudience(input: Pick<BroadcastInput, "audience" | "userIds" | "emails">): Promise<Recipient[]> {
  const live = { deletedAt: null, email: { $nin: ["", null] } };
  let users: AudienceUser[] = [];
  const extra: string[] = [];

  if (input.audience === "users") {
    users = await User.find({ ...live, _id: { $in: input.userIds.map((id) => new Types.ObjectId(id)) } })
      .select(AUDIENCE_FIELDS)
      .lean<AudienceUser[]>();
  } else if (input.audience === "emails") {
    users = await User.find({ ...live, email: { $in: input.emails } }).select(AUDIENCE_FIELDS).lean<AudienceUser[]>();
    const known = new Set(users.map((u) => u.email.toLowerCase()));
    extra.push(...input.emails.filter((e) => !known.has(e)));
  } else {
    // Like the website's newsletter, "everyone" means members, not the team.
    users = await User.find({ ...live, role: "student" }).select(AUDIENCE_FIELDS).lean<AudienceUser[]>();
    if (input.audience !== "all") {
      const paid = await withCircleAccess(users);
      users = users.filter((u) => paid.has(String(u._id)) === (input.audience === "paid"));
    }
  }

  const byEmail = new Map<string, Recipient>();
  for (const user of users) byEmail.set(user.email.toLowerCase(), { userId: user._id, email: user.email.toLowerCase(), user });
  for (const email of extra) if (!byEmail.has(email)) byEmail.set(email, { userId: null, email, user: null });
  return [...byEmail.values()];
}

/** How many people it will reach, before anything is sent. */
export async function previewBroadcast(input: BroadcastInput & { invalidEmails?: string[] }) {
  const recipients = await resolveAudience(input);
  const people = recipients.filter((r) => r.user);
  const userIds = people.map((r) => r.userId);

  const [withPhone, optedOutAddresses] = await Promise.all([
    input.push ? DeviceToken.distinct("userId", { userId: { $in: userIds } }) : Promise.resolve([]),
    input.email ? EmailOptOut.distinct("email", { email: { $in: recipients.map((r) => r.email) } }) : Promise.resolve([]),
  ]);
  const phones = new Set(withPhone.map(String));
  const optedOutEmails = new Set(optedOutAddresses.map(String));

  const pushOn = people.filter((r) => r.user?.announcementPrefs?.push !== false);
  const emailOff = recipients.filter((r) => r.user?.announcementPrefs?.email === false || optedOutEmails.has(r.email));

  return {
    recipients: recipients.length,
    /** Accounts: the inbox (and push) can only reach people with an account. */
    accounts: people.length,
    push: input.push
      ? {
          inbox: people.length,
          phones: pushOn.filter((r) => phones.has(String(r.userId))).length,
          optedOut: people.length - pushOn.length,
        }
      : null,
    email: input.email ? { reach: recipients.length - emailOff.length, optedOut: emailOff.length } : null,
    invalidEmails: input.invalidEmails ?? [],
  };
}

export type BroadcastPreview = Awaited<ReturnType<typeof previewBroadcast>>;

/** Saves the announcement and fixes its audience. Sending happens in batches. */
export async function createBroadcast(coach: { _id: Types.ObjectId | string }, input: BroadcastInput) {
  const recipients = await resolveAudience(input);
  if (!recipients.length) throw new BroadcastError("Nobody matches that audience.", 404);

  const broadcast = await Broadcast.create({
    createdBy: coach._id,
    title: input.title,
    message: input.message,
    url: input.url,
    channels: { push: input.push, email: input.email },
    audience: input.audience,
    recipients: recipients.length,
  });
  await BroadcastRecipient.insertMany(
    recipients.map((r) => ({ broadcastId: broadcast._id, userId: r.userId, email: r.email })),
    { ordered: false }
  );
  const channels = [input.push && "push", input.email && "email"].filter(Boolean).join(" and ");
  await audit({
    actor: coach,
    action: "notification.send",
    category: "notification",
    summary: `Sent “${input.title}” by ${channels} to ${recipients.length} ${recipients.length === 1 ? "person" : "people"} (${input.audience})`,
    target: { type: "broadcast", id: broadcast._id },
  });
  return broadcast;
}

type BroadcastRow = {
  _id: Types.ObjectId;
  title: string;
  message: string;
  url?: string;
  channels: { push: boolean; email: boolean };
  status: "sending" | "done";
};

type RecipientRow = {
  _id: Types.ObjectId;
  userId: Types.ObjectId | null;
  email: string;
  attempts: number;
  pushDone: boolean;
  emailDone: boolean;
};

/** Sends to one person. Each step's counts are saved as it finishes, so a retry after a failed email keeps the push counted. */
async function deliver(broadcast: BroadcastRow, recipient: RecipientRow) {
  let counts: Record<string, number> = {};
  const add = (key: string) => (counts[key] = (counts[key] ?? 0) + 1);
  const flush = async (step: "pushDone" | "emailDone") => {
    await BroadcastRecipient.updateOne({ _id: recipient._id }, { $set: { [step]: true } });
    if (Object.keys(counts).length) await Broadcast.updateOne({ _id: broadcast._id }, { $inc: counts });
    counts = {};
  };
  const user = recipient.userId
    ? await User.findOne({ _id: recipient.userId, deletedAt: null }).select("firstName announcementPrefs").lean<{
        _id: Types.ObjectId;
        firstName: string;
        announcementPrefs?: { push?: boolean | null; email?: boolean | null } | null;
      } | null>()
    : null;
  // Someone who deleted their account since it was created gets nothing.
  if (recipient.userId && !user) return;

  if (broadcast.channels.push && user && !recipient.pushDone) {
    const pushOn = user.announcementPrefs?.push !== false;
    const result = await sendPushToUser(
      user._id,
      { title: broadcast.title, body: broadcast.message, data: { url: broadcast.url || "/notifications" } },
      { category: "announcements", broadcastId: broadcast._id, deliver: pushOn }
    );
    if (result.saved) add("inboxed");
    if (result.sent > 0) add("pushed");
    if (!pushOn) add("optedOutPush");
    await flush("pushDone");
  }

  if (broadcast.channels.email && !recipient.emailDone) {
    const optedOut = user?.announcementPrefs?.email === false || Boolean(await EmailOptOut.exists({ email: recipient.email }));
    if (optedOut) {
      add("optedOutEmail");
    } else {
      await sendAnnouncementEmail({
        email: recipient.email,
        subject: broadcast.title,
        message: broadcast.message,
        firstName: user?.firstName,
        unsubscribePageUrl: unsubscribePageUrl(recipient.email),
        unsubscribeApiUrl: unsubscribeApiUrl(recipient.email),
      });
      add("emailed");
    }
    await flush("emailDone");
  }
}

/**
 * Sends the next batch. Each recipient is claimed with a short lease first,
 * so two batches running at once (a double click, two tabs) never send to
 * the same person. A failure is retried up to three times, then counted.
 */
export async function sendBroadcastBatch(broadcastId: string, size = BATCH_SIZE) {
  if (!Types.ObjectId.isValid(broadcastId)) throw new BroadcastError("Announcement not found.", 404);
  const broadcast = await Broadcast.findById(broadcastId).lean<BroadcastRow | null>();
  if (!broadcast) throw new BroadcastError("Announcement not found.", 404);

  const tried: Types.ObjectId[] = [];
  for (let i = 0; i < size && broadcast.status === "sending"; i += 1) {
    const now = new Date();
    const recipient = await BroadcastRecipient.findOneAndUpdate(
      {
        broadcastId: broadcast._id,
        status: "pending",
        _id: { $nin: tried },
        $or: [{ leaseUntil: null }, { leaseUntil: { $lt: now } }],
      },
      { $set: { leaseUntil: new Date(now.getTime() + LEASE_MS) }, $inc: { attempts: 1 } },
      { new: true, sort: { _id: 1 } }
    ).lean<RecipientRow | null>();
    if (!recipient) break;
    tried.push(recipient._id);

    try {
      await deliver(broadcast, recipient);
      await BroadcastRecipient.updateOne({ _id: recipient._id }, { $set: { status: "sent", leaseUntil: null, error: "" } });
    } catch (error) {
      const message = error instanceof Error ? error.message.slice(0, 300) : "Failed";
      const gaveUp = recipient.attempts >= MAX_ATTEMPTS;
      await BroadcastRecipient.updateOne(
        { _id: recipient._id },
        { $set: { status: gaveUp ? "failed" : "pending", leaseUntil: null, error: message } }
      );
      if (gaveUp) await Broadcast.updateOne({ _id: broadcast._id }, { $inc: { failed: 1 } });
      console.error(`Announcement to ${recipient.email} failed`, error);
    }
  }

  return broadcastProgress(broadcast._id);
}

/** Where a send is up to. Marks it done once nobody is left waiting. */
export async function broadcastProgress(broadcastId: Types.ObjectId | string) {
  const [pending, sent, failed] = await Promise.all([
    BroadcastRecipient.countDocuments({ broadcastId, status: "pending" }),
    BroadcastRecipient.countDocuments({ broadcastId, status: "sent" }),
    BroadcastRecipient.countDocuments({ broadcastId, status: "failed" }),
  ]);
  if (pending === 0) {
    await Broadcast.updateOne({ _id: broadcastId, status: "sending" }, { $set: { status: "done", finishedAt: new Date() } });
  }
  const broadcast = await Broadcast.findById(broadcastId).lean();
  return { broadcast: toBroadcastSummary(broadcast as unknown as BroadcastSummaryRow), pending, sent, failed, done: pending === 0 };
}

type BroadcastSummaryRow = BroadcastRow & {
  audience: BroadcastAudience;
  recipients: number;
  pushed: number;
  inboxed: number;
  emailed: number;
  optedOutPush: number;
  optedOutEmail: number;
  failed: number;
  createdAt: Date;
  finishedAt?: Date | null;
  createdBy: Types.ObjectId;
};

export function toBroadcastSummary(row: BroadcastSummaryRow, senderName = "") {
  return {
    id: String(row._id),
    title: row.title,
    message: row.message,
    url: row.url ?? "",
    channels: row.channels,
    audience: row.audience,
    status: row.status,
    recipients: row.recipients,
    pushed: row.pushed ?? 0,
    inboxed: row.inboxed ?? 0,
    emailed: row.emailed ?? 0,
    optedOutPush: row.optedOutPush ?? 0,
    optedOutEmail: row.optedOutEmail ?? 0,
    failed: row.failed ?? 0,
    createdAt: new Date(row.createdAt).toISOString(),
    finishedAt: row.finishedAt ? new Date(row.finishedAt).toISOString() : null,
    sentBy: senderName,
  };
}

export type BroadcastSummary = ReturnType<typeof toBroadcastSummary>;

/** The latest announcements, newest first, with who sent each. */
export async function listBroadcasts(limit = 50) {
  const rows = await Broadcast.find().sort({ createdAt: -1 }).limit(limit).lean<BroadcastSummaryRow[]>();
  const senders = await User.find({ _id: { $in: rows.map((r) => r.createdBy) } }, { firstName: 1, lastName: 1 }).lean<
    { _id: Types.ObjectId; firstName: string; lastName: string }[]
  >();
  const nameOf = new Map(senders.map((s) => [String(s._id), `${s.firstName} ${s.lastName}`.trim()]));
  return rows.map((row) => toBroadcastSummary(row, nameOf.get(String(row.createdBy)) ?? ""));
}

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** People to pick for "specific users": by name, email or username. */
export async function searchPeople(q: string) {
  const term = q.trim();
  if (term.length < 2) return [];
  const pattern = new RegExp(escapeRegex(term.replace(/^@/, "")), "i");
  const [first, ...rest] = term.split(/\s+/);
  const nameMatch = rest.length
    ? { firstName: new RegExp(`^${escapeRegex(first)}`, "i"), lastName: new RegExp(`^${escapeRegex(rest.join(" "))}`, "i") }
    : null;
  const people = await User.find({
    deletedAt: null,
    $or: [{ firstName: pattern }, { lastName: pattern }, { email: pattern }, { username: pattern }, ...(nameMatch ? [nameMatch] : [])],
  })
    .select("firstName lastName email role")
    .limit(10)
    .lean<{ _id: Types.ObjectId; firstName: string; lastName: string; email: string; role: string }[]>();
  return people.map((p) => ({ id: String(p._id), name: `${p.firstName} ${p.lastName}`.trim(), email: p.email, role: p.role }));
}
