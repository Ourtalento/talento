import { createHash, timingSafeEqual } from "node:crypto";
import { audit, type AuditActor } from "./audit";
import { TeamActionError } from "./showing-up-admin";
import { AuditLog } from "../models/AuditLog";

/**
 * Suspending, lifting a suspension and deleting an account need the account
 * passkey, set in Vercel as ACCOUNT_ACTION_PASSKEY and known only to the
 * people allowed to do this. Being an admin isn't enough on its own.
 * Five wrong tries lock that admin out of these actions for 15 minutes.
 */
const MAX_TRIES = 5;
const LOCK_MS = 15 * 60 * 1000;
const FAILED = "people.passkey_failed";

const digest = (value: string) => createHash("sha256").update(value, "utf8").digest();

export function isPasskeySet() {
  return Boolean(process.env.ACCOUNT_ACTION_PASSKEY?.trim());
}

export async function requireAccountPasskey(admin: NonNullable<AuditActor>, given: unknown, action: string) {
  const expected = process.env.ACCOUNT_ACTION_PASSKEY?.trim();
  if (!expected) throw new TeamActionError("The account passkey isn't set up yet. Add ACCOUNT_ACTION_PASSKEY in Vercel first.", 503);

  const recent = await AuditLog.countDocuments({ actorId: admin._id, action: FAILED, createdAt: { $gte: new Date(Date.now() - LOCK_MS) } });
  if (recent >= MAX_TRIES) throw new TeamActionError("Too many wrong passkeys. Try again in 15 minutes.", 429);

  const ok = typeof given === "string" && given.length > 0 && timingSafeEqual(digest(given.trim()), digest(expected));
  if (!ok) {
    await audit({
      actor: admin,
      action: FAILED,
      category: "security",
      severity: "warning",
      summary: `Wrong account passkey when trying to ${action}`,
    });
    throw new TeamActionError(recent + 1 >= MAX_TRIES ? "Wrong passkey. Locked for 15 minutes." : "Wrong passkey.", 403);
  }
}
