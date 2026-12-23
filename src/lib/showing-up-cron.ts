import { releaseExpiredHolds } from "./catalogue/checkout";
import { Event } from "../models/Event";
import { EventBooking } from "../models/EventBooking";
import { MentorBooking } from "../models/MentorBooking";
import { User } from "../models/User";
import { sendPushToUser } from "./app-push";
import { deleteReviewedProofFiles } from "./proofs";
import { sendMorningNudges } from "./task-nudges";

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
  const [proofs, calls, holds, events, nudges] = await Promise.all([
    deleteReviewedProofFiles(now, 500),
    remindUpcomingCalls(now),
    releaseExpiredHolds(now, 1000),
    remindUpcomingEvents(now),
    sendMorningNudges(now),
  ]);
  return { proofFilesDeleted: proofs.deleted, callReminders: calls.reminded, holdsReleased: holds.released, eventReminders: events.reminded, ...nudges };
}

/** A push the day before each event to everyone with a ticket. */
export async function remindUpcomingEvents(now = new Date()) {
  const events = await Event.find({ published: true, cancelledAt: null, startsAt: { $gt: now, $lte: new Date(now.getTime() + 24 * 60 * 60 * 1000) } }).lean<
    { _id: unknown; slug: string; title: string; startsAt: Date; mode: string; venue: string }[]
  >();
  let reminded = 0;
  for (const event of events) {
    const bookings = await EventBooking.find({ eventId: event._id, status: "confirmed", reminderSentAt: null }).lean<{ _id: unknown; userId: unknown }[]>();
    for (const booking of bookings) {
      const claimed = await EventBooking.updateOne({ _id: booking._id, reminderSentAt: null }, { $set: { reminderSentAt: now } });
      if (!claimed.modifiedCount) continue;
      const time = event.startsAt.toLocaleTimeString("en-GB", { timeZone: "Africa/Lagos", hour: "numeric", minute: "2-digit" });
      await sendPushToUser(String(booking.userId), {
        title: `${event.title} is coming up`,
        body: event.mode === "online" ? `Starts at ${time}. The link opens in the app 30 minutes before.` : `Starts at ${time} at ${event.venue}. Bring your ticket.`,
        data: { url: `/event/${event.slug}` },
      });
      reminded += 1;
    }
  }
  return { reminded };
}
