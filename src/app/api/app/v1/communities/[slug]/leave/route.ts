import { handleAppError } from "../../../../../../../lib/app-http";
import { appViewer } from "../../../../../../../lib/chat";
import { ok } from "../../../../../../../lib/http";
import { User } from "../../../../../../../models/User";

/** Leaves the home community. They can still look around, and join another. */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { slug } = await params;
    await User.updateOne({ _id: viewer.id, communitySlug: slug.toLowerCase() }, { $set: { communitySlug: null } });
    return ok({ homeId: null });
  } catch (error) {
    return handleAppError(error);
  }
}
