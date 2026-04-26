import { Schema, model, models, type InferSchemaType } from "mongoose";
import { PROGRAMS } from "../lib/programs";

const taskSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    resourceUrl: { type: String, default: "", trim: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const videoSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    bunnyCdnUrl: { type: String, required: true, trim: true },
    thumbnailUrl: { type: String, default: "", trim: true },
    durationLabel: { type: String, default: "", trim: true },
    order: { type: Number, default: 0 },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const weekSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    weekNumber: { type: Number, required: true },
    videos: { type: [videoSchema], default: [] },
    tasks: { type: [taskSchema], default: [] },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const lessonMonthSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    monthNumber: { type: Number, required: true },
    weeks: { type: [weekSchema], default: [] },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true }
);

lessonMonthSchema.index({ monthNumber: 1, isPublished: 1 });

export type LessonMonthDocument = InferSchemaType<typeof lessonMonthSchema> & {
  _id: string;
};

const lessonProgressSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    videoId: { type: String, required: true },
    weekId: { type: String, required: true },
    monthId: { type: String, required: true },
    isStarred: { type: Boolean, default: false },
    lastWatchedAt: { type: Date, default: Date.now },
    progressSeconds: { type: Number, default: 0 },
  },
  { timestamps: true }
);

lessonProgressSchema.index({ userId: 1, videoId: 1 }, { unique: true });
lessonProgressSchema.index({ userId: 1, isStarred: 1 });
lessonProgressSchema.index({ userId: 1, lastWatchedAt: -1 });

const taskProgressSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    taskId: { type: String, required: true },
    weekId: { type: String, required: true },
    monthId: { type: String, required: true },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

taskProgressSchema.index({ userId: 1, taskId: 1 }, { unique: true });

const lessonRequestSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true },
    details: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ["open", "reviewing", "closed"],
      default: "open",
    },
  },
  { timestamps: true }
);

const legacyLessonSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    videoUrl: { type: String, required: true },
    thumbnailUrl: { type: String, default: "" },
    cloudinaryPublicId: { type: String, default: "" },
    programs: {
      type: [String],
      enum: PROGRAMS.map((program) => program.code),
      default: ["core"],
    },
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const LessonMonth =
  models.LessonMonth || model("LessonMonth", lessonMonthSchema);
export const LessonProgress =
  models.LessonProgress || model("LessonProgress", lessonProgressSchema);
export const TaskProgress =
  models.TaskProgress || model("TaskProgress", taskProgressSchema);
export const LessonRequest =
  models.LessonRequest || model("LessonRequest", lessonRequestSchema);

export const Lesson = models.Lesson || model("Lesson", legacyLessonSchema);
