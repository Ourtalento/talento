import { requireAppUser } from "../../../../../lib/app-auth";
import { handleAppError, readJson } from "../../../../../lib/app-http";
import { freeCallAvailable, getBrandDoctorForm, latestSubmission, submitBrandDoctor } from "../../../../../lib/brand-doctor";
import { ok } from "../../../../../lib/http";

export const dynamic = "force-dynamic";

/** The checkup questions, the member's last checkup, and whether a free call is open. */
export async function GET(request: Request) {
  try {
    const user = await requireAppUser(request);
    const [form, latest, freeCall] = await Promise.all([getBrandDoctorForm(), latestSubmission(user._id), freeCallAvailable(user._id)]);
    return ok({ ...form, latest, freeCall });
  } catch (error) {
    return handleAppError(error);
  }
}

/** Sends the answers to the team. Body: { answers: { [questionId]: string | string[] | number } }. */
export async function POST(request: Request) {
  try {
    const user = await requireAppUser(request);
    return ok(await submitBrandDoctor(user, await readJson(request)), 201);
  } catch (error) {
    return handleAppError(error);
  }
}
