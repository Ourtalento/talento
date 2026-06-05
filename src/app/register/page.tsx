import type { Metadata } from "next";
import { Suspense } from "react";
import RegistrationPage from "../../views/RegistrationPage";

export const metadata: Metadata = {
  title: "Register",
  description:
    "Apply to join Ourtalento and begin a more intentional growth journey with structure, clarity, and support.",
};

export default function Page() {
  return (
    <Suspense fallback={null}>
      <RegistrationPage />
    </Suspense>
  );
}
