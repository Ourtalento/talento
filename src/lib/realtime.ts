import * as Ably from "ably";

/**
 * Realtime delivery through Ably. MongoDB stays the record of every message;
 * Ably only tells open apps that something changed. Without ABLY_API_KEY the
 * app falls back to checking for new messages every few seconds.
 */
const TOKEN_TTL_MS = 60 * 60 * 1000;

let client: Ably.Rest | null = null;

export function isRealtimeConfigured() {
  return Boolean(process.env.ABLY_API_KEY);
}

function rest() {
  if (!client) client = new Ably.Rest({ key: process.env.ABLY_API_KEY! });
  return client;
}

export const chatChannel = (conversationId: unknown) => `chat:${String(conversationId)}`;
export const userChannel = (userId: unknown) => `user:${String(userId)}`;

/** Never throws: a failed publish must not lose a message that is already saved. */
export async function publish(channel: string, name: string, data: unknown) {
  if (!isRealtimeConfigured()) return;
  try {
    await rest().channels.get(channel).publish(name, data);
  } catch (error) {
    console.error("Realtime publish failed", channel, error);
  }
}

/**
 * A short-lived token that lets one person listen to their own channel and
 * to the chats they can read, and nothing else.
 */
export async function createRealtimeToken(userId: string, conversationIds: string[]) {
  const capability: Record<string, ["subscribe"] | ["subscribe", "presence"]> = {
    [userChannel(userId)]: ["subscribe"],
  };
  for (const id of conversationIds.slice(0, 200)) capability[chatChannel(id)] = ["subscribe", "presence"];
  return rest().auth.createTokenRequest({ clientId: userId, capability: JSON.stringify(capability), ttl: TOKEN_TTL_MS });
}
