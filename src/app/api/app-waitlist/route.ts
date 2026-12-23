import { fail, handleRouteError, ok } from "../../../lib/http";
import { sendAppWaitlistEmail } from "../../../lib/mailer";

/** The app waiting list on the website. Each sign-up is emailed to support@ourtalento.com. */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const fullName = String(body.fullName ?? "").trim().slice(0, 120);
    const email = String(body.email ?? "").trim().toLowerCase().slice(0, 200);
    const message = String(body.message ?? "").trim().slice(0, 2000);

    if (!fullName || !email) return fail("Your name and email are required.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Enter a valid email address.");

    await sendAppWaitlistEmail({ fullName, email, message: message || "[App waitlist]" });
    return ok({ sent: true }, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
