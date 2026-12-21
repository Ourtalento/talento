import { audit } from "../../../../lib/audit";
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

    const admins = await User.find({ role: "admin" }).sort({ createdAt: -1 });
    return ok({ admins: admins.map((admin) => sanitizeUser(admin.toObject())) });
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
    const actor = await requireAdminUser();
    const body = await request.json();

    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (!body.firstName || !body.lastName || !email || !password) {
      return fail("All fields are required.");
    }

    if (password.length < 8) {
      return fail("Password must be at least 8 characters.");
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return fail("An account with this email already exists.", 409);
    }

    const admin = await User.create({
      role: "admin",
      firstName: String(body.firstName).trim(),
      lastName: String(body.lastName).trim(),
      email,
      passwordHash: await hashPassword(password),
      emailVerified: true,
      paymentStatus: true,
      about: "Admin account",
    });

    await audit({
      actor,
      action: "security.add_admin",
      category: "security",
      severity: "critical",
      summary: `Made ${admin.email} an admin`,
      target: { type: "user", id: admin._id },
    });
    return ok({ admin: sanitizeUser(admin.toObject()) }, 201);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}
