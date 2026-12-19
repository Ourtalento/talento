import { POST as webForgotPassword } from "../../../../auth/forgot-password/route";

/** Emails a password reset code. Same as the website. */
export async function POST(request: Request) {
  return webForgotPassword(request);
}
