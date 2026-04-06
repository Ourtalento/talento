import { connectToDatabase } from "../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { comparePassword, hashPassword } from "../../../../lib/password";
import { requireAuthenticatedUser } from "../../../../lib/server-auth";

export async function POST(request: Request) {
  try {
    await connectToDatabase();
    const user = await requireAuthenticatedUser();
    const body = await request.json();

    const currentPassword = String(body.currentPassword ?? "");
    const newPassword = String(body.newPassword ?? "");

    if (!currentPassword || !newPassword) {
      return fail("Current and new password are required.");
    }

    if (newPassword.length < 8) {
      return fail("New password must be at least 8 characters.");
    }

    const matches = await comparePassword(currentPassword, user.passwordHash);
    if (!matches) {
      return fail("Current password is incorrect.", 401);
    }

    user.passwordHash = await hashPassword(newPassword);
    await user.save();

    return ok({ changed: true });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return fail("Unauthorized", 401);
    }

    return handleRouteError(error);
  }
}
