import type { Types } from "mongoose";
import { DeviceToken } from "../models/DeviceToken";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

export type AppPush = {
  title: string;
  body: string;
  /** Read by the app when the notification is tapped, e.g. { url: "/membership" }. */
  data?: Record<string, string>;
};

type ExpoTicket = { status: "ok" | "error"; details?: { error?: string } };

/**
 * Sends a push notification to every phone a person is signed in on, through
 * Expo's push service. Phones that have uninstalled the app are forgotten.
 * Never throws: a failed push must not break the action that triggered it.
 */
export async function sendPushToUser(userId: Types.ObjectId | string, push: AppPush) {
  try {
    const devices = await DeviceToken.find({ userId }).select("token").lean<{ token: string }[]>();
    if (!devices.length) return { sent: 0 };

    const messages = devices.map(({ token }) => ({
      to: token,
      title: push.title,
      body: push.body,
      data: push.data ?? {},
      sound: "default",
    }));
    const headers: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
    if (process.env.EXPO_ACCESS_TOKEN) headers.Authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`;

    const response = await fetch(EXPO_PUSH_URL, { method: "POST", headers, body: JSON.stringify(messages) });
    if (!response.ok) {
      console.error("Expo push failed", response.status);
      return { sent: 0 };
    }
    const { data: tickets = [] } = (await response.json()) as { data?: ExpoTicket[] };

    const gone = tickets
      .map((ticket, i) => (ticket.details?.error === "DeviceNotRegistered" ? devices[i]?.token : null))
      .filter((token): token is string => Boolean(token));
    if (gone.length) await DeviceToken.deleteMany({ token: { $in: gone } });

    return { sent: tickets.filter((t) => t.status === "ok").length };
  } catch (error) {
    console.error("Push notification failed", error);
    return { sent: 0 };
  }
}
