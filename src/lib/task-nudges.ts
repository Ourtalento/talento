import { Types } from "mongoose";
import { DeviceToken } from "../models/DeviceToken";
import { Nudge } from "../models/Nudge";
import { Task } from "../models/Task";
import { User } from "../models/User";
import { sendPushToUser } from "./app-push";
import { addDays, lagosDay } from "./lagos-time";
import { visibleTaskFilter } from "./showing-up";

/**
 * The automatic task pushes. The morning job (7 AM Lagos) sends each member
 * their plan for the day, flags yesterday's unfinished tasks as delayed, and
 * checks in with anyone who has slipped; members with nothing planned get a
 * word of encouragement to set today's goals. Check-ins at 12, 3, 6 and 9 PM
 * nudge anyone with tasks still open, and at 3 PM everyone else gets a second
 * word of encouragement. On New Year's Day everyone hears from us at midnight.
 * Each member's Notifications settings are respected, and a Nudge record
 * stops any push going out twice.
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
  const checkedIn = new Set<string>();
  for (const person of people) {
    const tasks = await tasksFor(person, addDays(today, -14), today);
    const name = person.firstName || "there";

    if (person.reminderPrefs?.streak !== false) {
      const slip = slipMessage(name, tasks, today);
      const gap = slip?.kind === "slipping" ? SLIPPING_GAP_DAYS : QUIET_GAP_DAYS;
      if (slip && !(await sentWithin(person._id, ["slipping", "quiet"], addDays(today, -gap))) && (await claim(person._id, slip.kind, today))) {
        await sendPushToUser(person._id, { title: slip.title, body: slip.body, data: { url: "/goals" } });
        checkIns += 1;
        checkedIn.add(String(person._id));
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

  // Everyone who didn't get a plan above: get up and set today's goals.
  let encouraged = 0;
  for (const person of await pushAudience()) {
    if (checkedIn.has(String(person._id)) || person.reminderPrefs?.morning === false) continue;
    if (!(await claim(person._id, "morning", today))) continue;
    await sendPushToUser(person._id, { ...encouragement("morning", person.firstName || "there", today), data: { url: "/goals" } });
    encouraged += 1;
  }
  return { morningPlans: plans, checkIns, encouraged };
}

/** Members who can get a push: on a phone, not deleted or suspended. */
async function pushAudience(roles: string[] = ["student"]) {
  const ids = await DeviceToken.distinct("userId");
  return User.find(
    { _id: { $in: ids }, role: { $in: roles }, deletedAt: null, suspendedAt: null },
    { firstName: 1, role: 1, reminderPrefs: 1 }
  ).lean<Person[]>();
}

const pick = <T>(list: readonly T[], day: string) => list[Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000) % list.length];

const MORNING_LINES: [string, string][] = [
  ["Rise and shine, {name}", "Set your goals for today, then go and meet them. Small wins add up."],
  ["Good morning, {name}", "A new day, a fresh start. What 1 to 3 things will you get done today? Add them now."],
  ["Today is yours, {name}", "Write down today’s goals before the day runs away, then tick them off one by one."],
  ["Oya, let’s go, {name}", "Get up, plan your day and show up for yourself."],
  ["Morning, {name}", "Your brand grows one day at a time. Set today’s goals and make it count."],
  ["{name}, how will you win today?", "Pick your goals for today and start with the easiest one."],
  ["New day, {name}", "Consistency beats motivation. Set your goals and take the first step."],
];

const AFTERNOON_LINES: [string, string][] = [
  ["Halfway there, {name}", "How are today’s goals going? There’s still time to get one more done."],
  ["Quick check, {name}", "The day isn’t over. Finish one thing you planned this morning."],
  ["Keep going, {name}", "Small steps still count. Do one thing for your goals before evening."],
  ["You’ve got this, {name}", "Give your goals 15 minutes now. Future you will thank you."],
  ["Afternoon push, {name}", "No goals set today? It’s not too late. Add one and get it done."],
  ["Still in the game, {name}?", "Open your Goals and move one forward. Progress over perfection."],
];

/** The daily word of encouragement; New Year's Day gets its own. */
export function encouragement(when: "morning" | "afternoon", name: string, day: string) {
  if (when === "morning" && day.endsWith("-01-01")) {
    return {
      title: `Happy New Year, ${name}!`,
      body: `A new year, a fresh page. Set your first goals for ${day.slice(0, 4)} today and let’s make it your best year yet.`,
    };
  }
  const [title, body] = pick(when === "morning" ? MORNING_LINES : AFTERNOON_LINES, day);
  return { title: title.replace("{name}", name), body };
}

export const CHECK_IN_SLOTS = ["noon", "afternoon", "six", "night"] as const;
export type CheckInSlot = (typeof CHECK_IN_SLOTS)[number];

/** What a check-in says, by time of day. */
export function checkInMessage(slot: CheckInSlot, name: string, open: TaskLite[]) {
  const first = `“${open[0].title}”`;
  const list = `${open.slice(0, 2).map((t) => t.title).join(", ")}${open.length > 2 ? " and more" : ""}`;
  const left = plural(open.length, "task");
  switch (slot) {
    case "noon":
      return {
        title: `${left} still open, ${name}`,
        body: open.length === 1 ? `Midday check: ${first} is waiting. A few minutes now keeps you on track.` : `Midday check: ${list}. Start with one now.`,
      };
    case "afternoon":
      return {
        title: `It’s 3 PM, ${name}`,
        body: open.length === 1 ? `${first} is still open. Pick it up and finish it.` : `${left} left today: ${list}. Pick one and finish it.`,
      };
    case "six":
      return {
        title: `Evening is coming, ${name}`,
        body: open.length === 1 ? `${first} is still open. There’s still time today.` : `${left} still open: ${list}. There’s still time today.`,
      };
    case "night":
      return {
        title: `${left} left today`,
        body:
          open.length === 1
            ? `${first} is still open. A few minutes now keeps your streak alive.`
            : `Still open: ${list}. Finish strong tonight.`,
      };
  }
}

/**
 * The check-ins at 12, 3, 6 and 9 PM: a push to anyone with tasks still open
 * today. At 3 PM, everyone else gets a word of encouragement instead.
 */
export async function sendCheckIns(slot: CheckInSlot, now = new Date()) {
  const today = lagosDay(now);
  let sent = 0;
  const reached = new Set<string>();
  for (const person of await membersWithTasks(today, today)) {
    if (person.reminderPrefs?.evening === false) continue;
    const open = (await tasksFor(person, today, today)).filter((t) => !t.done);
    if (!open.length) continue;
    reached.add(String(person._id));
    if (!(await claim(person._id, slot, today))) continue;
    await sendPushToUser(person._id, { ...checkInMessage(slot, person.firstName || "there", open), data: { url: "/goals" } });
    sent += 1;
  }

  let encouraged = 0;
  if (slot === "afternoon") {
    for (const person of await pushAudience()) {
      if (reached.has(String(person._id)) || person.reminderPrefs?.morning === false) continue;
      if (!(await claim(person._id, "afternoon", today))) continue;
      await sendPushToUser(person._id, { ...encouragement("afternoon", person.firstName || "there", today), data: { url: "/goals" } });
      encouraged += 1;
    }
  }
  return { checkIns: sent, encouraged };
}

/** Midnight on New Year's Day: a greeting to everyone on the app. Does nothing on other days. */
export async function sendNewYearGreeting(now = new Date()) {
  const today = lagosDay(now);
  if (!today.endsWith("-01-01")) return { greeted: 0 };
  const year = today.slice(0, 4);
  let greeted = 0;
  for (const person of await pushAudience(["student", "admin", "coach", "mentor", "manager", "support"])) {
    if (!(await claim(person._id, "new-year", today))) continue;
    await sendPushToUser(person._id, {
      title: "Happy New Year from Ourtalento!",
      body: `Cheers to ${year}, ${person.firstName || "friend"}! Thank you for showing up with us. This year, we grow together.`,
      data: { url: "/home" },
    });
    greeted += 1;
  }
  return { greeted };
}

