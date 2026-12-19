import { handleAppError } from "../../../../../lib/app-http";
import { appViewer } from "../../../../../lib/chat";
import { ok } from "../../../../../lib/http";
import { searchPeople } from "../../../../../lib/people";

export const dynamic = "force-dynamic";

/** Find people by name, or by handle when ?q starts with "@". */
export async function GET(request: Request) {
  try {
    const viewer = await appViewer(request);
    const q = new URL(request.url).searchParams.get("q") ?? "";
    return ok({ people: await searchPeople(viewer, q) });
  } catch (error) {
    return handleAppError(error);
  }
}
