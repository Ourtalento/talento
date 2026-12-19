import { Schema, model, models, type InferSchemaType } from "mongoose";

/** Extra mentor-call credits the team gives someone for one month, with a reason. */
const callCreditGrantSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    month: { type: String, required: true, match: /^\d{4}-\d{2}$/ },
    amount: { type: Number, required: true, min: -10, max: 20 },
    reason: { type: String, required: true, trim: true, maxlength: 300 },
    grantedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

export type CallCreditGrantDocument = InferSchemaType<typeof callCreditGrantSchema> & { _id: string };

export const CallCreditGrant = models.CallCreditGrant || model("CallCreditGrant", callCreditGrantSchema);
