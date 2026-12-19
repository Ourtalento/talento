import { User } from "../models/User";

const RESERVED = new Set(["admin", "talento", "ourtalento", "support", "team", "help", "precious"]);

/** Handles are 3–30 letters, numbers, dots or underscores, stored lowercase without the "@". */
export function normaliseUsername(input: string): { ok: true; value: string } | { ok: false; error: string } {
  const value = input.trim().replace(/^@/, "").toLowerCase();
  if (value.length < 3) return { ok: false, error: "Use at least 3 characters." };
  if (value.length > 30) return { ok: false, error: "Use 30 characters or fewer." };
  if (!/^[a-z0-9_.]+$/.test(value)) return { ok: false, error: "Use letters, numbers, dots and underscores." };
  return { ok: true, value };
}

export async function isUsernameAvailable(username: string, exceptUserId?: string) {
  if (RESERVED.has(username)) return false;
  const taken = await User.exists({ username, ...(exceptUserId ? { _id: { $ne: exceptUserId } } : {}) });
  return !taken;
}
