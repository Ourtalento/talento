import { ok, fail, handleRouteError } from "../../../../lib/http";
import { getCurrentUserDocument } from "../../../../lib/server-auth";
import { sanitizeUser } from "../../../../lib/users";

export async function GET() {
  try {
    const user = await getCurrentUserDocument();

    if (!user) {
      return fail("Unauthorized", 401);
    }

    return ok({ user: sanitizeUser(user.toObject()) });
  } catch (error) {
    return handleRouteError(error);
  }
}
