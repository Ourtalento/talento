import { Types } from "mongoose";
import { isLeadOrAdmin } from "../../../../../lib/coaching";
import { requirePortalUser } from "../../../../../lib/staff";
import { ok } from "../../../../../lib/http";
import { teamRouteError, TeamActionError } from "../../../../../lib/showing-up-admin";
import { CALL_LENGTHS, MENTOR_EXPERTISE, MentorProfile } from "../../../../../models/MentorProfile";
import { User } from "../../../../../models/User";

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
      const calEventTypeId = Number(c.calEventTypeId);
      if (!c.calEventTypeId) return [];
      if (!(CALL_LENGTHS as readonly number[]).includes(minutes)) throw new TeamActionError("Calls are 15, 30 or 60 minutes.");
      if (!Number.isInteger(calEventTypeId) || calEventTypeId <= 0) throw new TeamActionError(`The cal.com event type ID for ${minutes} minutes should be a number.`);
      const credits = Number(c.credits ?? (minutes === 60 ? 2 : 1));
      return [{ minutes, calEventTypeId, credits: Number.isInteger(credits) && credits >= 0 && credits <= 4 ? credits : 1, description: String(c.description ?? "").slice(0, 120) }];
    });

    const update: Record<string, unknown> = {
      headline: String(body.headline ?? "").trim().slice(0, 120),
      bio: String(body.bio ?? "").trim().slice(0, 2000),
      expertise: list(body.expertise, 5).filter((e) => (MENTOR_EXPERTISE as readonly string[]).includes(e)),
      tags: list(body.tags, 8),
      languages: list(body.languages, 6),
      callTypes,
    };
    if (lead) {
      update.published = Boolean(body.published);
      update.isKickoffMentor = Boolean(body.isKickoffMentor);
    }
    if (update.published && !callTypes.length) throw new TeamActionError("Add at least one call length before listing a mentor.");

    await MentorProfile.findOneAndUpdate({ userId }, { $set: update }, { upsert: true, setDefaultsOnInsert: true });
    return ok({ saved: true });
  } catch (error) {
    return teamRouteError(error);
  }
}
