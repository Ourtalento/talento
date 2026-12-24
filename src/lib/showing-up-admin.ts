import { getCircleAccess, isLapsed } from "./circle";
import { MAX_ACTIVE_GOALS, hasRoomForGoal } from "./goal-limit";
import { CIRCLE_GRACE_DAYS } from "./circle-grace";
import { Types } from "mongoose";
import { Goal } from "../models/Goal";
import { ProofSubmission } from "../models/ProofSubmission";
import { Task } from "../models/Task";
import { User } from "../models/User";
import { sendPushToUser } from "./app-push";
import { isLeadOrAdmin } from "./coaching";
import { coachRouteError } from "./coach-route";
import { fail } from "./http";
import { addDays, isValidDay, lagosDay } from "./lagos-time";
import { menteeIdsOf, readTimeRange } from "./showing-up";
import { awardForProof } from "./points-earning";

/**
 * The team side of "showing up": goals and tasks for members, proof review and
 * check-in replies. Admins and the lead coach can act for anyone; other coaches
 * only for their mentees.
 */

export class TeamActionError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

export function teamRouteError(error: unknown) {
  if (error instanceof TeamActionError) return fail(error.message, error.status);
  return coachRouteError(error);
}

type Coach = { _id: Types.ObjectId | string; role: string; isLeadCoach?: boolean | null; firstName?: string };

/** Mongo filter for the members this coach may manage. */
export async function memberScope(coach: Coach): Promise<Record<string, unknown>> {
  if (isLeadOrAdmin(coach)) return {};
  return { _id: { $in: (await menteeIdsOf(coach._id)).map((id) => new Types.ObjectId(id)) } };
}

export async function canManageMember(coach: Coach, userId: string) {
  if (!Types.ObjectId.isValid(userId)) return false;
  if (isLeadOrAdmin(coach)) return true;
  return (await menteeIdsOf(coach._id)).includes(userId);
}

export async function requireMember(coach: Coach, userId: string) {
  if (!(await canManageMember(coach, userId))) throw new TeamActionError("Member not found.", 404);
  const member = await User.findById(userId);
  if (!member) throw new TeamActionError("Member not found.", 404);
  return member;
}

/** Team members act as "the team"; other coaches as the member's mentor. */
export function authorFor(coach: Coach) {
  return { kind: isLeadOrAdmin(coach) ? ("team" as const) : ("mentor" as const), userId: coach._id };
}

export type TaskInput = { title: string; minutes?: number; tip?: string; startTime?: unknown; dueTime?: unknown; details?: unknown };

function cleanTask(input: TaskInput) {
  const title = String(input.title ?? "").trim().slice(0, 200);
  if (!title) throw new TeamActionError("Every task needs a title.");
  const minutes = Number(input.minutes ?? 30);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 480) throw new TeamActionError(`“${title}”: minutes must be 1 to 480.`);
  let times: { startTime: string | null; dueTime: string | null };
  try {
    times = readTimeRange(input.startTime, input.dueTime);
  } catch (error) {
    throw new TeamActionError(`“${title}”: ${error instanceof Error ? error.message : "check the times."}`);
  }
  return {
    title,
    minutes,
    tip: String(input.tip ?? "").trim().slice(0, 300),
    details: String(input.details ?? "").trim().slice(0, 2000),
    ...times,
  };
}

export async function createGoalFor(
  coach: Coach,
  memberId: string,
  input: { title?: unknown; timeframeMonths?: unknown; focus?: unknown }
) {
  await requireMember(coach, memberId);
  const title = String(input.title ?? "").trim().slice(0, 200);
  if (!title) throw new TeamActionError("Give the goal a title.");
  if (!(await hasRoomForGoal(memberId))) {
    throw new TeamActionError(`They already have ${MAX_ACTIVE_GOALS} goals on the go. Add the tasks to one of those, or ask them to finish or archive one.`, 409);
  }
  const months = Number(input.timeframeMonths ?? 3);
  const goal = await Goal.create({
    userId: memberId,
    title,
    focus: String(input.focus ?? "").trim().slice(0, 60),
    timeframeMonths: Number.isInteger(months) && months >= 1 && months <= 24 ? months : 3,
    createdBy: authorFor(coach),
  });
  await sendPushToUser(memberId, {
    title: "A new goal from your coach",
    body: title,
    data: { url: "/goals" },
  });
  return goal;
}

/** Adds tasks for one member on one day, after any they already have, and tells them. */
export async function addTasksFor(coach: Coach, memberId: string, goalId: string, day: string, inputs: TaskInput[], { notify = true } = {}) {
  const member = await requireMember(coach, memberId);
  // Team tasks close 10 days after a Growth Circle membership ends. Mentors can still set tasks from their calls.
  if (authorFor(coach).kind === "team" && isLapsed(await getCircleAccess(member as Parameters<typeof getCircleAccess>[0]))) {
    throw new TeamActionError(`${member.firstName}’s Growth Circle membership ended over ${CIRCLE_GRACE_DAYS} days ago, so the team can’t set them tasks until they renew.`, 409);
  }
  if (!isValidDay(day) || day < addDays(lagosDay(), -1)) throw new TeamActionError("Pick today or a later day.");
  if (!inputs.length) throw new TeamActionError("Add at least one task.");
  if (inputs.length > 20) throw new TeamActionError("Add up to 20 tasks at a time.");
  const goal = Types.ObjectId.isValid(goalId) ? await Goal.findOne({ _id: goalId, userId: memberId }) : null;
  if (!goal) throw new TeamActionError("Choose one of the member's goals.", 404);

  const cleaned = inputs.map(cleanTask);
  const start = await Task.countDocuments({ userId: memberId, day });
  const author = authorFor(coach);
  const tasks = await Task.insertMany(
    cleaned.map((task, i) => ({ ...task, userId: memberId, goalId: goal._id, day, position: start + i, createdBy: author }))
  );

  if (notify) await notifyNewTasks(coach, memberId, day, tasks.length);
  return tasks;
}

async function notifyNewTasks(coach: Coach, memberId: string, day: string, count: number) {
  const who = authorFor(coach).kind === "mentor" ? (coach.firstName ?? "Your mentor") : "The Ourtalento team";
  const when = day === lagosDay() ? "today" : day === addDays(lagosDay(), 1) ? "tomorrow" : `on ${day}`;
  await sendPushToUser(memberId, {
    title: count === 1 ? "New task added" : `${count} new tasks added`,
    body: `${who} added ${count === 1 ? "a task" : `${count} tasks`} for ${when}.`,
    data: { url: "/goals" },
  });
}

/**
 * Reads a spreadsheet saved as CSV with the columns email, goal, day, title,
 * and optionally minutes, tip, start, end (times like 09:00) and details. A goal that doesn't exist yet for
 * that member is created. Bad rows are reported and skipped; good rows are
 * added. Each member gets one push.
 */
export async function importTasksCsv(coach: Coach, csv: string) {
  const rows = parseCsv(csv);
  if (rows.length < 2) throw new TeamActionError("The file has no rows under the header.");
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const col = (name: string) => header.indexOf(name);
  for (const required of ["email", "goal", "day", "title"]) {
    if (col(required) < 0) throw new TeamActionError(`The header row needs a “${required}” column.`);
  }
  if (rows.length > 1001) throw new TeamActionError("Import up to 1,000 tasks at a time.");

  const errors: { row: number; message: string }[] = [];
  const groups = new Map<string, { memberId: string; goalId: string; day: string; tasks: TaskInput[] }>();
  const memberCache = new Map<string, string | null>();
  const goalCache = new Map<string, string>();

  for (let i = 1; i < rows.length; i += 1) {
    const row = rows[i];
    if (row.every((cell) => !cell.trim())) continue;
    const get = (name: string) => (col(name) >= 0 ? (row[col(name)] ?? "").trim() : "");
    try {
      const email = get("email").toLowerCase();
      if (!memberCache.has(email)) {
        const user = await User.findOne({ email }, { _id: 1 });
        memberCache.set(email, user && (await canManageMember(coach, String(user._id))) ? String(user._id) : null);
      }
      const memberId = memberCache.get(email);
      if (!memberId) throw new TeamActionError(`No member you look after has the email “${email}”.`);

      const day = normaliseDay(get("day"));
      if (!day || day < lagosDay()) throw new TeamActionError(`“${get("day")}” isn’t today or a later date (use YYYY-MM-DD).`);

      const goalTitle = get("goal");
      if (!goalTitle) throw new TeamActionError("The goal is empty.");
      const goalKey = `${memberId}:${goalTitle.toLowerCase()}`;
      if (!goalCache.has(goalKey)) {
        const existing = await Goal.findOne({ userId: memberId, status: "active", title: new RegExp(`^${escapeRegExp(goalTitle)}$`, "i") });
        if (!existing && !(await hasRoomForGoal(memberId))) {
          throw new TeamActionError(`They already have ${MAX_ACTIVE_GOALS} goals on the go, and “${goalTitle}” isn’t one of them. Use one of their goals.`);
        }
        const goal = existing ?? (await Goal.create({ userId: memberId, title: goalTitle.slice(0, 200), createdBy: authorFor(coach) }));
        goalCache.set(goalKey, String(goal._id));
      }
      const goalId = goalCache.get(goalKey) as string;

      const task = cleanTask({
        title: get("title"),
        minutes: get("minutes") ? Number(get("minutes")) : 30,
        tip: get("tip"),
        startTime: normaliseTime(get("start")),
        dueTime: normaliseTime(get("end")),
        details: get("details"),
      });
      const key = `${memberId}:${goalId}:${day}`;
      const group = groups.get(key) ?? { memberId, goalId, day, tasks: [] };
      group.tasks.push(task);
      groups.set(key, group);
    } catch (error) {
      errors.push({ row: i + 1, message: error instanceof Error ? error.message : "Couldn’t read this row." });
    }
  }

  let added = 0;
  const counts = new Map<string, { day: string; count: number }>();
  for (const group of groups.values()) {
    let groupAdded = 0;
    try {
      for (let i = 0; i < group.tasks.length; i += 20) {
        const created = await addTasksFor(coach, group.memberId, group.goalId, group.day, group.tasks.slice(i, i + 20), { notify: false });
        groupAdded += created.length;
      }
    } catch (error) {
      // e.g. a lapsed member: report it and carry on with everyone else.
      if (!(error instanceof TeamActionError)) throw error;
      if (!errors.some((e) => e.message === error.message)) errors.push({ row: 0, message: error.message });
    }
    if (!groupAdded) continue;
    added += groupAdded;
    const seen = counts.get(group.memberId);
    counts.set(group.memberId, { day: seen && seen.day < group.day ? seen.day : group.day, count: (seen?.count ?? 0) + groupAdded });
  }
  for (const [memberId, { day, count }] of counts) await notifyNewTasks(coach, memberId, day, count);

  return { added, members: counts.size, errors };
}

/** "9:00", "09:00" or "17:30" → "HH:mm"; anything else is passed on to be refused. */
function normaliseTime(value: string) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value);
  return match ? `${match[1].padStart(2, "0")}:${match[2]}` : value;
}

function normaliseDay(value: string) {
  if (isValidDay(value as unknown)) return value;
  // Spreadsheets often save dates as DD/MM/YYYY.
  const match = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return null;
  const day = `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`;
  return isValidDay(day) ? day : null;
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Minimal CSV reader: commas, quoted fields with "" escapes, CRLF or LF. */
export function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const input = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"' && input[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && input[i + 1] === "\n") i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

/** Approve a day's proof, or ask for more with feedback. The member gets a push either way. */
export async function reviewProof(coach: Coach, proofId: string, action: unknown, feedbackInput: unknown) {
  if (!Types.ObjectId.isValid(proofId)) throw new TeamActionError("Submission not found.", 404);
  const proof = await ProofSubmission.findById(proofId);
  if (!proof || !(await canManageMember(coach, String(proof.userId)))) throw new TeamActionError("Submission not found.", 404);
  if (proof.status !== "in_review") throw new TeamActionError("This one has already been reviewed.", 409);

  const feedback = String(feedbackInput ?? "").trim().slice(0, 1000);
  if (action === "approve") {
    proof.status = "approved";
  } else if (action === "request_changes") {
    if (!feedback) throw new TeamActionError("Say what else you need to see.");
    proof.status = "changes_requested";
  } else {
    throw new TeamActionError("Choose approve or ask for more.");
  }
  proof.feedback = feedback;
  proof.reviewedBy = coach._id;
  proof.reviewedAt = new Date();
  await proof.save();
  if (proof.status === "approved") await awardForProof(proof.userId, proof._id);

  await sendPushToUser(String(proof.userId), {
    title: proof.status === "approved" ? "Proof approved" : "Your coach needs a bit more",
    body:
      proof.status === "approved"
        ? feedback || "Nice work. Your day is confirmed."
        : feedback,
    data: { url: "/goals" },
  });
  return proof;
}
