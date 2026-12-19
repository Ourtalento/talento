import { requireCoach } from "../../../../../../lib/coaching";
import { ok } from "../../../../../../lib/http";
import { addTasksFor, teamRouteError, type TaskInput } from "../../../../../../lib/showing-up-admin";

/** Add tasks for a member on one day: { goalId, day, tasks: [{ title, minutes, tip }] }. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const coach = await requireCoach();
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const tasks = await addTasksFor(coach, id, String(body.goalId ?? ""), String(body.day ?? ""), Array.isArray(body.tasks) ? (body.tasks as TaskInput[]) : []);
    return ok({ added: tasks.length }, 201);
  } catch (error) {
    return teamRouteError(error);
  }
}
