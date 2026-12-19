import { requireAppUser } from "../../../../../lib/app-auth";
import { handleAppError } from "../../../../../lib/app-http";
import { ok } from "../../../../../lib/http";
import { listAppMentors } from "../../../../../lib/showing-up";

export const dynamic = "force-dynamic";

/** The mentor directory: published coach profiles, with ratings from past calls. */
export async function GET(request: Request) {
  try {
    await requireAppUser(request);
    return ok({ mentors: await listAppMentors() });
  } catch (error) {
    return handleAppError(error);
  }
}
