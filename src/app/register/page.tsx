import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import RegistrationPage from "../../views/RegistrationPage";

export const metadata: Metadata = {
  title: "Join the community",
  description:
    "Join the Ourtalento community: the Growth Circle in Nigeria, or the Spain and Europe community.",
  robots: { index: false },
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ offer?: string; plan?: string }>;
}) {
  // Consulting offers use the new signup flow.
  const { offer, plan } = await searchParams;
  if (offer === "audit" || offer === "brand_build") {
    redirect(`/start?offer=${offer}${plan ? `&plan=${encodeURIComponent(plan)}` : ""}`);
  }

  return (
    <Suspense fallback={null}>
      <RegistrationPage />
    </Suspense>
  );
}
