import { Schema, model, models, type InferSchemaType } from "mongoose";

export const BRAND_DOCTOR_TYPES = ["single", "multi", "scale", "text"] as const;

const questionSchema = new Schema(
  {
    id: { type: String, required: true },
    prompt: { type: String, required: true, trim: true, maxlength: 200 },
    help: { type: String, default: "", trim: true, maxlength: 200 },
    type: { type: String, enum: BRAND_DOCTOR_TYPES, required: true },
    options: { type: [String], default: [] },
    required: { type: Boolean, default: true },
  },
  { _id: false }
);

/** The Brand Doctor questions, edited by the team. There is one set, keyed "default". */
const brandDoctorFormSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: "default" },
    intro: { type: String, default: "", trim: true, maxlength: 300 },
    questions: { type: [questionSchema], default: [] },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

/** A member's answers to the checkup. The team reads them before the free call. */
const brandDoctorSubmissionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    answers: {
      type: [{ questionId: String, prompt: String, answer: [String], _id: false }],
      default: [],
    },
    status: { type: String, enum: ["new", "seen"], default: "new", index: true },
    bookingId: { type: Schema.Types.ObjectId, ref: "MentorBooking", default: null },
    teamNote: { type: String, default: "", trim: true, maxlength: 1000 },
  },
  { timestamps: true }
);

export type BrandDoctorFormDocument = InferSchemaType<typeof brandDoctorFormSchema>;
export type BrandDoctorSubmissionDocument = InferSchemaType<typeof brandDoctorSubmissionSchema> & { _id: string };

export const BrandDoctorForm = models.BrandDoctorForm || model("BrandDoctorForm", brandDoctorFormSchema);
export const BrandDoctorSubmission = models.BrandDoctorSubmission || model("BrandDoctorSubmission", brandDoctorSubmissionSchema);
