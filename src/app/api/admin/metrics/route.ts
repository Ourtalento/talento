import { connectToDatabase } from "../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { requireAdminUser } from "../../../../lib/server-auth";
import { Lesson } from "../../../../models/Lesson";
import { User } from "../../../../models/User";

export async function GET() {
  try {
    await connectToDatabase();
    await requireAdminUser();

    const [students, paidStudents, verifiedStudents, admins, lessons] =
      await Promise.all([
        User.countDocuments({ role: "student" }),
        User.countDocuments({
          role: "student",
          paymentStatus: true,
          accessStatus: "active",
          accessEndDate: { $gt: new Date() },
        }),
        User.countDocuments({ role: "student", emailVerified: true }),
        User.countDocuments({ role: "admin" }),
        Lesson.countDocuments(),
      ]);

    return ok({
      students,
      paidStudents,
      verifiedStudents,
      admins,
      lessons,
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}
