import type { Metadata } from "next";
import LegalPage, { Bullets, Mail } from "../../../components/brand/legal/LegalPage";

export const metadata: Metadata = {
  title: "Community Guidelines",
  description: "How we treat each other in Ourtalento communities, chats and calls, and what happens when someone crosses the line.",
  alternates: { canonical: "/community-guidelines" },
};

const sections = [
  {
    id: "spirit",
    title: "The spirit of the place",
    body: (
      <p>
        Ourtalento communities are where people show up for their goals in public. That takes courage. Everyone here
        should feel safe to share a weekly commit, a small win or a bad week, and get encouragement back.
      </p>
    ),
  },
  {
    id: "do",
    title: "Do",
    body: (
      <Bullets
        items={[
          "Cheer people on. A quick cheer on someone's commit goes a long way.",
          "Be honest about your progress. Real proof, real streaks.",
          "Give feedback kindly and specifically, and only when it's wanted.",
          "Keep posts on topic for the community you're in.",
          "Respect people's time on mentor calls: turn up, and cancel early if you can't.",
        ]}
      />
    ),
  },
  {
    id: "dont",
    title: "Don't",
    body: (
      <Bullets
        items={[
          "Bully, harass, threaten or shame anyone, in public or in private messages.",
          "Post hate or put people down for their race, tribe, religion, gender, sexuality, disability or where they're from.",
          "Share sexual, violent or shocking content.",
          "Share someone's personal details, or screenshots of private chats, without their permission.",
          "Spam, run scams, or sell to members who didn't ask.",
          "Pretend to be someone else, including the Ourtalento team.",
          "Post anything that breaks the law or someone else's copyright.",
        ]}
      />
    ),
  },
  {
    id: "safety",
    title: "Keeping yourself safe",
    body: (
      <Bullets
        items={[
          "In the app's Privacy settings, choose who can message you.",
          "Block anyone you don't want to hear from: open their profile and tap Report or block.",
          "Report a message by pressing and holding it, or a person from their profile. Reports go to the community's manager and the Ourtalento team.",
          "Never share your password or one-time codes. The Ourtalento team will never ask for them.",
        ]}
      />
    ),
  },
  {
    id: "consequences",
    title: "What happens if someone breaks the rules",
    body: (
      <>
        <p>We read every report. Depending on what happened, we may:</p>
        <Bullets
          items={[
            "Remove the post or message.",
            "Give a warning.",
            "Remove the person from the community.",
            "Suspend or close their account.",
          ]}
        />
        <p>If someone is in danger, we may contact the authorities.</p>
      </>
    ),
  },
  {
    id: "contact",
    title: "Need help?",
    body: (
      <p>
        If something in a community worries you, report it in the app or email <Mail to="support@ourtalento.com" />.
        We&apos;re here to help.
      </p>
    ),
  },
];

export default function CommunityGuidelinesPage() {
  return (
    <LegalPage
      path="/community-guidelines"
      eyebrow="Community Guidelines"
      title="Show up, and lift others up."
      updated="23 December 2026"
      intro={<p>A few simple rules keep Ourtalento communities kind, honest and safe for everyone.</p>}
      sections={sections}
    />
  );
}
