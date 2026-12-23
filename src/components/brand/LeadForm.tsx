"use client";

import { useState, type FormEvent } from "react";
import { ArrowUpRight, Check, Loader2 } from "lucide-react";

export type LeadField = {
  name: string;
  label: string;
  type?: "text" | "email" | "tel" | "number" | "textarea" | "select";
  placeholder?: string;
  required?: boolean;
  options?: string[];
  wide?: boolean;
};

const inputClass =
  "w-full rounded-2xl bg-ink-950 px-4 py-3.5 text-bone placeholder:text-smoke ring-1 ring-white/10 outline-none transition focus:ring-gold/70";

/**
 * Sends a lead (waitlist, workshop enquiry) through the contact endpoint, or
 * the one given. Fields other than fullName and email are folded into the message.
 */
export default function LeadForm({
  subject,
  fields,
  submitLabel,
  successTitle,
  successBody,
  endpoint = "/api/contact",
}: {
  /** Where the form posts. Defaults to the contact inbox. */
  endpoint?: string;
  subject: string;
  fields: LeadField[];
  submitLabel: string;
  successTitle: string;
  successBody: string;
}) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const data = new FormData(event.currentTarget);
    const fullName = String(data.get("fullName") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();

    const lines = fields
      .filter((field) => !["fullName", "email"].includes(field.name))
      .map((field) => `${field.label}: ${String(data.get(field.name) ?? "").trim() || "—"}`);
    const message = [`[${subject}]`, ...lines].join("\n");

    setStatus("sending");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, message }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        throw new Error(result?.message ?? "Couldn't send that. Try again.");
      }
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
        <h3 className="mt-6 text-3xl font-semibold text-bone">{successTitle}</h3>
        <p className="mx-auto mt-3 max-w-md text-ash">{successBody}</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="rounded-[2rem] bg-ink-900 p-6 ring-1 ring-white/10 sm:p-10">
      <div className="grid gap-5 sm:grid-cols-2">
        {fields.map((field) => (
          <label key={field.name} className={`block ${field.wide || field.type === "textarea" ? "sm:col-span-2" : ""}`}>
            <span className="mb-2 block text-sm text-ash">
              {field.label}
              {field.required ? <span className="text-gold"> *</span> : null}
            </span>
            {field.type === "textarea" ? (
              <textarea name={field.name} required={field.required} placeholder={field.placeholder} rows={5} className={inputClass} />
            ) : field.type === "select" ? (
              <select name={field.name} required={field.required} defaultValue="" className={inputClass}>
                <option value="" disabled>
                  Choose one
                </option>
                {field.options?.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            ) : (
              <input
                name={field.name}
                type={field.type ?? "text"}
                required={field.required}
                placeholder={field.placeholder}
                className={inputClass}
              />
            )}
          </label>
        ))}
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
        {status === "sending" ? "Sending…" : submitLabel}
        {status === "sending" ? null : (
          <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        )}
      </button>
    </form>
  );
}
