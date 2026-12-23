import { Types } from "mongoose";
import { freeCallAvailable } from "../../../../../lib/brand-doctor";
import { BrandDoctorSubmission } from "../../../../../models/BrandDoctor";
import { AppApiError, requireAppUser } from "../../../../../lib/app-auth";
import { handleAppError, readJson } from "../../../../../lib/app-http";
import { calMeetingUrl, CalUnavailableError, createCalBooking } from "../../../../../lib/cal-api";
import { getCallCredits } from "../../../../../lib/call-credits";
import { sendPushToUser } from "../../../../../lib/app-push";
import { confirmBooking } from "../../../../../lib/booking-confirmations";
import { ok } from "../../../../../lib/http";
import { lagosMonth } from "../../../../../lib/lagos-time";
import { toAppBooking } from "../../../../../lib/showing-up";
import { MentorBooking } from "../../../../../models/MentorBooking";
import { MentorProfile } from "../../../../../models/MentorProfile";
import { User } from "../../../../../models/User";

export const dynamic = "force-dynamic";

/** The member's calls (newest first) and this month's call credits. */
export async function GET(request: Request) {
  try {
    const user = await requireAppUser(request);
    const [bookings, credits] = await Promise.all([
      MentorBooking.find({ userId: user._id }).sort({ startsAt: -1 }).limit(50),
      getCallCredits(user),
    ]);
    return ok({ bookings: bookings.map((b) => toAppBooking(b.toObject())), credits });
  } catch (error) {
    return handleAppError(error);
  }
}

/**
 * Books a call: checks credits, holds them, books the time in cal.com (which
 * sends the invite and Meet link), then saves the details. If cal.com says no,
 * the credits are released. The kickoff call with the kickoff mentor is free,
 * once.
 */
export async function POST(request: Request) {
  try {
    const user = await requireAppUser(request);
    const body = await readJson(request);
    const mentorId = typeof body.mentorId === "string" ? body.mentorId : "";
    const minutes = Number(body.minutes);
    const start = typeof body.start === "string" ? body.start : "";
    const startsAt = new Date(start);
    if (!Types.ObjectId.isValid(mentorId)) throw new AppApiError("Mentor not found.", 404);
    if (Number.isNaN(startsAt.getTime()) || startsAt.getTime() < Date.now() + 60 * 60 * 1000) {
      throw new AppApiError("Pick a time at least an hour from now.", 400);
    }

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
    const cost = kickoff || brandDoctor ? 0 : (callType.credits ?? 1);

    const before = await getCallCredits(user);
    if (before.available < cost) {
      throw new AppApiError(
        before.allowance ? "You’ve used this month’s call credits. They renew on the 1st." : "Mentor calls are part of Growth Circle membership.",
        402
      );
    }

    const booking = await MentorBooking.create({
      userId: user._id,
      mentorId,
      minutes,
      credits: cost,
      creditMonth: lagosMonth(),
      startsAt,
      endsAt: new Date(startsAt.getTime() + minutes * 60 * 1000),
      kickoff,
      brandDoctorId: brandDoctor ? checkup!._id : null,
    });

    // Two bookings at once could both pass the check above; the later one loses.
    const after = await getCallCredits(user);
    if (after.allowance + after.granted - after.used < 0) {
      await booking.deleteOne();
      throw new AppApiError("You’ve used this month’s call credits. They renew on the 1st.", 402);
    }

    try {
      const cal = await createCalBooking({
        eventTypeId: callType.calEventTypeId,
        start: startsAt.toISOString(),
        attendee: { name: `${user.firstName} ${user.lastName}`.trim(), email: user.email },
        metadata: { mentorBookingId: String(booking._id), userId: String(user._id) },
      });
      booking.calBookingUid = cal.uid;
      if (brandDoctor) await BrandDoctorSubmission.updateOne({ _id: checkup!._id }, { $set: { bookingId: booking._id } });
      booking.meetingUrl = calMeetingUrl(cal);
      if (cal.start) booking.startsAt = new Date(cal.start);
      if (cal.end) booking.endsAt = new Date(cal.end);
      await booking.save();
    } catch (error) {
      await booking.deleteOne();
      if (error instanceof CalUnavailableError) throw new AppApiError("Booking isn’t open yet. Try again soon.", 503);
      console.error("cal.com booking failed", error);
      throw new AppApiError("That time was just taken, or the calendar didn’t answer. Pick another time.", 409);
    }

    // Let the mentor know on their phone too, if they use the app.
    await sendPushToUser(mentorId, {
      title: "New call booked",
      body: `${user.firstName} booked a ${minutes}-minute call with you.`,
      data: { url: "/sessions" },
    });
    // And the member gets an Ourtalento email and push confirming it.
    const mentor = await User.findById(mentorId, { firstName: 1, lastName: 1 }).lean<{ firstName: string; lastName: string }>();
    await confirmBooking({
      userId: user._id,
      email: user.email,
      firstName: user.firstName,
      callName: kickoff ? "free kick-off call" : brandDoctor ? "free Brand Doctor call" : `${minutes}-minute mentor call`,
      withName: mentor ? `${mentor.firstName} ${mentor.lastName}`.trim() : undefined,
      startsAt: booking.startsAt,
      minutes,
      meetingUrl: booking.meetingUrl ?? "",
    });
    return ok({ booking: toAppBooking(booking.toObject()), credits: await getCallCredits(user) }, 201);
  } catch (error) {
    return handleAppError(error);
  }
}
