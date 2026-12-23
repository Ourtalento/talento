import { Types } from "mongoose";
import { SupportReply } from "../models/SupportReply";
import { fail } from "./http";
import { teamRouteError } from "./showing-up-admin";

export class SupportReplyError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

/** The answers members ask for most, ready on day one. Support can edit or remove them. */
const STARTERS: { title: string; body: string }[] = [
  {
    title: "Reset password",
    body: "No problem. On the sign-in screen, tap “Forgot password”, enter your email, and we’ll send you a 6-digit code. Enter the code, then choose a new password.",
  },
  {
    title: "Where are my tasks",
    body: "Your tasks for today are on the Home tab. To see the whole week or add your own, open Goals and switch to Daily. Tap any task to see its details.",
  },
  {
    title: "Book a call",
    body: "Tap “Book a call” on Home, or go to Profile, then Sessions. Pick a mentor and a time that suits you. You’ll get a confirmation by email and in the app.",
  },
  {
    title: "Join Growth Circle",
    body: "To join the Growth Circle, go to Profile, then Membership, and choose a plan. Once you’ve paid, the Growth Community, mentor calls and the full Library open straight away.",
  },
  {
    title: "Communities",
    body: "Everyone is in the Open Community. Your focus community (like Career or Personal Branding) comes from the focus you chose, and you can switch it in Community. The Growth Community is for paying members.",
  },
  {
    title: "App not loading",
    body: "Sorry about that. Please close the app fully and open it again. If it still won’t load, check for an update in the Play Store or App Store, then tell us what you see.",
  },
  {
    title: "Thanks, all done",
    body: "Glad we could help! If anything else comes up, just message us here.",
  },
];

type ReplyLike = { _id: unknown; title: string; body: string };
export const toReply = (r: ReplyLike) => ({ id: String(r._id), title: r.title, body: r.body });
export type SavedReply = ReturnType<typeof toReply>;

/** The saved replies, in order. Adds the starter set the first time. */
export async function listSupportReplies() {
  if (!(await SupportReply.exists({}))) {
    await SupportReply.insertMany(STARTERS.map((r, i) => ({ ...r, position: i })));
  }
  const rows = await SupportReply.find().sort({ position: 1, createdAt: 1 }).lean<ReplyLike[]>();
  return rows.map(toReply);
}

function readReply(input: Record<string, unknown>) {
  const title = String(input.title ?? "").trim();
  const body = String(input.body ?? "").trim();
  if (!title) throw new SupportReplyError("Give the reply a short name.");
  if (title.length > 40) throw new SupportReplyError("Keep the name under 40 characters.");
  if (!body) throw new SupportReplyError("Write the reply.");
  if (body.length > 1000) throw new SupportReplyError("Keep the reply under 1,000 characters.");
  return { title, body };
}

export async function createSupportReply(input: Record<string, unknown>) {
  const last = await SupportReply.findOne().sort({ position: -1 }).lean<{ position: number }>();
  const reply = await SupportReply.create({ ...readReply(input), position: (last?.position ?? -1) + 1 });
  return toReply(reply.toObject());
}

export async function updateSupportReply(id: string, input: Record<string, unknown>) {
  if (!Types.ObjectId.isValid(id)) throw new SupportReplyError("Reply not found.", 404);
  const reply = await SupportReply.findByIdAndUpdate(id, { $set: readReply(input) }, { new: true }).lean<ReplyLike>();
  if (!reply) throw new SupportReplyError("Reply not found.", 404);
  return toReply(reply);
}

export async function deleteSupportReply(id: string) {
  if (!Types.ObjectId.isValid(id)) throw new SupportReplyError("Reply not found.", 404);
  await SupportReply.deleteOne({ _id: id });
}

/** Portal route errors: saved-reply problems as their message, the rest as usual. */
export function supportReplyRouteError(error: unknown) {
  if (error instanceof SupportReplyError) return fail(error.message, error.status);
  return teamRouteError(error);
}
