import { connectToDatabase } from "../../../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../../../lib/http";
import { requireAdminUser } from "../../../../../../lib/server-auth";
import { User } from "../../../../../../models/User";

/** Mark someone's email as verified without the code (e.g. confirmed by WhatsApp). */
export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await connectToDatabase();
    await requireAdminUser();
    const { id } = await context.params;

    const user = await User.findById(id);
    if (!user || user.role !== "student") return fail("Student not found.", 404);

    if (!user.emailVerified) {
      user.emailVerified = true;
      user.verificationOtp = { codeHash: null, expiresAt: null };
      await user.save();
    }

    return ok({ emailVerified: true });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }
    return handleRouteError(error);
  }
}
