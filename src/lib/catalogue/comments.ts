import { Types } from "mongoose";
import { CatalogueError } from "./common";
import { canOpen, ownedItemIds } from "./library";
import { LibraryComment } from "../../models/LibraryComment";
import { User } from "../../models/User";

/**
 * Comments under Library videos and audio. Anyone who can open the item reads
 * and writes them; the writer or the team can remove one.
 */

type Viewer = { id: string; team: boolean; member: boolean };
type Item = { _id: unknown; access: string };
type CommentLean = { _id: Types.ObjectId; userId: Types.ObjectId; text: string; createdAt: Date };

const PAGE = 30;

async function mayOpen(item: Item, viewer: Viewer) {
  if (viewer.team || item.access === "free") return true;
  return canOpen(item as Parameters<typeof canOpen>[0], viewer as Parameters<typeof canOpen>[1], (await ownedItemIds(viewer.id)).has(String(item._id)));
}

function shape(rows: CommentLean[], people: Map<string, { firstName?: string; lastName?: string; imageUrl?: string }>, viewer: Viewer) {
  return rows.map((c) => {
    const p = people.get(String(c.userId));
    const mine = String(c.userId) === viewer.id;
    return {
      id: String(c._id),
      text: c.text,
      at: c.createdAt.toISOString(),
      mine,
      canDelete: mine || viewer.team,
      author: {
        id: String(c.userId),
        name: [p?.firstName, p?.lastName].filter(Boolean).join(" ") || "Member",
        imageUrl: p?.imageUrl ?? "",
      },
    };
  });
}

async function peopleFor(rows: CommentLean[]) {
  const list = await User.find({ _id: { $in: rows.map((r) => r.userId) } }, { firstName: 1, lastName: 1, imageUrl: 1 }).lean<
    { _id: Types.ObjectId; firstName?: string; lastName?: string; imageUrl?: string }[]
  >();
  return new Map(list.map((p) => [String(p._id), p]));
}

/** Newest first, 30 at a time; pass `before` (the last one's time) for older ones. */
export async function listComments(item: Item, viewer: Viewer, before?: string | null) {
  const allowed = await mayOpen(item, viewer);
  if (!allowed) return { comments: [], total: 0, canComment: false, nextBefore: null };
  const cutoff = before ? new Date(before) : null;
  const filter: Record<string, unknown> = { itemId: item._id, deletedAt: null };
  if (cutoff && !Number.isNaN(cutoff.getTime())) filter.createdAt = { $lt: cutoff };
  const [rows, total] = await Promise.all([
    LibraryComment.find(filter).sort({ createdAt: -1 }).limit(PAGE + 1).lean<CommentLean[]>(),
    LibraryComment.countDocuments({ itemId: item._id, deletedAt: null }),
  ]);
  const page = rows.slice(0, PAGE);
  return {
    comments: shape(page, await peopleFor(page), viewer),
    total,
    canComment: true,
    nextBefore: rows.length > PAGE ? page[page.length - 1].createdAt.toISOString() : null,
  };
}

export async function addComment(item: Item, viewer: Viewer, input: { text?: unknown }) {
  const text = String(input.text ?? "").replace(/\s+$/g, "").replace(/^\s+/g, "");
  if (!text) throw new CatalogueError("Write something first.");
  if (text.length > 1000) throw new CatalogueError("Keep it under 1,000 characters.");
  if (!(await mayOpen(item, viewer))) throw new CatalogueError("Open it first, then you can comment.", 403);
  const doc = await LibraryComment.create({ itemId: item._id, userId: viewer.id, text });
  const row = doc.toObject() as CommentLean;
  return shape([row], await peopleFor([row]), viewer)[0];
}

export async function removeComment(item: Item, viewer: Viewer, commentId: string) {
  if (!Types.ObjectId.isValid(commentId)) throw new CatalogueError("Comment not found.", 404);
  const comment = await LibraryComment.findOne({ _id: commentId, itemId: item._id, deletedAt: null }).lean<CommentLean>();
  if (!comment) throw new CatalogueError("Comment not found.", 404);
  if (String(comment.userId) !== viewer.id && !viewer.team) throw new CatalogueError("You can only remove your own comments.", 403);
  await LibraryComment.updateOne({ _id: commentId }, { $set: { deletedAt: new Date(), deletedBy: viewer.id } });
}
