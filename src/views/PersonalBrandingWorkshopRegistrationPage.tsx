"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, LockKeyhole } from "lucide-react";
import { PERSONAL_BRANDING_WORKSHOP } from "../lib/events/personal-branding-workshop";

type FormValues = {
  name: string;
  email: string;
  phoneNumber: string;
};

type FormErrors = Partial<Record<keyof FormValues | "form", string>>;

function validate(values: FormValues) {
  const errors: FormErrors = {};
  const name = values.name.trim();
  const email = values.email.trim();
  const phone = values.phoneNumber.trim();
  const phoneDigits = phone.replace(/\D/g, "");

  if (name.length < 2 || name.length > 120) {
    errors.name = "Enter your full name.";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Enter a valid email address.";
  }
  if (
    phoneDigits.length < 7 ||
    phoneDigits.length > 15 ||
    !/^\+?[0-9][0-9\s().-]+$/.test(phone)
  ) {
    errors.phoneNumber = "Enter a valid phone number.";
  }

  return errors;
}

export default function PersonalBrandingWorkshopRegistrationPage() {
  const event = PERSONAL_BRANDING_WORKSHOP;
  const [values, setValues] = useState<FormValues>({
    name: "",
    email: "",
    phoneNumber: "",
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const formattedAmount = useMemo(
    () =>
      new Intl.NumberFormat("en-NG", {
        style: "currency",
        currency: "NGN",
        maximumFractionDigits: 0,
      }).format(event.amount),
    [event.amount]
  );

  async function submit(eventForm: FormEvent<HTMLFormElement>) {
    eventForm.preventDefault();
    const clientErrors = validate(values);
    if (Object.keys(clientErrors).length) {
      setErrors(clientErrors);
      return;
    }

    setSubmitting(true);
    setErrors({});

    try {
      const response = await fetch(`/api/events/${event.slug}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        if (response.status === 422 && result.details) {
          setErrors(result.details as FormErrors);
          return;
        }
        throw new Error(result.message ?? "Could not start payment.");
      }

      const authorizationUrl = String(result.data?.authorizationUrl ?? "");
      if (!authorizationUrl.startsWith("https://")) {
        throw new Error("Payment checkout could not be opened.");
      }

      window.location.assign(authorizationUrl);
    } catch (error) {
      setErrors({
        form:
          error instanceof Error
            ? error.message
            : "Could not start payment. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  function update(field: keyof FormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({
      ...current,
      [field]: undefined,
      form: undefined,
    }));
  }

  return (
    <main className="min-h-[75vh] bg-[#f8f0e8] px-4 py-10 sm:py-16">
      <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
        <aside className="border-2 border-primary bg-primary p-7 text-white lg:sticky lg:top-24">
          <Link
            href={`/events/${event.slug}`}
            className="inline-flex items-center gap-2 text-sm font-semibold text-white/75 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" /> Back to event
          </Link>
          <p className="mt-8 text-xs font-bold uppercase tracking-[0.24em] text-[#d7cec4]">
            Your ticket
          </p>
          <h1 className="mt-3 text-3xl">{event.name}</h1>
          <dl className="mt-7 space-y-4 border-t border-white/15 pt-6 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-white/60">Date</dt>
              <dd className="font-semibold">{event.dateLabel}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-white/60">Location</dt>
              <dd className="text-right font-semibold">Asaba, Delta State</dd>
            </div>
            <div className="flex justify-between gap-4 border-t border-white/15 pt-4 text-base">
              <dt className="font-semibold">Total</dt>
              <dd className="text-xl font-black">{formattedAmount}</dd>
            </div>
          </dl>
        </aside>

        <section className="border-2 border-primary bg-white-soft p-5 shadow-[10px_10px_0_0_rgba(37,37,37,0.1)] sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-neutral">
            Registration
          </p>
          <h2 className="mt-3 text-3xl text-primary sm:text-4xl">
            Enter your ticket details
          </h2>
          <p className="mt-3 text-sm leading-7 text-[rgba(37,37,37,0.68)]">
            Use an email address you can access. Your payment confirmation and
            QR ticket will be sent there after Paystack verifies your payment.
          </p>

          <form className="mt-8 space-y-5" onSubmit={submit} noValidate>
            <label className="block">
              <span className="mb-2 block text-sm font-bold text-primary">
                Full name
              </span>
              <input
                name="name"
                autoComplete="name"
                value={values.name}
                onChange={(e) => update("name", e.target.value)}
                className="w-full border-2 border-primary/25 bg-white px-4 py-3.5 text-primary outline-none transition focus:border-primary"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? "name-error" : undefined}
                required
              />
              {errors.name ? (
                <p
                  id="name-error"
                  className="mt-2 text-sm font-semibold text-red-700"
                >
                  {errors.name}
                </p>
              ) : null}
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-bold text-primary">
                Email address
              </span>
              <input
                type="email"
                name="email"
                autoComplete="email"
                value={values.email}
                onChange={(e) => update("email", e.target.value)}
                className="w-full border-2 border-primary/25 bg-white px-4 py-3.5 text-primary outline-none transition focus:border-primary"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "email-error" : undefined}
                required
              />
              {errors.email ? (
                <p
                  id="email-error"
                  className="mt-2 text-sm font-semibold text-red-700"
                >
                  {errors.email}
                </p>
              ) : null}
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-bold text-primary">
                Phone number
              </span>
              <input
                type="tel"
                name="phoneNumber"
                autoComplete="tel"
                value={values.phoneNumber}
                onChange={(e) => update("phoneNumber", e.target.value)}
                placeholder="e.g. +234 801 234 5678"
                className="w-full border-2 border-primary/25 bg-white px-4 py-3.5 text-primary outline-none transition focus:border-primary"
                aria-invalid={Boolean(errors.phoneNumber)}
                aria-describedby={errors.phoneNumber ? "phone-error" : undefined}
                required
              />
              {errors.phoneNumber ? (
                <p
                  id="phone-error"
                  className="mt-2 text-sm font-semibold text-red-700"
                >
                  {errors.phoneNumber}
                </p>
              ) : null}
            </label>

            {errors.form ? (
              <div
                className="border border-red-300 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800"
                role="alert"
              >
                {errors.form}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-3 rounded-full bg-primary px-7 py-4 font-semibold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-55"
            >
              {submitting
                ? "Opening secure checkout..."
                : `Pay ${formattedAmount}`}
              {!submitting ? <ArrowRight className="h-5 w-5" /> : null}
            </button>

            <p className="flex items-center justify-center gap-2 text-center text-xs text-neutral">
              <LockKeyhole className="h-3.5 w-3.5" /> Secure payment powered by
              Paystack
            </p>
          </form>
        </section>
      </div>
    </main>
  );
}
