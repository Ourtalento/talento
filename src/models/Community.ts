import { Schema, model, models, type InferSchemaType } from "mongoose";

export const COMMUNITY_KINDS = ["campus", "topic", "region"] as const;
/** Who can post: everyone signed in ("open"), or paying members and the team ("members"). */
export const COMMUNITY_ACCESS = ["open", "members"] as const;

/**
 * A community in the app: a campus or topic group with one shared chat.
 * Each member has one home community (User.communitySlug). Anyone signed in
 * can look around; who can post depends on `access`.
 */
const communitySchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    initials: { type: String, required: true, trim: true, maxlength: 3 },
    tagline: { type: String, default: "", trim: true, maxlength: 120 },
    kind: { type: String, enum: COMMUNITY_KINDS, default: "topic" },
    access: { type: String, enum: COMMUNITY_ACCESS, default: "members" },
    description: { type: String, default: "", trim: true, maxlength: 1000 },
    rules: { type: [String], default: [] },
    // The pinned prompt at the top of the chat, e.g. "Monday Commit".
    prompt: {
      label: { type: String, default: "", trim: true, maxlength: 40 },
      text: { type: String, default: "", trim: true, maxlength: 200 },
    },
    moderatorIds: { type: [Schema.Types.ObjectId], ref: "User", default: [] },
    // People removed by a moderator can't rejoin or post here.
    bannedIds: { type: [Schema.Types.ObjectId], ref: "User", default: [] },
    published: { type: Boolean, default: true },
    position: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export type CommunityDocument = InferSchemaType<typeof communitySchema> & { _id: string };

export const Community = models.Community || model("Community", communitySchema);
