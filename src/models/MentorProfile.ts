import { Schema, model, models, type InferSchemaType } from "mongoose";

export const MENTOR_EXPERTISE = ["career", "business", "brand", "tech", "faith"] as const;
export const CALL_LENGTHS = [15, 30, 60] as const;

/**
 * The public side of a coach account in the app's mentor directory. Each call
 * length maps to a cal.com event type, which holds the calendar and Meet link.
 */
const mentorProfileSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    headline: { type: String, default: "", trim: true, maxlength: 120 },
    bio: { type: String, default: "", trim: true, maxlength: 2000 },
    expertise: { type: [{ type: String, enum: MENTOR_EXPERTISE }], default: [] },
    tags: { type: [String], default: [] },
    languages: { type: [String], default: ["English"] },
    callTypes: {
      type: [
        {
          minutes: { type: Number, enum: CALL_LENGTHS, required: true },
          calEventTypeId: { type: Number, required: true },
          credits: { type: Number, default: 1, min: 0, max: 4 },
          description: { type: String, default: "" },
          _id: false,
        },
      ],
      default: [],
    },
    // The kickoff call new members are offered after their first goal.
    isKickoffMentor: { type: Boolean, default: false },
    published: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export type MentorProfileDocument = InferSchemaType<typeof mentorProfileSchema> & { _id: string };

export const MentorProfile = models.MentorProfile || model("MentorProfile", mentorProfileSchema);
