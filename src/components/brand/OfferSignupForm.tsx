"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowUpRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { brandInputClass } from "./primitives";

type Country = { name: string; isoCode: string };

export default function OfferSignupForm({
  offer,
  plan,
  countries,
  submitLabel,
}: {
  offer: "audit" | "brand_build" | "growth_circle";
  plan: "full" | "instalments";
  countries: Country[];
  submitLabel: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const nextPath = `/checkout?offer=${offer}&plan=${plan}`;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const data = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;

    if (data.password.length < 8) {
      setError("Use at least 8 characters for your password.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, offer, offerPlan: plan }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        throw new Error(result?.message ?? "Couldn't create your account. Try again.");
      }
      router.push(`/verify-email?email=${encodeURIComponent(data.email.trim().toLowerCase())}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't create your account. Try again.");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="rounded-[2rem] bg-ink-900 p-6 ring-1 ring-white/10 sm:p-10">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="First name">
          <input name="firstName" required autoComplete="given-name" placeholder="Ada" className={brandInputClass} />
        </Field>
        <Field label="Last name">
          <input name="lastName" required autoComplete="family-name" placeholder="Obi" className={brandInputClass} />
        </Field>
        <Field label="Email" wide>
          <input name="email" type="email" required autoComplete="email" placeholder="ada@example.com" className={brandInputClass} />
        </Field>
        <Field label="WhatsApp number">
          <input name="phone" type="tel" required autoComplete="tel" placeholder="+234 801 234 5678" className={brandInputClass} />
        </Field>
        <Field label="Country">
          <select name="country" required defaultValue="NG" className={brandInputClass}>
            {countries.map((country) => (
              <option key={country.isoCode} value={country.isoCode}>
                {country.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Password" wide>
          <div className="relative">
            <input
              name="password"
              type={showPassword ? "text" : "password"}
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              className={`${brandInputClass} pr-12`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 grid size-8 -translate-y-1/2 place-items-center text-ash hover:text-bone"
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </Field>
        <Field label="How did you hear about us?" wide>
          <select name="referral" defaultValue="" className={brandInputClass}>
            <option value="">Choose one</option>
            {["Social Media", "Friend", "Google", "Event"].map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        </Field>
      </div>

      {error ? (
        <p role="alert" className="mt-5 text-sm text-red-400">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={loading}
        className="group mt-8 inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-gold px-7 font-medium text-on-gold transition-colors hover:bg-gold-bright disabled:opacity-70"
      >
        {loading ? <Loader2 className="size-5 animate-spin" /> : null}
        {loading ? "Creating your account…" : submitLabel}
        {loading ? null : <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />}
      </button>

      <p className="mt-6 text-center text-sm text-ash">
        Already have an account?{" "}
        <Link href={`/login?next=${encodeURIComponent(nextPath)}`} className="text-gold hover:underline">
          Log in
        </Link>
      </p>
    </form>
  );
}

function Field({ label, wide = false, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <label className={`block ${wide ? "sm:col-span-2" : ""}`}>
      <span className="mb-2 block text-sm text-ash">{label}</span>
      {children}
    </label>
  );
}
