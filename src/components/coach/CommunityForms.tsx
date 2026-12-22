"use client";

import { useState } from "react";
import { Archive, Check, Plus, Trash2, UserMinus, X } from "lucide-react";
import { brandInputClass } from "../brand/primitives";
import { ErrorText, Spinner, ghostButton, goldButton, send, useAction } from "./form-kit";

/** Forms for the team side of community and chat: communities, pods and reports. */

export type CommunityFormValues = {
  slug: string;
  name: string;
  initials: string;
  tagline: string;
  kind: "campus" | "topic" | "region";
  access: "open" | "members";
  description: string;
  rules: string[];
  promptLabel: string;
  promptText: string;
  moderators: string[];
  published: boolean;
};

const label = "block space-y-1.5 text-sm text-ash";

/** Create a community, or edit one when `community` is given. */
export function CommunityEditor({ community }: { community?: CommunityFormValues }) {
  const { busy, error, run } = useAction();
  const [saved, setSaved] = useState(false);
  const [key, setKey] = useState(0);
  const editing = Boolean(community);

  return (
    <form
      key={key}
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setSaved(false);
        const data = new FormData(event.currentTarget);
        const body = { ...Object.fromEntries(data), published: data.get("published") === "on" };
        const result = await run("save", () =>
          editing ? send(`/api/coach/communities/${community!.slug}`, "PUT", body) : send("/api/coach/communities", "POST", body)
        );
        if (result) {
          setSaved(true);
          if (!editing) setKey((k) => k + 1);
        }
      }}
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_6rem_9rem]">
        <label className={label}>
          Name
          <input name="name" required defaultValue={community?.name} placeholder="e.g. Ghana Community" className={brandInputClass} />
        </label>
        <label className={label}>
          Initials
          <input name="initials" maxLength={3} defaultValue={community?.initials} placeholder="GH" className={brandInputClass} />
        </label>
        <label className={label}>
          Kind
          <select name="kind" defaultValue={community?.kind ?? "topic"} className={brandInputClass}>
            <option value="topic">Topic</option>
            <option value="region">Region</option>
            <option value="campus">Campus</option>
          </select>
        </label>
      </div>
      <label className={label}>
        Who can post
        <select name="access" defaultValue={community?.access ?? "members"} className={brandInputClass}>
          <option value="open">Everyone signed in (free and paying)</option>
          <option value="members">Paying members and the team</option>
        </select>
      </label>
      <label className={label}>
        Short line
        <input name="tagline" defaultValue={community?.tagline} placeholder="Ourtalento in Ghana" className={brandInputClass} />
      </label>
      <label className={label}>
        About
        <textarea name="description" rows={2} defaultValue={community?.description} className={brandInputClass} />
      </label>
      <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
        <label className={label}>
          Pinned prompt
          <input name="promptLabel" defaultValue={community?.promptLabel} placeholder="Monday Commit" className={brandInputClass} />
        </label>
        <label className={label}>
          Prompt text
          <input name="promptText" defaultValue={community?.promptText} placeholder="What’s the one thing you’ll finish this week?" className={brandInputClass} />
        </label>
      </div>
      <label className={label}>
        Rules, one per line
        <textarea name="rules" rows={3} defaultValue={community?.rules.join("\n")} className={brandInputClass} />
      </label>
      <label className={label}>
        Moderators’ emails (they can remove messages in this community)
        <input name="moderators" defaultValue={community?.moderators.join(", ")} placeholder="ifeoma@example.com" className={brandInputClass} />
      </label>
      <label className="flex items-center gap-2 text-sm text-bone">
        <input type="checkbox" name="published" defaultChecked={community?.published ?? true} className="size-4 accent-gold" />
        Listed in the app
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy !== null} className={goldButton}>
          <Spinner on={busy === "save"} /> {editing ? "Save changes" : "Create community"}
        </button>
        {saved && <span className="text-sm text-gold">{editing ? "Saved." : "Created."}</span>}
      </div>
      <ErrorText error={error} />
    </form>
  );
}

export function UnbanButton({ slug, userId, name }: { slug: string; userId: string; name: string }) {
  const { busy, error, run } = useAction();
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        disabled={busy !== null}
        onClick={() => run("unban", () => send(`/api/coach/communities/${slug}/unban`, "POST", { userId }))}
        className="text-xs text-gold underline disabled:opacity-60"
        aria-label={`Let ${name} back in`}
      >
        Let back in
      </button>
      <ErrorText error={error} />
    </span>
  );
}

export function PodCreator() {
  const { busy, error, run } = useAction();
  const [key, setKey] = useState(0);
  return (
    <form
      key={key}
      className="space-y-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const body = Object.fromEntries(new FormData(event.currentTarget));
        if (await run("pod", () => send("/api/coach/pods", "POST", body))) setKey((k) => k + 1);
      }}
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_1.5fr]">
        <input name="name" required placeholder="Pod name, e.g. Pod 8" className={brandInputClass} aria-label="Pod name" />
        <input name="checkIn" placeholder="Check-in, e.g. Sunday 7pm. One win, one blocker." className={brandInputClass} aria-label="Check-in" />
      </div>
      <textarea
        name="members"
        required
        rows={2}
        placeholder="Members’ emails, separated by commas or new lines"
        className={brandInputClass}
        aria-label="Members' emails"
      />
      <button type="submit" disabled={busy !== null} className={goldButton}>
        <Spinner on={busy === "pod"} /> <Plus className="size-4" /> Create pod
      </button>
      <ErrorText error={error} />
    </form>
  );
}

export function PodMemberControls({ podId, members }: { podId: string; members: { id: string; name: string }[] }) {
  const { busy, error, run } = useAction();
  const [key, setKey] = useState(0);
  return (
    <div className="space-y-3">
      <ul className="flex flex-wrap gap-2">
        {members.map((m) => (
          <li key={m.id} className="inline-flex items-center gap-1.5 rounded-full bg-white/5 py-1 pl-3 pr-1.5 text-sm text-bone">
            {m.name}
            <button
              type="button"
              disabled={busy !== null}
              aria-label={`Remove ${m.name}`}
              onClick={() => run(`rm-${m.id}`, () => send(`/api/coach/pods/${podId}`, "PATCH", { remove: m.id }))}
              className="rounded-full p-1 text-ash hover:text-red-300 disabled:opacity-60"
            >
              <UserMinus className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>
      <form
        key={key}
        className="flex flex-wrap gap-2"
        onSubmit={async (event) => {
          event.preventDefault();
          const add = String(new FormData(event.currentTarget).get("add") ?? "");
          if (await run("add", () => send(`/api/coach/pods/${podId}`, "PATCH", { add }))) setKey((k) => k + 1);
        }}
      >
        <input name="add" required placeholder="Add by email" className={`${brandInputClass} min-w-0 flex-1`} aria-label="Add member by email" />
        <button type="submit" disabled={busy !== null} className={ghostButton}>
          <Spinner on={busy === "add"} /> Add
        </button>
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => {
            if (window.confirm("Archive this pod? Members won’t see it any more.")) {
              void run("archive", () => send(`/api/coach/pods/${podId}`, "PATCH", { archived: true }));
            }
          }}
          className={ghostButton}
        >
          <Archive className="size-4" /> Archive
        </button>
      </form>
      <ErrorText error={error} />
    </div>
  );
}

export function ReportActions({ reportId, targetType, endpoint = "/api/coach/reports" }: { reportId: string; targetType: string; endpoint?: string }) {
  const { busy, error, run } = useAction();
  const [note, setNote] = useState("");
  const act = (action: string, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    void run(action, () => send(`${endpoint}/${reportId}`, "POST", { action, note }));
  };
  return (
    <div className="space-y-3">
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Note for the team (optional)"
        className={brandInputClass}
        aria-label="Note"
      />
      <div className="flex flex-wrap gap-2">
        {targetType === "message" && (
          <button type="button" disabled={busy !== null} onClick={() => act("remove_message")} className={goldButton}>
            <Spinner on={busy === "remove_message"} /> <Trash2 className="size-4" /> Remove message
          </button>
        )}
        {targetType !== "community" && (
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => act("ban", "Remove this person from their community? They won’t be able to post or rejoin.")}
            className={ghostButton}
          >
            <Spinner on={busy === "ban"} /> <UserMinus className="size-4" /> Remove from community
          </button>
        )}
        <button type="button" disabled={busy !== null} onClick={() => act("resolve")} className={ghostButton}>
          <Spinner on={busy === "resolve"} /> <Check className="size-4" /> Mark handled
        </button>
        <button type="button" disabled={busy !== null} onClick={() => act("dismiss")} className={ghostButton}>
          <Spinner on={busy === "dismiss"} /> <X className="size-4" /> Dismiss
        </button>
      </div>
      <ErrorText error={error} />
    </div>
  );
}
