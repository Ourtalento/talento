import { connectToDatabase } from "../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { hashPassword } from "../../../../lib/password";
import { requireAdminUser } from "../../../../lib/server-auth";
import { sanitizeUser } from "../../../../lib/users";
import { User } from "../../../../models/User";

export async function GET() {
  try {
    await connectToDatabase();
    await requireAdminUser();

    const users = await User.find({ role: "student" }).sort({ createdAt: -1 });
    return ok({ users: users.map((user) => sanitizeUser(user.toObject())) });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    await connectToDatabase();
    await requireAdminUser();

    const body = await request.json();
    const email = String(body.email ?? "").trim().toLowerCase();

    if (!email || !body.firstName || !body.lastName) {
      return fail("First name, last name, and email are required.");
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return fail("An account with this email already exists.", 409);
    }

    const user = await User.create({
      role: "student",
      firstName: String(body.firstName).trim(),
      lastName: String(body.lastName).trim(),
      email,
      passwordHash: await hashPassword(
        String(body.password ?? "Talento123!")
      ),
      phone: String(body.phone ?? "").trim(),
      country: String(body.country ?? "").trim(),
      state: String(body.state ?? "").trim(),
      program: String(body.program ?? "core").trim(),
      occupation: String(body.occupation ?? "").trim(),
      referral: String(body.referral ?? "").trim(),
      about: String(body.about ?? "").trim(),
      emailVerified: Boolean(body.emailVerified ?? false),
      paymentStatus: Boolean(body.paymentStatus ?? false),
    });

    return ok({ user: sanitizeUser(user.toObject()) }, 201);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}
