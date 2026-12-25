"use client";

import { useState, type FormEvent } from "react";
import { ArrowUpRight, Check, FileText, Loader2 } from "lucide-react";
import { CV_ACCEPT, CV_MAX_BYTES } from "../../../lib/spain/volunteers";

const inputClass =
  "w-full rounded-2xl bg-ink-950 px-4 py-3.5 text-bone placeholder:text-smoke ring-1 ring-white/10 outline-none transition focus:ring-gold/70";

function Label({ text, required }: { text: string; required?: boolean }) {
  return (
    <span className="mb-2 block text-sm text-ash">
      {text}
      {required ? <span className="text-gold"> *</span> : null}
    </span>
  );
}

/** The Ourtalento Spain volunteer application, with a CV upload. */
export default function VolunteerForm() {
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");
  const [cvName, setCvName] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const data = new FormData(event.currentTarget);
    const cv = data.get("cv");
    if (cv instanceof File && cv.size > CV_MAX_BYTES) {
      setError("Your CV is too big. Send a file under 4 MB.");
      return;
    }
    setStatus("sending");
    try {
      const response = await fetch("/api/spain-volunteers", { method: "POST", body: data });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) throw new Error(result?.message ?? "Couldn't send that. Try again.");
      setStatus("sent");
    } catch (caught) {
      setStatus("idle");
      setError(caught instanceof Error ? caught.message : "Couldn't send that. Try again.");
    }
  }

  if (status === "sent") {
    return (
      <div className="rounded-[2rem] bg-ink-900 p-10 text-center ring-1 ring-gold/40">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-gold text-on-gold">
          <Check className="size-6" strokeWidth={3} />
        </span>
        <h3 className="mt-6 text-3xl font-semibold text-bone">Application sent.</h3>
        <p className="mx-auto mt-3 max-w-md text-ash">
          Thank you. We’ve emailed you a confirmation, and the Ourtalento Spain team will get back to you after the closing date.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="rounded-[2rem] bg-ink-900 p-6 ring-1 ring-white/10 sm:p-10">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block">
          <Label text="Full name" required />
          <input name="fullName" required maxLength={120} autoComplete="name" className={inputClass} />
        </label>
        <label className="block">
          <Label text="Email" required />
          <input name="email" type="email" required maxLength={200} autoComplete="email" className={inputClass} />
        </label>
        <label className="block">
          <Label text="WhatsApp number" required />
          <input name="phone" type="tel" required maxLength={40} placeholder="+34 600 000 000" autoComplete="tel" className={inputClass} />
        </label>
        <label className="block">
          <Label text="City in Spain" required />
          <input name="city" required maxLength={80} placeholder="e.g. Madrid" className={inputClass} />
        </label>
        <label className="block">
          <Label text="Role you’re applying for" required />
          <select name="role" required defaultValue="" className={inputClass}>
            <option value="" disabled>
              Choose one
            </option>
            <option value="content">Social media &amp; content creator</option>
            <option value="volunteer">Volunteer</option>
            <option value="either">Either role</option>
          </select>
        </label>
        <label className="block">
          <Label text="Your Spanish" />
          <select name="spanish" defaultValue="" className={inputClass}>
            <option value="">Choose one</option>
            <option>None</option>
            <option>A little</option>
            <option>Conversational</option>
            <option>Fluent</option>
          </select>
        </label>
        <label className="block sm:col-span-2">
          <Label text="Tell us a little about yourself and why you’d like to help" />
          <textarea name="about" rows={4} maxLength={2000} className={inputClass} />
        </label>
        <label className="block sm:col-span-2">
          <Label text="Your CV (PDF or Word, under 4 MB)" required />
          <span className="flex cursor-pointer items-center gap-3 rounded-2xl bg-ink-950 px-4 py-3.5 ring-1 ring-white/10 transition hover:ring-gold/50">
            <FileText className="size-5 shrink-0 text-gold" />
            <span className={`flex-1 truncate ${cvName ? "text-bone" : "text-smoke"}`}>{cvName || "Choose a file"}</span>
            <span className="text-sm text-gold">Browse</span>
            <input
              name="cv"
              type="file"
              required
              accept={CV_ACCEPT}
              onChange={(e) => setCvName(e.target.files?.[0]?.name ?? "")}
              className="sr-only"
            />
          </span>
        </label>
        <label className="flex items-start gap-3 sm:col-span-2">
          <input name="livesInSpain" type="checkbox" value="yes" required className="mt-1 size-4 accent-[#f5b83d]" />
          <span className="text-sm text-ash">I live in Spain. This call is only for people based in Spain.</span>
        </label>
        {/* Left empty by people; bots fill it in. */}
        <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      </div>

      {error ? (
        <p role="alert" className="mt-5 text-sm text-red-400">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={status === "sending"}
        className="group mt-8 inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-gold px-7 font-medium text-on-gold transition-colors hover:bg-gold-bright disabled:opacity-70"
      >
        {status === "sending" ? <Loader2 className="size-5 animate-spin" /> : null}
        {status === "sending" ? "Sending…" : "Send my application"}
        {status === "sending" ? null : (
          <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        )}
      </button>
    </form>
  );
}
