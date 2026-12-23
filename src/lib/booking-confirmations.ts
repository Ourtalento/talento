import { Types } from "mongoose";
import { User } from "../models/User";
import { sendPushToUser } from "./app-push";
import { sendBookingConfirmedEmail } from "./mailer";

type Confirmation = {
  /** The member, when they have an account; else only the email goes out. */
  userId?: Types.ObjectId | string | null;
  email?: string;
  firstName?: string;
  callName: string;
  withName?: string;
  startsAt: Date;
  minutes?: number | null;
  meetingUrl?: string;
  /** Moved to a new time rather than newly booked. */
  moved?: boolean;
};

const LAGOS = new Intl.DateTimeFormat("en-NG", { timeZone: "Africa/Lagos", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/**
 * Every call booked (free kick-off, mentor call or programme session) gets an
 * Ourtalento email and a push to the member's phone. Failures are logged and
 * never undo the booking.
 */
export async function confirmBooking(c: Confirmation) {
  try {
    await sendConfirmation(c);
  } catch (error) {
    console.error("Booking confirmation failed", error);
  }
}

async function sendConfirmation(c: Confirmation) {
  let email = c.email ?? "";
  let firstName = c.firstName ?? "";
  if (c.userId && (!email || !firstName)) {
    const user = await User.findById(c.userId, { email: 1, firstName: 1 }).lean<{ email: string; firstName: string }>();
    email ||= user?.email ?? "";
    firstName ||= user?.firstName ?? "";
  }
  const when = LAGOS.format(c.startsAt);
  await Promise.all([
    email
      ? Promise.resolve()
          .then(() => sendBookingConfirmedEmail({ email, firstName, callName: c.callName, withName: c.withName, startsAt: c.startsAt, minutes: c.minutes, meetingUrl: c.meetingUrl }))
          .catch(
          (error) => console.error("Booking confirmation email failed", error)
        )
      : null,
    c.userId
      ? sendPushToUser(c.userId, {
          title: c.moved ? "Your call has moved" : "Booking confirmed",
          body: `Your ${c.callName}${c.withName ? ` with ${c.withName}` : ""} is on ${when}.`,
          data: { url: "/sessions" },
        }).catch((error) => console.error("Booking confirmation push failed", error))
      : null,
  ]);
}

/** A cal.com booking the app didn't make (booked on a cal.com page): find the member by email. */
export async function confirmCalBooking(payload: {
  title?: string;
  startTime?: string;
  endTime?: string;
  attendees?: { email?: string; name?: string }[];
  location?: string;
  videoCallData?: { url?: string };
}, moved = false) {
  const attendee = payload.attendees?.find((a) => a.email);
  if (!attendee?.email || !payload.startTime) return;
  const email = attendee.email.toLowerCase();
  const user = await User.findOne({ email }, { firstName: 1 }).lean<{ _id: Types.ObjectId; firstName: string }>();
  const startsAt = new Date(payload.startTime);
  const minutes = payload.endTime ? Math.round((new Date(payload.endTime).getTime() - startsAt.getTime()) / 60000) : null;
  const url = payload.videoCallData?.url ?? (payload.location?.startsWith("http") ? payload.location : "");
  await confirmBooking({
    userId: user?._id ?? null,
    email,
    firstName: user?.firstName ?? attendee.name?.split(" ")[0] ?? "",
    callName: "call with Ourtalento",
    startsAt,
    minutes,
    meetingUrl: url,
    moved,
  });
}
