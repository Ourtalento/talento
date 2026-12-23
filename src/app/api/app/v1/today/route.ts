import { requireAppUser } from "../../../../../lib/app-auth";
import { handleAppError } from "../../../../../lib/app-http";
import { lagosDay } from "../../../../../lib/lagos-time";
import { getProgress } from "../../../../../lib/progress";
import { toProofView } from "../../../../../lib/proofs";
import { getActiveGoal, toAppGoal, toAppTask, visibleTaskFilter } from "../../../../../lib/showing-up";
import { ok } from "../../../../../lib/http";
import { ProofSubmission } from "../../../../../models/ProofSubmission";
import { Task } from "../../../../../models/Task";

export const dynamic = "force-dynamic";

/** Everything Home needs in one call: the goal, today's tasks, streak, score, tracker and today's proof. */
export async function GET(request: Request) {
  try {
    const user = await requireAppUser(request);
    const day = lagosDay();
    const visible = await visibleTaskFilter(user);
    const [goal, tasks, progress, proof] = await Promise.all([
      getActiveGoal(user._id),
      Task.find({ userId: user._id, day, ...visible }).sort({ position: 1, createdAt: 1 }),
      getProgress(user._id),
      ProofSubmission.findOne({ userId: user._id, day }),
    ]);
    return ok({
      day,
      goal: goal ? toAppGoal(goal.toObject()) : null,
      tasks: tasks.map((t) => toAppTask(t.toObject())),
      progress,
      proof: proof ? toProofView(proof.toObject()) : null,
    });
  } catch (error) {
    return handleAppError(error);
  }
}
