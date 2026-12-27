import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Accent, Container, Eyebrow } from "../../../components/brand/primitives";

export const metadata: Metadata = {
  title: "Help Center",
  description: "Answers to common questions about the Ourtalento app, the Growth Circle membership, payments, communities, mentor calls and your account.",
  alternates: { canonical: "/help" },
};

type Question = { q: string; a: React.ReactNode; text: string };
type Topic = { id: string; title: string; questions: Question[] };

/** `text` is the plain answer, for search engines; `a` is what people see. */
const qa = (q: string, text: string, a?: React.ReactNode): Question => ({ q, text, a: a ?? text });

const link = (href: string, label: string) => (
  <Link href={href} className="text-gold underline-offset-4 hover:underline">
    {label}
  </Link>
);

const TOPICS: Topic[] = [
  {
    id: "start",
    title: "Getting started",
    questions: [
      qa(
        "What is Ourtalento?",
        "Ourtalento helps you build your personal brand and career. You set a goal, get a clear plan of small daily tasks, track your streak and Growth Score, and stay accountable with a community that cheers you on. You can also book calls with mentors, join live classes and learn from the Library."
      ),
      qa(
        "Where should I start?",
        "Download the Ourtalento app and set your first goal. If you're working on a business or brand, take the free Brand Doctor assessment first: it shows where your brand stands and what to do next.",
        <>
          Download the {link("/app", "Ourtalento app")} and set your first goal. If you&apos;re working on a business or
          brand, take the free {link("/brand-doctor", "Brand Doctor")} assessment first: it shows where your brand stands
          and what to do next.
        </>
      ),
      qa(
        "Is Ourtalento free?",
        "Yes, you can use the app for free: set goals, plan your days, track your progress and join the Open Community. The Growth Circle membership adds members' communities, live classes, mentor call credits and members-only Library content."
      ),
      qa(
        "Do the app and the website use the same account?",
        "Yes. Sign in with the same email and password on both. Anything you pay for on the website, such as a Growth Circle membership, is unlocked in the app too."
      ),
    ],
  },
  {
    id: "app",
    title: "The app",
    questions: [
      qa(
        "How do I get the app?",
        "Visit ourtalento.com/app for the download links for iPhone and Android.",
        <>Visit our {link("/app", "app page")} for the download links for iPhone and Android.</>
      ),
      qa(
        "How do goals and daily tasks work?",
        "Tell us your goal and when you want to reach it, and the app breaks it into small daily and weekly tasks. Tick tasks off as you finish them. Finishing your day keeps your streak alive and raises your Growth Score."
      ),
      qa(
        "What is the Growth Score and streak?",
        "Your streak counts the days in a row you showed up and finished your tasks. Your Growth Score shows your progress over time, so you can see yourself grow week by week."
      ),
      qa(
        "How do Growth points work?",
        "You earn points for showing up: finishing your tasks, posting your weekly commit and more, up to 40 points a day. Every 100 points takes ₦500 off Library items and merchandise, for up to half the price."
      ),
      qa(
        "I'm not getting notifications. What should I do?",
        "Open your phone's Settings, find Ourtalento and make sure notifications are turned on. In the app, check Profile > Notifications. If you still get nothing, sign out and back in so your phone registers again."
      ),
      qa(
        "The app isn't working properly. What can I try?",
        "Close the app fully and open it again: updates download in the background and apply on the next start. Check your internet connection, and make sure you have the latest version from your app store. If it still isn't right, message us from Profile > Help & community guidelines in the app."
      ),
    ],
  },
  {
    id: "membership",
    title: "Membership and payments",
    questions: [
      qa(
        "What is the Growth Circle?",
        "The Growth Circle is our membership. It includes members' communities, live classes with mentors, two mentor call credits every month, members-only Library content and more. In Nigeria it's ₦4,800 a month. Brand Build clients get three months free."
      ),
      qa(
        "How do I pay for the Growth Circle?",
        "Log in on the website and go to ourtalento.com/membership, or Growth Circle > Membership in your dashboard. Pay securely with Paystack by card or bank transfer. Your membership starts straight away, on the website and in the app.",
        <>
          Log in on the website and go to {link("/membership", "ourtalento.com/membership")}, or Growth Circle &gt;
          Membership in your dashboard. Pay securely with Paystack by card or bank transfer. Your membership starts
          straight away, on the website and in the app.
        </>
      ),
      qa(
        "I use the app on iPhone. How do I become a member?",
        "Memberships can't be bought inside the iPhone app. Log in at ourtalento.com/membership with the same account you use in the app and pay there. Then reopen the app: everything is unlocked.",
        <>
          Memberships can&apos;t be bought inside the iPhone app. Log in at{" "}
          {link("/membership", "ourtalento.com/membership")} with the same account you use in the app and pay there. Then
          reopen the app: everything is unlocked.
        </>
      ),
      qa(
        "Does my membership renew automatically?",
        "No. Nothing renews automatically, and we never store your card. We remind you before your membership ends. Paying early adds a month to the end of your current access, so you never lose days."
      ),
      qa(
        "I paid but my membership isn't showing. What should I do?",
        "Give it a minute, then close and reopen the app or refresh the page. Make sure you're signed in with the same email you paid with. If it still isn't there, message us with your payment reference and we'll sort it out quickly."
      ),
      qa(
        "Can I pay in another currency?",
        "Prices are in naira in Nigeria. Members of the Spain Community in Europe pay in euros. You'll see the right price for where you are when you check out."
      ),
    ],
  },
  {
    id: "community",
    title: "Communities and chat",
    questions: [
      qa(
        "Which communities can I join?",
        "Everyone can join the Open Community. Members' communities, such as the Growth Community, are for Growth Circle members. You can join as many as you're allowed to and look inside a community before you join."
      ),
      qa(
        "How do I send a direct message?",
        "In Community, open Direct Messages and tap the new chat button, or open someone's profile and tap Message. If you don't share a community yet, your message arrives as a request they can accept."
      ),
      qa(
        "How do I report a message or block someone?",
        "Long-press a message and tap Report to tell our moderators. To block someone, open their profile and tap Block. They can't message you, and you can unblock them any time in Profile > Privacy & safety > Blocked people."
      ),
      qa(
        "What are the community rules?",
        "Be kind, keep it real and keep it on topic. No spam, harassment or selling without permission. Read the full Community Guidelines on our website.",
        <>
          Be kind, keep it real and keep it on topic. No spam, harassment or selling without permission. Read the full{" "}
          {link("/community-guidelines", "Community Guidelines")}.
        </>
      ),
    ],
  },
  {
    id: "mentors",
    title: "Mentors, calls and events",
    questions: [
      qa(
        "How do I book a call with a mentor?",
        "In the app, open Mentors, choose a mentor and pick a free time on their calendar. You get a confirmation email with the meeting link and a reminder before the call."
      ),
      qa(
        "How many mentor calls do I get?",
        "Growth Circle members get two call credits every month. Some calls, like your kickoff call, are free."
      ),
      qa(
        "Can I cancel or move a call?",
        "Yes. Open the booking in the app and choose Reschedule or Cancel. Cancelling in good time gives your credit back. Please cancel early so someone else can take the time."
      ),
      qa(
        "How do live classes and events work?",
        "Live classes are online sessions with mentors for Growth Circle members. Events are listed in the app and on our Events page, with tickets where needed. You'll get a reminder before each one starts."
      ),
    ],
  },
  {
    id: "programmes",
    title: "Brand programmes",
    questions: [
      qa(
        "What is the difference between Brand Sprint and Brand Build?",
        "Brand Sprint is a four-week group programme for up to 20 people. Brand Build is a six-week, one-on-one programme with dedicated strategy and hands-on support, and it includes three months of the Growth Circle.",
        <>
          {link("/brand-sprint", "Brand Sprint")} is a four-week group programme for up to 20 people.{" "}
          {link("/brand-build", "Brand Build")} is a six-week, one-on-one programme with dedicated strategy and hands-on
          support, and it includes three months of the Growth Circle.
        </>
      ),
      qa(
        "Do you work with universities and organisations?",
        "Yes. We run workshops for universities, student unions, NGOs and companies. Send us an enquiry and we'll put together a proposal.",
        <>
          Yes. We run {link("/workshops", "workshops")} for universities, student unions, NGOs and companies. Send us an
          enquiry and we&apos;ll put together a proposal.
        </>
      ),
    ],
  },
  {
    id: "account",
    title: "Account and privacy",
    questions: [
      qa(
        "I forgot my password.",
        "Tap Forgot password on the log-in screen in the app or on the website. We'll email you a code to set a new one.",
        <>
          Tap Forgot password on the log-in screen in the app, or {link("/forgot-password", "reset it here")}. We&apos;ll
          email you a code to set a new one.
        </>
      ),
      qa(
        "How do I change my name, photo or username?",
        "In the app, go to Profile > Settings > Edit profile. On the website, open Settings in your dashboard."
      ),
      qa(
        "How do I delete my account?",
        "In the app, go to Profile > Settings > Delete account. You can also ask for deletion on our website. Deleting your account removes your profile and personal data permanently.",
        <>
          In the app, go to Profile &gt; Settings &gt; Delete account, or {link("/delete-account", "ask for deletion here")}.
          Deleting your account removes your profile and personal data permanently.
        </>
      ),
      qa(
        "How do you use my data?",
        "We only use your data to run Ourtalento and never sell it. You can download a copy of your data from the app's settings. Read our Privacy Policy for the details.",
        <>
          We only use your data to run Ourtalento and never sell it. You can download a copy of your data from the
          app&apos;s settings. Read our {link("/privacy", "Privacy Policy")} for the details.
        </>
      ),
    ],
  },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: TOPICS.flatMap((t) =>
    t.questions.map((item) => ({ "@type": "Question", name: item.q, acceptedAnswer: { "@type": "Answer", text: item.text } }))
  ),
};

export default function HelpCenterPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <section className="relative overflow-hidden pb-10 pt-32 sm:pb-16 sm:pt-48">
        <div aria-hidden className="brand-grid-bg absolute inset-0" />
        <div aria-hidden className="absolute -top-48 left-1/3 h-[36rem] w-[50rem] -translate-x-1/2 rounded-full bg-gold/15 blur-[140px]" />
        <Container className="relative">
          <Eyebrow>Help Center</Eyebrow>
          <h1 className="mt-6 text-5xl font-semibold leading-[0.95] text-bone sm:text-6xl">
            How can we <Accent>help?</Accent>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-ash">
            Answers to the questions people ask most about the app, the Growth Circle, payments and your account.
          </p>
          <nav aria-label="Topics" className="mt-10 flex flex-wrap gap-3">
            {TOPICS.map((topic) => (
              <a
                key={topic.id}
                href={`#${topic.id}`}
                className="rounded-full bg-ink-900 px-4 py-2 text-sm text-bone ring-1 ring-white/10 transition hover:text-gold hover:ring-gold/40"
              >
                {topic.title}
              </a>
            ))}
          </nav>
        </Container>
      </section>

      <Container className="space-y-16 pb-24 sm:space-y-20 sm:pb-36">
        {TOPICS.map((topic) => (
          <section key={topic.id} id={topic.id} className="scroll-mt-28 grid gap-6 lg:grid-cols-[1fr_2fr] lg:gap-14">
            <h2 className="text-2xl font-semibold text-bone sm:text-3xl">{topic.title}</h2>
            <div className="divide-y divide-white/10 border-y border-white/10">
              {topic.questions.map((item) => (
                <details key={item.q} className="group py-2 [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg text-bone">
                    {item.q}
                    <span className="grid size-9 shrink-0 place-items-center rounded-full ring-1 ring-white/15 transition-transform duration-300 group-open:rotate-45 group-open:bg-gold group-open:text-on-gold group-open:ring-gold">
                      <Plus className="size-4" />
                    </span>
                  </summary>
                  <p className="max-w-2xl pb-6 leading-relaxed text-ash">{item.a}</p>
                </details>
              ))}
            </div>
          </section>
        ))}

        <div className="rounded-[2rem] bg-ink-900 p-8 ring-1 ring-white/10 sm:p-12">
          <h2 className="text-2xl font-semibold text-bone">Still need help?</h2>
          <p className="mt-3 max-w-xl text-ash">
            Message us from Profile &gt; Help &amp; community guidelines in the app, or write to us from the contact page. We reply within two
            working days.
          </p>
          <Link
            href="/contact"
            className="mt-6 inline-flex h-12 items-center rounded-full bg-gold px-6 font-medium text-on-gold hover:bg-gold-bright"
          >
            Contact us
          </Link>
        </div>
      </Container>
    </>
  );
}
