import { fail, handleRouteError } from "./http";

/** Map auth errors from requireCoach() to responses; anything else is a 500. */
export function coachRouteError(error: unknown) {
  if (error instanceof Error) {
    if (error.message === "Unauthorized") return fail("Unauthorized", 401);
    if (error.message === "Forbidden") return fail("Forbidden", 403);
  }
  return handleRouteError(error);
}
