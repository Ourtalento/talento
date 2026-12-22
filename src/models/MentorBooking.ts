import { Schema, model, models, type InferSchemaType } from "mongoose";

/** A member's call with a mentor, booked in the app through cal.com. */
const mentorBookingSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    mentorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    minutes: { type: Number, required: true },
    // Credits spent, and the month ("YYYY-MM", Lagos) they came out of.
    credits: { type: Number, default: 1 },
    creditMonth: { type: String, required: true },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    calBookingUid: { type: String, default: null, index: true },
    meetingUrl: { type: String, default: "" },
    status: { type: String, enum: ["booked", "cancelled"], default: "booked", index: true },
    cancelledAt: { type: Date, default: null },
    creditsRefunded: { type: Boolean, default: false },
    kickoff: { type: Boolean, default: false },
    // A free call booked after a Brand Doctor checkup.
    brandDoctorId: { type: Schema.Types.ObjectId, ref: "BrandDoctorSubmission", default: null },
    reminderSentAt: { type: Date, default: null },
    rating: { type: Number, min: 1, max: 5, default: null },
    review: { type: String, default: "", trim: true, maxlength: 1000 },
    // Written by the mentor after the call; the member can add them as tasks.
    actionItems: { type: [String], default: [] },
  },
  { timestamps: true }
);

mentorBookingSchema.index({ userId: 1, creditMonth: 1, status: 1 });

export type MentorBookingDocument = InferSchemaType<typeof mentorBookingSchema> & { _id: string };

export const MentorBooking = models.MentorBooking || model("MentorBooking", mentorBookingSchema);
