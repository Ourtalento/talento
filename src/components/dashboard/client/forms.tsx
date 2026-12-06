"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { brandInputClass } from "../../brand/primitives";

async function postJson(url: string, body: unknown) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) throw new Error(result?.message ?? "Something went wrong. Try again.");
  return result.data;
}

function SubmitButton({ busy, children }: { busy: boolean; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-gold px-6 font-medium text-on-gold transition-colors hover:bg-gold-bright disabled:opacity-70"
    >
      {busy ? <Loader2 className="size-4 animate-spin" /> : null}
      {children}
    </button>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-sm text-bone">{label}</span>
      {hint ? <span className="mb-2 block text-xs text-smoke">{hint}</span> : <span className="mb-2 block" />}
      {children}
    </label>
  );
}

export function IntakeForm({ engagementId }: { engagementId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await postJson(`/api/student/engagements/${engagementId}/intake`, Object.fromEntries(new FormData(event.currentTarget)));
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <Field label="What do you do?" hint="Your work, skills or business, in a sentence or two.">
        <textarea name="whatYouDo" required rows={3} className={brandInputClass} placeholder="I'm a product designer helping fintech startups…" />
      </Field>
      <Field label="Who do you want to be known by?" hint="The people, companies or rooms you want to reach.">
        <textarea name="audience" required rows={2} className={brandInputClass} placeholder="Hiring managers at top Lagos startups" />
      </Field>
      <Field label="What would make this a win?" hint="Picture six months from now.">
        <textarea name="goal" required rows={2} className={brandInputClass} placeholder="Landing two senior design roles to choose from" />
      </Field>
      <Field label="What's held you back so far?">
        <textarea name="obstacle" rows={2} className={brandInputClass} placeholder="I never know what to post" />
      </Field>
      <Field label="Links" hint="LinkedIn, Instagram, portfolio, website. One per line.">
        <textarea name="links" rows={2} className={brandInputClass} placeholder="https://linkedin.com/in/…" />
      </Field>
      {error ? <p role="alert" className="text-sm text-red-400">{error}</p> : null}
      <SubmitButton busy={busy}>Send to my coach</SubmitButton>
    </form>
  );
}

export function CheckInForm({ engagementId, week }: { engagementId: string; week: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confidence, setConfidence] = useState(3);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await postJson(`/api/student/engagements/${engagementId}/check-ins`, {
        ...Object.fromEntries(new FormData(event.currentTarget)),
        confidence,
      });
      router.refresh();
      setBusy(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <p className="text-sm text-ash">Week {week} check-in</p>
      <Field label="Wins this week">
        <textarea name="wins" required rows={3} className={brandInputClass} placeholder="Posted three times, got two DMs from recruiters" />
      </Field>
      <Field label="What got in the way?">
        <textarea name="blockers" rows={2} className={brandInputClass} placeholder="Ran out of ideas mid-week" />
      </Field>
      <Field label="Next steps">
        <textarea name="nextSteps" required rows={2} className={brandInputClass} placeholder="Finish my featured section and publish the case study" />
      </Field>
      <fieldset>
        <legend className="text-sm text-bone">How confident do you feel?</legend>
        <div className="mt-3 flex gap-2">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setConfidence(value)}
              aria-pressed={confidence === value}
              className={`size-11 rounded-full text-sm ring-1 transition ${
                confidence === value ? "bg-gold text-on-gold ring-gold" : "bg-ink-950 text-ash ring-white/10 hover:ring-white/30"
              }`}
            >
              {value}
            </button>
          ))}
        </div>
      </fieldset>
      {error ? <p role="alert" className="text-sm text-red-400">{error}</p> : null}
      <SubmitButton busy={busy}>Submit check-in</SubmitButton>
    </form>
  );
}
