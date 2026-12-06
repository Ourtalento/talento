import { Types } from "mongoose";
import { CIRCLE_CATEGORY_LABELS, getCircleAccess, isCircleModerator, loadAuthors, toCircleAuthor } from "./circle";
import { fail, handleRouteError } from "./http";
import { getCurrentUserDocument } from "./server-auth";
import { CircleComment } from "../models/CircleComment";
import { CircleEvent } from "../models/CircleEvent";
import { CirclePost, type CircleCategory } from "../models/CirclePost";

export const FEED_PAGE_SIZE = 20;
const HOUR_MS = 60 * 60 * 1000;

/** The signed-in user, if they can use the Growth Circle. */
export async function requireCircleMember() {
  const user = await getCurrentUserDocument();
  if (!user) throw new Error("Unauthorized");
  const access = await getCircleAccess(user);
  if (!access.hasAccess) throw new Error("NoCircleAccess");
  return { user, access, moderator: isCircleModerator(user) };
}

export function circleRouteError(error: unknown) {
  if (error instanceof Error) {
    if (error.message === "Unauthorized") return fail("Unauthorized", 401);
    if (error.message === "NoCircleAccess") return fail("Join the Growth Circle to take part.", 403);
  }
  return handleRouteError(error);
}

/** Simple per-user rate limit, counted from what's already stored. */
export async function isPostingTooFast(model: "post" | "comment", authorId: unknown) {
  const since = new Date(Date.now() - HOUR_MS);
  if (model === "post") {
    return (await CirclePost.countDocuments({ authorId, createdAt: { $gte: since } })) >= 10;
  }
  return (await CircleComment.countDocuments({ authorId, createdAt: { $gte: since } })) >= 40;
}

type PostDoc = {
  _id: unknown;
  authorId: unknown;
  category: string;
  body: string;
  linkUrl?: string;
  pinned?: boolean;
  likeUserIds?: unknown[];
  commentCount?: number;
  createdAt?: Date;
};

export function toCirclePost(
  post: PostDoc,
  authors: Map<string, ReturnType<typeof toCircleAuthor>>,
  viewer: { id: string; moderator: boolean }
) {
  const author = authors.get(String(post.authorId)) ?? toCircleAuthor(null);
  const likes = (post.likeUserIds ?? []).map(String);
  return {
    id: String(post._id),
    category: post.category as CircleCategory,
    categoryLabel: CIRCLE_CATEGORY_LABELS[post.category as CircleCategory] ?? "Post",
    body: post.body,
    linkUrl: post.linkUrl ?? "",
    pinned: Boolean(post.pinned),
    likeCount: likes.length,
    likedByMe: likes.includes(viewer.id),
    commentCount: post.commentCount ?? 0,
    createdAt: post.createdAt ?? null,
    author,
    canDelete: viewer.moderator || author.id === viewer.id,
    canPin: viewer.moderator,
  };
}

export type CirclePostView = ReturnType<typeof toCirclePost>;

/** Pinned posts first (on the first page only), then newest. */
export async function loadFeed({
  viewer,
  category,
  before,
}: {
  viewer: { id: string; moderator: boolean };
  category?: string | null;
  before?: Date | null;
}) {
  const filter: Record<string, unknown> = { deletedAt: null };
  if (category && category in CIRCLE_CATEGORY_LABELS) filter.category = category;

  const pinned = before ? [] : await CirclePost.find({ ...filter, pinned: true }).sort({ createdAt: -1 }).limit(5);
  const posts = await CirclePost.find({
    ...filter,
    pinned: false,
    ...(before ? { createdAt: { $lt: before } } : {}),
  })
    .sort({ createdAt: -1 })
    .limit(FEED_PAGE_SIZE + 1);

  const page = posts.slice(0, FEED_PAGE_SIZE);
  const all = [...pinned, ...page];
  const authors = await loadAuthors(all.map((post) => post.authorId));
  return {
    posts: all.map((post) => toCirclePost(post, authors, viewer)),
    nextBefore: posts.length > FEED_PAGE_SIZE ? page[page.length - 1].createdAt.toISOString() : null,
  };
}

export async function loadComments(postId: string, viewer: { id: string; moderator: boolean }) {
  const comments = await CircleComment.find({ postId }).sort({ createdAt: 1 }).limit(200);
  const authors = await loadAuthors(comments.map((comment) => comment.authorId));
  return comments.map((comment) => {
    const author = authors.get(String(comment.authorId)) ?? toCircleAuthor(null);
    return {
      id: String(comment._id),
      body: comment.body as string,
      createdAt: comment.createdAt as Date,
      author,
      canDelete: viewer.moderator || author.id === viewer.id,
    };
  });
}

export type CircleCommentView = Awaited<ReturnType<typeof loadComments>>[number];

type EventDoc = {
  _id: unknown;
  title: string;
  description?: string;
  kind: string;
  startsAt: Date;
  durationMinutes?: number;
  joinUrl?: string;
  recordingUrl?: string;
  hostId: unknown;
  rsvpUserIds?: unknown[];
  cancelledAt?: Date | null;
};

export function toCircleEvent(
  event: EventDoc,
  authors: Map<string, ReturnType<typeof toCircleAuthor>>,
  viewerId: string,
  now = new Date()
) {
  const rsvps = (event.rsvpUserIds ?? []).map(String);
  const endsAt = new Date(new Date(event.startsAt).getTime() + (event.durationMinutes ?? 60) * 60 * 1000);
  return {
    id: String(event._id),
    title: event.title,
    description: event.description ?? "",
    kind: event.kind,
    startsAt: event.startsAt,
    endsAt,
    durationMinutes: event.durationMinutes ?? 60,
    joinUrl: event.joinUrl ?? "",
    recordingUrl: event.recordingUrl ?? "",
    host: authors.get(String(event.hostId)) ?? toCircleAuthor(null),
    rsvpCount: rsvps.length,
    going: rsvps.includes(viewerId),
    cancelled: Boolean(event.cancelledAt),
    isPast: endsAt.getTime() < now.getTime(),
    // Join links open 30 minutes before start.
    joinOpen: !event.cancelledAt && new Date(event.startsAt).getTime() - 30 * 60 * 1000 <= now.getTime() && endsAt.getTime() >= now.getTime(),
  };
}

export type CircleEventView = ReturnType<typeof toCircleEvent>;

export async function loadEvents(viewerId: string, now = new Date()) {
  const [upcoming, past] = await Promise.all([
    CircleEvent.find({ startsAt: { $gte: new Date(now.getTime() - 8 * HOUR_MS) } }).sort({ startsAt: 1 }).limit(20),
    CircleEvent.find({ startsAt: { $lt: new Date(now.getTime() - 8 * HOUR_MS) }, cancelledAt: null }).sort({ startsAt: -1 }).limit(12),
  ]);
  const authors = await loadAuthors([...upcoming, ...past].map((event) => event.hostId));
  return {
    upcoming: upcoming.map((event) => toCircleEvent(event, authors, viewerId, now)).filter((event) => !event.isPast),
    past: past.map((event) => toCircleEvent(event, authors, viewerId, now)),
  };
}

export function isObjectId(value: string) {
  return Types.ObjectId.isValid(value);
}
