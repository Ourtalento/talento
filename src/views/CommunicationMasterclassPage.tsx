"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogPanel, DialogTitle } from "@headlessui/react";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Loader2, LockKeyhole, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import FaqSection from "../components/Home/FaqSection";
import { showError, showSuccess } from "../lib/toast";

type FormState = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
};

const initialForm: FormState = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
};

const weeks = [
  {
    week: "Week 1",
    title: "The Foundation",
    subtitle: "How to communicate who you are with clarity and confidence",
    body: "People often describe themselves in ways that confuse rather than compel. This session rebuilds how you introduce yourself, articulate your value, and show up in conversation with the kind of clarity that makes people lean in instead of zone out. You'll leave knowing exactly how to talk about who you are, what you do, and why it matters - in any context.",
  },
  {
    week: "Week 2",
    title: "The Pitch",
    subtitle: "How to sell yourself, your ideas, and your work without feeling pushy",
    body: "Selling is communicating. And whether you're pitching a client, applying for a role, or presenting an idea to your team - the structure of how you communicate your value determines whether people say yes or no. This session gives you a repeatable pitch framework you can use in every context - formal or informal, written or verbal.",
  },
  {
    week: "Week 3",
    title: "The Room",
    subtitle: "How to command attention in any environment",
    body: "Walking into a room, physically or virtually, and knowing how to hold space is a skill. Not a personality trait. A skill. This session covers how to show up with presence, how to manage nerves, how to speak so people listen, and how to make an impression that lasts beyond the conversation.",
  },
  {
    week: "Week 4",
    title: "The Brand",
    subtitle: "How to make your communication style a personal brand asset",
    body: "The way you communicate is part of your personal brand and it's working for you or against you right now. This final session ties everything together, showing you how to build a communication style that is distinctly yours and consistently positions you as someone worth knowing, following, and paying.",
  },
];

const audience = [
  "A student preparing to enter a competitive world that rewards those who can articulate their value clearly.",
  "A young professional who is good at your job but invisible in your industry.",
  "A founder or entrepreneur whose pitch isn't landing the way your product deserves.",
  "Someone who has ever walked away from an important conversation wishing you'd said something differently.",
];

const included = [
  "4 live virtual sessions with Precious Evans",
  "Session recordings available after each week",
  "Workbook and frameworks for each session",
  "Private community access for series participants",
];

const faqs = [
  {
    q: "Can I attend if I'm not a Ourtalento member?",
    a: "Yes. This series is open to everyone. It is a standalone programme separate from the Ourtalento community membership but you get to pay N18,000 instead of N25,000.",
  },
  {
    q: "What if I miss a session?",
    a: "All sessions are recorded and made available to registered participants within 48 hours.",
  },
  {
    q: "Is this a one-time payment?",
    a: "Yes. ₦25,000 covers all four sessions, the recordings, and the workbook.",
  },
  {
    q: "What platform will we use?",
    a: "Sessions will be hosted on Meet and WhatsApp. You will receive the link after registration.",
  },
  {
    q: "Will there be interaction or is it just a lecture?",
    a: "Every session is live and interactive. There will be Q&A, exercises, and direct feedback opportunities. This is not a passive experience.",
  },
];

function validateForm(form: FormState) {
  const errors: Partial<Record<keyof FormState, string>> = {};
  if (form.firstName.trim().length < 2) errors.firstName = "Enter your first name.";
  if (form.lastName.trim().length < 2) errors.lastName = "Enter your last name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
    errors.email = "Enter a valid email address.";
  }
  if (form.phone.replace(/\D/g, "").length < 7) {
    errors.phone = "Enter a valid phone number.";
  }
  return errors;
}

function RegistrationStatusVerifier() {
  const searchParams = useSearchParams();
  const reference = searchParams.get("event_reference");
  const checkedReference = useRef("");

  useEffect(() => {
    if (!reference || checkedReference.current === reference) return;
    checkedReference.current = reference;

    fetch("/api/events/command-the-room/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference }),
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message ?? "Could not verify payment.");
        }
        showSuccess("Payment confirmed. Your event spot has been secured.");
      })
      .catch((error) => {
        showError(
          error instanceof Error
            ? error.message
            : "Could not verify payment. Please contact support."
        );
      });
  }, [reference]);

  return null;
}

function RegisterModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [form, setForm] = useState<FormState>(initialForm);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>(
    {}
  );
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = useMemo(() => !submitting, [submitting]);

  function updateField(field: keyof FormState, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validateForm(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSubmitting(true);
    try {
      const response = await fetch("/api/events/command-the-room/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not start payment.");
      }

      if (result.data.alreadyPaid) {
        showSuccess("You are already registered for this event.");
        onClose();
        return;
      }

      window.location.href = result.data.authorizationUrl;
    } catch (error) {
      showError(error instanceof Error ? error.message : "Could not start payment.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onClose={submitting ? () => {} : onClose} className="relative z-[120]">
      <div className="fixed inset-0 bg-[#252525]/45 backdrop-blur-sm" aria-hidden="true" />
      <div className="fixed inset-0 overflow-y-auto px-4 py-6">
        <div className="flex min-h-full items-center justify-center">
          <DialogPanel className="w-full max-w-xl border-2 border-primary bg-white-soft p-5 shadow-[10px_10px_0_0_rgba(37,37,37,0.16)] sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-neutral">
                  Secure your spot
                </p>
                <DialogTitle className="mt-2 text-3xl text-primary">
                  Register for Command the Room
                </DialogTitle>
                <p className="mt-2 text-sm leading-relaxed text-[rgba(37,37,37,0.68)]">
                  Fill in your details. Paystack will open next for the ₦25,000
                  payment.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-primary text-primary disabled:opacity-50"
                aria-label="Close registration modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={submit} className="mt-6 grid gap-4 sm:grid-cols-2">
              {[
                ["firstName", "First name"],
                ["lastName", "Last name"],
                ["email", "Email address"],
                ["phone", "Phone number"],
              ].map(([field, label]) => (
                <label key={field} className="block">
                  <span className="text-sm font-semibold text-primary">{label}</span>
                  <input
                    value={form[field as keyof FormState]}
                    onChange={(event) =>
                      updateField(field as keyof FormState, event.target.value)
                    }
                    type={field === "email" ? "email" : "text"}
                    className={[
                      "mt-2 h-12 w-full rounded-2xl border bg-white px-4 text-sm outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10",
                      errors[field as keyof FormState]
                        ? "border-block-orange"
                        : "border-[#252525]/15",
                    ].join(" ")}
                    autoComplete={field}
                  />
                  {errors[field as keyof FormState] ? (
                    <span className="mt-1 block text-xs font-semibold text-block-orange">
                      {errors[field as keyof FormState]}
                    </span>
                  ) : null}
                </label>
              ))}

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="inline-flex w-full items-center justify-center gap-3 rounded-full bg-primary px-6 py-4 font-semibold text-white transition hover:bg-black disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      Opening Paystack...
                    </>
                  ) : (
                    <>
                      Continue to Paystack
                      <LockKeyhole className="h-5 w-5" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
}

export default function CommunicationMasterclassPage() {
  const [registerOpen, setRegisterOpen] = useState(false);
  const openRegister = () => setRegisterOpen(true);

  return (
    <>
      <Suspense fallback={null}>
        <RegistrationStatusVerifier />
      </Suspense>

      <main className="overflow-hidden">
        <section className="relative border-b border-[#252525]/10">
          {/* <div className="absolute inset-x-0 top-0 h-64 bg-[linear-gradient(180deg,rgba(235,135,21,0.18),rgba(255,251,248,0))]" /> */}
          <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:py-20 lg:max-w-[82%] lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
            >
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-neutral">
                4-week live virtual masterclass
              </p>
              <h1 className="mt-5 max-w-4xl text-[2.35rem] font-extrabold leading-[1.02] text-primary sm:text-6xl lg:text-7xl">
                Most People Talk But Few People Communicate & This Makes Sales
                Hard
              </h1>
              <p className="mt-6 max-w-2xl text-base font-medium leading-8 text-[rgba(37,37,37,0.72)] sm:text-lg">
                Command the Room is a 4-week live virtual practical masterclass
                for people who are ready to turn communication into their most
                powerful career and business asset.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={openRegister}
                  className="inline-flex w-fit items-center gap-3 rounded-full bg-primary px-7 py-4 font-semibold text-white transition hover:bg-black"
                >
                  Register Now
                  <ArrowRight className="h-5 w-5" />
                </button>
                <span className="text-sm font-semibold text-neutral">
                  ₦25,000 · Virtual · Limited spots
                </span>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.08 }}
              className="relative"
            >
              <div className="absolute -inset-4 rounded-[2.5rem] border border-white/70 bg-white/35 backdrop-blur-xl" />
              <div className="relative overflow-hidden border-2 border-primary bg-white-soft shadow-[14px_14px_0_0_rgba(37,37,37,0.12)]">
                <img
                  src="/images/events/ctr.png"
                  alt="Command the Room"
                  className="h-full min-h-[340px] w-full object-cover"
                />
              </div>
            </motion.div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14 sm:py-20 lg:max-w-[75%]">
          <div className="grid gap-8 lg:grid-cols-[0.75fr_1.25fr] lg:items-start">
            <div className="sticky top-24 hidden border-2 border-primary bg-white-soft/80 p-6 shadow-[8px_8px_0_0_rgba(37,37,37,0.08)] backdrop-blur lg:block">
              <p className="text-sm font-bold uppercase tracking-[0.22em] text-neutral">
                The problem
              </p>
              <h2 className="mt-3 text-3xl text-primary">
                Your ideas need a language people can act on.
              </h2>
            </div>
            <div className="space-y-6 text-lg leading-9 text-[rgba(37,37,37,0.72)]">
              <p>
                You have ideas worth hearing. You have value worth paying for.
                You have a story worth telling.
              </p>
              <p>
                But in meetings, something falls flat. In pitches, something
                gets lost. In conversations, you walk away wishing you&apos;d
                said what you actually meant. It&apos;s not because you
                don&apos;t have anything to say but because nobody ever taught
                you how to say it.
              </p>
              <p>
                Communication is the skill that multiplies every other skill
                you have. The most talented person in the room loses to the
                person who can articulate their value most clearly. Every time.
              </p>
              <p className="font-bold text-primary">
                This series exists to make sure that person is you.
              </p>
            </div>
          </div>
        </section>

        <section className="bg-[#252525] text-white">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:py-20 lg:max-w-[78%]">
            <div className="max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#d7cec4]">
                What you&apos;ll learn
              </p>
              <h2 className="mt-4 text-4xl sm:text-5xl">
                Four weeks. Four communication muscles.
              </h2>
            </div>
            <div className="mt-10 grid gap-5 md:grid-cols-2">
              {weeks.map((item) => (
                <article
                  key={item.week}
                  className="border border-white/15 bg-white/[0.06] p-6 backdrop-blur sm:p-7"
                >
                  <p className="text-xs font-bold uppercase tracking-[0.22em] text-block-orange">
                    {item.week}
                  </p>
                  <h3 className="mt-4 text-2xl text-white">{item.title}</h3>
                  <p className="mt-2 font-semibold text-white/88">
                    {item.subtitle}
                  </p>
                  <p className="mt-4 text-sm leading-7 text-white/68">
                    {item.body}
                  </p>
                </article>
              ))}
            </div>
            <button
              type="button"
              onClick={openRegister}
              className="mt-10 inline-flex items-center gap-3 rounded-full bg-white px-7 py-4 font-semibold text-primary transition hover:bg-[#f4ebe2]"
            >
              Register Now
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:py-20 lg:max-w-[75%] lg:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-neutral">
              Who this is for
            </p>
            <h2 className="mt-4 text-4xl text-primary sm:text-5xl">
              Built for people whose next level depends on being understood.
            </h2>
          </div>
          <div className="grid gap-4">
            {audience.map((item) => (
              <div
                key={item}
                className="flex gap-4 border-2 border-primary bg-white-soft p-5 shadow-[6px_6px_0_0_rgba(37,37,37,0.07)]"
              >
                <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-block-green" />
                <p className="leading-7 text-[rgba(37,37,37,0.72)]">{item}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="border-y border-[#252525]/10 bg-[#f8f0e8]">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:py-20 lg:max-w-[75%] lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
            <div className="border-2 border-primary bg-white-soft p-7 shadow-[8px_8px_0_0_rgba(37,37,37,0.1)]">
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-neutral">
                Facilitator
              </p>
              <h2 className="mt-4 text-4xl text-primary">Precious Evans</h2>
              <p className="mt-4 text-lg leading-8 text-[rgba(37,37,37,0.72)]">
                Personal Brand Strategist and Educator helping ambitious people
                build the internal foundations and external presence to attract
                the opportunities they deserve.
              </p>
            </div>
            <div className="space-y-6 text-lg leading-9 text-[rgba(37,37,37,0.72)]">
              <p>
                He built Talento - a growth ecosystem for young people aged
                18-30 from the lessons he learned building, failing, and
                rebuilding. Everything he teaches, he has lived.
              </p>
              <blockquote className="border-l-4 border-primary pl-6 text-2xl font-bold leading-9 text-primary">
                &quot;I don&apos;t just teach people how to build a brand. I
                build the person behind the brand.&quot; ~ Precious Evans
              </blockquote>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14 sm:py-20 lg:max-w-[75%]">
          <div className="grid gap-8 lg:grid-cols-[0.85fr_1.15fr]">
            <div className="border-2 border-primary bg-primary p-7 text-white shadow-[10px_10px_0_0_rgba(235,135,21,0.35)]">
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#d7cec4]">
                Fee
              </p>
              <p className="mt-4 text-5xl font-black">₦25,000</p>
              <p className="mt-3 text-white/75">For all four live sessions</p>
              <button
                type="button"
                onClick={openRegister}
                className="mt-7 inline-flex items-center gap-3 rounded-full bg-white px-6 py-4 font-semibold text-primary transition hover:bg-[#f4ebe2]"
              >
                Secure Your Spot - ₦25,000
                <ArrowRight className="h-5 w-5" />
              </button>
            </div>
            <div>
              <h2 className="text-4xl text-primary">What&apos;s included</h2>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {included.map((item) => (
                  <div
                    key={item}
                    className="border border-[#252525]/15 bg-white p-5"
                  >
                    <CheckCircle2 className="h-5 w-5 text-block-green" />
                    <p className="mt-3 font-semibold leading-7 text-primary">
                      {item}
                    </p>
                  </div>
                ))}
              </div>
              <div className="mt-8 space-y-4 text-lg leading-8 text-[rgba(37,37,37,0.72)]">
                <p>Spots are limited to ensure quality and interaction.</p>
                <p className="font-bold text-primary">
                  Your communication is either opening doors or closing them
                  right now. Four weeks from today, it will be your strongest
                  asset.
                </p>
              </div>
            </div>
          </div>
        </section>

        <FaqSection
          items={faqs}
          eyebrow="Command the Room FAQs"
          subtitle="Clear answers before you secure your spot."
        />
      </main>

      <RegisterModal open={registerOpen} onClose={() => setRegisterOpen(false)} />
    </>
  );
}
