import { MentorBooking } from "../models/MentorBooking";
import { User } from "../models/User";
import { sendPushToUser } from "./app-push";
import { deleteReviewedProofFiles } from "./proofs";

const LAGOS_TIME = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", hour: "numeric", minute: "2-digit" });

/** Morning push to everyone with a mentor call in the next 24 hours. Sent once per call. */
export async function remindUpcomingCalls(now = new Date()) {
  const soon = await MentorBooking.find({
    status: "booked",
    startsAt: { $gt: now, $lte: new Date(now.getTime() + 24 * 60 * 60 * 1000) },
    reminderSentAt: null,
  });
  const mentors = await User.find({ _id: { $in: soon.map((b) => b.mentorId) } }, { firstName: 1 }).lean<
    { _id: unknown; firstName: string }[]
  >();
  const nameOf = new Map(mentors.map((m) => [String(m._id), m.firstName]));
  for (const booking of soon) {
    await sendPushToUser(String(booking.userId), {
      title: "Mentor call coming up",
      body: `Your ${booking.minutes}-minute call with ${nameOf.get(String(booking.mentorId)) ?? "your mentor"} is at ${LAGOS_TIME.format(booking.startsAt)}.`,
      data: { url: "/sessions" },
    });
    await MentorBooking.updateOne({ _id: booking._id }, { $set: { reminderSentAt: now } });
  }
  return { reminded: soon.length };
}

export async function runShowingUpJobs(now = new Date()) {
  const [proofs, calls] = await Promise.all([deleteReviewedProofFiles(now, 500), remindUpcomingCalls(now)]);
  return { proofFilesDeleted: proofs.deleted, callReminders: calls.reminded };
}
