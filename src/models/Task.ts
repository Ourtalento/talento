import { Schema, model, models, type InferSchemaType } from "mongoose";
import { AUTHOR_KINDS } from "./Goal";

/** One task on one day (Lagos time, "YYYY-MM-DD") towards a goal. */
const taskSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    goalId: { type: Schema.Types.ObjectId, ref: "Goal", required: true, index: true },
    day: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    minutes: { type: Number, default: 30, min: 1, max: 480 },
    tip: { type: String, default: "", trim: true, maxlength: 300 },
    /** Optional time on `day` to start, "HH:mm" (Lagos time): "from 10:00 to 12:00". */
    startTime: { type: String, default: null, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    /** Optional time on `day` the task is due by, "HH:mm" (Lagos time). The day itself is the deadline date. */
    dueTime: { type: String, default: null, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    /** What exactly to do: the full brief, shown on the task's own screen. */
    details: { type: String, default: "", trim: true, maxlength: 2000 },
    done: { type: Boolean, default: false },
    doneAt: { type: Date, default: null },
    position: { type: Number, default: 0 },
    createdBy: {
      kind: { type: String, enum: AUTHOR_KINDS, default: "user" },
      userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    },
  },
  { timestamps: true }
);

taskSchema.index({ userId: 1, day: 1, position: 1 });

export type TaskDocument = InferSchemaType<typeof taskSchema> & { _id: string };

export const Task = models.Task || model("Task", taskSchema);
