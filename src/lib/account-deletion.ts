import crypto from "node:crypto";
import { revokeAllAppSessions } from "./app-auth";
import { cloudinary } from "./cloudinary";
import { hashPassword } from "./password";
import { DeviceToken } from "../models/DeviceToken";
import { Membership } from "../models/Membership";

type DeletableUser = {
  _id: { toString(): string };
  profileImagePublicId?: string | null;
  set(fields: Record<string, unknown>): unknown;
  save(): Promise<unknown>;
};

/**
 * Deletes an account: removes the person's details and sign-ins and ends
 * their membership. Messages they sent stay, shown as "Deleted member", and
 * payment records stay for the accounts. Used by the app and by admins.
 */
export async function anonymiseAccount(user: DeletableUser) {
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
}
