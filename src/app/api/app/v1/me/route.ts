import crypto from "node:crypto";
import { AppApiError, requireAppUser, revokeAllAppSessions } from "../../../../../lib/app-auth";
import { handleAppError, noContent, readJson } from "../../../../../lib/app-http";
import { toAppUser } from "../../../../../lib/app-users";
import { isUsernameAvailable, normaliseUsername } from "../../../../../lib/usernames";
import { cloudinary } from "../../../../../lib/cloudinary";
import { ok } from "../../../../../lib/http";
import { comparePassword, hashPassword } from "../../../../../lib/password";
import { DeviceToken } from "../../../../../models/DeviceToken";
import { EmailOptOut } from "../../../../../models/EmailOptOut";
import { Membership } from "../../../../../models/Membership";

export const dynamic = "force-dynamic";

/** The signed-in person, with their membership. */
export async function GET(request: Request) {
  try {
    const user = await requireAppUser(request);
    return ok({ user: await toAppUser(user.toObject()) });
  } catch (error) {
    return handleAppError(error);
  }
}

const LIMITS = {
  firstName: 60,
  lastName: 60,
  phone: 30,
  country: 60,
  state: 60,
  occupation: 120,
  about: 1000,
  city: 80,
} as const;

const MESSAGE_PRIVACY = ["everyone", "community", "nobody"];

/** Updates profile details. Only the fields sent are changed. */
export async function PATCH(request: Request) {
  try {
    const user = await requireAppUser(request);
    const body = await readJson(request);

    for (const [field, max] of Object.entries(LIMITS)) {
      if (!(field in body)) continue;
      const value = String(body[field] ?? "").trim();
      if ((field === "firstName" || field === "lastName") && !value) {
        throw new AppApiError("Your name can't be empty.");
      }
      if (value.length > max) throw new AppApiError(`That ${field} is too long.`);
      user.set(field, value);
    }

    if ("username" in body) {
      const username = normaliseUsername(String(body.username ?? ""));
      if (!username.ok) throw new AppApiError(username.error);
      if (!(await isUsernameAvailable(username.value, String(user._id)))) throw new AppApiError("That username is taken.", 409);
      user.set("username", username.value);
    }
    if ("messagePrivacy" in body) {
      if (!MESSAGE_PRIVACY.includes(String(body.messagePrivacy))) throw new AppApiError("Choose who can message you.");
      user.set("messagePrivacy", String(body.messagePrivacy));
    }

    if ("announcements" in body) {
      const prefs = body.announcements as Record<string, unknown> | null;
      if (!prefs || typeof prefs !== "object") throw new AppApiError("Choose how you hear from us.");
      for (const channel of ["push", "email"] as const) {
        if (!(channel in prefs)) continue;
        if (typeof prefs[channel] !== "boolean") throw new AppApiError("Choose how you hear from us.");
        user.set(`announcementPrefs.${channel}`, prefs[channel]);
      }
      // Turning emails back on here undoes an earlier unsubscribe link.
      if (prefs.email === true) await EmailOptOut.deleteOne({ email: user.email });
    }

    await user.save();
    return ok({ user: await toAppUser(user.toObject()) });
  } catch (error) {
    return handleAppError(error);
  }
}

/**
 * Deletes the account (both app stores require this in the app). The person
 * confirms with their password. Personal details are wiped and every sign-in
 * ends; payment records stay, unnamed, for the accounts.
 */
export async function DELETE(request: Request) {
  try {
    const user = await requireAppUser(request);
    const body = await readJson(request);
    const password = String(body.password ?? "");

    if (!password || !(await comparePassword(password, user.passwordHash))) {
      throw new AppApiError("That password isn't right.", 403);
    }

    if (user.profileImagePublicId) {
      await cloudinary.uploader.destroy(user.profileImagePublicId).catch((error: unknown) =>
        console.error("Failed to delete profile image", error)
      );
    }

    const id = user._id.toString();
    user.set({
      firstName: "Deleted",
      lastName: "member",
      email: `deleted+${id}@deleted.ourtalento.invalid`,
      passwordHash: await hashPassword(crypto.randomBytes(32).toString("hex")),
      phone: "",
      state: "",
      occupation: "",
      about: "",
      profileImageUrl: "",
      profileImagePublicId: "",
      username: undefined,
      city: "",
      communitySlug: null,
      emailVerified: false,
      verificationOtp: { codeHash: null, expiresAt: null },
      resetPasswordOtp: { codeHash: null, expiresAt: null },
      accountSetupToken: { codeHash: null, expiresAt: null },
      deletedAt: new Date(),
    });
    await user.save();

    await Promise.all([
      revokeAllAppSessions(user._id),
      DeviceToken.deleteMany({ userId: user._id }),
      Membership.updateOne({ userId: user._id }, { accessEndsAt: new Date() }),
    ]);

    return noContent();
  } catch (error) {
    return handleAppError(error);
  }
}
