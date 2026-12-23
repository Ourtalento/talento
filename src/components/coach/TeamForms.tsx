"use client";

import { useState } from "react";
import { brandInputClass } from "../brand/primitives";
import { ErrorText, ghostButton, goldButton, send, Spinner, useAction } from "./form-kit";
import type { TeamMember } from "../../lib/team-admin";

type CommunityOption = { slug: string; name: string };

const ROLES = [
  { value: "coach", label: "Coach", hint: "Runs client programmes and reviews proofs." },
  { value: "mentor", label: "Mentor", hint: "Takes calls. Sees their own bookings and edits their mentor profile." },
  { value: "manager", label: "Community manager", hint: "Runs the communities you pick: settings, members, chat and reports." },
  { value: "support", label: "Customer support", hint: "Answers members’ support chats, on the web and in the app, with push and email alerts." },
] as const;

function CommunityPicker({ options, selected, name }: { options: CommunityOption[]; selected: string[]; name: string }) {
  return (
    <fieldset className="flex flex-wrap gap-2">
      {options.map((c) => (
        <label key={c.slug} className="flex cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-sm text-bone ring-1 ring-white/15 has-[:checked]:bg-gold/15 has-[:checked]:ring-gold/60">
          <input type="checkbox" name={name} value={c.slug} defaultChecked={selected.includes(c.slug)} className="accent-[var(--color-gold)]" />
          {c.name}
        </label>
      ))}
    </fieldset>
  );
}

const picked = (form: HTMLFormElement, name: string) => new FormData(form).getAll(name).map(String);

function MemberRow({ member, communities }: { member: TeamMember; communities: CommunityOption[] }) {
  const { busy, error, run } = useAction();
  const [editing, setEditing] = useState(false);
  const canChange = member.role !== "admin" && !member.isLeadCoach;

  return (
    <li className="space-y-3 p-4">
      <div className="flex flex-wrap items-center gap-4">
        <span className="grid size-10 place-items-center rounded-full bg-gold/15 font-display text-gold">{member.name.slice(0, 1)}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-bone">{member.name}</span>
          <span className="block truncate text-sm text-ash">{member.email}</span>
          {member.communities.length ? (
            <span className="block text-xs text-smoke">Manages {member.communities.map((c) => c.name).join(", ")}</span>
          ) : null}
        </span>
        <span className="text-xs text-smoke">
          {member.active ? member.roleLabel : "Deactivated"}
          {member.invitePending ? " · invite not accepted yet" : ""}
        </span>
        {canChange ? (
          <div className="flex flex-wrap gap-2">
            {member.invitePending ? (
              <button type="button" className={ghostButton} disabled={!!busy} onClick={() => run("invite", () => send(`/api/coach/team/${member.id}`, "PATCH", { resendInvite: true }))}>
                <Spinner on={busy === "invite"} /> Resend invite
              </button>
            ) : null}
            {member.role === "manager" ? (
              <button type="button" className={ghostButton} onClick={() => setEditing((v) => !v)}>
                Communities
              </button>
            ) : null}
            <button type="button" className={ghostButton} disabled={!!busy} onClick={() => run("active", () => send(`/api/coach/team/${member.id}`, "PATCH", { active: !member.active }))}>
              <Spinner on={busy === "active"} /> {member.active ? "Deactivate" : "Reactivate"}
            </button>
          </div>
        ) : null}
      </div>
      {editing ? (
        <form
          className="space-y-3 rounded-2xl p-4 ring-1 ring-white/10"
          onSubmit={async (event) => {
            event.preventDefault();
            const done = await run("communities", () => send(`/api/coach/team/${member.id}`, "PATCH", { communities: picked(event.currentTarget, "communities") }));
            if (done) setEditing(false);
          }}
        >
          <CommunityPicker options={communities} selected={member.communities.map((c) => c.slug)} name="communities" />
          <button type="submit" className={goldButton} disabled={!!busy}>
            <Spinner on={busy === "communities"} /> Save communities
          </button>
        </form>
      ) : null}
      <ErrorText error={error} />
    </li>
  );
}

/** Admins and the lead coach: everyone on the team, and a form to add someone. */
export function TeamManager({ team, communities }: { team: TeamMember[]; communities: CommunityOption[] }) {
  const { busy, error, run } = useAction();
  const [formKey, setFormKey] = useState(0);
  const [role, setRole] = useState<(typeof ROLES)[number]["value"]>("coach");

  return (
    <div className="space-y-8">
      <ul className="divide-y divide-white/10 rounded-2xl ring-1 ring-white/10">
        {team.map((member) => (
          <MemberRow key={member.id} member={member} communities={communities} />
        ))}
      </ul>

      <form
        key={formKey}
        onSubmit={async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = Object.fromEntries(new FormData(form));
          const done = await run("add", () => send("/api/coach/team", "POST", { ...data, role, communities: picked(form, "communities") }));
          if (done) {
            setFormKey((key) => key + 1);
            setRole("coach");
          }
        }}
        className="space-y-4"
      >
        <p className="font-display text-lg text-bone">Add someone to the team</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {ROLES.map((r) => (
            <button
              key={r.value}
              type="button"
              onClick={() => setRole(r.value)}
              className={`rounded-2xl p-4 text-left ring-1 transition ${role === r.value ? "bg-gold/10 ring-gold/60" : "ring-white/10 hover:ring-white/25"}`}
            >
              <span className="block text-bone">{r.label}</span>
              <span className="mt-1 block text-xs text-ash">{r.hint}</span>
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <input name="firstName" required placeholder="First name" className={brandInputClass} />
          <input name="lastName" required placeholder="Last name" className={brandInputClass} />
          <input name="email" type="email" required placeholder="name@example.com" className={brandInputClass} />
          <input name="password" type="text" minLength={10} placeholder="Temporary password (optional)" className={brandInputClass} />
        </div>
        {role === "manager" ? (
          <div className="space-y-2">
            <p className="text-sm text-bone">Communities they manage</p>
            <CommunityPicker options={communities} selected={[]} name="communities" />
          </div>
        ) : null}
        <p className="text-xs text-smoke">
          Leave the password empty and we email them a link to choose their own. They sign in at /coach/login on the website, or in the app, with the same email and password.
          {role === "mentor" ? " Add their call types and publish their profile on Mentors and calls." : ""}
        </p>
        <ErrorText error={error} />
        <button type="submit" className={goldButton} disabled={!!busy}>
          <Spinner on={busy === "add"} /> Add {ROLES.find((r) => r.value === role)!.label.toLowerCase()}
        </button>
      </form>
    </div>
  );
}
