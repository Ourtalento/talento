import { Schema, model, models, type InferSchemaType } from "mongoose";

export const MENTOR_EXPERTISE = ["career", "business", "brand", "tech", "faith"] as const;
export const CALL_LENGTHS = [15, 30, 60] as const;

/** Monday to Friday, 10am to 4pm (Lagos), until the host sets their own hours. */
export const DEFAULT_HOURS = [1, 2, 3, 4, 5].map((day) => ({ day, start: "10:00", end: "16:00" }));

/**
 * A host's booking setup: the public side of a coach or mentor in the app's
 * directory, their weekly hours, days off and the meeting room every call
 * with them uses. Ourtalento works out the open times itself.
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
          // From when cal.com held the calendar. No longer used.
          calEventTypeId: { type: Number, default: null },
          credits: { type: Number, default: 1, min: 0, max: 4 },
          description: { type: String, default: "" },
          _id: false,
        },
      ],
      default: [],
    },
    // Their own Google Meet or Zoom room, used for every call with them.
    meetingUrl: { type: String, default: "", trim: true, maxlength: 300 },
    // Weekly hours in Lagos time. Day: 0 Sunday … 6 Saturday; "HH:MM".
    availability: {
      type: [{ day: { type: Number, min: 0, max: 6, required: true }, start: { type: String, required: true }, end: { type: String, required: true }, _id: false }],
      default: () => DEFAULT_HOURS,
    },
    // Days off, inclusive: "YYYY-MM-DD".
    timeOff: {
      type: [{ from: { type: String, required: true }, to: { type: String, required: true }, note: { type: String, default: "" }, _id: false }],
      default: [],
    },
    // Gap kept free after each call, and how far ahead people must book.
    bufferMinutes: { type: Number, default: 15, min: 0, max: 120 },
    minNoticeHours: { type: Number, default: 12, min: 0, max: 336 },
    // The kickoff call new members are offered after their first goal.
    isKickoffMentor: { type: Boolean, default: false },
    published: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export type MentorProfileDocument = InferSchemaType<typeof mentorProfileSchema> & { _id: string };

export const MentorProfile = models.MentorProfile || model("MentorProfile", mentorProfileSchema);
