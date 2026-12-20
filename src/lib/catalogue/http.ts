import { AppApiError } from "../app-auth";
import { handleAppError } from "../app-http";
import { CatalogueError } from "./common";

/** Turns catalogue errors into the app API's error responses. */
export function catalogueAppError(error: unknown) {
  if (error instanceof CatalogueError) return handleAppError(new AppApiError(error.message, error.status));
  return handleAppError(error);
}
