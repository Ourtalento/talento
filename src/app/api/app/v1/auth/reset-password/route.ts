import { revokeAllAppSessions } from "../../../../../../lib/app-auth";
import { connectToDatabase } from "../../../../../../lib/db";
import { POST as webResetPassword } from "../../../../auth/reset-password/route";
import { User } from "../../../../../../models/User";

/**
 * Sets a new password with the emailed code (body: email, otp, password).
 * Same as the website, and it also signs out every phone.
 */
export async function POST(request: Request) {
  const email = String((await request.clone().json().catch(() => ({})))?.email ?? "")
    .trim()
    .toLowerCase();
  const response = await webResetPassword(request);

  if (response.ok && email) {
    await connectToDatabase();
    const user = await User.findOne({ email }).select("_id");
    if (user) await revokeAllAppSessions(user._id);
  }
  return response;
}
