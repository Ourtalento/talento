import { Types } from "mongoose";
import { cloudinary } from "../../../../../lib/cloudinary";
import { canCoachEngagement, requireCoach } from "../../../../../lib/coaching";
import { coachRouteError } from "../../../../../lib/coach-route";
import { fail, ok } from "../../../../../lib/http";
import { Deliverable } from "../../../../../models/Deliverable";
import { Engagement } from "../../../../../models/Engagement";

/** Remove a deliverable from a client's Brand Vault. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const coach = await requireCoach();
    const { id } = await params;
    if (!Types.ObjectId.isValid(id)) return fail("Deliverable not found.", 404);

    const deliverable = await Deliverable.findById(id);
    const engagement = deliverable ? await Engagement.findById(deliverable.engagementId) : null;
    if (!deliverable || !engagement || !canCoachEngagement(coach, engagement)) {
      return fail("Deliverable not found.", 404);
    }

    if (deliverable.filePublicId) {
      await cloudinary.uploader.destroy(deliverable.filePublicId, { resource_type: "raw" }).catch(() => undefined);
      await cloudinary.uploader.destroy(deliverable.filePublicId).catch(() => undefined);
    }
    await deliverable.deleteOne();
    return ok({ deleted: true });
  } catch (error) {
    return coachRouteError(error);
  }
}
