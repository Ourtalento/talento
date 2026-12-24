import { Types } from "mongoose";
import { CatalogueError } from "./common";
import { LibraryView } from "../../models/LibraryView";
import { Order } from "../../models/Order";
import { Review } from "../../models/Review";
import { User } from "../../models/User";

/**
 * Ratings and reviews for Library items and store products, and the Library
 * view log behind the admin's "views" and "finished" counts.
 */

export type ReviewKind = "library" | "product";
const FINISHED_AT = 95;

type ReviewLean = { _id: Types.ObjectId; userId: Types.ObjectId; rating: number; text?: string; updatedAt: Date; hiddenAt?: Date | null };

// ── Views ───────────────────────────────────────────────────────────────

/** Counts an open. Never throws: a missed count isn't worth failing the open for. */
export async function logLibraryOpen(itemId: unknown, userId: string, now = new Date()) {
  try {
    await LibraryView.updateOne(
      { itemId, userId },
      { $inc: { opens: 1 }, $set: { lastOpenedAt: now }, $setOnInsert: { firstOpenedAt: now } },
      { upsert: true }
    );
  } catch (error) {
    console.error("Couldn't log a Library open", error);
  }
}

/** How far they got (0–100). Only ever goes up; 95 and over counts as finished. */
export async function logLibraryProgress(itemId: unknown, userId: string, progress: unknown, now = new Date()) {
  const value = Math.round(Number(progress));
  if (!Number.isFinite(value) || value < 0 || value > 100) throw new CatalogueError("Send progress from 0 to 100.");
  const row = await LibraryView.findOneAndUpdate(
    { itemId, userId },
    { $max: { progress: value }, $set: { lastOpenedAt: now }, $setOnInsert: { firstOpenedAt: now, opens: 1 } },
    { upsert: true, new: true }
  );
  if (row.progress >= FINISHED_AT && !row.finishedAt) {
    row.finishedAt = now;
    await row.save();
  }
  return { progress: row.progress as number, finished: Boolean(row.finishedAt) };
}

// ── Reviews ─────────────────────────────────────────────────────────────

/** Library: anyone who opened it. Products: anyone who paid for one. */
export async function canReview(kind: ReviewKind, itemId: unknown, userId: string) {
  if (kind === "library") return Boolean(await LibraryView.exists({ itemId, userId }));
  return Boolean(await Order.exists({ userId, status: "paid", items: { $elemMatch: { type: "product", refId: itemId } } }));
}

export async function ratingSummary(kind: ReviewKind, itemIds: unknown[]) {
  if (!itemIds.length) return new Map<string, { average: number; count: number }>();
  const rows = await Review.aggregate<{ _id: Types.ObjectId; average: number; count: number }>([
    { $match: { kind, itemId: { $in: itemIds.map((id) => new Types.ObjectId(String(id))) }, hiddenAt: null } },
    { $group: { _id: "$itemId", average: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), { average: Math.round(r.average * 10) / 10, count: r.count }]));
}

/** What the item screen shows: the average, a few reviews, theirs, and whether they can rate. */
export async function reviewsFor(kind: ReviewKind, itemId: unknown, viewerId: string, limit = 20) {
  const [rows, summary, mine, allowed] = await Promise.all([
    Review.find({ kind, itemId, hiddenAt: null }).sort({ updatedAt: -1 }).limit(limit).lean<ReviewLean[]>(),
    ratingSummary(kind, [itemId]),
    Review.findOne({ kind, itemId, userId: viewerId }).lean<ReviewLean>(),
    canReview(kind, itemId, viewerId),
  ]);
  const people = await User.find({ _id: { $in: rows.map((r) => r.userId) } }, { firstName: 1, lastName: 1, imageUrl: 1 }).lean<
    { _id: Types.ObjectId; firstName?: string; lastName?: string; imageUrl?: string }[]
  >();
  const byId = new Map(people.map((p) => [String(p._id), p]));
  return {
    rating: summary.get(String(itemId)) ?? { average: 0, count: 0 },
    reviews: rows.map((r) => {
      const p = byId.get(String(r.userId));
      return {
        id: String(r._id),
        rating: r.rating,
        text: r.text ?? "",
        at: r.updatedAt.toISOString(),
        mine: String(r.userId) === viewerId,
        author: { name: [p?.firstName, p?.lastName?.[0] ? `${p.lastName[0]}.` : ""].filter(Boolean).join(" ") || "Member", imageUrl: p?.imageUrl ?? "" },
      };
    }),
    mine: mine ? { rating: mine.rating, text: mine.text ?? "", hidden: Boolean(mine.hiddenAt) } : null,
    canReview: allowed,
  };
}

export async function saveReview(kind: ReviewKind, itemId: unknown, userId: string, input: { rating?: unknown; text?: unknown }) {
  const rating = Number(input.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new CatalogueError("Choose from 1 to 5 stars.");
  const text = String(input.text ?? "").trim().slice(0, 1000);
  if (!(await canReview(kind, itemId, userId))) {
    throw new CatalogueError(kind === "library" ? "Open it first, then you can rate it." : "You can rate this once you’ve bought it.", 403);
  }
  // Editing a hidden review keeps it hidden: the team decides when it comes back.
  await Review.updateOne({ kind, itemId, userId }, { $set: { rating, text } }, { upsert: true });
}

export async function deleteReview(kind: ReviewKind, itemId: unknown, userId: string) {
  await Review.deleteOne({ kind, itemId, userId });
}

// ── Admin ───────────────────────────────────────────────────────────────

export type ItemStats = { views: number; people: number; finished: number; average: number; reviews: number };

/** Per item: total opens, people who opened it, who finished, average stars and reviews. */
export async function libraryStats(itemIds: unknown[]): Promise<Map<string, ItemStats>> {
  const ids = itemIds.map((id) => new Types.ObjectId(String(id)));
  const [views, ratings] = await Promise.all([
    LibraryView.aggregate<{ _id: Types.ObjectId; views: number; people: number; finished: number }>([
      { $match: { itemId: { $in: ids } } },
      {
        $group: {
          _id: "$itemId",
          views: { $sum: "$opens" },
          people: { $sum: 1 },
          finished: { $sum: { $cond: [{ $ne: ["$finishedAt", null] }, 1, 0] } },
        },
      },
    ]),
    ratingSummary("library", ids),
  ]);
  const out = new Map<string, ItemStats>();
  for (const id of ids.map(String)) out.set(id, { views: 0, people: 0, finished: 0, average: 0, reviews: 0 });
  for (const v of views) Object.assign(out.get(String(v._id)) ?? {}, { views: v.views, people: v.people, finished: v.finished });
  for (const [id, r] of ratings) Object.assign(out.get(id) ?? {}, { average: r.average, reviews: r.count });
  return out;
}

/** Everyone's reviews of one item, hidden ones too, and who opened it. For the admin. */
export async function adminItemActivity(kind: ReviewKind, itemId: string) {
  if (!Types.ObjectId.isValid(itemId)) throw new CatalogueError("Not found.", 404);
  const [reviews, views] = await Promise.all([
    Review.find({ kind, itemId }).sort({ updatedAt: -1 }).limit(500).lean<ReviewLean[]>(),
    kind === "library"
      ? LibraryView.find({ itemId }).sort({ lastOpenedAt: -1 }).limit(500).lean<
          { userId: Types.ObjectId; opens: number; progress: number; finishedAt?: Date | null; lastOpenedAt?: Date | null }[]
        >()
      : Promise.resolve([]),
  ]);
  const people = await User.find(
    { _id: { $in: [...reviews.map((r) => r.userId), ...views.map((v) => v.userId)] } },
    { firstName: 1, lastName: 1, email: 1 }
  ).lean<{ _id: Types.ObjectId; firstName?: string; lastName?: string; email?: string }[]>();
  const who = new Map(people.map((p) => [String(p._id), { name: `${p.firstName ?? ""} ${p.lastName ?? ""}`.trim() || "Member", email: p.email ?? "" }]));
  return {
    reviews: reviews.map((r) => ({
      id: String(r._id),
      rating: r.rating,
      text: r.text ?? "",
      at: r.updatedAt.toISOString(),
      hidden: Boolean(r.hiddenAt),
      ...(who.get(String(r.userId)) ?? { name: "Member", email: "" }),
    })),
    views: views.map((v) => ({
      opens: v.opens,
      progress: v.progress,
      finished: Boolean(v.finishedAt),
      lastOpenedAt: v.lastOpenedAt ? v.lastOpenedAt.toISOString() : null,
      ...(who.get(String(v.userId)) ?? { name: "Member", email: "" }),
    })),
  };
}

export async function setReviewHidden(reviewId: string, hidden: boolean, by: unknown) {
  if (!Types.ObjectId.isValid(reviewId)) throw new CatalogueError("Review not found.", 404);
  const review = await Review.findByIdAndUpdate(reviewId, hidden ? { hiddenAt: new Date(), hiddenBy: by } : { hiddenAt: null, hiddenBy: null }, { new: true });
  if (!review) throw new CatalogueError("Review not found.", 404);
}
