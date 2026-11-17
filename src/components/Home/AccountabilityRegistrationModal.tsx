"use client";

import { useState, type FormEvent } from "react";
import { Dialog, DialogPanel, DialogTitle } from "@headlessui/react";

export default function AccountabilityRegistrationModal({
  open, onClose,
}: { open: boolean; onClose: () => void }) {
  const [submitting, setSubmitting] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/events/accountability-workshop/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message ?? "Registration failed. Please try again.");
      setRegistered(true);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Registration failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onClose={() => { if (!submitting) onClose(); }} className="relative z-[100]">
      <div className="fixed inset-0 bg-black/50" aria-hidden="true" />
      <div className="fixed inset-0 overflow-y-auto p-4">
        <div className="flex min-h-full items-center justify-center">
          <DialogPanel className="w-full max-w-lg rounded-3xl bg-white-soft p-6 text-primary sm:p-8">
            <DialogTitle className="text-2xl font-bold">
              {registered ? "You’re registered!" : "Accountability: The Framework For Growth"}
            </DialogTitle>
            {registered ? (
              <>
                <p className="mt-4 leading-relaxed">Your seat is confirmed. Details about the event will be sent to the email you provided. Please check your inbox and spam folder.</p>
                <p className="mt-3 text-sm">Friday, 27 November 2026 · 8:00PM WAT · Live on YouTube</p>
                <button type="button" onClick={onClose} className="mt-6 rounded-full bg-primary px-6 py-3 font-semibold text-white">Close</button>
              </>
            ) : (
              <form onSubmit={submit} className="mt-4 space-y-4">
                <p className="text-sm leading-relaxed">Join Precious Evans for a live 60-minute workshop. Friday, 27 November 2026 at 8:00PM WAT on YouTube.</p>
                {[
                  { name: "name", label: "Name", type: "text", autoComplete: "name", maxLength: 120 },
                  { name: "phone", label: "WhatsApp Number", type: "tel", autoComplete: "tel", maxLength: 30 },
                  { name: "email", label: "Email", type: "email", autoComplete: "email", maxLength: 254 },
                  { name: "occupation", label: "Occupation", type: "text", autoComplete: "organization-title", maxLength: 160 },
                ].map((field) => (
                  <label key={field.name} className="block text-sm font-semibold">
                    {field.label}
                    <input {...field} required disabled={submitting} className="mt-1 block w-full rounded-xl border border-primary/30 bg-white px-4 py-3 font-normal focus:outline-2 focus:outline-primary" />
                  </label>
                ))}
                {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
                <div className="flex flex-wrap gap-3 pt-2">
                  <button disabled={submitting} type="submit" className="rounded-full bg-primary px-6 py-3 font-semibold text-white disabled:opacity-60">
                    {submitting ? "Registering…" : "Submit"}
                  </button>
                  <button disabled={submitting} type="button" onClick={onClose} className="rounded-full border border-primary px-6 py-3 font-semibold disabled:opacity-60">Cancel</button>
                </div>
              </form>
            )}
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
}
