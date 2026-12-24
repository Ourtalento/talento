import { Types } from "mongoose";
import { audit } from "./audit";
import { sendBrandDoctorMemberEmail, sendBrandDoctorTeamEmail } from "./mailer";
import { TeamActionError } from "./showing-up-admin";
import { BRAND_DOCTOR_TYPES, BrandDoctorForm, BrandDoctorSubmission } from "../models/BrandDoctor";
import { MentorBooking } from "../models/MentorBooking";
import { User } from "../models/User";

/**
 * The Brand Doctor: a short checkup a member fills in from Home. The answers
 * go to the team, and the member books a free call to talk them through.
 * The team edits the questions in the portal.
 */

export type BrandDoctorQuestion = {
  id: string;
  prompt: string;
  help: string;
  type: (typeof BRAND_DOCTOR_TYPES)[number];
  options: string[];
  required: boolean;
};

/** Starter questions, used until the team writes their own. */
export const DEFAULT_QUESTIONS: BrandDoctorQuestion[] = [
  { id: "known-for", prompt: "How clear is what you want to be known for?", help: "1 is not clear at all, 5 is crystal clear.", type: "scale", options: [], required: true },
  { id: "where", prompt: "Where do people find you online today?", help: "Pick all that apply.", type: "multi", options: ["LinkedIn", "Instagram", "X (Twitter)", "TikTok", "YouTube", "My own website", "Nowhere yet"], required: true },
  { id: "posting", prompt: "How often do you post?", help: "", type: "single", options: ["Every day", "A few times a week", "About once a week", "Rarely", "Never"], required: true },
  { id: "blocker", prompt: "What’s holding your brand back most?", help: "", type: "single", options: ["I don’t know what to say", "I don’t have time", "I’m scared to be seen", "I don’t understand the platforms", "I post but nothing happens"], required: true },
  { id: "goal", prompt: "What should your brand do for you in the next 6 months?", help: "", type: "single", options: ["Help me land a job", "Bring me clients", "Grow an audience", "Build credibility", "Something else"], required: true },
  { id: "anything-else", prompt: "Anything else we should know?", help: "Optional.", type: "text", options: [], required: false },
];
export const DEFAULT_INTRO = "Whether you’re a creative, startup founder or small business owner, you’ll answer questions about your brand, your audience, your positioning, your visibility and your current challenges. Our team reviews your answers and sends you personalised feedback and recommendations.";

/** Members get one free Brand Doctor call every 30 days. */
export const FREE_CALL_EVERY_DAYS = 30;

export async function getBrandDoctorForm() {
  const form = await BrandDoctorForm.findOne({ key: "default" }).lean<{ intro?: string; questions?: BrandDoctorQuestion[] }>();
  const questions = form?.questions?.length ? form.questions : DEFAULT_QUESTIONS;
  return { intro: form?.intro || DEFAULT_INTRO, questions };
}

const clean = (value: unknown, max: number) => String(value ?? "").trim().slice(0, max);
const slug = (text: string, i: number) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || `q${i + 1}`;

/** The team saves the question list. */
export async function saveBrandDoctorForm(actor: { _id: Types.ObjectId | string; role: string }, input: Record<string, unknown>) {
  const raw = Array.isArray(input.questions) ? input.questions : [];
  if (!raw.length) throw new TeamActionError("Add at least one question.");
  if (raw.length > 20) throw new TeamActionError("Keep it to 20 questions or fewer.");
  const seen = new Set<string>();
  const questions = raw.map((q: Record<string, unknown>, i: number): BrandDoctorQuestion => {
    const prompt = clean(q.prompt, 200);
    if (!prompt) throw new TeamActionError(`Question ${i + 1} needs some words.`);
    const type = BRAND_DOCTOR_TYPES.includes(q.type as BrandDoctorQuestion["type"]) ? (q.type as BrandDoctorQuestion["type"]) : "text";
    const options = (Array.isArray(q.options) ? q.options : String(q.options ?? "").split("\n")).map((o) => clean(o, 80)).filter(Boolean).slice(0, 12);
    if ((type === "single" || type === "multi") && options.length < 2) throw new TeamActionError(`Question ${i + 1} needs at least two choices.`);
    let id = clean(q.id, 40) || slug(prompt, i);
    while (seen.has(id)) id = `${id}-${i + 1}`;
    seen.add(id);
    return { id, prompt, help: clean(q.help, 200), type, options: type === "single" || type === "multi" ? options : [], required: q.required !== false };
  });
  await BrandDoctorForm.updateOne(
    { key: "default" },
    { $set: { intro: clean(input.intro, 300), questions, updatedBy: actor._id } },
    { upsert: true }
  );
  await audit({ actor, action: "brand_doctor.questions", category: "content", summary: `Saved ${questions.length} Brand Doctor questions`, target: { type: "brand_doctor", id: "default" } });
  return getBrandDoctorForm();
}

/** Checks the answers against the questions and returns them in question order. */
export function readAnswers(questions: BrandDoctorQuestion[], input: unknown) {
  const given = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  return questions.map((q) => {
    const value = given[q.id];
    let answer: string[] = [];
    if (q.type === "multi") answer = (Array.isArray(value) ? value : []).map((v) => String(v)).filter((v) => q.options.includes(v));
    else if (q.type === "single") answer = q.options.includes(String(value ?? "")) ? [String(value)] : [];
    else if (q.type === "scale") {
      const n = Number(value);
      answer = Number.isInteger(n) && n >= 1 && n <= 5 ? [String(n)] : [];
    } else answer = clean(value, 1000) ? [clean(value, 1000)] : [];
    if (q.required && !answer.length) throw new TeamActionError(`Answer “${q.prompt}”.`);
    return { questionId: q.id, prompt: q.prompt, answer };
  });
}

/** Whether the member can book a free Brand Doctor call now. */
export async function freeCallAvailable(userId: Types.ObjectId | string, now = new Date()) {
  const since = new Date(now.getTime() - FREE_CALL_EVERY_DAYS * 86_400_000);
  return !(await MentorBooking.exists({ userId, brandDoctorId: { $ne: null }, status: "booked", createdAt: { $gte: since } }));
}

/** The Brand Doctor mailbox: it gets every checkup and members' replies. */
export function getBrandDoctorEmail() {
  return process.env.BRAND_DOCTOR_EMAIL || "doctor@ourtalento.com";
}

export async function submitBrandDoctor(user: { _id: Types.ObjectId; firstName: string; lastName: string; email: string }, input: Record<string, unknown>) {
  const { questions } = await getBrandDoctorForm();
  const answers = readAnswers(questions, input.answers);
  const submission = await BrandDoctorSubmission.create({ userId: user._id, answers });
  const freeCall = await freeCallAvailable(user._id);
  const inbox = getBrandDoctorEmail();
  try {
    await sendBrandDoctorTeamEmail({
      to: inbox,
      member: { name: `${user.firstName} ${user.lastName}`.trim(), email: user.email },
      answers: answers.map((a) => ({ prompt: a.prompt, answer: a.answer.join(", ") || "-" })),
    });
  } catch (error) {
    console.error("Brand Doctor team email failed", error);
  }
  try {
    await sendBrandDoctorMemberEmail({ email: user.email, firstName: user.firstName, replyTo: inbox, freeCall });
  } catch (error) {
    console.error("Brand Doctor member email failed", error);
  }
  return { id: String(submission._id), freeCall };
}

/** The member's latest checkup, for the app. */
export async function latestSubmission(userId: Types.ObjectId | string) {
  const row = await BrandDoctorSubmission.findOne({ userId }).sort({ createdAt: -1 }).lean<{ _id: Types.ObjectId; createdAt: Date; bookingId?: Types.ObjectId | null }>();
  return row ? { id: String(row._id), submittedAt: row.createdAt.toISOString(), booked: Boolean(row.bookingId) } : null;
}

/** For the portal: newest checkups first, with who sent them. */
export async function listSubmissions(limit = 100) {
  const rows = await BrandDoctorSubmission.find().sort({ createdAt: -1 }).limit(limit).lean<
    { _id: Types.ObjectId; userId: Types.ObjectId; answers: { prompt: string; answer: string[] }[]; status: string; bookingId?: Types.ObjectId | null; teamNote?: string; createdAt: Date }[]
  >();
  const [people, bookings] = await Promise.all([
    User.find({ _id: { $in: rows.map((r) => r.userId) } }, { firstName: 1, lastName: 1, email: 1 }).lean<{ _id: Types.ObjectId; firstName: string; lastName: string; email: string }[]>(),
    MentorBooking.find({ _id: { $in: rows.map((r) => r.bookingId).filter(Boolean) } }, { startsAt: 1, status: 1 }).lean<{ _id: Types.ObjectId; startsAt: Date; status: string }[]>(),
  ]);
  const personOf = new Map(people.map((p) => [String(p._id), p]));
  const bookingOf = new Map(bookings.map((b) => [String(b._id), b]));
  return rows.map((r) => {
    const p = personOf.get(String(r.userId));
    const booking = r.bookingId ? bookingOf.get(String(r.bookingId)) : undefined;
    return {
      id: String(r._id),
      memberId: String(r.userId),
      name: p ? `${p.firstName} ${p.lastName}`.trim() : "Former member",
      email: p?.email ?? "",
      answers: r.answers.map((a) => ({ prompt: a.prompt, answer: a.answer.join(", ") || "-" })),
      status: r.status,
      call: booking && booking.status === "booked" ? booking.startsAt.toISOString() : null,
      teamNote: r.teamNote ?? "",
      createdAt: r.createdAt.toISOString(),
    };
  });
}

export async function markSubmissionSeen(actor: { _id: Types.ObjectId | string; role: string }, id: string, note: unknown) {
  if (!Types.ObjectId.isValid(id)) throw new TeamActionError("Checkup not found.", 404);
  const row = await BrandDoctorSubmission.findByIdAndUpdate(id, { $set: { status: "seen", teamNote: clean(note, 1000) } }, { new: true });
  if (!row) throw new TeamActionError("Checkup not found.", 404);
  await audit({ actor, action: "brand_doctor.seen", category: "content", summary: "Marked a Brand Doctor checkup as seen", target: { type: "brand_doctor", id } });
}
