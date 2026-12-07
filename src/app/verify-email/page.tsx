import type { Metadata } from "next";
import { Suspense } from "react";
import VerifyEmailPage from "../../views/VerifyEmailPage";

export const metadata: Metadata = { title: "Verify email", robots: { index: false } };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <VerifyEmailPage />
    </Suspense>
  );
}
