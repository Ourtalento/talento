import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { Bullets, Mail } from "../../../components/brand/legal/LegalPage";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: "The rules for using the Ourtalento app and website: accounts, payments, mentor calls, points, your content and ours.",
  alternates: { canonical: "/terms" },
};

const link = "text-gold underline-offset-4 hover:underline";

const sections = [
  {
    id: "agreement",
    title: "Agreeing to these terms",
    body: (
      <p>
        These terms are an agreement between you and Ourtalento Limited, a company registered in Nigeria. They apply when you use the Ourtalento app or website. By creating an account or using Ourtalento, you agree
        to them, and to our{" "}
        <Link href="/privacy" className={link}>
          Privacy Policy
        </Link>{" "}
        and{" "}
        <Link href="/community-guidelines" className={link}>
          Community Guidelines
        </Link>
        . If you don&apos;t agree, please don&apos;t use Ourtalento.
      </p>
    ),
  },
  {
    id: "account",
    title: "Your account",
    body: (
      <Bullets
        items={[
          "You must be 15 or older to have an account.",
          "Give us true details, and keep your password to yourself. You're responsible for what happens on your account.",
          "One person, one account. Don't sign up as someone else.",
          "Tell us straight away at support@ourtalento.com if you think someone else has got into your account.",
        ]}
      />
    ),
  },
  {
    id: "payments",
    title: "Memberships and payments",
    body: (
      <Bullets
        items={[
          "Prices are shown before you pay. Payments are taken by Paystack.",
          "A membership, such as Growth Circle, gives you access for the period you paid for. What it includes (for example, mentor call credits each month) is shown when you buy it.",
          "If you stop paying, your access ends when your paid period runs out.",
          "Unused time isn't refunded if you cancel or delete your account, unless the law says otherwise.",
          "Consulting services like Brand Sprint and Brand Build have their own terms, shown when you buy them.",
        ]}
      />
    ),
  },
  {
    id: "calls",
    title: "Mentor and Brand Doctor calls",
    body: (
      <Bullets
        items={[
          "Booking a mentor call uses call credits. The cost is shown before you confirm.",
          "Cancel more than 24 hours before the call to get your credit back.",
          "After a Brand Doctor checkup you can book one free call. You get one free Brand Doctor call every 30 days.",
          "Mentors and coaches share their experience and advice. It isn't legal, financial, medical or professional advice, and we can't promise any particular result.",
        ]}
      />
    ),
  },
  {
    id: "points",
    title: "Growth points",
    body: (
      <p>
        You earn points for showing up, and you can use them for a discount in the store, as shown in the app. Points have
        no cash value. They can&apos;t be cashed out, passed to someone else or used on event tickets. We may change how
        points are earned or spent; if we do, we&apos;ll show it in the app.
      </p>
    ),
  },
  {
    id: "your-content",
    title: "What you post",
    body: (
      <>
        <p>
          Your posts, photos, voice notes, proof and answers stay yours. By posting them, you let us store and show them
          in Ourtalento to the people you shared them with, so the app can work.
        </p>
        <p>
          Only post what you have the right to share, and follow the{" "}
          <Link href="/community-guidelines" className={link}>
            Community Guidelines
          </Link>
          . We may remove content that breaks them.
        </p>
      </>
    ),
  },
  {
    id: "our-content",
    title: "Our content",
    body: (
      <p>
        The app, the website, our lessons, the T.R.U.E. Method™, the Ourtalento name and logo belong to us. You can use
        them for your own growth while you&apos;re a member, but please don&apos;t copy, resell or share them outside
        Ourtalento without our written permission.
      </p>
    ),
  },
  {
    id: "dont",
    title: "Things you must not do",
    body: (
      <Bullets
        items={[
          "Break the law, or use Ourtalento to harm anyone.",
          "Try to get into other people's accounts or parts of our systems you're not allowed into.",
          "Copy, scrape or overload the app or website, or use bots to do it.",
          "Fake proof of tasks, or game points and streaks.",
          "Send spam or sell to members without their permission.",
        ]}
      />
    ),
  },
  {
    id: "ending",
    title: "Suspending or closing accounts",
    body: (
      <p>
        You can delete your account at any time in the app, under Profile → Settings, or by{" "}
        <Link href="/delete-account" className={link}>
          following these steps
        </Link>
        . We may suspend or close an account that breaks these terms or the Community Guidelines. Where it&apos;s fair
        and safe to do so, we&apos;ll tell you why first.
      </p>
    ),
  },
  {
    id: "liability",
    title: "Our responsibility",
    body: (
      <>
        <p>
          We work hard to keep Ourtalento running well, but we provide it as it is. Sometimes it may be unavailable or have
          mistakes, and we can&apos;t promise it will help you reach a particular goal: your results depend on you.
        </p>
        <p>
          As far as the law allows, we aren&apos;t responsible for losses you didn&apos;t see coming, and our total
          responsibility to you is limited to what you paid us in the 12 months before the problem. Nothing in these terms
          takes away rights you have by law.
        </p>
      </>
    ),
  },
  {
    id: "changes",
    title: "Changes to these terms",
    body: (
      <p>
        We may update these terms as Ourtalento grows. We&apos;ll change the date at the top, and tell you in the app or by
        email before an important change takes effect. If you keep using Ourtalento after that, you accept the new terms.
      </p>
    ),
  },
  {
    id: "law",
    title: "Law and disputes",
    body: (
      <p>
        These terms are governed by the laws of the Federal Republic of Nigeria. If something goes wrong, please talk to us
        first at <Mail to="support@ourtalento.com" />. Most problems can be fixed quickly that way. If you live in the EU or
        UK, you also keep the protections your local consumer law gives you.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      path="/terms"
      eyebrow="Terms of Use"
      title="The rules, kept simple."
      updated="23 December 2026"
      intro={
        <p>
          These terms explain what you can expect from Ourtalento and what we expect from you when you use our app and
          website.
        </p>
      }
      sections={sections}
    />
  );
}
