import { Types } from "mongoose";
import { AppApiError } from "./app-auth";
import { Notification, type NotificationCategory } from "../models/Notification";

/** The in-app inbox: every notification the server sent a person. */

const PAGE_SIZE = 30;

type NotificationRow = {
  _id: Types.ObjectId;
  title: string;
  body?: string;
  url?: string;
  category: NotificationCategory;
  readAt?: Date | null;
  createdAt: Date;
};

export function toAppNotification(row: NotificationRow) {
  return {
    id: String(row._id),
    title: row.title,
    body: row.body ?? "",
    url: row.url ?? "",
    category: row.category,
    read: Boolean(row.readAt),
    createdAt: row.createdAt,
  };
}

export type AppNotification = ReturnType<typeof toAppNotification>;

/** Newest first. Pass the last item's id as `before` for the next page. */
export async function listNotifications(userId: Types.ObjectId | string, { before = "", limit = PAGE_SIZE } = {}) {
  const filter: Record<string, unknown> = { userId };
  if (before) {
    if (!Types.ObjectId.isValid(before)) throw new AppApiError("That page doesn't exist.");
    filter._id = { $lt: new Types.ObjectId(before) };
  }
  const size = Math.min(Math.max(1, Math.floor(limit) || PAGE_SIZE), 100);
  const [rows, unread] = await Promise.all([
    Notification.find(filter).sort({ _id: -1 }).limit(size + 1).lean<NotificationRow[]>(),
    unreadCount(userId),
  ]);
  const page = rows.slice(0, size);
  return {
    notifications: page.map(toAppNotification),
    unread,
    nextCursor: rows.length > size ? String(page[page.length - 1]._id) : null,
  };
}

export function unreadCount(userId: Types.ObjectId | string) {
  return Notification.countDocuments({ userId, readAt: null });
}

/** Marks one of the person's own notifications as read. */
export async function markNotificationRead(userId: Types.ObjectId | string, id: string) {
  if (!Types.ObjectId.isValid(id)) throw new AppApiError("Notification not found.", 404);
  const row =
    (await Notification.findOneAndUpdate({ _id: id, userId, readAt: null }, { $set: { readAt: new Date() } }, { new: true }).lean<NotificationRow | null>()) ??
    (await Notification.findOne({ _id: id, userId }).lean<NotificationRow | null>());
  if (!row) throw new AppApiError("Notification not found.", 404);
  return { notification: toAppNotification(row), unread: await unreadCount(userId) };
}

export async function markAllNotificationsRead(userId: Types.ObjectId | string) {
  await Notification.updateMany({ userId, readAt: null }, { $set: { readAt: new Date() } });
  return { unread: 0 };
}
