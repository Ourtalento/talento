import { CatalogueError } from "./common";
import { fail } from "../http";
import { teamRouteError } from "../showing-up-admin";

/** Turns catalogue errors into coach API error responses. */
export function catalogueTeamError(error: unknown) {
  if (error instanceof CatalogueError) return fail(error.message, error.status);
  return teamRouteError(error);
}

export async function body(request: Request): Promise<Record<string, unknown>> {
  return request.json().catch(() => ({}));
}
