import { Types } from "mongoose";
import { CatalogueError, naira } from "./common";
import { Product } from "../../models/Product";
import { PromoCode } from "../../models/PromoCode";

const LOW_STOCK = 5;

export type VariantLike = { sku: string; size?: string | null; colour?: string | null; colourHex?: string | null; priceNgn: number; stock: number };
export type ProductLike = {
  _id: Types.ObjectId | string;
  slug: string;
  name: string;
  category?: string | null;
  description?: string | null;
  photos?: string[] | null;
  badge?: string | null;
  variants: VariantLike[];
  published?: boolean | null;
};

export function variantLabel(v: Pick<VariantLike, "size" | "colour">) {
  return [v.size, v.colour].filter(Boolean).join(" · ");
}

export function toAppProduct(product: ProductLike) {
  const prices = product.variants.map((v) => v.priceNgn);
  const priceFrom = prices.length ? Math.min(...prices) : 0;
  const totalStock = product.variants.reduce((sum, v) => sum + Math.max(0, v.stock), 0);
  return {
    id: product.slug,
    name: product.name,
    category: product.category ?? "other",
    description: product.description ?? "",
    photos: product.photos ?? [],
    badge: product.badge || (totalStock === 0 ? "Sold out" : totalStock <= LOW_STOCK ? "Low stock" : ""),
    priceFrom,
    formatted: naira(priceFrom),
    soldOut: totalStock === 0,
    variants: product.variants.map((v) => ({
      sku: v.sku,
      size: v.size ?? "",
      colour: v.colour ?? "",
      colourHex: v.colourHex ?? "",
      label: variantLabel(v),
      priceNgn: v.priceNgn,
      inStock: v.stock > 0,
      lowStock: v.stock > 0 && v.stock <= LOW_STOCK,
    })),
  };
}

export type AppProduct = ReturnType<typeof toAppProduct>;

export async function findPublishedProduct(slug: string) {
  const product = await Product.findOne({ slug: slug.toLowerCase(), published: true }).lean<ProductLike>();
  if (!product) throw new CatalogueError("Product not found.", 404);
  return product;
}

/**
 * Takes units off a variant, only if enough are left. Returns false when not,
 * so checkout can say the item just sold out instead of overselling.
 */
export async function takeStock(productId: unknown, sku: string, qty: number) {
  const result = await Product.updateOne(
    { _id: productId, variants: { $elemMatch: { sku, stock: { $gte: qty } } } },
    { $inc: { "variants.$.stock": -qty } }
  );
  return result.modifiedCount === 1;
}

export async function returnStock(productId: unknown, sku: string, qty: number) {
  await Product.updateOne({ _id: productId, "variants.sku": sku }, { $inc: { "variants.$.stock": qty } });
}

/** The discount a promo code gives on a merch subtotal, or why it can't be used. */
export async function promoDiscount(code: string, subtotal: number, now = new Date()) {
  const promo = await PromoCode.findOne({ code: code.trim().toUpperCase(), active: true });
  if (!promo) throw new CatalogueError("That promo code doesn’t exist.");
  if (promo.startsAt && promo.startsAt > now) throw new CatalogueError("That promo code isn’t active yet.");
  if (promo.endsAt && promo.endsAt < now) throw new CatalogueError("That promo code has ended.");
  if (promo.maxUses && promo.uses >= promo.maxUses) throw new CatalogueError("That promo code has been used up.");
  const discount = promo.kind === "percent" ? Math.round((subtotal * Math.min(100, promo.value)) / 100) : promo.value;
  return { code: promo.code as string, discount: Math.min(subtotal, discount), kind: promo.kind as string, value: promo.value as number };
}
