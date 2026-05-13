import { connectToDatabase } from "../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { sendOnboardingSubmissionEmail } from "../../../../lib/mailer";
import { requiresCoreOnboarding } from "../../../../lib/programs";
import { requireAuthenticatedUser } from "../../../../lib/server-auth";
import { OnboardingApplication } from "../../../../models/OnboardingApplication";
import { User } from "../../../../models/User";

type ApplicationLike = {
  _id: { toString: () => string };
  status?: string;
  personal?: unknown;
  academic?: unknown;
  direction?: unknown;
  commitment?: unknown;
  future?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
  reviewedAt?: unknown;
};

function serializeApplication(application: ApplicationLike | null) {
  if (!application) return null;

  return {
    id: application._id.toString(),
    status: application.status,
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

const requiredPaths = [
  "personal.fullName",
  "personal.age",
  "personal.gender",
  "personal.email",
  "personal.whatsapp",
  "personal.stateOfOrigin",
  "personal.city",
  "personal.heardAbout",
  "academic.institution",
  "academic.courseOfStudy",
  "academic.currentLevel",
  "academic.graduationYear",
  "academic.schoolStatus",
  "direction.clarityScore",
  "direction.currentLifeDescription",
  "direction.helpAdvice",
  "direction.developmentArea",
  "direction.stoppedBuilding",
  "commitment.whyCore",
  "commitment.hoursPerWeek",
  "commitment.accountabilityMeaning",
  "commitment.inconsistencyReason",
  "commitment.internetAccess",
  "future.threeYearLife",
  "future.underestimatedTrait",
] as const;

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function getPathValue(body: unknown, path: string) {
  return path
    .split(".")
    .reduce<unknown>((value, key) => asRecord(value)[key], body);
}

export async function GET() {
  try {
    await connectToDatabase();
    const user = await requireAuthenticatedUser();
    if (user.role !== "student") return fail("Forbidden", 403);

    const application = await OnboardingApplication.findOne({ userId: user._id });

    return ok({
      required: requiresCoreOnboarding(user),
      status: user.onboardingStatus ?? "not_required",
      application: serializeApplication(application),
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return fail("Unauthorized", 401);
    }

    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    await connectToDatabase();
    const user = await requireAuthenticatedUser();
    if (user.role !== "student") return fail("Forbidden", 403);

    if (!requiresCoreOnboarding(user)) {
      return fail("Onboarding is not required for this account.", 400);
    }

    if (user.onboardingStatus === "approved") {
      return fail("Your onboarding has already been approved.", 400);
    }

    const body = await request.json();

    for (const path of requiredPaths) {
      if (!String(getPathValue(body, path) ?? "").trim()) {
        return fail("Please complete all required fields.");
      }
    }

    if (!Array.isArray(body.future?.confirmations) || body.future.confirmations.length < 4) {
      return fail("Please confirm every final declaration.");
    }

    const payload = {
      userId: user._id,
      status: "submitted",
      personal: {
        fullName: String(body.personal.fullName).trim(),
        age: String(body.personal.age).trim(),
        gender: String(body.personal.gender).trim(),
        email: String(body.personal.email).trim().toLowerCase(),
        whatsapp: String(body.personal.whatsapp).trim(),
        stateOfOrigin: String(body.personal.stateOfOrigin).trim(),
        city: String(body.personal.city).trim(),
        heardAbout: String(body.personal.heardAbout).trim(),
      },
      academic: {
        institution: String(body.academic.institution).trim(),
        courseOfStudy: String(body.academic.courseOfStudy).trim(),
        currentLevel: String(body.academic.currentLevel).trim(),
        graduationYear: String(body.academic.graduationYear).trim(),
        schoolStatus: String(body.academic.schoolStatus).trim(),
      },
      direction: {
        clarityScore: String(body.direction.clarityScore).trim(),
        currentLifeDescription: String(body.direction.currentLifeDescription).trim(),
        helpAdvice: String(body.direction.helpAdvice).trim(),
        developmentArea: String(body.direction.developmentArea).trim(),
        stoppedBuilding: String(body.direction.stoppedBuilding).trim(),
      },
      commitment: {
        whyCore: String(body.commitment.whyCore).trim(),
        hoursPerWeek: String(body.commitment.hoursPerWeek).trim(),
        accountabilityMeaning: String(body.commitment.accountabilityMeaning).trim(),
        inconsistencyReason: String(body.commitment.inconsistencyReason).trim(),
        internetAccess: String(body.commitment.internetAccess).trim(),
      },
      future: {
        threeYearLife: String(body.future.threeYearLife).trim(),
        underestimatedTrait: String(body.future.underestimatedTrait).trim(),
        extraContext: String(body.future.extraContext ?? "").trim(),
        confirmations: body.future.confirmations.map((item: unknown) =>
          String(item).trim()
        ),
      },
      reviewedAt: null,
      reviewedBy: null,
    };

    const application = await OnboardingApplication.findOneAndUpdate(
      { userId: user._id },
      payload,
      { new: true, upsert: true, runValidators: true }
    );

    await User.findByIdAndUpdate(user._id, { onboardingStatus: "submitted" });

    try {
      await sendOnboardingSubmissionEmail({
        email: user.email,
        firstName: user.firstName,
      });
    } catch (mailError) {
      console.error("Failed to send onboarding submission email", mailError);
    }

    return ok({ application: serializeApplication(application) }, 201);
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return fail("Unauthorized", 401);
    }

    return handleRouteError(error);
  }
}
