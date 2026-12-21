import { Schema, model, models, type InferSchemaType } from "mongoose";

export const LIBRARY_TYPES = ["ebook", "audiobook", "template", "video", "course"] as const;
export const LIBRARY_ACCESS = ["free", "members", "paid"] as const;

const lessonSchema = new Schema(
  {
    key: { type: String, required: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    minutes: { type: Number, default: 0, min: 0 },
    summary: { type: String, default: "", trim: true, maxlength: 600 },
    // A private file or a link (e.g. a Bunny video), like the item's own file.
    file: {
      publicId: { type: String, default: "" },
      resourceType: { type: String, enum: ["image", "raw", "video"], default: "video" },
      url: { type: String, default: "" },
    },
  },
  { _id: false }
);

/**
 * Something in the Library: an ebook, audiobook, template, video or course.
 * Free items are open to everyone signed in, members' items to Growth Circle
 * members, and paid items to people who bought them (an Entitlement).
 */
const libraryItemSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    type: { type: String, enum: LIBRARY_TYPES, required: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    author: { type: String, default: "", trim: true, maxlength: 120 },
    description: { type: String, default: "", trim: true, maxlength: 4000 },
    coverUrl: { type: String, default: "", trim: true },
    tags: { type: [String], default: [] },
    pages: { type: Number, default: 0, min: 0 },
    minutes: { type: Number, default: 0, min: 0 },
    whatYouGet: { type: [String], default: [] },
    // Private: opened only through links that expire. `url` is for files
    // hosted elsewhere (e.g. Bunny), given out only to people with access.
    file: {
      publicId: { type: String, default: "" },
      resourceType: { type: String, enum: ["image", "raw", "video"], default: "raw" },
      url: { type: String, default: "" },
      name: { type: String, default: "" },
    },
    // Optional audio version of a book (e.g. read aloud), private like `file`.
    audio: {
      publicId: { type: String, default: "" },
      resourceType: { type: String, enum: ["image", "raw", "video"], default: "video" },
      url: { type: String, default: "" },
      name: { type: String, default: "" },
    },
    lessons: { type: [lessonSchema], default: [] },
    access: { type: String, enum: LIBRARY_ACCESS, default: "members", index: true },
    priceNgn: { type: Number, default: 0, min: 0 },
    pricePoints: { type: Number, default: 0, min: 0 },
    published: { type: Boolean, default: false, index: true },
    position: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export type LibraryItemDocument = InferSchemaType<typeof libraryItemSchema> & { _id: string };

export const LibraryItem = models.LibraryItem || model("LibraryItem", libraryItemSchema);
