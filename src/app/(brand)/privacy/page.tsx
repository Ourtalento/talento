import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { Bullets, InfoTable, Mail } from "../../../components/brand/legal/LegalPage";
import { PRIVACY_EMAIL } from "../../../lib/site";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What information Ourtalento collects through its app and website, why, who we share it with, and the choices you have.",
  alternates: { canonical: "/privacy" },
};

const sections = [
  {
    id: "who-we-are",
    title: "Who we are",
    body: (
      <>
        <p>
          Ourtalento Limited (&ldquo;Ourtalento&rdquo;) is a personal brand consulting and coaching company registered in Nigeria. We run the Ourtalento app (on iPhone and Android) and
          the website at ourtalento.com. In this policy, &ldquo;we&rdquo; and &ldquo;us&rdquo; means Ourtalento, and
          &ldquo;you&rdquo; means anyone who uses the app or the website.
        </p>
        <p>
          We decide how your information is used, so we are responsible for it. If you have any question about your
          information, email <Mail to={PRIVACY_EMAIL} />.
        </p>
      </>
    ),
  },
  {
    id: "what-we-collect",
    title: "What we collect",
    body: (
      <>
        <p>We only collect what we need to run Ourtalento for you.</p>
        <InfoTable
          head={["What", "Examples"]}
          rows={[
            ["Account details", "Your name, email address, password (stored scrambled, never in plain text), country, state and city."],
            ["Profile details you choose to add", "Phone number, username, photo, occupation, a short bio and how you heard about us."],
            ["Your goals and progress", "Goals, daily tasks, ticks, check-ins, the proof you submit (photos or files), streaks, points, badges and your Growth Score."],
            ["What you post in the community", "Messages, photos, voice notes, weekly commits, cheers, and any reports or blocks you make."],
            ["Brand Doctor answers", "Your answers to the checkup questions and any extra notes you write."],
            ["Mentor calls", "The calls you book, their times, and any rating you leave afterwards."],
            ["Payments", "What you bought, the amount, the plan and the payment reference. Card details go straight to our payment provider. We never see or store them."],
            ["Device and sign-in", "A notification token for your phone, the type of device, when you were last active, and your sign-in sessions."],
            ["Messages to us", "What you send through our forms or by email, such as a contact request or the app waiting list."],
          ]}
        />
        <p>
          <strong className="text-bone">Microphone and photos.</strong> The app only asks for the microphone when you record
          a voice note, and only opens your photos when you pick one to share. You can say no and still use the rest of the
          app.
        </p>
        <p>
          <strong className="text-bone">Face ID and fingerprint.</strong> If you turn on quick unlock, your phone checks your
          face or fingerprint itself. We never receive it.
        </p>
        <p>
          We don&apos;t use advertising trackers, and we don&apos;t sell your information to anyone.
        </p>
      </>
    ),
  },
  {
    id: "how-we-use-it",
    title: "How we use it",
    body: (
      <Bullets
        items={[
          "To create your account, sign you in and keep it secure.",
          "To show your goals, tasks, streaks, points and Growth Score, and to let your coach plan your tasks.",
          "To run the community: show your posts to the people in it, and deal with reports.",
          "To book mentor calls and Brand Doctor calls, and send you the call link and reminders.",
          "To take payments and manage your membership.",
          "To send notifications and emails you've asked for, like task reminders and updates. You can turn these off in the app's settings.",
          "To answer you when you contact us.",
          "To understand what's working and fix problems in the app.",
          "To follow the law, for example keeping payment records for tax.",
        ]}
      />
    ),
  },
  {
    id: "who-can-see-it",
    title: "Who can see your information",
    body: (
      <>
        <p>
          <strong className="text-bone">Other members</strong> can see your name, username, photo, city and what you post in
          communities you&apos;ve joined. In the app&apos;s Privacy settings you choose who can message you and who can see
          your Growth Score.
        </p>
        <p>
          <strong className="text-bone">The Ourtalento team</strong> can see what they need to help you. Coaches see the goals
          and tasks of the members they coach. Mentors see the calls booked with them. Community managers see the
          communities they run. Only a small number of admins can see everything, and each person only gets the access
          their role needs.
        </p>
      </>
    ),
  },
  {
    id: "services-we-use",
    title: "Services we share it with",
    body: (
      <>
        <p>
          We use a few trusted companies to run Ourtalento. They only get the information they need to do their job for
          us, and they may not use it for anything else.
        </p>
        <InfoTable
          head={["Service", "What it does for us"]}
          rows={[
            ["Vercel", "Hosts our website and the servers the app talks to."],
            ["MongoDB", "Stores our database."],
            ["Cloudinary", "Stores the photos and voice notes you upload."],
            ["Paystack", "Takes card and bank payments. Paystack handles your card details directly."],
            ["Cal.com", "Schedules mentor and Brand Doctor calls."],
            ["Expo, Google (Firebase) and Apple", "Deliver push notifications to your phone."],
            ["Our email provider", "Sends account emails, reminders and replies."],
            ["Google Translate", "Translates the website, only if you choose a language with the translate button."],
          ]}
        />
        <p>
          We may also share information if the law requires it, to protect someone&apos;s safety, or if Ourtalento is ever
          joined with another company (we would tell you first).
        </p>
      </>
    ),
  },
  {
    id: "where-its-stored",
    title: "Where it's stored",
    body: (
      <p>
        Some of these services keep data on servers outside your country, including in the United States and Europe. When
        that happens, we make sure the service protects your information to the standard the law requires. Read{" "}
        <Link href="/data-protection" className="text-gold underline-offset-4 hover:underline">
          Data Protection
        </Link>{" "}
        for how we keep it safe.
      </p>
    ),
  },
  {
    id: "how-long",
    title: "How long we keep it",
    body: (
      <Bullets
        items={[
          "We keep your account information for as long as your account is open.",
          "When you delete your account, we remove your name, email, phone, photo, bio and other profile details straight away, sign you out everywhere and remove your notification tokens.",
          "Messages you sent in group chats stay so conversations still make sense, but they show as “Deleted member” with no link to you.",
          "We keep payment records, without your profile, for as long as tax and accounting law requires.",
        ]}
      />
    ),
  },
  {
    id: "your-choices",
    title: "Your rights and choices",
    body: (
      <>
        <p>You can:</p>
        <Bullets
          items={[
            "See and update your details at any time in the app, under Profile and Settings.",
            "Ask for a copy of the information we hold about you.",
            "Ask us to correct anything that's wrong.",
            <>
              Delete your account in the app (Profile → Settings → Delete account), or{" "}
              <Link href="/delete-account" className="text-gold underline-offset-4 hover:underline">
                follow these steps
              </Link>{" "}
              if you no longer have the app.
            </>,
            "Turn off notifications and emails in the app's settings, or with the unsubscribe link in any email.",
            "Object to how we use your information, or ask us to limit it.",
            "Complain to your data protection authority. In Nigeria that's the Nigeria Data Protection Commission.",
          ]}
        />
        <p>
          For anything that isn&apos;t in the app, email <Mail to={PRIVACY_EMAIL} /> from the address on your account.
          We&apos;ll reply within 30 days.
        </p>
      </>
    ),
  },
  {
    id: "children",
    title: "Children",
    body: (
      <p>
        Ourtalento is for adults and young professionals. It isn&apos;t meant for anyone under 15, and we don&apos;t
        knowingly collect information from children. If you think a child has signed up, email <Mail to={PRIVACY_EMAIL} />{" "}
        and we&apos;ll delete the account.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to this policy",
    body: (
      <p>
        If we change this policy, we&apos;ll update the date at the top. If the change is important, we&apos;ll also tell
        you in the app or by email before it takes effect.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact us",
    body: (
      <p>
        Questions about your privacy? Email <Mail to={PRIVACY_EMAIL} /> or use our{" "}
        <Link href="/contact" className="text-gold underline-offset-4 hover:underline">
          contact page
        </Link>
        .
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      path="/privacy"
      eyebrow="Privacy Policy"
      title="Your information, in plain words."
      updated="23 December 2026"
      intro={
        <p>
          This policy explains what information Ourtalento collects when you use our app and website, why we need it,
          who we share it with, and the choices you have. We&apos;ve kept it short and simple on purpose.
        </p>
      }
      sections={sections}
    />
  );
}
