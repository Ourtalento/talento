import { connectToDatabase } from "../../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../../lib/http";
import { hashPassword } from "../../../../../lib/password";
import { requireAdminUser } from "../../../../../lib/server-auth";
import { sanitizeUser } from "../../../../../lib/users";
import { User } from "../../../../../models/User";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await connectToDatabase();
    await requireAdminUser();
    const { id } = await context.params;
    const body = await request.json();

    const user = await User.findById(id);
    if (!user) {
      return fail("User not found.", 404);
    }

    const updates = [
      "firstName",
      "lastName",
      "phone",
      "country",
      "state",
      "program",
      "occupation",
      "referral",
      "about",
    ] as const;

    for (const key of updates) {
      if (key in body) {
        user[key] = String(body[key] ?? "").trim();
      }
    }

    if ("emailVerified" in body) {
      user.emailVerified = Boolean(body.emailVerified);
    }

    if ("paymentStatus" in body) {
      user.paymentStatus = Boolean(body.paymentStatus);
    }

    if (body.password) {
      user.passwordHash = await hashPassword(String(body.password));
    }

    await user.save();

    return ok({ user: sanitizeUser(user.toObject()) });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await connectToDatabase();
    await requireAdminUser();
    const { id } = await context.params;

    const user = await User.findById(id);
    if (!user) {
      return fail("User not found.", 404);
    }

    await user.deleteOne();
    return ok({ deleted: true });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}
