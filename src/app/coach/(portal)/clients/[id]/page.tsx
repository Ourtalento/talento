import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Mail, Phone } from "lucide-react";
import {
  CheckInReplyForm,
  DeleteDeliverableButton,
  DeliverableComposer,
  EngagementControls,
  SessionActions,
} from "../../../../../components/coach/CoachForms";
import { Panel, StatusPill } from "../../../../../components/dashboard/client/ui";
import { loadEngagementForCoach } from "../../../../../lib/coach-dashboard";
import { canCoachEngagement, getCoachDirectory, isLeadOrAdmin, requireCoach } from "../../../../../lib/coaching";
import { getAuditCreditDeadline } from "../../../../../lib/consulting";
import { formatDate, formatDateTime } from "../../../../../lib/format";
import {
  BRAND_BUILD_PHASES,
  asOfferCurrency,
  formatOfferMoney,
  engagementName,
  getBrandBuildPhase,
  phaseLabel,
  programmeWeeks,
  getInstalmentCount,
  getNextInstalmentNumber,
} from "../../../../../lib/offers";

export const metadata: Metadata = { title: "Client" };

const STATUS_LABELS: Record<string, string> = {
  awaiting_booking: "To book",
  booked: "Booked",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

const INTAKE_QUESTIONS: [string, string][] = [
  ["whatYouDo", "What they do"],
  ["audience", "Who they want to be known by"],
  ["goal", "What a win looks like"],
  ["obstacle", "What's held them back"],
  ["links", "Links"],
];

export default async function CoachClientPage({ params }: { params: Promise<{ id: string }> }) {
  const coach = await requireCoach();
  const { id } = await params;
  const data = await loadEngagementForCoach(id);
  if (!data || !canCoachEngagement(coach, data.engagement)) notFound();

  const { engagement, client } = data;
  const lead = isLeadOrAdmin(coach);
  const coaches = lead ? await getCoachDirectory() : [];
  const sessions = [...(engagement.sessions ?? [])].sort(
    (a: { startsAt: Date }, b: { startsAt: Date }) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime()
  );
  const intake = engagement.intake?.submittedAt ? engagement.intake : null;
  const creditDeadline = engagement.offer === "audit" ? getAuditCreditDeadline(engagement) : null;
  const instalmentCount = getInstalmentCount(engagement);
  const nextInstalment = getNextInstalmentNumber(engagement);

  return (
    <div className="space-y-8">
      <Link href="/coach" className="inline-flex items-center gap-2 text-sm text-ash hover:text-bone">
        <ArrowLeft className="size-4" /> Pipeline
      </Link>

      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-gold">{engagementName(engagement)}</p>
          <h1 className="mt-3 text-4xl font-semibold text-bone sm:text-5xl">{client?.name ?? "Client"}</h1>
          <div className="mt-4 flex flex-wrap gap-2">
            <StatusPill>{STATUS_LABELS[engagement.status] ?? engagement.status}</StatusPill>
            {engagement.offer === "brand_build" && engagement.currentWeek ? (
              <StatusPill tone="muted">
                Week {engagement.currentWeek} of {programmeWeeks(engagement)} · {phaseLabel(getBrandBuildPhase(engagement.currentWeek, engagement), engagement)}
              </StatusPill>
            ) : null}
            {engagement.founderTrack ? <StatusPill tone="muted">Founder track</StatusPill> : null}
            {engagement.plan === "instalments" ? (
              <StatusPill tone={nextInstalment ? "red" : "green"}>
                Instalment {engagement.instalmentsPaid} of {instalmentCount} paid
              </StatusPill>
            ) : null}
          </div>
        </div>
        {client ? (
          <div className="flex flex-wrap gap-2">
            <a href={`mailto:${client.email}`} className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm text-bone ring-1 ring-white/15 hover:ring-gold/60">
              <Mail className="size-4" /> {client.email}
            </a>
            {client.phone ? (
              <a
                href={`https://wa.me/${client.phone.replace(/[^\d]/g, "")}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm text-bone ring-1 ring-white/15 hover:ring-gold/60"
              >
                <Phone className="size-4" /> WhatsApp
              </a>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Panel title="Intake">
            {intake ? (
              <dl className="grid gap-5 sm:grid-cols-2">
                {INTAKE_QUESTIONS.map(([key, label]) => (
                  <div key={key} className={key === "links" || key === "whatYouDo" ? "sm:col-span-2" : ""}>
                    <dt className="text-sm text-smoke">{label}</dt>
                    <dd className="mt-1 whitespace-pre-line text-bone/90">
                      {(intake as Record<string, string>)[key] || "—"}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-ash">The client hasn&apos;t filled in their intake yet. It&apos;s on their dashboard to-do list.</p>
            )}
          </Panel>

          <Panel title="Sessions">
            {sessions.length ? (
              <ul className="space-y-3">
                {sessions.map((session: { _id: unknown; startsAt: Date; title?: string; status: string; meetingUrl?: string }) => (
                  <li key={String(session._id)} className="flex flex-wrap items-center gap-4 rounded-2xl bg-ink-950 p-4 ring-1 ring-white/10">
                    <span className="min-w-0 flex-1">
                      <span className="block text-bone">{formatDateTime(session.startsAt)}</span>
                      <span className="block text-sm text-ash">
                        {session.title || "Session"} · {session.status}
                      </span>
                    </span>
                    {session.meetingUrl && session.status === "scheduled" ? (
                      <a href={session.meetingUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm text-gold hover:underline">
                        Join <ExternalLink className="size-3.5" />
                      </a>
                    ) : null}
                    <SessionActions engagementId={String(engagement._id)} sessionId={String(session._id)} status={session.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-ash">No sessions booked yet. When the client books a session from their dashboard, it appears here.</p>
            )}
          </Panel>

          <Panel title="Brand Vault">
            {data.deliverables.length ? (
              <ul className="mb-8 space-y-3">
                {data.deliverables.map((deliverable) => (
                  <li key={deliverable.id} className="flex flex-wrap items-center gap-4 rounded-2xl bg-ink-950 p-4 ring-1 ring-white/10">
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs uppercase tracking-[0.15em] text-gold">{deliverable.typeLabel}</span>
                      <span className="block truncate text-bone">{deliverable.title}</span>
                      <span className="block text-xs text-smoke">{formatDate(deliverable.createdAt)}</span>
                    </span>
                    {deliverable.fileUrl ? (
                      <a href={deliverable.fileUrl} target="_blank" rel="noreferrer" className="text-sm text-gold hover:underline">
                        File
                      </a>
                    ) : null}
                    {deliverable.linkUrl ? (
                      <a href={deliverable.linkUrl} target="_blank" rel="noreferrer" className="text-sm text-gold hover:underline">
                        Link
                      </a>
                    ) : null}
                    <DeleteDeliverableButton deliverableId={deliverable.id} />
                  </li>
                ))}
              </ul>
            ) : null}
            <DeliverableComposer
              engagementId={String(engagement._id)}
              defaultType={engagement.offer === "audit" ? "audit_report" : "positioning"}
            />
          </Panel>

          {engagement.offer === "brand_build" ? (
            <Panel title="Check-ins">
              {data.checkIns.length ? (
                <ul className="space-y-4">
                  {data.checkIns.map((checkIn) => (
                    <li key={checkIn.id} className="rounded-2xl bg-ink-950 p-5 ring-1 ring-white/10">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-lg text-bone">
                          Week {checkIn.week}: {BRAND_BUILD_PHASES[getBrandBuildPhase(checkIn.week, engagement) - 1]?.title}
                        </span>
                        <StatusPill tone="muted">Confidence {checkIn.confidence}/5</StatusPill>
                        {checkIn.coachReply ? <StatusPill tone="green">Replied</StatusPill> : <StatusPill>Needs reply</StatusPill>}
                      </div>
                      <dl className="mt-4 grid gap-4 text-sm md:grid-cols-3">
                        <div>
                          <dt className="text-smoke">Wins</dt>
                          <dd className="mt-1 whitespace-pre-line text-bone/90">{checkIn.wins}</dd>
                        </div>
                        <div>
                          <dt className="text-smoke">Got in the way</dt>
                          <dd className="mt-1 whitespace-pre-line text-bone/90">{checkIn.blockers || "Nothing"}</dd>
                        </div>
                        <div>
                          <dt className="text-smoke">Next steps</dt>
                          <dd className="mt-1 whitespace-pre-line text-bone/90">{checkIn.nextSteps}</dd>
                        </div>
                      </dl>
                      <div className="mt-5">
                        <CheckInReplyForm checkInId={checkIn.id} existing={checkIn.coachReply} />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-ash">No check-ins yet. Clients check in each week once the programme starts.</p>
              )}
            </Panel>
          ) : null}
        </div>

        <div className="space-y-6">
          <Panel title="Manage">
            <EngagementControls
              engagementId={String(engagement._id)}
              offer={engagement.offer}
              status={engagement.status}
              currentWeek={engagement.currentWeek ?? 0}
              founderTrack={Boolean(engagement.founderTrack)}
              coachNotes={engagement.coachNotes ?? ""}
              coachId={engagement.coachId ? String(engagement.coachId) : null}
              coaches={coaches}
              canAssign={lead}
              payment={{
                plan: engagement.plan,
                instalmentCount: engagement.instalmentCount ?? null,
                instalmentsPaid: engagement.instalmentsPaid ?? 0,
                totalWeeks: engagement.totalWeeks ?? null,
              }}
            />
          </Panel>

          <Panel title="Payments">
            <ul className="space-y-3 text-sm">
              {data.orders.map((order) => (
                <li key={order.id} className="flex items-start justify-between gap-4 border-b border-white/5 pb-3 last:border-0 last:pb-0">
                  <span>
                    <span className="block text-bone">
                      {engagement.plan === "instalments" ? `Instalment ${order.instalmentNumber}` : "Payment"} · {order.status}
                    </span>
                    <span className="block text-xs text-smoke">{order.paidAt ? formatDate(order.paidAt) : order.reference}</span>
                    {order.creditApplied ? <span className="block text-xs text-gold">{formatOfferMoney(order.creditApplied, asOfferCurrency(order.currency))} credit</span> : null}
                    {order.creditConflict ? <span className="block text-xs text-red-300">Credit already used: collect the difference</span> : null}
                  </span>
                  <span className="text-bone">{formatOfferMoney(order.amount, asOfferCurrency(order.currency))}</span>
                </li>
              ))}
            </ul>
            {nextInstalment && engagement.nextInstalmentDueAt ? (
              <p className="mt-4 text-sm text-ash">Instalment {nextInstalment} due {formatDate(engagement.nextInstalmentDueAt)}.</p>
            ) : null}
            {creditDeadline && !engagement.creditRedeemedBy ? (
              <p className="mt-4 text-sm text-gold">Brand Build credit open until {formatDate(creditDeadline)}.</p>
            ) : null}
          </Panel>

          {data.otherEngagements.length ? (
            <Panel title="Also bought">
              <ul className="space-y-2 text-sm">
                {data.otherEngagements.map((other) => (
                  <li key={other.id}>
                    <Link href={`/coach/clients/${other.id}`} className="text-gold hover:underline">
                      {other.offerName}
                    </Link>{" "}
                    <span className="text-ash">· {STATUS_LABELS[other.status] ?? other.status}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
