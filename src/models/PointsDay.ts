import { Schema, model, models } from "mongoose";

/** Points a person earned on one Lagos day, so the daily cap holds under racing awards. */
const pointsDaySchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  day: { type: String, required: true },
  earned: { type: Number, default: 0 },
});

pointsDaySchema.index({ userId: 1, day: 1 }, { unique: true });

export const PointsDay = models.PointsDay || model("PointsDay", pointsDaySchema);
