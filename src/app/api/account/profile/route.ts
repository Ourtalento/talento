import { connectToDatabase } from "../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { requireAuthenticatedUser } from "../../../../lib/server-auth";
import { sanitizeUser } from "../../../../lib/users";

export async function GET() {
  try {
    const user = await requireAuthenticatedUser();
    return ok({ user: sanitizeUser(user.toObject()) });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return fail("Unauthorized", 401);
    }

    return handleRouteError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    await connectToDatabase();
    const user = await requireAuthenticatedUser();
    const body = await request.json();

    user.firstName = String(body.firstName ?? user.firstName).trim();
    user.lastName = String(body.lastName ?? user.lastName).trim();
    user.phone = String(body.phone ?? user.phone).trim();
    user.country = String(body.country ?? user.country).trim();
    user.state = String(body.state ?? user.state).trim();
    user.occupation = String(body.occupation ?? user.occupation).trim();
    user.referral = String(body.referral ?? user.referral).trim();
    user.about = String(body.about ?? user.about).trim();

    await user.save();

    return ok({ user: sanitizeUser(user.toObject()) });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return fail("Unauthorized", 401);
    }

    return handleRouteError(error);
  }
}
