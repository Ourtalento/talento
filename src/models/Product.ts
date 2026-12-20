import { Schema, model, models, type InferSchemaType } from "mongoose";

const variantSchema = new Schema(
  {
    sku: { type: String, required: true, trim: true },
    size: { type: String, default: "", trim: true },
    colour: { type: String, default: "", trim: true },
    colourHex: { type: String, default: "", trim: true },
    priceNgn: { type: Number, required: true, min: 0 },
    // Units we can still sell. Checkout takes units off straight away and puts
    // them back if payment doesn't finish within 30 minutes.
    stock: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

/** A piece of merch, sold in variants (size and colour), each with its own price and stock. */
const productSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, default: "other", trim: true, lowercase: true },
    description: { type: String, default: "", trim: true, maxlength: 3000 },
    photos: { type: [String], default: [] },
    badge: { type: String, default: "", trim: true, maxlength: 30 },
    variants: { type: [variantSchema], default: [] },
    published: { type: Boolean, default: false, index: true },
    position: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export type ProductDocument = InferSchemaType<typeof productSchema> & { _id: string };

export const Product = models.Product || model("Product", productSchema);
