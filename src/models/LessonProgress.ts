import { Schema, model, models } from "mongoose";

/**
 * How far a member has got through one Library item: the course lessons they
 * finished and the last page they read. Kept on the server so it follows
 * them to a new phone.
 */
const lessonProgressSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    itemId: { type: Schema.Types.ObjectId, ref: "LibraryItem", required: true },
    /** Lesson keys, in the order they were finished. */
    completedLessons: { type: [String], default: [] },
    /** Last page read (1-based), for documents. 0 = not started. */
    page: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

lessonProgressSchema.index({ userId: 1, itemId: 1 }, { unique: true });

export const LessonProgress = models.LessonProgress || model("LessonProgress", lessonProgressSchema);
