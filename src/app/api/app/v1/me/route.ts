import { anonymiseAccount } from "../../../../../lib/account-deletion";
import { AppApiError, requireAppUser } from "../../../../../lib/app-auth";
import { handleAppError, noContent, readJson } from "../../../../../lib/app-http";
import { toAppUser } from "../../../../../lib/app-users";
import { isUsernameAvailable, normaliseUsername } from "../../../../../lib/usernames";
import { ok } from "../../../../../lib/http";
import { comparePassword } from "../../../../../lib/password";
import { EmailOptOut } from "../../../../../models/EmailOptOut";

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
const AGE_RANGES = ["", "15-17", "18-21", "22-25", "26-30", "31+"];
const DAILY_MINUTES = ["", "15", "30", "60", "120"];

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

    if ("biometricUnlock" in body) {
      if (typeof body.biometricUnlock !== "boolean") throw new AppApiError("Choose whether to unlock with Face ID.");
      user.set("appBiometricUnlock", body.biometricUnlock);
    }

    // Setup answers the team can read on the member's page.
    if ("ageRange" in body) {
      if (!AGE_RANGES.includes(String(body.ageRange ?? ""))) throw new AppApiError("Choose your age range.");
      user.set("setupAnswers.ageRange", String(body.ageRange ?? ""));
    }
    if ("dailyMinutes" in body) {
      if (!DAILY_MINUTES.includes(String(body.dailyMinutes ?? ""))) throw new AppApiError("Choose how much time you have each day.");
      user.set("setupAnswers.dailyMinutes", String(body.dailyMinutes ?? ""));
    }

    if ("reminders" in body) {
      const prefs = body.reminders as Record<string, unknown> | null;
      if (!prefs || typeof prefs !== "object") throw new AppApiError("Choose which reminders you want.");
      for (const kind of ["morning", "evening", "streak"] as const) {
        if (!(kind in prefs)) continue;
        if (typeof prefs[kind] !== "boolean") throw new AppApiError("Choose which reminders you want.");
        user.set(`reminderPrefs.${kind}`, prefs[kind]);
      }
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

    await anonymiseAccount(user);

    return noContent();
  } catch (error) {
    return handleAppError(error);
  }
}
