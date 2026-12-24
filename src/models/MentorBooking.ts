import { Schema, model, models, type InferSchemaType } from "mongoose";

/**
 * A call someone booked with a host (mentor or coach), on Ourtalento's own
 * calendar: mentor calls, the free kick-off and Brand Doctor calls, and
 * Brand Build programme sessions (engagementId set).
 */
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
    // From when cal.com held the calendar. No longer set.
    calBookingUid: { type: String, default: null, index: true },
    // A Brand Build (or old Brand Audit) session.
    engagementId: { type: Schema.Types.ObjectId, ref: "Engagement", default: null, index: true },
    // What the member wants to cover, written when booking.
    notes: { type: String, default: "", trim: true, maxlength: 1000 },
    cancelledBy: { type: String, enum: ["member", "host", "admin", null], default: null },
    cancelReason: { type: String, default: "", trim: true, maxlength: 300 },
    // Set by the host or an admin after the call.
    outcome: { type: String, enum: ["done", "no_show", null], default: null },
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
// Two people can never hold the same start time with the same host.
mentorBookingSchema.index(
  { mentorId: 1, startsAt: 1 },
  { unique: true, partialFilterExpression: { status: "booked" }, name: "one_booking_per_slot" }
);

export type MentorBookingDocument = InferSchemaType<typeof mentorBookingSchema> & { _id: string };

export const MentorBooking = models.MentorBooking || model("MentorBooking", mentorBookingSchema);
