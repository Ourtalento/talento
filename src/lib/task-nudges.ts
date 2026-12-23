import { Types } from "mongoose";
import { Nudge } from "../models/Nudge";
import { Task } from "../models/Task";
import { User } from "../models/User";
import { sendPushToUser } from "./app-push";
import { addDays, lagosDay } from "./lagos-time";
import { visibleTaskFilter } from "./showing-up";

/**
 * The automatic task pushes. The morning job (7 AM Lagos) sends each member
 * their plan for the day, flags yesterday's unfinished tasks as delayed, and
 * checks in with anyone who has slipped. The evening job (8 PM) nudges anyone
 * with tasks still open. Each member's Notifications settings are respected,
 * and a Nudge record stops any push going out twice.
 */

type TaskLite = { _id: unknown; title: string; day: string; done: boolean; startTime?: string | null; dueTime?: string | null };
type Person = {
  _id: Types.ObjectId;
  firstName: string;
  role?: string;
  reminderPrefs?: { morning?: boolean | null; evening?: boolean | null; streak?: boolean | null } | null;
};

const SLIPPING_GAP_DAYS = 7;
const QUIET_GAP_DAYS = 4;

/** Claims a nudge; false when it was already sent. */
async function claim(userId: Types.ObjectId, kind: string, day: string) {
  try {
    await Nudge.create({ userId, kind, day });
    return true;
  } catch {
    return false;
  }
}

async function sentWithin(userId: Types.ObjectId, kinds: string[], fromDay: string) {
  return !!(await Nudge.exists({ userId, kind: { $in: kinds }, day: { $gte: fromDay } }));
}

/** "10:00" → "10 AM". */
function clock(time: string) {
  const [h, m] = time.split(":").map(Number);
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Members with tasks in the window, with the tasks they can see. */
async function membersWithTasks(from: string, to: string) {
  const ids = await Task.distinct("userId", { day: { $gte: from, $lte: to } });
  const people = await User.find(
    { _id: { $in: ids }, role: "student", deletedAt: null, suspendedAt: null },
    { firstName: 1, role: 1, reminderPrefs: 1, coachActive: 1 }
  ).lean<Person[]>();
  return people;
}

async function tasksFor(person: Person, from: string, to: string) {
  const filter = await visibleTaskFilter(person as never);
  return Task.find({ userId: person._id, day: { $gte: from, $lte: to }, ...filter }, { title: 1, day: 1, done: 1, startTime: 1, dueTime: 1 })
    .sort({ day: 1, startTime: 1, position: 1 })
    .lean<TaskLite[]>();
}

/** What a member hears in the morning, or null when there's nothing to say. */
export function morningMessage(name: string, today: TaskLite[], missedYesterday: number) {
  const open = today.filter((t) => !t.done);
  if (!open.length && !missedYesterday) return null;
  const first = open.find((t) => t.startTime) ?? open[0];
  const firstLine = first ? `First up: ${first.title}${first.startTime ? ` at ${clock(first.startTime)}` : ""}.` : "";
  if (missedYesterday) {
    return {
      title: `${plural(missedYesterday, "task")} from yesterday ${missedYesterday === 1 ? "is" : "are"} delayed`,
      body: open.length
        ? `Morning ${name}. Catch up, then you have ${plural(open.length, "task")} today. ${firstLine}`
        : `Morning ${name}. Pick ${missedYesterday === 1 ? "it" : "them"} up today, a few minutes is enough.`,
    };
  }
  return { title: `Good morning ${name}`, body: `You have ${plural(open.length, "task")} today. ${firstLine}`.trim() };
}

/**
 * Consistent the week before last, now well off the pace: a personal check-in.
 * Gone quiet (tasks but nothing done for three days): encouragement to restart.
 */
export function slipMessage(name: string, tasks: TaskLite[], today: string) {
  const inRange = (from: number, to: number) => tasks.filter((t) => t.day >= addDays(today, from) && t.day <= addDays(today, to));
  const rate = (list: TaskLite[]) => (list.length ? list.filter((t) => t.done).length / list.length : null);
  const before = inRange(-14, -8);
  const recent = inRange(-7, -1);
  const lastThree = inRange(-3, -1);
  const beforeRate = rate(before);
  const recentRate = rate(recent);

  if (before.length >= 3 && recent.length >= 3 && beforeRate !== null && recentRate !== null && beforeRate >= 0.7 && recentRate < 0.4) {
    return {
      kind: "slipping" as const,
      title: `Hi ${name}, is everything okay?`,
      body: "You were so consistent until last week. Is something wrong? Get back in the game today. You can do this, and your coach is one message away.",
    };
  }
  if (lastThree.length >= 2 && lastThree.every((t) => !t.done)) {
    return {
      kind: "quiet" as const,
      title: `We miss you, ${name}`,
      body: "Your tasks have been waiting for a few days. Start with just one today. Small steps still count.",
    };
  }
  return null;
}

export async function sendMorningNudges(now = new Date()) {
  const today = lagosDay(now);
  const people = await membersWithTasks(addDays(today, -14), today);
  let plans = 0;
  let checkIns = 0;
  for (const person of people) {
    const tasks = await tasksFor(person, addDays(today, -14), today);
    const name = person.firstName || "there";

    if (person.reminderPrefs?.streak !== false) {
      const slip = slipMessage(name, tasks, today);
      const gap = slip?.kind === "slipping" ? SLIPPING_GAP_DAYS : QUIET_GAP_DAYS;
      if (slip && !(await sentWithin(person._id, ["slipping", "quiet"], addDays(today, -gap))) && (await claim(person._id, slip.kind, today))) {
        await sendPushToUser(person._id, { title: slip.title, body: slip.body, data: { url: "/goals" } });
        checkIns += 1;
        continue; // One push in the morning is enough.
      }
    }

    if (person.reminderPrefs?.morning === false) continue;
    const yesterday = addDays(today, -1);
    const missed = tasks.filter((t) => t.day === yesterday && !t.done).length;
    const message = morningMessage(name, tasks.filter((t) => t.day === today), missed);
    if (!message || !(await claim(person._id, "morning", today))) continue;
    await sendPushToUser(person._id, { ...message, data: { url: "/home" } });
    plans += 1;
  }
  return { morningPlans: plans, checkIns };
}

export async function sendEveningNudges(now = new Date()) {
  const today = lagosDay(now);
  const people = await membersWithTasks(today, today);
  let sent = 0;
  for (const person of people) {
    if (person.reminderPrefs?.evening === false) continue;
    const open = (await tasksFor(person, today, today)).filter((t) => !t.done);
    if (!open.length || !(await claim(person._id, "evening", today))) continue;
    await sendPushToUser(person._id, {
      title: `${plural(open.length, "task")} left today`,
      body:
        open.length === 1
          ? `“${open[0].title}” is still open. A few minutes now keeps your streak alive.`
          : `Still open: ${open.slice(0, 2).map((t) => t.title).join(", ")}${open.length > 2 ? " and more" : ""}. Finish strong tonight.`,
      data: { url: "/home" },
    });
    sent += 1;
  }
  return { eveningNudges: sent };
}
