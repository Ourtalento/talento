import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import { Types } from "mongoose";
import { getCircleAccess } from "./circle";
import { getProgress } from "./progress";
import { Community } from "../models/Community";
import { Goal } from "../models/Goal";
import { MentorBooking } from "../models/MentorBooking";
import { ProofSubmission } from "../models/ProofSubmission";
import { Task } from "../models/Task";
import { User } from "../models/User";
import { WeeklyCheckIn } from "../models/WeeklyCheckIn";

/**
 * A member's logbook: one PDF with who they are, their goals, how they showed
 * up month by month, the proof they uploaded, their weekly check-ins and the
 * calls they had. Proof files themselves aren't inside (they're deleted after
 * review), only the record of each upload.
 */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
const dateOf = (value: Date | string | null | undefined) => (value ? day(new Date(value).toISOString()) : "");
const monthLabel = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;

const MOOD: Record<string, string> = { rough: "Rough", meh: "Meh", okay: "Okay", good: "Good", great: "Great" };
const PROOF: Record<string, string> = { in_review: "In review", approved: "Approved", changes_requested: "Changes asked" };

export async function collectLogbook(userId: Types.ObjectId | string, now = new Date()) {
  const user = await User.findById(userId).lean<{
    _id: Types.ObjectId;
    firstName: string;
    lastName: string;
    email: string;
    username?: string;
    city?: string;
    communitySlug?: string | null;
    pointsBalance?: number;
    createdAt?: Date;
    role: string;
  }>();
  if (!user) return null;
  const since = new Date(now.getTime() - 365 * 86_400_000);
  const sinceDay = since.toISOString().slice(0, 10);

  const [access, progress, community, goals, tasks, proofs, checkIns, calls] = await Promise.all([
    getCircleAccess(user as Parameters<typeof getCircleAccess>[0]),
    getProgress(user._id, now),
    user.communitySlug ? Community.findOne({ slug: user.communitySlug }, { name: 1 }).lean<{ name: string }>() : null,
    Goal.find({ userId: user._id }).sort({ createdAt: 1 }).lean<
      { _id: Types.ObjectId; title: string; status: string; timeframeMonths?: number; createdAt: Date; milestones?: { month: number; title: string }[] }[]
    >(),
    Task.find({ userId: user._id, day: { $gte: sinceDay } }, { goalId: 1, day: 1, done: 1 }).lean<{ goalId: Types.ObjectId; day: string; done: boolean }[]>(),
    ProofSubmission.find({ userId: user._id, createdAt: { $gte: since } }).sort({ createdAt: 1 }).lean<
      { day: string; files: unknown[]; note?: string; status: string; feedback?: string }[]
    >(),
    WeeklyCheckIn.find({ userId: user._id, createdAt: { $gte: since } }).sort({ weekOf: 1 }).lean<
      { weekOf: string; mood: string; energy: string; wins?: string; blockers?: string; coachReply?: string }[]
    >(),
    MentorBooking.find({ userId: user._id, status: "booked", startsAt: { $gte: since, $lte: now } }).sort({ startsAt: 1 }).lean<
      { mentorId: Types.ObjectId; minutes: number; startsAt: Date; kickoff?: boolean; actionItems?: string[] }[]
    >(),
  ]);
  const mentors = await User.find({ _id: { $in: calls.map((c) => c.mentorId) } }, { firstName: 1, lastName: 1 }).lean<
    { _id: Types.ObjectId; firstName: string; lastName: string }[]
  >();
  const mentorName = new Map(mentors.map((m) => [String(m._id), `${m.firstName} ${m.lastName}`.trim()]));

  // Month by month: tasks planned and done, and days with at least one task done.
  const byMonth = new Map<string, { planned: number; done: number; days: Set<string> }>();
  for (const t of tasks) {
    const key = t.day.slice(0, 7);
    const row = byMonth.get(key) ?? { planned: 0, done: 0, days: new Set<string>() };
    row.planned += 1;
    if (t.done) {
      row.done += 1;
      row.days.add(t.day);
    }
    byMonth.set(key, row);
  }
  const months = [...byMonth.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, row]) => ({ month: monthLabel(key), planned: row.planned, done: row.done, daysShowedUp: row.days.size }));

  const taskCounts = new Map<string, { planned: number; done: number }>();
  for (const t of tasks) {
    const row = taskCounts.get(String(t.goalId)) ?? { planned: 0, done: 0 };
    row.planned += 1;
    if (t.done) row.done += 1;
    taskCounts.set(String(t.goalId), row);
  }

  return {
    member: {
      name: `${user.firstName} ${user.lastName}`.trim(),
      username: user.username ?? "",
      email: user.email,
      city: user.city ?? "",
      community: community?.name ?? "",
      memberSince: dateOf(user.createdAt),
      membership: access.hasAccess ? (access.accessEndsAt ? `Active until ${dateOf(access.accessEndsAt)}` : "Active") : "Not active",
    },
    glance: {
      growthScore: progress.score,
      streakDays: progress.streakDays,
      points: user.pointsBalance ?? 0,
      tasksDone: tasks.filter((t) => t.done).length,
      daysShowedUp: new Set(tasks.filter((t) => t.done).map((t) => t.day)).size,
      proofs: proofs.length,
      calls: calls.length,
    },
    goals: goals.map((g) => ({
      title: g.title,
      status: g.status === "active" ? "Active" : g.status === "completed" ? "Completed" : "Archived",
      started: dateOf(g.createdAt),
      timeframe: g.timeframeMonths ? `${g.timeframeMonths} months` : "",
      tasks: taskCounts.get(String(g._id)) ?? { planned: 0, done: 0 },
      milestones: (g.milestones ?? []).map((m) => `Month ${m.month}: ${m.title}`),
    })),
    months,
    proofs: proofs.map((p) => ({
      day: day(p.day),
      files: p.files.length,
      note: p.note ?? "",
      status: PROOF[p.status] ?? p.status,
      feedback: p.feedback ?? "",
    })),
    checkIns: checkIns.map((c) => ({
      week: day(c.weekOf),
      mood: MOOD[c.mood] ?? c.mood,
      energy: c.energy,
      wins: c.wins ?? "",
      blockers: c.blockers ?? "",
      reply: c.coachReply ?? "",
    })),
    calls: calls.map((c) => ({
      day: dateOf(c.startsAt),
      mentor: mentorName.get(String(c.mentorId)) ?? "Mentor",
      minutes: c.minutes,
      kickoff: Boolean(c.kickoff),
      actionItems: c.actionItems ?? [],
    })),
    generated: dateOf(now),
  };
}
export type Logbook = NonNullable<Awaited<ReturnType<typeof collectLogbook>>>;

// ---------------------------------------------------------------- PDF

// The built-in PDF fonts only cover Western European letters: swap the common
// typographic characters and drop anything else (emoji and so on).
const REPLACE: Record<string, string> = {
  "\u2018": "'",
  "\u2019": "'",
  "\u201C": '"',
  "\u201D": '"',
  "\u2013": "-",
  "\u2014": "-",
  "\u2026": "...",
  "\u20A6": "NGN ",
  "\u00A0": " ",
};
const SWAP = /[\u2018\u2019\u201C\u201D\u2013\u2014\u2026\u20A6\u00A0]/g;
// Anything outside printable Latin-1, keeping tabs and new lines.
const UNPRINTABLE = new RegExp("[^\\t\\n\\u0020-\\u007E\\u00A1-\\u00FF]", "g");
export function pdfSafe(text: string) {
  return text
    .replace(SWAP, (c) => REPLACE[c] ?? "")
    .replace(UNPRINTABLE, "")
    .replace(/\r/g, "");
}

const ORANGE = rgb(1, 0.455, 0.165);
const INK = rgb(0.09, 0.09, 0.09);
const GREY = rgb(0.42, 0.42, 0.4);
const LINE = rgb(0.88, 0.87, 0.85);
const PAGE = { width: 595.28, height: 841.89, margin: 48 };

class Writer {
  page!: PDFPage;
  y = 0;
  pages: PDFPage[] = [];
  constructor(
    private doc: PDFDocument,
    private regular: PDFFont,
    private bold: PDFFont
  ) {
    this.addPage();
  }
  get width() {
    return PAGE.width - PAGE.margin * 2;
  }
  addPage() {
    this.page = this.doc.addPage([PAGE.width, PAGE.height]);
    this.pages.push(this.page);
    this.y = PAGE.height - PAGE.margin;
  }
  ensure(space: number) {
    if (this.y - space < PAGE.margin + 20) this.addPage();
  }
  wrap(text: string, size: number, font: PDFFont, width = this.width) {
    const lines: string[] = [];
    for (const paragraph of pdfSafe(text).split("\n")) {
      let line = "";
      for (const word of paragraph.split(/\s+/).filter(Boolean)) {
        const next = line ? `${line} ${word}` : word;
        if (font.widthOfTextAtSize(next, size) <= width) line = next;
        else {
          if (line) lines.push(line);
          line = word;
        }
      }
      lines.push(line);
    }
    return lines;
  }
  text(text: string, { size = 10, bold = false, color = INK, indent = 0, gap = 4 } = {}) {
    const font = bold ? this.bold : this.regular;
    for (const line of this.wrap(text, size, font, this.width - indent)) {
      this.ensure(size + gap);
      this.y -= size;
      this.page.drawText(line, { x: PAGE.margin + indent, y: this.y, size, font, color });
      this.y -= gap;
    }
  }
  heading(text: string) {
    this.ensure(48);
    this.y -= 18;
    this.page.drawRectangle({ x: PAGE.margin, y: this.y - 4, width: 4, height: 18, color: ORANGE });
    this.page.drawText(pdfSafe(text), { x: PAGE.margin + 12, y: this.y, size: 15, font: this.bold, color: INK });
    this.y -= 16;
  }
  rule() {
    this.ensure(10);
    this.y -= 4;
    this.page.drawLine({ start: { x: PAGE.margin, y: this.y }, end: { x: PAGE.margin + this.width, y: this.y }, thickness: 0.6, color: LINE });
    this.y -= 8;
  }
  /** A row of label/value boxes. */
  stats(items: [string, string][]) {
    const gap = 8;
    const w = (this.width - gap * (items.length - 1)) / items.length;
    this.ensure(56);
    const top = this.y - 4;
    items.forEach(([label, value], i) => {
      const x = PAGE.margin + i * (w + gap);
      this.page.drawRectangle({ x, y: top - 48, width: w, height: 48, color: rgb(0.97, 0.96, 0.94) });
      this.page.drawText(pdfSafe(value), { x: x + 10, y: top - 24, size: 16, font: this.bold, color: INK });
      this.page.drawText(pdfSafe(label), { x: x + 10, y: top - 40, size: 8, font: this.regular, color: GREY });
    });
    this.y = top - 60;
  }
  table(head: string[], rows: string[][], widths: number[]) {
    const total = widths.reduce((a, b) => a + b, 0);
    const cols = widths.map((w) => (w / total) * this.width);
    const drawRow = (cells: string[], bold: boolean) => {
      const font = bold ? this.bold : this.regular;
      const wrapped = cells.map((c, i) => this.wrap(c, 9, font, cols[i] - 8));
      const height = Math.max(...wrapped.map((l) => l.length)) * 12 + 6;
      this.ensure(height);
      let x = PAGE.margin;
      wrapped.forEach((lines, i) => {
        lines.forEach((line, j) => this.page.drawText(line, { x: x + 4, y: this.y - 11 - j * 12, size: 9, font, color: bold ? GREY : INK }));
        x += cols[i];
      });
      this.y -= height;
      this.page.drawLine({ start: { x: PAGE.margin, y: this.y }, end: { x: PAGE.margin + this.width, y: this.y }, thickness: 0.4, color: LINE });
    };
    drawRow(head, true);
    rows.forEach((r) => drawRow(r, false));
    this.y -= 6;
  }
  footer(name: string) {
    this.pages.forEach((page, i) => {
      page.drawText(pdfSafe(`${name} - Ourtalento logbook`), { x: PAGE.margin, y: 24, size: 8, font: this.regular, color: GREY });
      const label = `Page ${i + 1} of ${this.pages.length}`;
      page.drawText(label, { x: PAGE.width - PAGE.margin - this.regular.widthOfTextAtSize(label, 8), y: 24, size: 8, font: this.regular, color: GREY });
    });
  }
}

export async function renderLogbookPdf(book: Logbook) {
  const doc = await PDFDocument.create();
  doc.setTitle(pdfSafe(`${book.member.name} - Ourtalento logbook`));
  doc.setAuthor("Ourtalento");
  doc.setCreator("Ourtalento");
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const w = new Writer(doc, regular, bold);

  // Cover band.
  w.page.drawRectangle({ x: 0, y: PAGE.height - 150, width: PAGE.width, height: 150, color: INK });
  w.page.drawRectangle({ x: 0, y: PAGE.height - 154, width: PAGE.width, height: 4, color: ORANGE });
  w.page.drawText("OURTALENTO LOGBOOK", { x: PAGE.margin, y: PAGE.height - 60, size: 10, font: bold, color: ORANGE });
  w.page.drawText(pdfSafe(book.member.name), { x: PAGE.margin, y: PAGE.height - 92, size: 26, font: bold, color: rgb(1, 1, 1) });
  const sub = [book.member.username ? `@${book.member.username}` : "", book.member.community, book.member.city].filter(Boolean).join("  |  ");
  w.page.drawText(pdfSafe(sub), { x: PAGE.margin, y: PAGE.height - 114, size: 10, font: regular, color: rgb(0.8, 0.8, 0.78) });
  w.page.drawText(pdfSafe(`Generated ${book.generated}`), { x: PAGE.margin, y: PAGE.height - 132, size: 8, font: regular, color: rgb(0.65, 0.65, 0.62) });
  w.y = PAGE.height - 180;

  w.text(`Member since ${book.member.memberSince || "-"}   |   Growth Circle: ${book.member.membership}   |   ${book.member.email}`, { size: 9, color: GREY });
  w.heading("At a glance");
  w.stats([
    ["Growth score", String(book.glance.growthScore)],
    ["Current streak", `${book.glance.streakDays} days`],
    ["Days showed up", String(book.glance.daysShowedUp)],
    ["Points", String(book.glance.points)],
  ]);
  w.stats([
    ["Tasks done", String(book.glance.tasksDone)],
    ["Proof uploads", String(book.glance.proofs)],
    ["Mentor calls", String(book.glance.calls)],
    ["Goals", String(book.goals.length)],
  ]);
  w.text("Covers the last 12 months.", { size: 8, color: GREY });

  w.heading("Goals");
  if (!book.goals.length) w.text("No goals set yet.", { color: GREY });
  for (const g of book.goals) {
    w.text(g.title, { size: 12, bold: true, gap: 3 });
    w.text(`${g.status}  |  Started ${g.started}${g.timeframe ? `  |  ${g.timeframe}` : ""}  |  ${g.tasks.done} of ${g.tasks.planned} tasks done`, { size: 9, color: GREY });
    for (const m of g.milestones) w.text(`- ${m}`, { size: 9, indent: 10 });
    w.rule();
  }

  w.heading("Month by month");
  if (book.months.length) {
    w.table(
      ["Month", "Tasks planned", "Tasks done", "Days showed up"],
      book.months.map((m) => [m.month, String(m.planned), String(m.done), String(m.daysShowedUp)]),
      [2, 1.4, 1.4, 1.6]
    );
  } else w.text("No tasks yet.", { color: GREY });

  w.heading("Proof uploads");
  if (book.proofs.length) {
    w.table(
      ["Day", "Files", "Status", "Note and feedback"],
      book.proofs.map((p) => [p.day, String(p.files), p.status, [p.note, p.feedback ? `Coach: ${p.feedback}` : ""].filter(Boolean).join("\n") || "-"]),
      [1.3, 0.6, 1.1, 4]
    );
  } else w.text("No proof uploaded yet.", { color: GREY });

  w.heading("Weekly check-ins");
  if (!book.checkIns.length) w.text("No check-ins yet.", { color: GREY });
  for (const c of book.checkIns) {
    w.text(`Week of ${c.week}  |  Mood: ${c.mood}  |  Energy: ${c.energy}`, { size: 10, bold: true, gap: 3 });
    if (c.wins) w.text(`Wins: ${c.wins}`, { size: 9, indent: 10 });
    if (c.blockers) w.text(`In the way: ${c.blockers}`, { size: 9, indent: 10 });
    if (c.reply) w.text(`Coach: ${c.reply}`, { size: 9, indent: 10, color: GREY });
    w.rule();
  }

  w.heading("Mentor calls");
  if (!book.calls.length) w.text("No calls yet.", { color: GREY });
  for (const c of book.calls) {
    w.text(`${c.day}  |  ${c.mentor}  |  ${c.minutes} min${c.kickoff ? "  |  free kick-off" : ""}`, { size: 10, bold: true, gap: 3 });
    for (const item of c.actionItems) w.text(`- ${item}`, { size: 9, indent: 10 });
    w.rule();
  }

  w.footer(book.member.name);
  return doc.save();
}

/** File name like "ada-obi-logbook-2026-12-22.pdf". */
export function logbookFileName(name: string, now = new Date()) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "member";
  return `${slug}-logbook-${now.toISOString().slice(0, 10)}.pdf`;
}
