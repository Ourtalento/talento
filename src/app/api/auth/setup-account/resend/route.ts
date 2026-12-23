import { connectToDatabase } from "../../../../../lib/db";
import { createAccountSetupUrl } from "../../../../../lib/guest-checkout";
import { handleRouteError, ok } from "../../../../../lib/http";
import { sendAccountSetupEmail } from "../../../../../lib/mailer";
import { User } from "../../../../../models/User";

/** Email a fresh dashboard setup link. Always answers the same way, so it can't reveal who has an account. */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const email = String(body.email ?? "").trim().toLowerCase();
    if (!email) return ok({ sent: true });

    await connectToDatabase();
    const user = await User.findOne({ email, role: { $in: ["student", "coach", "mentor", "manager", "support"] }, needsPasswordSetup: true });
    if (user) {
      try {
        await sendAccountSetupEmail({
          email: user.email,
          firstName: user.firstName,
          setupUrl: await createAccountSetupUrl(user._id),
        });
      } catch (mailError) {
        console.error("Failed to send account setup email", mailError);
      }
    }
    return ok({ sent: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
