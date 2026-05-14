export default function Page() {
  // Onboarding is intentionally paused for now. Keep the original
  // StudentOnboardingPage code in place so it can be re-enabled later.
  return (
    <section className="rounded-[28px] border border-primary/15 bg-white-soft p-8">
      <h1 className="text-3xl font-bold">Onboarding is currently paused</h1>
      <p className="mt-3 max-w-2xl text-neutral">
        You can continue using your dashboard without completing onboarding.
      </p>
    </section>
  );
}
