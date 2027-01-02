import { Schema, model, models, type InferSchemaType } from "mongoose";

export const ENGAGEMENT_OFFERS = ["audit", "brand_build"] as const;
export const ENGAGEMENT_PLANS = ["full", "instalments"] as const;
export const ENGAGEMENT_STATUSES = [
  "awaiting_payment",
  "awaiting_booking",
  "booked",
  "in_progress",
  "completed",
  "cancelled",
] as const;

export type EngagementOffer = (typeof ENGAGEMENT_OFFERS)[number];
export type EngagementPlan = (typeof ENGAGEMENT_PLANS)[number];
export type EngagementStatus = (typeof ENGAGEMENT_STATUSES)[number];

/** A coaching call booked through cal.com. */
const sessionSchema = new Schema(
  {
    // From when cal.com held the calendar; new sessions point at their booking.
    calBookingUid: { type: String, default: null },
    bookingId: { type: Schema.Types.ObjectId, ref: "MentorBooking", default: null },
    title: { type: String, default: "" },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, default: null },
    status: {
      type: String,
      enum: ["scheduled", "cancelled", "completed"],
      default: "scheduled",
    },
    meetingUrl: { type: String, default: "" },
    notes: { type: String, default: "" },
  },
  { _id: true, timestamps: true }
);

/**
 * One client's Brand Audit or Brand Build: what they bought,
 * how much is paid, and where they are in delivery.
 */
const engagementSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    offer: { type: String, enum: ENGAGEMENT_OFFERS, required: true },
    plan: { type: String, enum: ENGAGEMENT_PLANS, default: "full" },
    status: {
      type: String,
      enum: ENGAGEMENT_STATUSES,
      default: "awaiting_payment",
      index: true,
    },
    // Coach delivering the engagement. Null means the lead coach.
    coachId: { type: Schema.Types.ObjectId, ref: "User", default: null },

    // Money, in NGN.
    // Every amount on the engagement is in this currency.
    currency: { type: String, enum: ["NGN", "USD"], default: "NGN" },
    totalPrice: { type: Number, required: true },
    creditApplied: { type: Number, default: 0 },
    amountPaid: { type: Number, default: 0 },
    // Payments the price is split into. Unset on Brand Builds bought before
    // monthly payments, which were split in two.
    instalmentCount: { type: Number, default: null },
    instalmentsPaid: { type: Number, default: 0 },
    nextInstalmentDueAt: { type: Date, default: null },
    paidAt: { type: Date, default: null },

    // Audit credit toward Brand Build.
    creditSourceEngagementId: { type: Schema.Types.ObjectId, ref: "Engagement", default: null },
    creditRedeemedBy: { type: Schema.Types.ObjectId, ref: "Engagement", default: null },

    // A Brand Sprint (offer "audit" bought since the Sprint replaced the Brand
    // Audit). Old Brand Audits keep their full-fee credit rules.
    sprint: { type: Boolean, default: false },
    // The Brand Sprint cohort they registered for (the order was started
    // before that cohort's deadline). Unset: the team places them in the next one.
    sprintCohort: { type: Number, default: null },
    // Weeks in this Brand Build: 6, or unset (12) for the old three-month programme.
    totalWeeks: { type: Number, default: null },

    // Brand Build delivery.
    founderTrack: { type: Boolean, default: false },
    currentWeek: { type: Number, default: 0 },
    growthCircleMonthsIncluded: { type: Number, default: 0 },

    // Short intake the client fills in before their first session.
    intake: {
      type: new Schema(
        {
          whatYouDo: { type: String, default: "" },
          audience: { type: String, default: "" },
          goal: { type: String, default: "" },
          obstacle: { type: String, default: "" },
          links: { type: String, default: "" },
          submittedAt: { type: Date, default: null },
        },
        { _id: false }
      ),
      default: null,
    },
    // Private to coaches.
    coachNotes: { type: String, default: "" },
    startedAt: { type: Date, default: null },

    sessions: { type: [sessionSchema], default: [] },
    completedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    // Keys of one-off emails already sent (e.g. "audit_completed", "instalment_3_days").
    emailsSent: { type: [String], default: [] },
  },
  { timestamps: true }
);

engagementSchema.index({ userId: 1, offer: 1, status: 1 });
engagementSchema.index({ "sessions.calBookingUid": 1 });

export type EngagementDocument = InferSchemaType<typeof engagementSchema> & { _id: string };

export const Engagement = models.Engagement || model("Engagement", engagementSchema);
