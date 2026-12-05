import type { Metadata } from "next";
import { redirect } from "next/navigation";
import EngagementCard from "../../../components/brand/EngagementCard";
import { Accent, ButtonLink, Container, Eyebrow } from "../../../components/brand/primitives";
import { toClientEngagement } from "../../../lib/consulting";
import { getCurrentUserDocument } from "../../../lib/server-auth";
import { Engagement } from "../../../models/Engagement";

export const metadata: Metadata = {
  title: "My programme",
  robots: { index: false },
};

// Interim client area for consulting clients until the full dashboard (Phase 3).
export default async function MyProgrammePage() {
  const user = await getCurrentUserDocument();
  if (!user) redirect("/login?next=/my-programme");

  const engagements = await Engagement.find({
    userId: user._id,
    status: { $ne: "awaiting_payment" },
  }).sort({ createdAt: -1 });
  const items = engagements.map((engagement) => toClientEngagement(engagement, user));
  const pending = user.pendingOffer?.offer;

  return (
    <section className="relative overflow-hidden pb-24 pt-36 sm:pt-44">
      <div aria-hidden className="absolute -top-48 left-1/3 h-[32rem] w-[48rem] -translate-x-1/2 rounded-full bg-gold/15 blur-[140px]" />
      <Container className="relative max-w-4xl">
        <Eyebrow>Welcome, {user.firstName}</Eyebrow>
        <h1 className="mt-6 text-5xl font-semibold leading-[0.95] text-bone sm:text-6xl">
          Your <Accent>programme.</Accent>
        </h1>

        <div className="mt-12 space-y-6">
          {items.map((engagement) => (
            <EngagementCard key={engagement.id} engagement={engagement} />
          ))}

          {!items.length ? (
            <div className="rounded-[2rem] bg-ink-900 p-10 ring-1 ring-white/10">
              <h2 className="text-3xl font-semibold text-bone">Start with clarity.</h2>
              <p className="mt-3 max-w-lg text-ash">
                Book your Brand Clarity Audit to see exactly what stands between you and
                greatness.
              </p>
              <div className="mt-8">
                <ButtonLink href={`/checkout?offer=${pending ?? "audit"}${user.pendingOffer?.plan ? `&plan=${user.pendingOffer.plan}` : ""}`}>
                  {pending === "brand_build" ? "Continue to Brand Build" : "Book your audit · ₦25,000"}
                </ButtonLink>
              </div>
            </div>
          ) : null}
        </div>
      </Container>
    </section>
  );
}
