import LeadForm from "../LeadForm";
import { Accent, Container, SectionHeader } from "../primitives";
import { Reveal } from "../motion";
import StoreBadges from "./StoreBadges";

/** "Tell me when it's out" form. Sign-ups go to support@ourtalento.com. */
export default function AppWaitlist({ source }: { source: string }) {
  return (
    <section id="get-the-app" className="scroll-mt-24 py-24 sm:py-32">
      <Container className="grid items-center gap-12 lg:grid-cols-2">
        <Reveal>
          <SectionHeader
            eyebrow="Get the app"
            title={
              <>
                Be first in <Accent>line.</Accent>
              </>
            }
            intro="The Ourtalento app is coming to the App Store and Google Play. Leave your email and we'll tell you the day it's ready to download."
          />
          <StoreBadges className="mt-8" />
        </Reveal>
        <Reveal delay={0.1}>
          <LeadForm
            endpoint="/api/app-waitlist"
            subject={`App waitlist (${source})`}
            fields={[
              { name: "fullName", label: "Your name", required: true },
              { name: "email", label: "Email", type: "email", required: true },
              { name: "phone", label: "Phone (optional)", type: "tel", placeholder: "e.g. +234 801 234 5678", wide: true },
            ]}
            submitLabel="Tell me when it's out"
            successTitle="You're on the list."
            successBody="We'll email you as soon as the app is ready to download."
          />
        </Reveal>
      </Container>
    </section>
  );
}
