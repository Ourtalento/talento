import { Types } from "mongoose";
import { AppApiError, requireAppUser } from "../../../../../../lib/app-auth";
import { handleAppError } from "../../../../../../lib/app-http";
import { ok } from "../../../../../../lib/http";
import { listAppMentors } from "../../../../../../lib/showing-up";
import { MentorBooking } from "../../../../../../models/MentorBooking";
import { User } from "../../../../../../models/User";

export const dynamic = "force-dynamic";

/** One mentor, with their latest written reviews (first name and initial only). */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAppUser(request);
    const { id } = await params;
    if (!Types.ObjectId.isValid(id)) throw new AppApiError("Mentor not found.", 404);
    const [mentor] = await listAppMentors({ userId: new Types.ObjectId(id) });
    if (!mentor) throw new AppApiError("Mentor not found.", 404);

    const rated = await MentorBooking.find({ mentorId: id, rating: { $ne: null }, review: { $ne: "" } })
      .sort({ updatedAt: -1 })
      .limit(20)
      .lean<{ _id: unknown; userId: unknown; rating: number; review: string; minutes: number; startsAt: Date }[]>();
    const authors = await User.find({ _id: { $in: rated.map((r) => r.userId) } }, { firstName: 1, lastName: 1 }).lean<
      { _id: unknown; firstName: string; lastName: string }[]
    >();
    const nameOf = new Map(authors.map((a) => [String(a._id), `${a.firstName} ${a.lastName.slice(0, 1)}.`.trim()]));

    return ok({
      mentor,
      reviews: rated.map((r) => ({
        id: String(r._id),
        rating: r.rating,
        quote: r.review,
        author: nameOf.get(String(r.userId)) ?? "Member",
        context: `${r.minutes}-minute call`,
        at: r.startsAt,
      })),
    });
  } catch (error) {
    return handleAppError(error);
  }
}
