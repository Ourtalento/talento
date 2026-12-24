import { bookingDetail, manageBooking } from "../../src/lib/admin-bookings";
import { sendPushToUser } from "../../src/lib/app-push";
import { notifyBooking } from "../../src/lib/booking-notify";
import { computeSlots, lagosTime } from "../../src/lib/booking-slots";
import { createBooking } from "../../src/lib/bookings";
import { addDays, lagosDay } from "../../src/lib/lagos-time";
import { sendBookingConfirmedEmail, sendTeamBookingEmail } from "../../src/lib/mailer";
import { remindUpcomingCalls } from "../../src/lib/showing-up-cron";
import { AuditLog } from "../../src/models/AuditLog";
import { MentorBooking } from "../../src/models/MentorBooking";
import { MentorProfile } from "../../src/models/MentorProfile";
import { createStudent, disconnectDatabase, resetDatabase } from "./helpers";

jest.mock("../../src/lib/session", () => ({
  getSession: jest.fn().mockResolvedValue(null),
  setSessionCookie: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("../../src/lib/app-push", () => ({
  sendPushToUser: jest.fn().mockResolvedValue({ sent: 1 }),
  sendPushToMany: jest.fn().mockResolvedValue({ sent: 1 }),
}));
jest.mock("../../src/lib/mailer", () => ({
  sendBookingConfirmedEmail: jest.fn().mockResolvedValue(undefined),
  sendTeamBookingEmail: jest.fn().mockResolvedValue(undefined),
}));
jest.setTimeout(30_000);

const push = jest.mocked(sendPushToUser);
const memberEmail = jest.mocked(sendBookingConfirmedEmail);
const teamEmail = jest.mocked(sendTeamBookingEmail);
const at = (days: number, hhmm = "10:00") => new Date(lagosTime(addDays(lagosDay(), days), hhmm));

let n = 0;
async function person(overrides: Record<string, unknown> = {}) {
  n += 1;
  return createStudent({ email: `b${n}@example.com`, firstName: `Pat${n}`, lastName: "Lee", emailVerified: true, ...overrides });
}

async function host(overrides: Record<string, unknown> = {}) {
  const user = await person({ role: "coach", ...overrides });
  await MentorProfile.create({
    userId: user._id,
    published: true,
    meetingUrl: `https://meet.google.com/${user._id}`,
    callTypes: [{ minutes: 30, credits: 1 }],
    availability: [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, start: "09:00", end: "17:00" })),
  });
  return user;
}

beforeEach(async () => {
  await resetDatabase();
  push.mockClear();
  memberEmail.mockClear();
  teamEmail.mockClear();
});

afterAll(async () => {
  await disconnectDatabase();
});

describe("open times", () => {
  const day = "2027-01-04"; // a Monday
  const setup = { availability: [{ day: 1, start: "09:00", end: "12:00" }, { day: 1, start: "14:00", end: "15:00" }], bufferMinutes: 15, minNoticeHours: 0 };
  const now = Date.UTC(2027, 0, 1);

  it("lists starts inside each block of hours, in Lagos time", () => {
    const [monday] = computeSlots(setup, 60, day, day, [], now);
    // 09:00 Lagos is 08:00 UTC.
    expect(monday.slots[0]).toBe("2027-01-04T08:00:00.000Z");
    expect(monday.slots.map((s) => new Date(s).getUTCHours() + 1 + ":" + String(new Date(s).getUTCMinutes()).padStart(2, "0"))).toEqual([
      "9:00",
      "9:30",
      "10:00",
      "10:30",
      "11:00",
      "14:00",
    ]);
  });

  it("keeps the gap around other calls, the notice, and days off", () => {
    const busy = [{ start: lagosTime(day, "10:00"), end: lagosTime(day, "10:30") }];
    const [withCall] = computeSlots(setup, 30, day, day, busy, now);
    // Lagos 09:00, 11:00, 11:30, 14:00, 14:30. 09:30 ends inside the 15-minute gap before the call; 10:30 starts inside the gap after it.
    expect(withCall.slots.map((s) => s.slice(11, 16))).toEqual(["08:00", "10:00", "10:30", "13:00", "13:30"]);
    const [soon] = computeSlots({ ...setup, minNoticeHours: 12 }, 30, day, day, [], lagosTime(day, "00:00"));
    expect(soon.slots[0]).toBe(new Date(lagosTime(day, "14:00")).toISOString());
    const [off] = computeSlots({ ...setup, timeOff: [{ from: day, to: day }] }, 30, day, day, [], now);
    expect(off.slots).toEqual([]);
  });

  it("uses Monday to Friday, 10am to 4pm when no hours are set", () => {
    const week = computeSlots({ minNoticeHours: 0 }, 60, "2027-01-03", "2027-01-04", [], now);
    expect(week[0].slots).toEqual([]); // Sunday
    expect(week[1].slots[0]).toBe(new Date(lagosTime("2027-01-04", "10:00")).toISOString());
    expect(week[1].slots.at(-1)).toBe(new Date(lagosTime("2027-01-04", "15:00")).toISOString());
  });
});

describe("who hears about a booking", () => {
  it("tells the member, the host and every admin once each, with a calendar invite", async () => {
    const member = await person();
    const coach = await host();
    const adminA = await person({ role: "admin" });
    const adminB = await person({ role: "admin" });
    const lead = await host({ isLeadCoach: true });
    const booking = await createBooking({ userId: member._id, hostId: coach._id, minutes: 30, startsAt: at(3), credits: 1, notes: "Pricing" });
    await notifyBooking(booking.toObject(), "booked");

    expect(memberEmail).toHaveBeenCalledTimes(1);
    expect(memberEmail.mock.calls[0][0]).toMatchObject({ email: member.email, event: "booked", meetingUrl: `https://meet.google.com/${coach._id}`, callName: "30-minute mentor call" });
    const invite = memberEmail.mock.calls[0][0].invite!;
    expect(invite).toContain("BEGIN:VEVENT");
    expect(invite).toContain(`UID:${booking._id}@ourtalento.com`);
    expect(invite).toContain("DTSTART:" + at(3).toISOString().replace(/[-:]/g, "").replace(".000", ""));

    // A paid mentor call: host and admins, not the lead coach.
    const to = teamEmail.mock.calls.map((c) => c[0].email).sort();
    expect(to).toEqual([coach.email, adminA.email, adminB.email].sort());
    expect(to).not.toContain(lead.email);
    const hostCopy = teamEmail.mock.calls.find((c) => c[0].email === coach.email)![0];
    expect(hostCopy).toMatchObject({ forHost: true, notes: "Pricing", free: false });
    expect(hostCopy.invite).toContain("BEGIN:VCALENDAR");
    expect(teamEmail.mock.calls.find((c) => c[0].email === adminA.email)![0].invite).toBeUndefined();
    expect(push).toHaveBeenCalledTimes(4);
  });

  it("adds the lead coaches for free kick-off calls, and the host only once if they're an admin", async () => {
    const member = await person();
    const coach = await host({ role: "admin" });
    const lead = await host({ isLeadCoach: true });
    const booking = await createBooking({ userId: member._id, hostId: coach._id, minutes: 30, startsAt: at(3), kickoff: true });
    await notifyBooking(booking.toObject(), "booked");
    expect(teamEmail.mock.calls.map((c) => c[0].email).sort()).toEqual([coach.email, lead.email].sort());
    expect(teamEmail.mock.calls[0][0]).toMatchObject({ free: true, callName: "free kick-off call" });
  });

  it("never throws when email or push fails", async () => {
    const member = await person();
    const coach = await host();
    const booking = await createBooking({ userId: member._id, hostId: coach._id, minutes: 30, startsAt: at(3) });
    memberEmail.mockRejectedValueOnce(new Error("SMTP down"));
    push.mockRejectedValueOnce(new Error("Expo down"));
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(notifyBooking(booking.toObject(), "cancelled", { reason: "Sick" })).resolves.toBeUndefined();
    expect(memberEmail.mock.calls[0][0]).toMatchObject({ event: "cancelled", reason: "Sick" });
    expect(memberEmail.mock.calls[0][0].invite).toContain("METHOD:CANCEL");
  });
});

describe("managing a booking", () => {
  async function booked() {
    const member = await person();
    const coach = await host();
    const booking = await createBooking({ userId: member._id, hostId: coach._id, minutes: 30, startsAt: at(3), credits: 1 });
    return { member, coach, booking };
  }

  it("lets the host and admins manage it, and no other mentor", async () => {
    const { coach, booking } = await booked();
    const admin = await person({ role: "admin" });
    const other = await person({ role: "mentor" });
    expect((await bookingDetail(coach, String(booking._id))).canChangeHost).toBe(false);
    expect((await bookingDetail(admin, String(booking._id))).canChangeHost).toBe(true);
    await expect(bookingDetail(other, String(booking._id))).rejects.toThrow(/host can manage/);
    await expect(manageBooking(coach, String(booking._id), { action: "host", hostId: String(other._id) })).rejects.toThrow(/Only admins/);
  });

  it("reschedules into an open time only, and logs it", async () => {
    const { coach, booking } = await booked();
    const another = await person();
    await createBooking({ userId: another._id, hostId: coach._id, minutes: 30, startsAt: at(4) });
    await expect(manageBooking(coach, String(booking._id), { action: "reschedule", start: at(4).toISOString() })).rejects.toThrow(/taken|isn’t open/);
    const after = await manageBooking(coach, String(booking._id), { action: "reschedule", start: at(4, "15:00").toISOString() });
    expect(after.startsAt).toBe(at(4, "15:00").toISOString());
    expect(await AuditLog.countDocuments({ action: "booking.reschedule" })).toBe(1);
    expect(memberEmail).toHaveBeenLastCalledWith(expect.objectContaining({ event: "moved" }));
  });

  it("cancels with credits back, changes host, sends a reminder and marks the outcome", async () => {
    const { booking } = await booked();
    const admin = await person({ role: "admin" });
    const second = await host();
    const id = String(booking._id);

    const moved = await manageBooking(admin, id, { action: "host", hostId: String(second._id) });
    expect(moved.host.id).toBe(String(second._id));
    expect(moved.meetingUrl).toBe(`https://meet.google.com/${second._id}`);

    const reminded = await manageBooking(admin, id, { action: "remind" });
    expect(reminded.reminderSentAt).not.toBeNull();
    expect(memberEmail).toHaveBeenLastCalledWith(expect.objectContaining({ event: "reminder" }));

    await expect(manageBooking(admin, id, { action: "outcome", outcome: "done" })).rejects.toThrow(/after the call starts/);
    const cancelled = await manageBooking(admin, id, { action: "cancel", reason: "Clash" });
    expect(cancelled).toMatchObject({ status: "cancelled", creditsRefunded: true, cancelReason: "Clash" });
    expect(await AuditLog.countDocuments({ category: "booking" })).toBe(3);

    const past = await MentorBooking.create({ userId: booking.userId, mentorId: second._id, minutes: 30, creditMonth: "2026-12", startsAt: at(-1), endsAt: at(-1, "10:30") });
    expect((await manageBooking(admin, String(past._id), { action: "outcome", outcome: "no_show" })).outcome).toBe("no_show");
  });
});

describe("the morning reminder", () => {
  it("emails and pushes the member and host once for calls in the next day", async () => {
    const member = await person();
    const coach = await host();
    const startsAt = new Date(Date.now() + 5 * 60 * 60 * 1000);
    await MentorBooking.create({ userId: member._id, mentorId: coach._id, minutes: 30, creditMonth: "2026-12", startsAt, endsAt: new Date(startsAt.getTime() + 1800000) });
    expect(await remindUpcomingCalls()).toEqual({ reminded: 1 });
    expect(memberEmail).toHaveBeenCalledWith(expect.objectContaining({ email: member.email, event: "reminder" }));
    expect(teamEmail).toHaveBeenCalledWith(expect.objectContaining({ email: coach.email, event: "reminder", forHost: true }));
    expect(push).toHaveBeenCalledTimes(2);
    expect(await remindUpcomingCalls()).toEqual({ reminded: 0 });
  });
});
