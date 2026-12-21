import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Bell, BookOpen, CalendarDays, Flag, MessagesSquare, ShieldCheck, Users } from "lucide-react";
import { AdminHeader, StatGrid } from "../../../components/admin/AdminHeader";
import { ADMIN_BASE } from "../../../lib/admin-nav";
import { peopleStats } from "../../../lib/admin-people";
import { securityOverview, toAuditEntry } from "../../../lib/admin-security";
import { withCircleAccess } from "../../../lib/broadcasts";
import { getCurrentUserDocument } from "../../../lib/server-auth";
import { AuditLog } from "../../../models/AuditLog";
import { MentorBooking } from "../../../models/MentorBooking";
import { ProofSubmission } from "../../../models/ProofSubmission";
import { Report } from "../../../models/Report";
import { User } from "../../../models/User";

export const metadata: Metadata = { title: "Overview | Ourtalento admin", robots: { index: false } };
export const dynamic = "force-dynamic";

const SHORTCUTS = [
  { href: `${ADMIN_BASE}/people`, label: "Users", hint: "Find, notify, suspend", icon: Users },
  { href: "/coach/notifications", label: "Send a notification", hint: "Push and email", icon: Bell },
  { href: "/coach/community", label: "Communities", hint: "Create and edit", icon: MessagesSquare },
  { href: "/coach/library", label: "Library", hint: "Free and paid items", icon: BookOpen },
  { href: "/coach/bookings", label: "Bookings", hint: "The calendar", icon: CalendarDays },
  { href: `${ADMIN_BASE}/security`, label: "Security", hint: "Sign-ins and risks", icon: ShieldCheck },
];

/** The admin home: what's happening now, what needs attention, and the latest activity. */
export default async function AdminOverviewPage() {
  const admin = await getCurrentUserDocument();
  if (!admin || admin.role !== "admin") redirect("/silencekeepsitgoingtalentoprecious/login");

  const now = new Date();
  const [people, security, members, openReports, proofs, upcomingCalls, latest] = await Promise.all([
    peopleStats(now),
    securityOverview(now),
    User.find({ role: "student", deletedAt: null })
      .select("email firstName role coachActive paymentStatus accessStatus accessEndDate subscriptionExpiresAt")
      .lean<Parameters<typeof withCircleAccess>[0]>(),
    Report.countDocuments({ status: "open" }),
    ProofSubmission.countDocuments({ status: "in_review" }),
    MentorBooking.countDocuments({ status: "booked", startsAt: { $gte: now, $lt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000) } }),
    AuditLog.find({ category: { $ne: "auth" } }).sort({ createdAt: -1 }).limit(8).lean(),
  ]);
  const paying = (await withCircleAccess(members)).size;
  const activity = latest.map((row) => toAuditEntry(row as unknown as Parameters<typeof toAuditEntry>[0]));

  const attention = [
    openReports && { href: "/coach/reports", text: `${openReports} open report${openReports === 1 ? "" : "s"} to review`, icon: Flag },
    proofs && { href: "/coach/proofs", text: `${proofs} proof${proofs === 1 ? "" : "s"} waiting for review`, icon: Flag },
    security.failedAdmin && {
      href: `${ADMIN_BASE}/security`,
      text: `${security.failedAdmin} failed admin sign-in${security.failedAdmin === 1 ? "" : "s"} this week`,
      icon: ShieldCheck,
    },
  ].filter(Boolean) as { href: string; text: string; icon: typeof Flag }[];

  return (
    <div className="space-y-8">
      <AdminHeader title={`Hello, ${admin.firstName}`} description="What’s happening across the website and the app right now." />

      <StatGrid
        stats={[
          { label: "Online now", value: people.online, tone: "good", href: `${ADMIN_BASE}/sessions` },
          { label: "Members", value: members.length, href: `${ADMIN_BASE}/people?role=member` },
          { label: "Paying (Growth Circle)", value: paying, href: `${ADMIN_BASE}/people?plan=paid` },
          { label: "New this week", value: people.newThisWeek, href: `${ADMIN_BASE}/people` },
          { label: "Mentor calls (7 days)", value: upcomingCalls, href: "/coach/bookings" },
        ]}
      />

      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" aria-label="Shortcuts">
        {SHORTCUTS.map(({ href, label, hint, icon: Icon }) => (
          <Link key={href} href={href} className="flex flex-col gap-2 rounded-2xl bg-ink-900 p-4 ring-1 ring-white/10 transition hover:ring-gold/50">
            <span className="grid size-9 place-items-center rounded-xl bg-gold/10 text-gold">
              <Icon size={18} />
            </span>
            <span>
              <span className="block text-sm font-medium text-bone">{label}</span>
              <span className="block text-xs text-ash">{hint}</span>
            </span>
          </Link>
        ))}
      </section>

      <div className="grid gap-6 xl:grid-cols-[1fr_1.4fr]">
        <section className="space-y-3">
          <h2 className="text-base font-medium text-bone">Needs attention</h2>
          {attention.length ? (
            <ul className="divide-y divide-white/10 overflow-hidden rounded-2xl bg-ink-900 ring-1 ring-white/10">
              {attention.map(({ href, text, icon: Icon }) => (
                <li key={text}>
                  <Link href={href} className="flex items-center gap-3 px-4 py-3 text-sm text-bone hover:bg-white/[0.03]">
                    <Icon size={16} className="text-amber-300" /> {text}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl bg-ink-900 px-4 py-6 text-sm text-ash ring-1 ring-white/10">All clear: no open reports, proofs or sign-in alarms.</p>
          )}
          <StatGrid
            compact
            stats={[
              { label: "Sign-ins (24 h)", value: security.signIns, href: `${ADMIN_BASE}/audit?category=auth&days=1` },
              { label: "Failed (24 h)", value: security.failed, tone: security.failed > 20 ? "warn" : "default", href: `${ADMIN_BASE}/security` },
            ]}
          />
        </section>
        <section className="space-y-3">
          <h2 className="flex items-center justify-between text-base font-medium text-bone">
            Latest team activity
            <Link href={`${ADMIN_BASE}/audit`} className="text-sm font-normal text-gold hover:text-gold-bright">
              Audit log
            </Link>
          </h2>
          {activity.length ? (
            <ul className="divide-y divide-white/10 overflow-hidden rounded-2xl bg-ink-900 ring-1 ring-white/10">
              {activity.map((e) => (
                <li key={e.id} className="flex gap-3 px-4 py-3 text-sm">
                  <span
                    className={`mt-1.5 size-1.5 shrink-0 rounded-full ${e.severity === "critical" ? "bg-red-400" : e.severity === "warning" ? "bg-amber-400" : "bg-white/30"}`}
                  />
                  <span className="min-w-0">
                    <span className="block text-bone">{e.summary}</span>
                    <span className="block text-xs text-ash">
                      {e.actor || "Someone"} ·{" "}
                      {new Date(e.at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" })}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl bg-ink-900 px-4 py-6 text-sm text-ash ring-1 ring-white/10">Changes the team makes show here.</p>
          )}
        </section>
      </div>
    </div>
  );
}
