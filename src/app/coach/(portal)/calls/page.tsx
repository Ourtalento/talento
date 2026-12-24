import type { Metadata } from "next";
import { Accent } from "../../../../components/brand/primitives";
import { ActionItemsForm } from "../../../../components/coach/ShowingUpForms";
import { ManageCallButton } from "../../../../components/coach/ManageCallButton";
import { EmptyState, Panel } from "../../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../../components/portal/DashboardHeading";
import { connectToDatabase } from "../../../../lib/db";
import { formatDateTime } from "../../../../lib/format";
import { mentorCalls, type MentorCall } from "../../../../lib/mentor-calls";
import { requirePortalUser } from "../../../../lib/staff";

export const metadata: Metadata = { title: "My calls" };

function CallCard({ call, focus }: { call: MentorCall; focus?: string }) {
  return (
    <li className="space-y-3 rounded-2xl bg-ink-950 p-5 ring-1 ring-white/10">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-bone">
            {call.member.name}
            {call.member.username ? <span className="text-ash"> @{call.member.username}</span> : null}
          </p>
          {call.goals.length ? <p className="text-sm text-ash">Working on: {call.goals.join(" · ")}</p> : null}
        </div>
        <p className="text-sm text-ash">
          {formatDateTime(new Date(call.startsAt))} · {call.minutes} min{call.kickoff ? " · free kick-off" : ""}
          {call.status === "cancelled" ? " · cancelled" : ""}
          {call.rating ? ` · ${call.rating}★` : ""}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
      {call.status === "booked" ? <ManageCallButton id={call.id} autoOpen={focus === call.id} /> : null}
      {!call.past && call.meetingUrl ? (
        <a href={call.meetingUrl} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center rounded-full bg-gold px-4 text-sm font-medium text-on-gold hover:bg-gold-bright">
          Join the call
        </a>
      ) : null}
      </div>
      {call.review ? <p className="text-sm text-ash">“{call.review}”</p> : null}
      {call.past && call.status === "booked" ? <ActionItemsForm bookingId={call.id} existing={call.actionItems} /> : null}
    </li>
  );
}

export default async function MentorCallsPage({ searchParams }: { searchParams: Promise<{ booking?: string }> }) {
  const { booking: focus } = await searchParams;
  const user = await requirePortalUser(["coach", "mentor"]);
  await connectToDatabase();
  const { upcoming, past } = await mentorCalls(user._id);

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="My calls"
        title={
          <>
            Show up <Accent>ready.</Accent>
          </>
        }
        description="Members book you in the app, in the hours you set on your mentor profile. Tap Manage to move or cancel a call. After each call, write the action items: the member gets them in the app and can turn them into tasks."
      />
      <Panel title={`Coming up (${upcoming.length})`}>
        {upcoming.length ? (
          <ul className="space-y-3">
            {upcoming.map((call) => (
              <CallCard key={call.id} call={call} focus={focus} />
            ))}
          </ul>
        ) : (
          <EmptyState title="Nothing booked yet" body="When a member books a call with you, it shows here with their goal and the join link." />
        )}
      </Panel>
      {past.length ? (
        <Panel title="Last 30 days">
          <ul className="space-y-3">
            {past.map((call) => (
              <CallCard key={call.id} call={call} focus={focus} />
            ))}
          </ul>
        </Panel>
      ) : null}
    </div>
  );
}
