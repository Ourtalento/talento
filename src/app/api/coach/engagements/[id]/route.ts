import { Types } from "mongoose";
import { grantIncludedCircleMonths } from "../../../../../lib/circle";
import { canCoachEngagement, isActiveCoach, isLeadOrAdmin, requireCoach } from "../../../../../lib/coaching";
import { coachRouteError } from "../../../../../lib/coach-route";
import { fail, ok } from "../../../../../lib/http";
import { sendAuditCompletedEmailIfNeeded } from "../../../../../lib/consulting-emails";
import { BRAND_BUILD_TOTAL_WEEKS, getInstalmentsNeededForWeek, isWeekLocked } from "../../../../../lib/offers";
import { Engagement } from "../../../../../models/Engagement";
import { User } from "../../../../../models/User";

const ACTIONS = ["start", "complete", "cancel", "reopen"] as const;

/** Coach controls for an engagement: status, week, founder track, notes, coach. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const coach = await requireCoach();
    const { id } = await params;
    if (!Types.ObjectId.isValid(id)) return fail("Engagement not found.", 404);

    const engagement = await Engagement.findById(id);
    if (!engagement || !canCoachEngagement(coach, engagement)) return fail("Engagement not found.", 404);
    if (engagement.status === "awaiting_payment") return fail("This engagement hasn't been paid for yet.", 409);

    const body = await request.json().catch(() => ({}));
    const now = new Date();
    let justCompleted = false;

    if (body.action !== undefined) {
      if (!ACTIONS.includes(body.action)) return fail("Unknown action.");
      if (body.action === "start") {
        if (engagement.status === "completed" || engagement.status === "cancelled") {
          return fail("Reopen the engagement first.", 409);
        }
        engagement.status = "in_progress";
        engagement.startedAt = engagement.startedAt ?? now;
        if (engagement.offer === "brand_build" && !engagement.currentWeek) engagement.currentWeek = 1;
      } else if (body.action === "complete") {
        justCompleted = engagement.status !== "completed";
        engagement.status = "completed";
        engagement.completedAt = now;
        if (engagement.offer === "brand_build") engagement.currentWeek = BRAND_BUILD_TOTAL_WEEKS;
      } else if (body.action === "cancel") {
        engagement.status = "cancelled";
        engagement.cancelledAt = now;
      } else if (body.action === "reopen") {
        engagement.status = engagement.startedAt ? "in_progress" : "awaiting_booking";
        engagement.completedAt = null;
        engagement.cancelledAt = null;
      }
    }

    if (body.currentWeek !== undefined) {
      if (engagement.offer !== "brand_build") return fail("Weeks only apply to Brand Build.");
      const week = Number(body.currentWeek);
      if (!Number.isInteger(week) || week < 0 || week > BRAND_BUILD_TOTAL_WEEKS) {
        return fail(`Week must be between 0 and ${BRAND_BUILD_TOTAL_WEEKS}.`);
      }
      if (week > 0 && isWeekLocked(engagement, week)) {
        return fail(`Week ${week} unlocks once instalment ${getInstalmentsNeededForWeek(engagement, week)} is paid.`, 409);
      }
      engagement.currentWeek = week;
      if (week > 0 && engagement.status !== "completed") {
        engagement.status = "in_progress";
        engagement.startedAt = engagement.startedAt ?? now;
      }
    }

    if (body.founderTrack !== undefined) engagement.founderTrack = Boolean(body.founderTrack);
    if (body.coachNotes !== undefined) engagement.coachNotes = String(body.coachNotes).slice(0, 20000);

    if (body.coachId !== undefined) {
      if (!isLeadOrAdmin(coach)) return fail("Only the lead coach can assign coaches.", 403);
      if (body.coachId === null || body.coachId === "") {
        engagement.coachId = null;
      } else {
        if (!Types.ObjectId.isValid(body.coachId)) return fail("Coach not found.", 404);
        const assignee = await User.findById(body.coachId);
        if (!isActiveCoach(assignee)) return fail("Coach not found.", 404);
        engagement.coachId = assignee._id;
      }
    }

    await engagement.save();
    if (justCompleted && engagement.offer === "audit") {
      await sendAuditCompletedEmailIfNeeded(engagement);
    }
    // Brand Build includes Growth Circle months, starting when the programme ends.
    if (justCompleted && engagement.offer === "brand_build" && engagement.growthCircleMonthsIncluded > 0) {
      await grantIncludedCircleMonths(engagement.userId, engagement._id, engagement.growthCircleMonthsIncluded);
    }
    return ok({ engagement: { id: String(engagement._id), status: engagement.status, currentWeek: engagement.currentWeek } });
  } catch (error) {
    return coachRouteError(error);
  }
}
