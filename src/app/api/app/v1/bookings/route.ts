import { Types } from "mongoose";
import { freeCallAvailable } from "../../../../../lib/brand-doctor";
import { BrandDoctorSubmission } from "../../../../../models/BrandDoctor";
import { AppApiError, requireAppUser } from "../../../../../lib/app-auth";
import { handleAppError, readJson } from "../../../../../lib/app-http";
import { getCallCredits } from "../../../../../lib/call-credits";
import { announceBooking, createBooking } from "../../../../../lib/bookings";
import { ok } from "../../../../../lib/http";
import { toAppBooking } from "../../../../../lib/showing-up";
import { User } from "../../../../../models/User";
import { MentorBooking } from "../../../../../models/MentorBooking";
import { MentorProfile } from "../../../../../models/MentorProfile";

export const dynamic = "force-dynamic";

const FREE_CALL_MINUTES = 30;

/** The member's calls (newest first) and this month's call credits. */
export async function GET(request: Request) {
  try {
    const user = await requireAppUser(request);
    const [bookings, credits] = await Promise.all([
      MentorBooking.find({ userId: user._id }).sort({ startsAt: -1 }).limit(50),
      getCallCredits(user),
    ]);
    // The host's name and photo, so a call shows even when they aren't listed in the app.
    const hosts = await User.find({ _id: { $in: bookings.map((b) => b.mentorId) } }, { firstName: 1, lastName: 1, profileImageUrl: 1 }).lean<
      { _id: unknown; firstName?: string; lastName?: string; profileImageUrl?: string }[]
    >();
    const hostOf = new Map(
      hosts.map((h) => [
        String(h._id),
        { id: String(h._id), name: `${h.firstName ?? ""} ${h.lastName ?? ""}`.trim() || "Your coach", imageUrl: h.profileImageUrl ?? "" },
      ])
    );
    return ok({
      bookings: bookings.map((b) => ({ ...toAppBooking(b.toObject()), host: hostOf.get(String(b.mentorId)) ?? null })),
      credits,
    });
  } catch (error) {
    return handleAppError(error);
  }
}

/**
 * Books a call on Ourtalento's own calendar: checks credits, checks the time
 * is still open with the host, saves it with the host's meeting link, then
 * tells the member, the host and the team (email and push). The kickoff call
 * with the kickoff mentor is free, once; so is a call after a Brand Doctor
 * checkup, once every 30 days.
 */
export async function POST(request: Request) {
  try {
    const user = await requireAppUser(request);
    const body = await readJson(request);
    const mentorId = typeof body.mentorId === "string" ? body.mentorId : "";
    const minutes = Number(body.minutes);
    const startsAt = new Date(typeof body.start === "string" ? body.start : "");
    if (!Types.ObjectId.isValid(mentorId)) throw new AppApiError("Mentor not found.", 404);
    if (Number.isNaN(startsAt.getTime())) throw new AppApiError("Pick a time.", 400);

    const profile = await MentorProfile.findOne({ userId: mentorId, published: true });
    const callType = profile?.callTypes.find((c: { minutes: number }) => c.minutes === minutes);
    if (!profile || !callType) throw new AppApiError("That call isn’t available.", 404);

    const kickoff =
      body.kickoff === true &&
      profile.isKickoffMentor &&
      !(await MentorBooking.exists({ userId: user._id, kickoff: true, status: "booked" }));
    // After a Brand Doctor checkup: a free call with the kick-off mentor, once every 30 days.
    const checkup =
      !kickoff && profile.isKickoffMentor && typeof body.brandDoctorId === "string" && Types.ObjectId.isValid(body.brandDoctorId)
        ? await BrandDoctorSubmission.findOne({ _id: body.brandDoctorId, userId: user._id, bookingId: null })
        : null;
    const brandDoctor = Boolean(checkup) && (await freeCallAvailable(user._id));
    // Free calls are 30 minutes; a longer one is booked with credits like any other.
    if ((kickoff || brandDoctor) && minutes > FREE_CALL_MINUTES) {
      throw new AppApiError(`The free call is ${FREE_CALL_MINUTES} minutes. Pick ${FREE_CALL_MINUTES} min.`, 400);
    }
    const cost = kickoff || brandDoctor ? 0 : (callType.credits ?? 1);

    const before = await getCallCredits(user);
    if (before.available < cost) {
      throw new AppApiError(
        before.allowance ? "You’ve used this month’s call credits. They renew on the 1st." : "Mentor calls are part of Growth Circle membership.",
        402
      );
    }

    const booking = await createBooking({
      userId: user._id,
      hostId: mentorId,
      minutes,
      startsAt,
      credits: cost,
      kickoff,
      brandDoctorId: brandDoctor ? checkup!._id : null,
      notes: typeof body.notes === "string" ? body.notes : "",
    });

    // Two bookings at once could both pass the credit check above; the later one loses.
    const after = await getCallCredits(user);
    if (after.allowance + after.granted - after.used < 0) {
      await booking.deleteOne();
      throw new AppApiError("You’ve used this month’s call credits. They renew on the 1st.", 402);
    }
    if (brandDoctor) await BrandDoctorSubmission.updateOne({ _id: checkup!._id }, { $set: { bookingId: booking._id } });

    await announceBooking(booking);
    return ok({ booking: toAppBooking(booking.toObject()), credits: await getCallCredits(user) }, 201);
  } catch (error) {
    return handleAppError(error);
  }
}
