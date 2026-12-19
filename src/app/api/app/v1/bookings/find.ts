import { Types } from "mongoose";
import { AppApiError, requireAppUser } from "../../../../../lib/app-auth";
import { MentorBooking } from "../../../../../models/MentorBooking";

/** The signed-in member and one of their bookings, or a 404. */
export async function findOwnBooking(request: Request, params: Promise<{ id: string }>) {
  const user = await requireAppUser(request);
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) throw new AppApiError("Call not found.", 404);
  const booking = await MentorBooking.findOne({ _id: id, userId: user._id });
  if (!booking) throw new AppApiError("Call not found.", 404);
  return { user, booking };
}
