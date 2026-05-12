"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { TextField, MenuItem, Button, CircularProgress } from "@mui/material";
import CountryCombobox from "../components/forms/CountryCombobox";
import PasswordField from "../components/forms/PasswordField";
import { softInputStyles } from "../components/forms/formStyles";
import GoBackButton from "../components/ui/GoBackButton";
import { showError, showSuccess } from "../lib/toast";
import {
  OCCUPATIONS,
  PROGRAMS,
  REFERRALS,
  getProgramLabelForCountry,
  isNigerianCountry,
} from "../lib/programs";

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
  const [nigerianFreeProgramEnabled, setNigerianFreeProgramEnabled] =
    useState(true);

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
    async function loadSettings() {
      try {
        const response = await fetch("/api/settings");
        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message ?? "Failed to load settings.");
        }

        setNigerianFreeProgramEnabled(
          Boolean(result.data.nigerianFreeProgramEnabled)
        );
      } catch (error) {
        console.error(error);
      }
    }

    loadSettings();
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

  const availablePrograms = useMemo(
    () =>
      PROGRAMS.filter(
        (program) =>
          program.code !== "core" ||
          !isNigerianCountry(form.country) ||
          nigerianFreeProgramEnabled
      ),
    [form.country, nigerianFreeProgramEnabled]
  );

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
    <section className="relative isolate min-h-screen bg-white-soft">
      <div
        className="pointer-events-none fixed inset-0 z-0 opacity-70"
        style={{
          backgroundImage: "url(/homebg.svg)",
          backgroundRepeat: "repeat",
          backgroundSize: "auto",
        }}
      />

      <div className="relative z-10">
        <GoBackButton
          fallbackHref="/"
          className="ml-4 pt-[5%] md:ml-[10%]"
        />
      </div>

      <div className="relative z-10 flex min-h-screen items-center justify-center py-12 md:px-4">
        <div className="w-full max-w-3xl rounded-md bg-[#F4F0ED] px-4 py-8 shadow-sm md:p-10">
          <div className="mb-6">
            <span className="mb-4 inline-block bg-primary px-4 py-2 text-xs font-semibold text-white">
              Join Talento Today
            </span>

            <h1 className="text-2xl font-bold leading-snug text-gray-800 md:text-3xl">
              Kindly, Fill the Form to
              <br />
              Create Your Account
            </h1>

            <p className="mt-4 text-sm text-[rgba(37,37,37,0.68)]">
              Already registered?{" "}
              <Link href="/login" className="font-semibold text-primary underline">
                Log in here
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
              label="Choose Program"
              value={form.program}
              onChange={(event) => updateField("program", event.target.value)}
              fullWidth
              sx={softInputStyles}
            >
              {availablePrograms.map((program) => (
                <MenuItem key={program.code} value={program.code}>
                  {getProgramLabelForCountry(program, form.country)}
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
              sx={{
                backgroundColor: "#1f1f1f",
                paddingY: "14px",
                borderRadius: "10px",
                textTransform: "none",
                fontWeight: 600,
                "&:hover": { backgroundColor: "#000" },
              }}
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
