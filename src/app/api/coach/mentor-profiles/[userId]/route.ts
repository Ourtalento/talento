import { Types } from "mongoose";
import { isLeadOrAdmin } from "../../../../../lib/coaching";
import { requirePortalUser } from "../../../../../lib/staff";
import { ok } from "../../../../../lib/http";
import { teamRouteError, TeamActionError } from "../../../../../lib/showing-up-admin";
import { CALL_LENGTHS, MENTOR_EXPERTISE, MentorProfile } from "../../../../../models/MentorProfile";
import { User } from "../../../../../models/User";
import { isValidHours } from "../../../../../lib/booking-slots";
import { isValidDay } from "../../../../../lib/lagos-time";

const list = (value: unknown, max: number) =>
  (Array.isArray(value) ? value : String(value ?? "").split(","))
    .map((v) => String(v).trim())
    .filter(Boolean)
    .slice(0, max);

/**
 * Create or update a mentor's app profile. Coaches edit their own; the lead
 * coach and admins edit anyone's and decide who is listed and who takes
 * kickoff calls.
 */
export async function PUT(request: Request, { params }: { params: Promise<{ userId: string }> }) {
  try {
    const coach = await requirePortalUser(["coach", "mentor"]);
    const { userId } = await params;
    const lead = isLeadOrAdmin(coach);
    if (!Types.ObjectId.isValid(userId) || (!lead && String(coach._id) !== userId)) throw new TeamActionError("Mentor not found.", 404);
    const mentor = await User.findOne({ _id: userId, role: { $in: ["coach", "mentor", "admin"] } }, { _id: 1 });
    if (!mentor) throw new TeamActionError("Mentor not found.", 404);

    const body = await request.json().catch(() => ({}));
    const callTypes = (Array.isArray(body.callTypes) ? body.callTypes : []).flatMap((c: Record<string, unknown>) => {
      const minutes = Number(c.minutes);
      if (!c.offered) return [];
      if (!(CALL_LENGTHS as readonly number[]).includes(minutes)) throw new TeamActionError("Calls are 15, 30 or 60 minutes.");
      const credits = Number(c.credits ?? (minutes === 60 ? 2 : 1));
      return [{ minutes, credits: Number.isInteger(credits) && credits >= 0 && credits <= 4 ? credits : 1, description: String(c.description ?? "").slice(0, 120) }];
    });

    // Their calendar: the meeting room, weekly hours (Lagos time), days off, gap and notice.
    const meetingUrl = String(body.meetingUrl ?? "").trim().slice(0, 300);
    if (meetingUrl && !/^https:\/\/\S+$/.test(meetingUrl)) throw new TeamActionError("The meeting link should start with https://");
    const availability = Array.isArray(body.availability) ? body.availability : [];
    if (!isValidHours(availability)) throw new TeamActionError("Each day's hours need a start before the end, like 09:00 to 17:00.");
    const timeOff = (Array.isArray(body.timeOff) ? body.timeOff : [])
      .map((t: Record<string, unknown>) => ({ from: String(t.from ?? ""), to: String(t.to || t.from || ""), note: String(t.note ?? "").slice(0, 80) }))
      .filter((t: { from: string; to: string }) => isValidDay(t.from) && isValidDay(t.to))
      .map((t: { from: string; to: string; note: string }) => (t.to < t.from ? { ...t, to: t.from } : t))
      .slice(0, 40);
    const bufferMinutes = Math.min(60, Math.max(0, Math.round(Number(body.bufferMinutes ?? 15)) || 0));
    const minNoticeHours = Math.min(168, Math.max(0, Math.round(Number(body.minNoticeHours ?? 12)) || 0));

    const update: Record<string, unknown> = {
      headline: String(body.headline ?? "").trim().slice(0, 120),
      bio: String(body.bio ?? "").trim().slice(0, 2000),
      expertise: list(body.expertise, 5).filter((e) => (MENTOR_EXPERTISE as readonly string[]).includes(e)),
      tags: list(body.tags, 8),
      languages: list(body.languages, 6),
      callTypes,
      meetingUrl,
      availability: availability.map((h) => ({ day: h.day, start: h.start, end: h.end })),
      timeOff,
      bufferMinutes,
      minNoticeHours,
    };
    if (lead) {
      update.published = Boolean(body.published);
      update.isKickoffMentor = Boolean(body.isKickoffMentor);
    }
    if (update.published && !callTypes.length) throw new TeamActionError("Add at least one call length before listing a mentor.");
    if (update.published && !meetingUrl) throw new TeamActionError("Add their meeting link before listing them, so booked calls have somewhere to happen.");

    await MentorProfile.findOneAndUpdate({ userId }, { $set: update }, { upsert: true, setDefaultsOnInsert: true });
    return ok({ saved: true });
  } catch (error) {
    return teamRouteError(error);
  }
}
