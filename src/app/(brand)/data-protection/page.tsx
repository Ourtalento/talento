import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { Bullets, InfoTable, Mail } from "../../../components/brand/legal/LegalPage";
import { PRIVACY_EMAIL } from "../../../lib/site";

export const metadata: Metadata = {
  title: "Data Protection",
  description: "How Ourtalento protects your information: the laws we follow, our legal reasons for using data, security, access and how to use your rights.",
  alternates: { canonical: "/data-protection" },
};

const link = "text-gold underline-offset-4 hover:underline";

const sections = [
  {
    id: "laws",
    title: "The laws we follow",
    body: (
      <>
        <p>
          Ourtalento Limited is responsible for your data, and we follow the Nigeria Data Protection Act 2023. For members in the European Union and the United Kingdom, such as
          our Spain community, we also follow the General Data Protection Regulation (GDPR).
        </p>
        <p>
          Our{" "}
          <Link href="/privacy" className={link}>
            Privacy Policy
          </Link>{" "}
          lists what we collect and who we share it with. This page explains how we protect it.
        </p>
      </>
    ),
  },
  {
    id: "legal-reasons",
    title: "Our legal reasons for using your data",
    body: (
      <>
        <p>The law says we need a good reason for each way we use your information. Ours are:</p>
        <InfoTable
          head={["Reason", "What it covers"]}
          rows={[
            ["To provide the service you signed up for", "Your account, goals, tasks, Growth Score, community, mentor calls, Brand Doctor and payments."],
            ["Your consent", "Push notifications, marketing emails, the microphone and your photos. You can take consent back at any time in the app or your phone's settings."],
            ["Our legitimate interests", "Keeping Ourtalento safe, stopping abuse, fixing problems and improving the app, in ways you'd reasonably expect."],
            ["The law", "Keeping payment records for tax and answering lawful requests from the authorities."],
          ]}
        />
      </>
    ),
  },
  {
    id: "security",
    title: "How we keep it safe",
    body: (
      <Bullets
        items={[
          "Everything between the app, the website and our servers is encrypted in transit (HTTPS).",
          "Passwords are scrambled with a one-way hash. Nobody at Ourtalento can read them.",
          "Sign-ins use short-lived tokens. When you reset your password or delete your account, we sign you out on every device.",
          "Payment cards are handled only by Paystack, a licensed payment provider. Card numbers never touch our servers.",
          "Uploads use one-time signed links, so only the person who started an upload can complete it.",
          "Face ID and fingerprint checks happen on your phone. We never receive them.",
          "We keep secret keys out of our code and limit who can reach our systems.",
        ]}
      />
    ),
  },
  {
    id: "access",
    title: "Who on our team can see what",
    body: (
      <>
        <p>Every team member gets a role, and each role only sees what it needs:</p>
        <InfoTable
          head={["Role", "Can see"]}
          rows={[
            ["Coach", "The goals, tasks and proof of the members they coach."],
            ["Mentor", "Their own profile and the calls booked with them."],
            ["Community manager", "The communities they run and the reports made in them."],
            ["Lead coach", "All members' goals and progress, and Brand Doctor checkups, so they can plan the coaching."],
            ["Admin", "Everything needed to run Ourtalento, including accounts and payments. Only a few people have this role."],
          ]}
        />
        <p>Important team actions, like changing someone&apos;s role or suspending an account, are logged.</p>
      </>
    ),
  },
  {
    id: "transfers",
    title: "Data stored outside your country",
    body: (
      <p>
        Some of the services we use keep data in the United States or Europe. We only use services with strong security,
        and we rely on the safeguards the law allows for these transfers, such as standard contract terms.
      </p>
    ),
  },
  {
    id: "breaches",
    title: "If something goes wrong",
    body: (
      <p>
        If your information is ever exposed in a way that puts you at risk, we&apos;ll report it to the Nigeria Data
        Protection Commission (and any other authority that applies) within 72 hours of finding out, and tell you as soon as
        we can. We&apos;ll explain what happened and what you should do.
      </p>
    ),
  },
  {
    id: "retention",
    title: "How long we keep data",
    body: (
      <InfoTable
        head={["Data", "Kept for"]}
        rows={[
          ["Your account and profile", "Until you delete your account. Then your profile details are removed straight away."],
          ["Goals, tasks and progress", "Until you delete your account. After that they're no longer linked to you."],
          ["Group chat messages", "They stay in the chat, shown as “Deleted member”, so conversations still make sense."],
          ["Sign-ins and notification tokens", "Removed when you sign out or delete your account."],
          ["Payment records", "As long as tax and accounting law requires, without your profile."],
          ["Messages you send us", "As long as we need them to help you."],
        ]}
      />
    ),
  },
  {
    id: "rights",
    title: "How to use your rights",
    body: (
      <>
        <p>You have the right to:</p>
        <Bullets
          items={[
            "Get a copy of your information.",
            "Correct information that's wrong.",
            "Delete your account and information.",
            "Take your information to another service.",
            "Object to, or limit, how we use it.",
            "Take back consent you gave us.",
            "Complain to the Nigeria Data Protection Commission, or your local data protection authority if you live in the EU or UK.",
          ]}
        />
        <p>
          Most of this you can do yourself in the app, under Profile → Settings. You can{" "}
          <Link href="/delete-account" className={link}>
            delete your account
          </Link>{" "}
          there too. For anything else, email <Mail to={PRIVACY_EMAIL} /> from the address on your account. We&apos;ll
          confirm it&apos;s you, then reply within 30 days. It&apos;s free.
        </p>
      </>
    ),
  },
  {
    id: "contact",
    title: "Contact for data protection",
    body: (
      <p>
        Questions, requests or concerns about your data go to <Mail to={PRIVACY_EMAIL} />. Please put &ldquo;Data
        protection&rdquo; in the subject so it reaches the right person quickly.
      </p>
    ),
  },
];

export default function DataProtectionPage() {
  return (
    <LegalPage
      path="/data-protection"
      eyebrow="Data Protection"
      title="How we protect your data."
      updated="23 December 2026"
      intro={
        <p>
          You trust us with your goals, your progress and your words. This page explains the laws we follow, how we keep
          your information safe, who on our team can see it, and how to use your rights.
        </p>
      }
      sections={sections}
    />
  );
}
