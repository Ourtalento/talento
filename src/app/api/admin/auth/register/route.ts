import { connectToDatabase } from "../../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../../lib/http";
import { hashPassword } from "../../../../../lib/password";
import { User } from "../../../../../models/User";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const firstName = String(body.firstName ?? "").trim();
    const lastName = String(body.lastName ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const bootstrapKey = String(body.bootstrapKey ?? "");

    if (!firstName || !lastName || !email || !password) {
      return fail("All fields are required.");
    }

    if (password.length < 8) {
      return fail("Password must be at least 8 characters.");
    }

    await connectToDatabase();

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return fail("An account with this email already exists.", 409);
    }

    const adminCount = await User.countDocuments({ role: "admin" });
    const expectedBootstrapKey =
      process.env.ADMIN_BOOTSTRAP_KEY ?? "talento-admin-bootstrap";

    if (bootstrapKey !== expectedBootstrapKey) {
      return fail("Invalid admin bootstrap key.", 403);
    }

    const admin = await User.create({
      role: "admin",
      firstName,
      lastName,
      email,
      passwordHash: await hashPassword(password),
      emailVerified: true,
      paymentStatus: true,
      about: adminCount === 0 ? "Platform super admin" : "Admin account",
    });

    return ok(
      {
        id: admin._id.toString(),
        email: admin.email,
      },
      201
    );
  } catch (error) {
    return handleRouteError(error);
  }
}
