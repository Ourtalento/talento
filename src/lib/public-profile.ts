import { Types } from "mongoose";
import { Community } from "../models/Community";
import { User } from "../models/User";
import { connectToDatabase } from "./db";
import { focusSlugOf } from "./communities";

export type PublicProfile = {
  id: string;
  firstName: string;
  lastName: string;
  username: string;
  city: string;
  about: string;
  photo: string;
  community: string;
  memberSince: Date | null;
};

/**
 * What anyone with someone's profile link (or QR code) sees: their name,
 * photo, community, city and about. Nothing private, no score, no contact
 * details. Deleted or suspended accounts aren't found.
 */
export async function findPublicProfile(handle: string): Promise<PublicProfile | null> {
  await connectToDatabase();
  const clean = decodeURIComponent(handle).trim().toLowerCase().replace(/^@/, "");
  if (!clean) return null;
  const filter = Types.ObjectId.isValid(clean) ? { $or: [{ _id: new Types.ObjectId(clean) }, { username: clean }] } : { username: clean };
  const user = await User.findOne(
    { ...filter, deletedAt: null, suspendedAt: null },
    { firstName: 1, lastName: 1, username: 1, city: 1, about: 1, profileImageUrl: 1, communitySlug: 1, createdAt: 1 }
  ).lean<{
    _id: Types.ObjectId;
    firstName: string;
    lastName?: string;
    username?: string;
    city?: string;
    about?: string;
    profileImageUrl?: string;
    communitySlug?: string | null;
    createdAt?: Date;
  }>();
  if (!user) return null;
  const slug = focusSlugOf(user);
  const community = slug ? await Community.findOne({ slug }, { name: 1 }).lean<{ name: string }>() : null;
  return {
    id: String(user._id),
    firstName: user.firstName,
    lastName: user.lastName ?? "",
    username: user.username ?? "",
    city: user.city ?? "",
    about: user.about ?? "",
    photo: user.profileImageUrl ?? "",
    community: community?.name ?? "",
    memberSince: user.createdAt ?? null,
  };
}
