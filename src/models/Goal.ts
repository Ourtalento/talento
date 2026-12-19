import { Schema, model, models, type InferSchemaType } from "mongoose";

/** Who made a goal or task: the member themself, the Ourtalento team, or their mentor. */
export const AUTHOR_KINDS = ["user", "team", "mentor"] as const;

const authorSchema = new Schema(
  {
    kind: { type: String, enum: AUTHOR_KINDS, default: "user" },
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { _id: false }
);

/** A member's goal, e.g. "Land a remote job", with what they told us in setup. */
const goalSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    focus: { type: String, default: "", trim: true },
    challenge: { type: String, default: "", trim: true },
    timeframeMonths: { type: Number, default: 6, min: 1, max: 24 },
    weeklyHours: { type: String, default: "" },
    level: { type: String, default: "" },
    blockers: { type: [String], default: [] },
    // Optional month-by-month plan written by the team.
    milestones: {
      type: [{ month: Number, title: String, summary: String, _id: false }],
      default: [],
    },
    status: { type: String, enum: ["active", "completed", "archived"], default: "active", index: true },
    createdBy: { type: authorSchema, default: () => ({ kind: "user" }) },
  },
  { timestamps: true }
);

export type GoalDocument = InferSchemaType<typeof goalSchema> & { _id: string };

export const Goal = models.Goal || model("Goal", goalSchema);
