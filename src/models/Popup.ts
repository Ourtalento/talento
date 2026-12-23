import { Schema, model, models, type InferSchemaType } from "mongoose";

export const POPUP_AUDIENCES = ["all", "paid", "unpaid"] as const;

/**
 * An announcement pop-up the app shows each member on opening it, until they
 * close it: once, or again every few days for important notices. An optional button takes them somewhere.
 */
const popupSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 80 },
    body: { type: String, default: "", trim: true, maxlength: 600 },
    imageUrl: { type: String, default: "" },
    /** Optional call to action: both a label and a link, or neither. */
    ctaLabel: { type: String, default: "", trim: true, maxlength: 30 },
    /** An app screen like /store, or an https:// link. */
    ctaUrl: { type: String, default: "", trim: true, maxlength: 300 },
    audience: { type: String, enum: POPUP_AUDIENCES, default: "all" },
    /** 0 shows it once. Otherwise it comes back this many days after it was last closed. */
    repeatDays: { type: Number, default: 0, min: 0, max: 365 },
    active: { type: Boolean, default: true },
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    seenCount: { type: Number, default: 0 },
    clickCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

popupSchema.index({ active: 1, createdAt: -1 });

/** Who has closed (or tapped) which pop-up, so it isn't shown to them again. */
const popupSeenSchema = new Schema(
  {
    popupId: { type: Schema.Types.ObjectId, ref: "Popup", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    clicked: { type: Boolean, default: false },
    /** When they last closed it, for pop-ups that come back every few days. */
    seenAt: { type: Date, default: null },
  },
  { timestamps: true }
);
popupSeenSchema.index({ userId: 1, popupId: 1 }, { unique: true });

export type PopupDocument = InferSchemaType<typeof popupSchema> & { _id: string };

export const Popup = models.Popup || model("Popup", popupSchema);
export const PopupSeen = models.PopupSeen || model("PopupSeen", popupSeenSchema);
