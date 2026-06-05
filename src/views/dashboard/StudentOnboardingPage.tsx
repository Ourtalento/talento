"use client";

import { Dialog, DialogPanel, DialogTitle } from "@headlessui/react";
import {
  Button,
  Checkbox,
  CircularProgress,
  FormControlLabel,
  MenuItem,
  Step,
  StepLabel,
  Stepper,
  TextField,
} from "@mui/material";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { softInputStyles } from "../../components/forms/formStyles";
import { showError } from "../../lib/toast";

type StateOption = { name: string; isoCode: string };

const steps = [
  "Personal Details",
  "Academic Background",
  "Self-Awareness",
  "Commitment",
  "Future & Confirmation",
];

const ages = Array.from({ length: 18 }, (_, index) => String(index + 15));
const graduationYears = [
  "Fresh Graduate",
  ...Array.from({ length: 8 }, (_, index) =>
    String(new Date().getFullYear() + index)
  ),
];
const clarityScores = Array.from({ length: 10 }, (_, index) => String(index + 1));

const confirmationOptions = [
  "I am a Nigerian undergraduate enrolled in a tertiary institution.",
  "I have answered all questions honestly and to the best of my ability.",
  "I understand that selection is not guaranteed and that low effort applications will not be considered.",
  "I am willing to commit to the program consistently if selected.",
];

const initialForm = {
  personal: {
    fullName: "",
    age: "",
    gender: "",
    email: "",
    whatsapp: "",
    stateOfOrigin: "",
    city: "",
    heardAbout: "",
  },
  academic: {
    institution: "",
    courseOfStudy: "",
    currentLevel: "",
    graduationYear: "",
    schoolStatus: "",
  },
  direction: {
    clarityScore: "",
    currentLifeDescription: "",
    helpAdvice: "",
    developmentArea: "",
    stoppedBuilding: "",
  },
  commitment: {
    whyCore: "",
    hoursPerWeek: "",
    accountabilityMeaning: "",
    inconsistencyReason: "",
    internetAccess: "",
  },
  future: {
    threeYearLife: "",
    underestimatedTrait: "",
    extraContext: "",
    confirmations: [] as string[],
  },
};

export default function StudentOnboardingPage() {
  const [activeStep, setActiveStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [required, setRequired] = useState(false);
  const [status, setStatus] = useState("not_required");
  const [states, setStates] = useState<StateOption[]>([]);
  const [form, setForm] = useState(initialForm);

  useEffect(() => {
    async function load() {
      try {
        const [onboardingResponse, statesResponse] = await Promise.all([
          fetch("/api/student/onboarding", { cache: "no-store" }),
          fetch("/api/geo/states?countryCode=NG"),
        ]);
        const onboardingResult = await onboardingResponse.json();
        const statesResult = await statesResponse.json();

        if (!onboardingResponse.ok || !onboardingResult.success) {
          throw new Error(onboardingResult.message ?? "Could not load onboarding.");
        }

        setRequired(onboardingResult.data.required);
        setStatus(onboardingResult.data.status);
        if (statesResponse.ok && statesResult.success) {
          setStates(statesResult.data);
        }
      } catch (error) {
        showError(error instanceof Error ? error.message : "Could not load onboarding.");
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  const isFinalStep = activeStep === steps.length - 1;

  function updateSection<
    Section extends keyof typeof initialForm,
    Field extends keyof (typeof initialForm)[Section],
  >(section: Section, field: Field, value: string) {
    setForm((current) => ({
      ...current,
      [section]: { ...current[section], [field]: value },
    }));
  }

  function toggleConfirmation(value: string) {
    setForm((current) => {
      const confirmations = current.future.confirmations.includes(value)
        ? current.future.confirmations.filter((item) => item !== value)
        : [...current.future.confirmations, value];
      return {
        ...current,
        future: { ...current.future, confirmations },
      };
    });
  }

  const currentRequiredValues = useMemo(() => {
    if (activeStep === 0) return Object.values(form.personal);
    if (activeStep === 1) return Object.values(form.academic);
    if (activeStep === 2) return Object.values(form.direction);
    if (activeStep === 3) return Object.values(form.commitment);
    return [form.future.threeYearLife, form.future.underestimatedTrait];
  }, [activeStep, form]);

  function canContinue() {
    const requiredValuesComplete = currentRequiredValues.every((value) =>
      String(value).trim()
    );

    if (!isFinalStep) return requiredValuesComplete;
    return (
      requiredValuesComplete &&
      form.future.confirmations.length === confirmationOptions.length
    );
  }

  async function submit() {
    if (!canContinue()) {
      showError("Please complete this step before submitting.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/student/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not submit onboarding.");
      }

      setStatus("submitted");
      setSuccessOpen(true);
    } catch (error) {
      showError(error instanceof Error ? error.message : "Could not submit onboarding.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="grid min-h-105 place-items-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!required || status === "approved") {
    return (
      <div className="rounded-[28px] border border-primary/15 bg-white-soft p-8">
        <h1 className="text-3xl font-bold">Onboarding is complete</h1>
        <p className="mt-2 text-neutral">Your account does not need this application step.</p>
        <Link
          href="/dashboard"
          className="mt-6 inline-flex rounded-xl bg-primary px-5 py-3 font-semibold text-white"
        >
          Back to dashboard
        </Link>
      </div>
    );
  }

  if (status === "submitted" || status === "rejected") {
    return (
      <div className="rounded-[28px] border border-primary/15 bg-white-soft p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-neutral">
          Ourtalento Core Application
        </p>
        <h1 className="mt-3 text-3xl font-bold">
          {status === "submitted" ? "Your application is being reviewed" : "Application not selected"}
        </h1>
        <p className="mt-3 max-w-2xl text-neutral">
          {status === "submitted"
            ? "You will be notified once an admin reviews your Ourtalento Core application."
            : "Your current application was not selected. Please contact Ourtalento support if you need clarification."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] bg-primary p-6 text-white sm:p-8">
        <p className="text-XS font-semibold uppercase tracking-[0.18em] text-white/70">
          Ourtalento Core Onboarding
        </p>
        <h1 className="mt-3 text-2xl font-bold">Complete your application</h1>
        <p className="mt-2 text-xs max-w-2xl text-white/80">
          This final onboarding step helps us review free Core Program applications for Nigerian undergraduates and fresh graduates.
        </p>
      </section>

      <section className="rounded-[28px] border border-primary/15 bg-white-soft p-5 sm:p-8">
        <div className="hidden md:block">
          <Stepper activeStep={activeStep} alternativeLabel className="mb-8 hidden md:flex">
            {steps.map((step) => (
              <Step key={step}>
                <StepLabel>{step}</StepLabel>
              </Step>
            ))}
          </Stepper>
        </div>

        <p className="mb-5 text-sm font-semibold text-neutral md:hidden">
          Step {activeStep + 1} of {steps.length}: {steps[activeStep]}
        </p>

        <div className="grid gap-5 md:grid-cols-2">
          {activeStep === 0 ? (
            <>
              <TextField label="Full name as it appears on your ID" value={form.personal.fullName} onChange={(event) => updateSection("personal", "fullName", event.target.value)} fullWidth sx={softInputStyles} />
              <TextField select label="Age" value={form.personal.age} onChange={(event) => updateSection("personal", "age", event.target.value)} fullWidth sx={softInputStyles}>
                {ages.map((age) => <MenuItem key={age} value={age}>{age}</MenuItem>)}
              </TextField>
              <TextField select label="Gender" value={form.personal.gender} onChange={(event) => updateSection("personal", "gender", event.target.value)} fullWidth sx={softInputStyles}>
                {["Male", "Female"].map((option) => <MenuItem key={option} value={option}>{option}</MenuItem>)}
              </TextField>
              <TextField label="Most active email address" type="email" value={form.personal.email} onChange={(event) => updateSection("personal", "email", event.target.value)} fullWidth sx={softInputStyles} />
              <TextField label="WhatsApp number" value={form.personal.whatsapp} onChange={(event) => updateSection("personal", "whatsapp", event.target.value)} fullWidth sx={softInputStyles} />
              <TextField select label="State of origin" value={form.personal.stateOfOrigin} onChange={(event) => updateSection("personal", "stateOfOrigin", event.target.value)} fullWidth sx={softInputStyles}>
                {states.map((state) => <MenuItem key={state.isoCode} value={state.name}>{state.name}</MenuItem>)}
              </TextField>
              <TextField label="Town or city you live in" value={form.personal.city} onChange={(event) => updateSection("personal", "city", event.target.value)} fullWidth sx={softInputStyles} />
              <TextField select label="How did you hear about us?" value={form.personal.heardAbout} onChange={(event) => updateSection("personal", "heardAbout", event.target.value)} fullWidth sx={softInputStyles}>
                {["Instagram", "TikTok", "LinkedIn", "WhatsApp", "Referred by a friend", "Precious Evans personal page", "Other"].map((option) => <MenuItem key={option} value={option}>{option}</MenuItem>)}
              </TextField>
            </>
          ) : null}

          {activeStep === 1 ? (
            <>
              <TextField label="University / institution" value={form.academic.institution} onChange={(event) => updateSection("academic", "institution", event.target.value)} fullWidth sx={softInputStyles} />
              <TextField label="Course of study" value={form.academic.courseOfStudy} onChange={(event) => updateSection("academic", "courseOfStudy", event.target.value)} fullWidth sx={softInputStyles} />
              <TextField select label="Current level" value={form.academic.currentLevel} onChange={(event) => updateSection("academic", "currentLevel", event.target.value)} fullWidth sx={softInputStyles}>
                {["100", "200", "300", "400", "500+", "Fresh Graduate"].map((option) => <MenuItem key={option} value={option}>{option}</MenuItem>)}
              </TextField>
              <TextField select label="Expected graduation year" value={form.academic.graduationYear} onChange={(event) => updateSection("academic", "graduationYear", event.target.value)} fullWidth sx={softInputStyles}>
                {graduationYears.map((year) => <MenuItem key={year} value={year}>{year}</MenuItem>)}
              </TextField>
              <TextField select label="Are you currently in school or on break?" value={form.academic.schoolStatus} onChange={(event) => updateSection("academic", "schoolStatus", event.target.value)} fullWidth sx={softInputStyles} className="md:col-span-2">
                {["Currently in school", "On industrial training", "On ASUU break / school break", "Other"].map((option) => <MenuItem key={option} value={option}>{option}</MenuItem>)}
              </TextField>
            </>
          ) : null}

          {activeStep === 2 ? (
            <>
              <TextField select label="How clear are you about your life direction right now?" value={form.direction.clarityScore} onChange={(event) => updateSection("direction", "clarityScore", event.target.value)} fullWidth sx={softInputStyles} className="md:col-span-2">
                {clarityScores.map((score) => <MenuItem key={score} value={score}>{score === "1" ? "1 - Completely lost" : score === "10" ? "10 - Absolutely certain" : score}</MenuItem>)}
              </TextField>
              <TextField label="Describe where you are in life right now" helperText="Be honest. Not where you want to be, where you actually are." placeholder="I'm in 300 level studying law, but I feel disconnected from it. I've been trying to figure out what I'm actually good at for the past year." value={form.direction.currentLifeDescription} onChange={(event) => updateSection("direction", "currentLifeDescription", event.target.value)} fullWidth multiline minRows={4} sx={softInputStyles} className="md:col-span-2" />
              <TextField label="What do people consistently come to you for help or advice on?" placeholder="People always ask me to help them write things or explain things clearly." value={form.direction.helpAdvice} onChange={(event) => updateSection("direction", "helpAdvice", event.target.value)} fullWidth multiline minRows={3} sx={softInputStyles} className="md:col-span-2" />
              <TextField select label="One area you want to develop in the next 12 months" value={form.direction.developmentArea} onChange={(event) => updateSection("direction", "developmentArea", event.target.value)} fullWidth sx={softInputStyles}>
                {["Personal branding", "Communication", "Leadership", "Content creation", "Income skills", "Career direction", "Confidence and discipline"].map((option) => <MenuItem key={option} value={option}>{option}</MenuItem>)}
              </TextField>
              <TextField label="Have you ever tried to build something and stopped?" placeholder="I tried freelance graphic design last year, but stopped after three months because I wasn't getting clients and lost motivation." value={form.direction.stoppedBuilding} onChange={(event) => updateSection("direction", "stoppedBuilding", event.target.value)} fullWidth multiline minRows={3} sx={softInputStyles} />
            </>
          ) : null}

          {activeStep === 3 ? (
            <>
              <TextField label="Why are you applying for Ourtalento Core Program specifically?" placeholder="I've been consuming content about personal branding for months, but I keep starting and stopping alone. I need structured environment with accountability." value={form.commitment.whyCore} onChange={(event) => updateSection("commitment", "whyCore", event.target.value)} fullWidth multiline minRows={4} sx={softInputStyles} className="md:col-span-2" />
              <TextField select label="How many hours per week can you realistically commit?" value={form.commitment.hoursPerWeek} onChange={(event) => updateSection("commitment", "hoursPerWeek", event.target.value)} fullWidth sx={softInputStyles}>
                {["Less than 2 hours", "2 to 4 hours", "4 to 6 hours", "6+ hours"].map((option) => <MenuItem key={option} value={option}>{option}</MenuItem>)}
              </TextField>
              <TextField select label="Do you have consistent internet access?" value={form.commitment.internetAccess} onChange={(event) => updateSection("commitment", "internetAccess", event.target.value)} fullWidth sx={softInputStyles}>
                {["Yes, consistently", "Most of the time", "Sometimes it can be unreliable", "Rarely"].map((option) => <MenuItem key={option} value={option}>{option}</MenuItem>)}
              </TextField>
              <TextField label="What does accountability mean to you?" placeholder="To me, accountability means having someone who actually checks if I did what I said I would, not just asking how I'm feeling." value={form.commitment.accountabilityMeaning} onChange={(event) => updateSection("commitment", "accountabilityMeaning", event.target.value)} fullWidth multiline minRows={3} sx={softInputStyles} className="md:col-span-2" />
              <TextField label="If selected and you didn't show up consistently, what would be the reason?" placeholder="Honestly, I'd probably struggle if things get academically intense or if I don't see early results. I tend to disconnect when I don't see progress." value={form.commitment.inconsistencyReason} onChange={(event) => updateSection("commitment", "inconsistencyReason", event.target.value)} fullWidth multiline minRows={3} sx={softInputStyles} className="md:col-span-2" />
            </>
          ) : null}

          {activeStep === 4 ? (
            <>
              <TextField label="Describe the life you want in three years" placeholder="In three years, I want to be earning at least 500k naira monthly from a skill I've built, having a strong personal brand in content strategy space, and not being dependent on anyone financially." value={form.future.threeYearLife} onChange={(event) => updateSection("future", "threeYearLife", event.target.value)} fullWidth multiline minRows={4} sx={softInputStyles} className="md:col-span-2" />
              <TextField label="What is one thing most people underestimate about you?" placeholder="People underestimate how determined I am once I'm in the right environment. I've always done better when I have structure and community around me." value={form.future.underestimatedTrait} onChange={(event) => updateSection("future", "underestimatedTrait", event.target.value)} fullWidth multiline minRows={3} sx={softInputStyles} className="md:col-span-2" />
              <TextField label="Anything else you want us to know? (Optional)" placeholder="Anything at all, a context, a challenge, something unique about your situation." value={form.future.extraContext} onChange={(event) => updateSection("future", "extraContext", event.target.value)} fullWidth multiline minRows={3} sx={softInputStyles} className="md:col-span-2" />
              <div className="md:col-span-2">
                {confirmationOptions.map((option) => (
                  <FormControlLabel key={option} control={<Checkbox checked={form.future.confirmations.includes(option)} onChange={() => toggleConfirmation(option)} />} label={option} />
                ))}
              </div>
            </>
          ) : null}
        </div>

        <div className="mt-8 flex justify-between gap-3">
          <Button disabled={activeStep === 0 || submitting} onClick={() => setActiveStep((step) => step - 1)} sx={{ color: "#252525", textTransform: "none", fontWeight: 700 }}>
            Back
          </Button>
          {isFinalStep ? (
            <Button variant="contained" disabled={!canContinue() || submitting} onClick={submit} sx={{ backgroundColor: "#252525", borderRadius: "10px", textTransform: "none", fontWeight: 700, px: 4 }}>
              {submitting ? <CircularProgress size={20} color="inherit" /> : "Submit Application"}
            </Button>
          ) : (
            <Button variant="contained" disabled={!canContinue()} onClick={() => setActiveStep((step) => step + 1)} sx={{ backgroundColor: "#252525", borderRadius: "10px", textTransform: "none", fontWeight: 700, px: 4 }}>
              Continue
            </Button>
          )}
        </div>
      </section>

      <Dialog open={successOpen} onClose={() => setSuccessOpen(false)} className="relative z-[100]">
        <div className="fixed inset-0 bg-black/35" aria-hidden="true" />
        <div className="fixed inset-0 grid place-items-center px-4">
          <DialogPanel className="w-full max-w-md rounded-[24px] bg-white-soft p-7 shadow-xl">
            <DialogTitle className="text-2xl font-bold text-primary">
              Application submitted
            </DialogTitle>
            <p className="mt-3 text-neutral">
              Your application is being processed. You will be notified once you have been accepted.
            </p>
            <Link
              href="/dashboard"
              className="mt-6 inline-flex rounded-xl bg-primary px-5 py-3 font-semibold text-white"
            >
              Return to overview
            </Link>
          </DialogPanel>
        </div>
      </Dialog>
    </div>
  );
}
