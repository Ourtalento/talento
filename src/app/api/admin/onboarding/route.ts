import { connectToDatabase } from "../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { requireAdminUser } from "../../../../lib/server-auth";
import { OnboardingApplication } from "../../../../models/OnboardingApplication";

type PopulatedUserLike = {
  _id: { toString: () => string };
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  country?: string;
  state?: string;
  program?: string;
  onboardingStatus?: string;
};

type ApplicationLike = {
  _id: { toString: () => string };
  status?: string;
  userId?: PopulatedUserLike | null;
  personal?: unknown;
  academic?: unknown;
  direction?: unknown;
  commitment?: unknown;
  future?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
  reviewedAt?: unknown;
};

function serializeApplication(application: ApplicationLike) {
  const user = application.userId;

  return {
    id: application._id.toString(),
    status: application.status,
    student: user
      ? {
          id: user._id.toString(),
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          phone: user.phone ?? "",
          country: user.country ?? "",
          state: user.state ?? "",
          program: user.program ?? "",
          onboardingStatus: user.onboardingStatus ?? "not_required",
        }
      : null,
    personal: application.personal,
    academic: application.academic,
    direction: application.direction,
    commitment: application.commitment,
    future: application.future,
    createdAt: application.createdAt,
    updatedAt: application.updatedAt,
    reviewedAt: application.reviewedAt,
  };
}

export async function GET(request: Request) {
  try {
    await connectToDatabase();
    await requireAdminUser();

    const { searchParams } = new URL(request.url);
    const exportFormat = searchParams.get("export");

    const applications = await OnboardingApplication.find({})
      .populate("userId")
      .sort({ createdAt: -1 });

    if (exportFormat === "csv") {
      const headers = [
        "status",
        "student_name",
        "student_email",
        "full_name",
        "age",
        "gender",
        "whatsapp",
        "state_of_origin",
        "city",
        "heard_about",
        "institution",
        "course_of_study",
        "current_level",
        "graduation_year",
        "school_status",
        "clarity_score",
        "development_area",
        "hours_per_week",
        "internet_access",
        "created_at",
      ];

      const escapeCsv = (value: unknown) =>
        `"${String(value ?? "").replaceAll('"', '""')}"`;
      const rows = applications.map((application) => {
        const user = application.userId as PopulatedUserLike | null;
        return [
          application.status,
          user ? `${user.firstName} ${user.lastName}` : "",
          user?.email ?? "",
          application.personal?.fullName,
          application.personal?.age,
          application.personal?.gender,
          application.personal?.whatsapp,
          application.personal?.stateOfOrigin,
          application.personal?.city,
          application.personal?.heardAbout,
          application.academic?.institution,
          application.academic?.courseOfStudy,
          application.academic?.currentLevel,
          application.academic?.graduationYear,
          application.academic?.schoolStatus,
          application.direction?.clarityScore,
          application.direction?.developmentArea,
          application.commitment?.hoursPerWeek,
          application.commitment?.internetAccess,
          application.createdAt?.toISOString?.() ?? "",
        ].map(escapeCsv);
      });

      return new Response(
        [headers.join(","), ...rows.map((row) => row.join(","))].join("\n"),
        {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition":
              'attachment; filename="talento-core-applications.csv"',
          },
        }
      );
    }

    return ok({ applications: applications.map(serializeApplication) });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}
