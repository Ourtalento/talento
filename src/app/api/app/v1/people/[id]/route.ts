import { handleAppError } from "../../../../../../lib/app-http";
import { appViewer } from "../../../../../../lib/chat";
import { ok } from "../../../../../../lib/http";
import { personProfile } from "../../../../../../lib/people";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { id } = await params;
    return ok({ person: await personProfile(viewer, id) });
  } catch (error) {
    return handleAppError(error);
  }
}
