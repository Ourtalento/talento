import { fail, handleRouteError, ok } from "../../../lib/http";
import { sendContactRequestEmail } from "../../../lib/mailer";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const fullName = String(body.fullName ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const message = String(body.message ?? "").trim();

    if (!fullName || !email || !message) {
      return fail("Full name, email, and message are required.");
    }

    await sendContactRequestEmail({ fullName, email, message });

    return ok({ sent: true }, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
