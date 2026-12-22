"use client";

import { Trash2, UserMinus, UserPlus } from "lucide-react";
import { brandInputClass } from "../brand/primitives";
import { ErrorText, ghostButton, goldButton, send, Spinner, useAction } from "./form-kit";

type CommunityWords = { slug: string; tagline: string; description: string; rules: string[]; promptLabel: string; promptText: string };

/** The words members see on the community: tagline, about, rules and the weekly prompt. */
export function ManagedCommunityForm({ community }: { community: CommunityWords }) {
  const { busy, error, run } = useAction();
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(event.currentTarget));
        void run("save", () => send(`/api/coach/manage/communities/${community.slug}`, "PATCH", data));
      }}
    >
      <label className="block space-y-1.5 text-sm text-bone">
        Tagline
        <input name="tagline" defaultValue={community.tagline} maxLength={120} className={brandInputClass} />
      </label>
      <label className="block space-y-1.5 text-sm text-bone">
        About
        <textarea name="description" defaultValue={community.description} maxLength={1000} rows={4} className={brandInputClass} />
      </label>
      <label className="block space-y-1.5 text-sm text-bone">
        Rules, one per line
        <textarea name="rules" defaultValue={community.rules.join("\n")} rows={4} className={brandInputClass} />
      </label>
      <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
        <label className="block space-y-1.5 text-sm text-bone">
          Pinned prompt title
          <input name="promptLabel" defaultValue={community.promptLabel} maxLength={40} placeholder="Monday Commit" className={brandInputClass} />
        </label>
        <label className="block space-y-1.5 text-sm text-bone">
          Pinned prompt
          <input name="promptText" defaultValue={community.promptText} maxLength={200} placeholder="What’s the one thing you’ll finish this week?" className={brandInputClass} />
        </label>
      </div>
      <ErrorText error={error} />
      <button type="submit" className={goldButton} disabled={!!busy}>
        <Spinner on={busy === "save"} /> Save changes
      </button>
    </form>
  );
}

export function RemoveMemberButton({ slug, userId, name }: { slug: string; userId: string; name: string }) {
  const { busy, error, run } = useAction();
  return (
    <span className="flex flex-col items-end gap-1">
      <button
        type="button"
        className={ghostButton}
        disabled={!!busy}
        onClick={() => {
          if (!window.confirm(`Remove ${name} from this community? They won’t be able to rejoin until you let them back in.`)) return;
          void run("remove", () => send(`/api/coach/manage/communities/${slug}/remove`, "POST", { userId }));
        }}
      >
        <Spinner on={!!busy} /> <UserMinus className="size-4" /> Remove
      </button>
      <ErrorText error={error} />
    </span>
  );
}

export function UnbanButton({ slug, userId }: { slug: string; userId: string }) {
  const { busy, error, run } = useAction();
  return (
    <span className="flex flex-col items-end gap-1">
      <button type="button" className={ghostButton} disabled={!!busy} onClick={() => run("unban", () => send(`/api/coach/manage/communities/${slug}/unban`, "POST", { userId }))}>
        <Spinner on={!!busy} /> <UserPlus className="size-4" /> Let back in
      </button>
      <ErrorText error={error} />
    </span>
  );
}

export function RemoveMessageButton({ messageId }: { messageId: string }) {
  const { busy, error, run } = useAction();
  return (
    <span className="flex flex-col items-end gap-1">
      <button
        type="button"
        aria-label="Remove message"
        className="rounded-full p-2 text-ash ring-1 ring-white/10 hover:text-red-400 hover:ring-red-400/50 disabled:opacity-60"
        disabled={!!busy}
        onClick={() => {
          if (!window.confirm("Remove this message for everyone?")) return;
          void run("remove", () => send(`/api/coach/manage/messages/${messageId}`, "DELETE"));
        }}
      >
        <Trash2 className="size-4" />
      </button>
      <ErrorText error={error} />
    </span>
  );
}
