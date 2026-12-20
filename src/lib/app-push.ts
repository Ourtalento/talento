import type { Types } from "mongoose";
import { DeviceToken } from "../models/DeviceToken";
import { Notification, type NotificationCategory } from "../models/Notification";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

export type AppPush = {
  title: string;
  body: string;
  /** Read by the app when the notification is tapped, e.g. { url: "/membership" }. */
  data?: Record<string, string>;
};

export type PushOptions = {
  /** Inbox tab it shows under. Guessed from the link when left out. */
  category?: NotificationCategory;
  /** Save it to the person's in-app inbox. On by default; chat messages turn it off. */
  save?: boolean;
  /** Send it to their phones. Off when they turned that kind of push off. */
  deliver?: boolean;
  broadcastId?: Types.ObjectId | string;
};

type ExpoTicket = { status: "ok" | "error"; details?: { error?: string } };

/** Which inbox tab a notification belongs in, from the screen it opens. */
export function categoryForUrl(url = ""): NotificationCategory {
  if (/^\/(membership|order|orders|library|checkout)\b/.test(url)) return "payments";
  if (/^\/(chat|message-requests|community|communities|pod|people)\b/.test(url)) return "community";
  return "reminders";
}

/**
 * Saves a notification to the person's in-app inbox, then sends it to every
 * phone they're signed in on through Expo's push service. Phones that have
 * uninstalled the app are forgotten. Never throws: a failed push must not
 * break the action that triggered it.
 */
export async function sendPushToUser(userId: Types.ObjectId | string, push: AppPush, options: PushOptions = {}) {
  const { save = true, deliver = true } = options;
  let saved = false;
  let notificationId = "";
  try {
    if (save) {
      const url = push.data?.url ?? "";
      const notification = await Notification.create({
        userId,
        title: push.title,
        body: push.body,
        url,
        category: options.category ?? categoryForUrl(url),
        broadcastId: options.broadcastId ?? null,
      });
      saved = true;
      notificationId = String(notification._id);
    }
    if (!deliver) return { sent: 0, saved };

    const devices = await DeviceToken.find({ userId }).select("token").lean<{ token: string }[]>();
    if (!devices.length) return { sent: 0, saved };

    const messages = devices.map(({ token }) => ({
      to: token,
      title: push.title,
      body: push.body,
      // The app marks the inbox entry read when the push is tapped.
      data: { ...(push.data ?? {}), ...(notificationId ? { notificationId } : {}) },
      sound: "default",
    }));
    const headers: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
    if (process.env.EXPO_ACCESS_TOKEN) headers.Authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`;

    const response = await fetch(EXPO_PUSH_URL, { method: "POST", headers, body: JSON.stringify(messages) });
    if (!response.ok) {
      console.error("Expo push failed", response.status);
      return { sent: 0, saved };
    }
    const { data: tickets = [] } = (await response.json()) as { data?: ExpoTicket[] };

    const gone = tickets
      .map((ticket, i) => (ticket.details?.error === "DeviceNotRegistered" ? devices[i]?.token : null))
      .filter((token): token is string => Boolean(token));
    if (gone.length) await DeviceToken.deleteMany({ token: { $in: gone } });

    return { sent: tickets.filter((t) => t.status === "ok").length, saved };
  } catch (error) {
    console.error("Push notification failed", error);
    return { sent: 0, saved };
  }
}
