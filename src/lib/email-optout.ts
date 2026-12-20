import crypto from "node:crypto";
import { getSiteUrl } from "./subscriptions";
import { EmailOptOut } from "../models/EmailOptOut";
import { User } from "../models/User";

/**
 * Unsubscribe links for announcement emails. The token carries the address
 * and a signature, so the link works without signing in and can't be forged
 * for someone else's address.
 */

function secret() {
  return process.env.SESSION_SECRET ?? "talento-dev-session-secret";
}

function sign(email: string) {
  return crypto.createHmac("sha256", secret()).update(`unsubscribe:${email}`).digest("base64url").slice(0, 32);
}

export function unsubscribeToken(email: string) {
  const address = email.trim().toLowerCase();
  return `${Buffer.from(address).toString("base64url")}.${sign(address)}`;
}

/** The address a token was made for, or null if it was tampered with. */
export function emailFromUnsubscribeToken(token: string) {
  const [encoded, signature] = String(token ?? "").split(".");
  if (!encoded || !signature) return null;
  const email = Buffer.from(encoded, "base64url").toString("utf8");
  const expected = sign(email);
  if (signature.length !== expected.length) return null;
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected)) ? email : null;
}

/** The page link shown in the email (asks the person to confirm). */
export function unsubscribePageUrl(email: string) {
  return `${getSiteUrl()}/unsubscribe?t=${unsubscribeToken(email)}`;
}

/** The one-click link mail apps call directly (List-Unsubscribe). */
export function unsubscribeApiUrl(email: string) {
  return `${getSiteUrl()}/api/unsubscribe?t=${unsubscribeToken(email)}`;
}

/** Stops announcement emails to this address, with or without an account. */
export async function unsubscribeEmail(email: string) {
  const address = email.trim().toLowerCase();
  await EmailOptOut.updateOne({ email: address }, { $setOnInsert: { email: address } }, { upsert: true });
  await User.updateOne({ email: address }, { $set: { "announcementPrefs.email": false } });
}
