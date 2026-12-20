import { formatNaira } from "../programs";

/** How long stock and event places are held while someone pays. */
export const HOLD_MS = 30 * 60 * 1000;

export class CatalogueError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

export function naira(amount: number) {
  return amount ? formatNaira(amount) : "Free";
}

export function slugify(text: string) {
  return text
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}
