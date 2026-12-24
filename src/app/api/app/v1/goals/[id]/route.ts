import { Types } from "mongoose";
import { GOAL_LIMIT_MESSAGE, hasRoomForGoal } from "../../../../../../lib/goal-limit";
import { AppApiError, requireAppUser } from "../../../../../../lib/app-auth";
import { handleAppError, readJson } from "../../../../../../lib/app-http";
import { ok } from "../../../../../../lib/http";
import { toAppGoal } from "../../../../../../lib/showing-up";
import { Goal } from "../../../../../../models/Goal";

export const dynamic = "force-dynamic";

/** Rename a goal, or mark it completed or archived. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAppUser(request);
    const { id } = await params;
    if (!Types.ObjectId.isValid(id)) throw new AppApiError("Goal not found.", 404);
    const goal = await Goal.findOne({ _id: id, userId: user._id });
    if (!goal) throw new AppApiError("Goal not found.", 404);

    const body = await readJson(request);
    if ("title" in body) {
      const title = typeof body.title === "string" ? body.title.trim().slice(0, 200) : "";
      if (!title) throw new AppApiError("A goal needs a title.", 400);
      goal.title = title;
    }
    if ("status" in body) {
      if (!["active", "completed", "archived"].includes(String(body.status))) throw new AppApiError("Unknown status.", 400);
      // Reopening an old goal counts towards the limit too.
      if (body.status === "active" && goal.status !== "active" && !(await hasRoomForGoal(user._id))) {
        throw new AppApiError(GOAL_LIMIT_MESSAGE, 409);
      }
      goal.status = body.status;
    }
    await goal.save();
    return ok({ goal: toAppGoal(goal.toObject()) });
  } catch (error) {
    return handleAppError(error);
  }
}
