import { Schema, model, models, type InferSchemaType } from "mongoose";
import { PROGRAMS } from "../lib/programs";

const lessonSchema = new Schema(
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

lessonSchema.index({ programs: 1, isPublished: 1 });

export type LessonDocument = InferSchemaType<typeof lessonSchema> & {
  _id: string;
};

export const Lesson = models.Lesson || model("Lesson", lessonSchema);
