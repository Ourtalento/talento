"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { TextField, MenuItem, Button, CircularProgress } from "@mui/material";
import CountryCombobox from "../components/forms/CountryCombobox";
import PasswordField from "../components/forms/PasswordField";
import { goldButtonStyles, softInputStyles } from "../components/forms/formStyles";
import GoBackButton from "../components/ui/GoBackButton";
import { showError, showSuccess } from "../lib/toast";
import {
  OCCUPATIONS,
  PROGRAMS,
  REFERRALS,
  getAvailablePrograms,
  getProgramLabelForCountry,
} from "../lib/programs";
import BrandLogo from "../components/brand/BrandLogo";

type CountryOption = {
  name: string;
  isoCode: string;
};

type StateOption = {
  name: string;
  isoCode: string;
};

const initialForm = {
  firstName: "",
  lastName: "",
  email: "",
  password: "",
  confirmPassword: "",
  phone: "",
  country: "",
  state: "",
  program: "",
  occupation: "",
  referral: "",
  about: "",
};

export default function RegistrationPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [countries, setCountries] = useState<CountryOption[]>([]);
  const [states, setStates] = useState<StateOption[]>([]);
  const [geoLoading, setGeoLoading] = useState(true);
  const [statesLoading, setStatesLoading] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [detectedPricingCountry, setDetectedPricingCountry] = useState("DEFAULT");

  useEffect(() => {
    async function loadCountries() {
      try {
        const response = await fetch("/api/geo/countries");
        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message ?? "Failed to load countries.");
        }

        setCountries(result.data);
      } catch (error) {
        console.error(error);
        showError("Could not load countries.");
      } finally {
        setGeoLoading(false);
      }
    }

    loadCountries();
  }, []);

  useEffect(() => {
    const selectedProgram = searchParams.get("program");
    if (selectedProgram && PROGRAMS.some((program) => program.code === selectedProgram)) {
      setForm((current) => ({ ...current, program: selectedProgram }));
    }
  }, [searchParams]);

  useEffect(() => {
    async function loadPricing() {
      try {
        const response = await fetch("/api/pricing");
        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message ?? "Failed to load pricing.");
        }

        setDetectedPricingCountry(result.data.country ?? "DEFAULT");
      } catch (error) {
        console.error(error);
      }
    }

    loadPricing();
  }, []);

  const selectedCountryCode = useMemo(
    () => countries.find((country) => country.name === form.country)?.isoCode ?? "",
    [countries, form.country]
  );

  useEffect(() => {
    async function loadStates() {
      if (!selectedCountryCode) {
        setStates([]);
        return;
      }

      setStatesLoading(true);

      try {
        const response = await fetch(
          `/api/geo/states?countryCode=${selectedCountryCode}`
        );
        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message ?? "Failed to load states.");
        }

        const nextStates: StateOption[] = result.data.length
          ? result.data
          : [{ name: "N/A", isoCode: "N/A" }];

        setStates(nextStates);
        setForm((current) => ({
          ...current,
          state:
            current.state && nextStates.some((state) => state.name === current.state)
              ? current.state
              : nextStates[0]?.name ?? "",
        }));
      } catch (error) {
        console.error(error);
        showError("Could not load states.");
      } finally {
        setStatesLoading(false);
      }
    }

    loadStates();
  }, [selectedCountryCode]);

  function updateField(name: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  const pricingCountry = form.country || detectedPricingCountry;
  const availablePrograms = useMemo(() => getAvailablePrograms(pricingCountry), [pricingCountry]);

  useEffect(() => {
    if (
      form.program &&
      !availablePrograms.some((program) => program.code === form.program)
    ) {
      setForm((current) => ({ ...current, program: "" }));
    }
  }, [availablePrograms, form.program]);

  function validateForm() {
    if (
      !form.firstName ||
      !form.lastName ||
      !form.email ||
      !form.password ||
      !form.confirmPassword ||
      !form.phone ||
      !form.country ||
      !form.program ||
      !form.occupation ||
      !form.referral ||
      !form.about
    ) {
      return "Please fill all required fields.";
    }

    if (!/\S+@\S+\.\S+/.test(form.email)) {
      return "Enter a valid email address.";
    }

    if (form.password.length < 8) {
      return "Password must be at least 8 characters.";
    }

    if (form.password !== form.confirmPassword) {
      return "Passwords do not match.";
    }

    if (form.about.trim().length < 10) {
      return "Tell us more about yourself.";
    }

    return null;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const validationError = validateForm();
    if (validationError) {
      showError(validationError);
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          email: form.email.trim().toLowerCase(),
        }),
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Registration failed.");
      }

      showSuccess("Registration successful. Enter the OTP sent to your email.");
      router.push(`/verify-email?email=${encodeURIComponent(form.email.trim().toLowerCase())}`);
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : "Registration failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="brand-grain relative isolate min-h-screen overflow-hidden bg-ink-950">
      <div aria-hidden className="brand-grid-bg absolute inset-0" />
      <div
        aria-hidden
        className="absolute -top-40 left-1/2 h-[36rem] w-[56rem] -translate-x-1/2 rounded-full bg-gold/15 blur-[140px]"
      />

      <div className="relative z-10 mx-auto flex max-w-3xl items-center justify-between px-5 pt-8 sm:px-8">
        <Link href="/" aria-label="Ourtalento home">
          <BrandLogo className="h-8" />
        </Link>
        <GoBackButton fallbackHref="/" />
      </div>

      <div className="relative z-10 flex justify-center px-4 py-12">
        <div className="w-full max-w-3xl rounded-[2rem] bg-ink-900/90 px-5 py-8 ring-1 ring-white/10 backdrop-blur-xl md:p-10">
          <div className="mb-8">
            <p className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.2em] text-gold">
              <span aria-hidden className="h-px w-6 bg-gold/60" />
              Join the community
            </p>

            <h1 className="mt-5 text-4xl font-semibold leading-[1.02] text-bone md:text-5xl">
              Create your account.
            </h1>

            <p className="mt-4 text-ash">
              Already registered?{" "}
              <Link href="/login" className="font-medium text-gold hover:underline">
                Log in
              </Link>
              <span className="mx-2 text-smoke">·</span>
              Want help building your brand?{" "}
              <Link href="/brand-sprint" className="font-medium text-gold hover:underline">
                Join the next Brand Sprint
              </Link>
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
            <div className="grid gap-5 md:grid-cols-2">
              <TextField
                value={form.firstName}
                onChange={(event) => updateField("firstName", event.target.value)}
                label="First Name"
                fullWidth
                sx={softInputStyles}
              />
              <TextField
                value={form.lastName}
                onChange={(event) => updateField("lastName", event.target.value)}
                label="Last Name"
                fullWidth
                sx={softInputStyles}
              />
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <TextField
                value={form.email}
                onChange={(event) => updateField("email", event.target.value)}
                label="Email"
                type="email"
                fullWidth
                sx={softInputStyles}
              />
              <TextField
                value={form.phone}
                onChange={(event) => updateField("phone", event.target.value)}
                label="WhatsApp Number"
                fullWidth
                sx={softInputStyles}
              />
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <PasswordField
                value={form.password}
                onChange={(event) => updateField("password", event.target.value)}
                label="Password"
                fullWidth
                sx={softInputStyles}
                autoComplete="new-password"
              />
              <PasswordField
                value={form.confirmPassword}
                onChange={(event) =>
                  updateField("confirmPassword", event.target.value)
                }
                label="Confirm Password"
                fullWidth
                sx={softInputStyles}
                autoComplete="new-password"
              />
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <CountryCombobox
                countries={countries}
                disabled={geoLoading}
                loading={geoLoading}
                value={form.country}
                onChange={(value) => updateField("country", value)}
                sx={softInputStyles}
              />

              <TextField
                select
                label="State"
                value={form.state}
                onChange={(event) => updateField("state", event.target.value)}
                fullWidth
                sx={softInputStyles}
                disabled={!form.country || statesLoading}
              >
                {states.map((state) => (
                  <MenuItem key={state.isoCode} value={state.name}>
                    {state.name}
                  </MenuItem>
                ))}
              </TextField>
            </div>

            <TextField
              select
              label="Choose Plan"
              value={form.program}
              onChange={(event) => updateField("program", event.target.value)}
              fullWidth
              sx={softInputStyles}
            >
              {availablePrograms.map((program) => (
                <MenuItem key={program.code} value={program.code}>
                  {getProgramLabelForCountry(program, pricingCountry)}
                </MenuItem>
              ))}
            </TextField>

            <div className="grid gap-5 md:grid-cols-2">
              <TextField
                select
                label="Occupation"
                value={form.occupation}
                onChange={(event) => updateField("occupation", event.target.value)}
                fullWidth
                sx={softInputStyles}
              >
                {OCCUPATIONS.map((occupation) => (
                  <MenuItem key={occupation} value={occupation}>
                    {occupation}
                  </MenuItem>
                ))}
              </TextField>

              <TextField
                select
                label="How did you hear about us?"
                value={form.referral}
                onChange={(event) => updateField("referral", event.target.value)}
                fullWidth
                sx={softInputStyles}
              >
                {REFERRALS.map((referral) => (
                  <MenuItem key={referral} value={referral}>
                    {referral}
                  </MenuItem>
                ))}
              </TextField>
            </div>

            <TextField
              value={form.about}
              onChange={(event) => updateField("about", event.target.value)}
              label="Tell us a bit about yourself"
              fullWidth
              multiline
              minRows={4}
              sx={softInputStyles}
            />

            <Button
              type="submit"
              fullWidth
              variant="contained"
              disabled={loading}
              sx={goldButtonStyles}
            >
              {loading ? (
                <CircularProgress size={22} color="inherit" />
              ) : (
                "Create Account"
              )}
            </Button>
          </form>
        </div>
      </div>
    </section>
  );
}
