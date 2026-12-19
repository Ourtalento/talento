import { Types } from "mongoose";
import { requireCoach } from "../../../../../lib/coaching";
import { ok } from "../../../../../lib/http";
import { canManageMember, teamRouteError, TeamActionError } from "../../../../../lib/showing-up-admin";
import { Task } from "../../../../../models/Task";

/** Remove a task the team or a mentor added. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const coach = await requireCoach();
    const { id } = await params;
    const task = Types.ObjectId.isValid(id) ? await Task.findById(id) : null;
    if (!task || !(await canManageMember(coach, String(task.userId)))) throw new TeamActionError("Task not found.", 404);
    if (task.createdBy?.kind === "user") throw new TeamActionError("Members’ own tasks are theirs to remove.", 403);
    await task.deleteOne();
    return ok({ deleted: true });
  } catch (error) {
    return teamRouteError(error);
  }
}
