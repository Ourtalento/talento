import { Types } from "mongoose";
import { CatalogueError } from "./common";
import { LessonProgress } from "../../models/LessonProgress";
import { LibraryItem } from "../../models/LibraryItem";

/**
 * Library progress on the server: finished lessons and the last page read,
 * per item. The app sends changes as they happen (and, once, whatever it had
 * saved on the phone before); finished lessons are only ever added.
 */

const MAX_ITEMS = 200;
const MAX_PAGE = 100000;

export type ProgressInput = { id?: unknown; completedLessons?: unknown; page?: unknown };

export type AppProgress = { id: string; completedLessons: string[]; page: number };

/** Everything this person has started, keyed by the item's app id (its slug). */
export async function listProgress(userId: string): Promise<AppProgress[]> {
  const rows = await LessonProgress.find({ userId }).lean<{ itemId: Types.ObjectId; completedLessons: string[]; page: number }[]>();
  if (!rows.length) return [];
  const items = await LibraryItem.find({ _id: { $in: rows.map((r) => r.itemId) } }, { slug: 1 }).lean<{ _id: Types.ObjectId; slug: string }[]>();
  const slugs = new Map(items.map((i) => [String(i._id), i.slug]));
  return rows
    .filter((r) => slugs.has(String(r.itemId)))
    .map((r) => ({ id: slugs.get(String(r.itemId))!, completedLessons: r.completedLessons ?? [], page: r.page ?? 0 }));
}

/**
 * Saves progress for one or more items. Unknown items and lesson keys that
 * aren't in the course are skipped, so a stale phone can't add junk.
 */
export async function saveProgress(userId: string, inputs: unknown) {
  if (!Array.isArray(inputs) || !inputs.length) throw new CatalogueError("Nothing to save.");
  const list = (inputs as ProgressInput[]).slice(0, MAX_ITEMS);
  const slugs = [...new Set(list.map((i) => String(i.id ?? "").toLowerCase()).filter(Boolean))];
  const items = await LibraryItem.find({ slug: { $in: slugs } }, { slug: 1, "lessons.key": 1 }).lean<
    { _id: Types.ObjectId; slug: string; lessons?: { key: string }[] }[]
  >();
  const bySlug = new Map(items.map((i) => [i.slug, i]));

  let saved = 0;
  for (const input of list) {
    const item = bySlug.get(String(input.id ?? "").toLowerCase());
    if (!item) continue;
    const keys = new Set((item.lessons ?? []).map((l) => l.key));
    const lessons = Array.isArray(input.completedLessons)
      ? [...new Set(input.completedLessons.map(String))].filter((k) => keys.has(k))
      : [];
    const page = Number(input.page);
    const update: Record<string, unknown> = {};
    if (lessons.length) update.$addToSet = { completedLessons: { $each: lessons } };
    if (Number.isInteger(page) && page >= 1 && page <= MAX_PAGE) update.$set = { page };
    if (!Object.keys(update).length) continue;
    await LessonProgress.updateOne({ userId, itemId: item._id }, update, { upsert: true });
    saved += 1;
  }
  return { saved, progress: await listProgress(userId) };
}
