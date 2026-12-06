import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import RegistrationPage from "../../views/RegistrationPage";

export const metadata: Metadata = {
  title: "Register",
  description:
    "Apply to join Ourtalento and begin a more intentional growth journey with structure, clarity, and support.",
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
