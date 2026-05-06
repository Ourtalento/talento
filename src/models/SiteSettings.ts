import { Schema, model, models, type InferSchemaType } from "mongoose";

const siteSettingsSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: "default" },
    nigerianFreeProgramEnabled: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export type SiteSettingsDocument = InferSchemaType<typeof siteSettingsSchema> & {
  _id: string;
};

export const SiteSettings =
  models.SiteSettings || model("SiteSettings", siteSettingsSchema);
