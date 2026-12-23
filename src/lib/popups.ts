import { Types } from "mongoose";
import { getCircleAccess } from "./circle";
import { broadcastRouteError } from "./broadcasts";
import { fail } from "./http";
import { Popup, POPUP_AUDIENCES, PopupSeen } from "../models/Popup";

export class PopupError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export function popupRouteError(error: unknown) {
  if (error instanceof PopupError) return fail(error.message, error.status);
  return broadcastRouteError(error);
}

type PopupLike = {
  _id: unknown;
  title: string;
  body?: string | null;
  imageUrl?: string | null;
  ctaLabel?: string | null;
  ctaUrl?: string | null;
  audience?: string | null;
  repeatDays?: number | null;
  active?: boolean | null;
  startsAt?: Date | null;
  endsAt?: Date | null;
  seenCount?: number | null;
  clickCount?: number | null;
  createdAt?: Date | null;
};

const optionalDate = (value: unknown, label: string) => {
  if (value === undefined || value === null || value === "") return null;
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) throw new PopupError(`${label} isn’t a valid date.`);
  return date;
};

/** Checks what the admin typed. A button needs both its label and its link. */
export function readPopupInput(input: Record<string, unknown>) {
  const title = String(input.title ?? "").trim();
  if (!title) throw new PopupError("Give the pop-up a title.");
  if (title.length > 80) throw new PopupError("Keep the title under 80 characters.");
  const body = String(input.body ?? "").trim();
  if (body.length > 600) throw new PopupError("Keep the message under 600 characters.");
  const ctaLabel = String(input.ctaLabel ?? "").trim();
  const ctaUrl = String(input.ctaUrl ?? "").trim();
  if (Boolean(ctaLabel) !== Boolean(ctaUrl)) throw new PopupError("A button needs both its text and where it goes, or leave both empty.");
  if (ctaLabel.length > 30) throw new PopupError("Keep the button text under 30 characters.");
  if (ctaUrl && !/^\/[a-z0-9/_\-?=&.[\]]*$/i.test(ctaUrl) && !/^https:\/\/\S+$/i.test(ctaUrl)) {
    throw new PopupError("The button link must be an app screen like /store or start with https://.");
  }
  const imageUrl = String(input.imageUrl ?? "").trim();
  if (imageUrl && !/^https:\/\/\S+$/i.test(imageUrl)) throw new PopupError("Upload the picture again.");
  const audience = String(input.audience ?? "all");
  if (!(POPUP_AUDIENCES as readonly string[]).includes(audience)) throw new PopupError("Choose who sees it.");
  const repeatDays = Number(input.repeatDays ?? 0);
  if (!Number.isInteger(repeatDays) || repeatDays < 0 || repeatDays > 365) throw new PopupError("Show it again after 1 to 365 days, or only once.");
  const startsAt = optionalDate(input.startsAt, "The start date");
  const endsAt = optionalDate(input.endsAt, "The end date");
  if (startsAt && endsAt && endsAt <= startsAt) throw new PopupError("The end date must be after the start date.");
  return { title, body, imageUrl, ctaLabel, ctaUrl, audience, repeatDays, startsAt, endsAt, active: input.active !== false };
}

export function toAdminPopup(p: PopupLike) {
  return {
    id: String(p._id),
    title: p.title,
    body: p.body ?? "",
    imageUrl: p.imageUrl ?? "",
    ctaLabel: p.ctaLabel ?? "",
    ctaUrl: p.ctaUrl ?? "",
    audience: (p.audience ?? "all") as (typeof POPUP_AUDIENCES)[number],
    repeatDays: p.repeatDays ?? 0,
    active: p.active !== false,
    startsAt: p.startsAt ? p.startsAt.toISOString() : null,
    endsAt: p.endsAt ? p.endsAt.toISOString() : null,
    seenCount: p.seenCount ?? 0,
    clickCount: p.clickCount ?? 0,
    createdAt: p.createdAt ? p.createdAt.toISOString() : null,
  };
}
export type AdminPopup = ReturnType<typeof toAdminPopup>;

export async function listPopups() {
  const rows = await Popup.find().sort({ createdAt: -1 }).limit(100).lean<PopupLike[]>();
  return rows.map(toAdminPopup);
}

type AppUser = Parameters<typeof getCircleAccess>[0] & { _id: Types.ObjectId | string };

/** The newest live pop-up this member hasn't closed yet, or null. */
export async function nextPopupFor(user: AppUser, now = new Date()) {
  const seen = await PopupSeen.find({ userId: user._id }, { popupId: 1, seenAt: 1, createdAt: 1 }).lean<
    { popupId: Types.ObjectId; seenAt?: Date | null; createdAt?: Date }[]
  >();
  const lastSeen = new Map(seen.map((s) => [String(s.popupId), s.seenAt ?? s.createdAt ?? now]));
  const candidates = await Popup.find({
    active: true,
    $and: [{ $or: [{ startsAt: null }, { startsAt: { $lte: now } }] }, { $or: [{ endsAt: null }, { endsAt: { $gt: now } }] }],
  })
    .sort({ createdAt: -1 })
    .limit(30)
    .lean<PopupLike[]>();
  // Unseen, or a repeating one whose gap since they last closed it has passed.
  const live = candidates.filter((p) => {
    const at = lastSeen.get(String(p._id));
    if (!at) return true;
    const repeat = p.repeatDays ?? 0;
    return repeat > 0 && now.getTime() - at.getTime() >= repeat * 24 * 60 * 60 * 1000;
  });
  if (!live.length) return null;
  const needsAccess = live.some((p) => p.audience && p.audience !== "all");
  const paid = needsAccess ? (await getCircleAccess(user, now)).hasAccess : false;
  const match = live.find((p) => !p.audience || p.audience === "all" || (p.audience === "paid" ? paid : !paid));
  if (!match) return null;
  return {
    id: String(match._id),
    title: match.title,
    body: match.body ?? "",
    imageUrl: match.imageUrl ?? "",
    cta: match.ctaLabel && match.ctaUrl ? { label: match.ctaLabel, url: match.ctaUrl } : null,
  };
}

/** The member closed the pop-up (or tapped its button): don't show it again, or not until its repeat gap passes. */
export async function markPopupSeen(userId: Types.ObjectId | string, popupId: string, clicked: boolean) {
  if (!Types.ObjectId.isValid(popupId)) throw new PopupError("Pop-up not found.", 404);
  const popup = await Popup.exists({ _id: popupId });
  if (!popup) throw new PopupError("Pop-up not found.", 404);
  const result = await PopupSeen.updateOne(
    { userId, popupId },
    { $setOnInsert: { userId, popupId }, $set: { seenAt: new Date(), ...(clicked ? { clicked: true } : {}) } },
    { upsert: true }
  );
  if (result.upsertedCount) await Popup.updateOne({ _id: popupId }, { $inc: { seenCount: 1, ...(clicked ? { clickCount: 1 } : {}) } });
  else if (clicked) await Popup.updateOne({ _id: popupId }, { $inc: { clickCount: 1 } });
}
