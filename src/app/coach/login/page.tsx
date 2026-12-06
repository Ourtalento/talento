import type { Metadata } from "next";
import { CoachLoginForm } from "../../../components/coach/CoachForms";
import AuthShell from "../../../components/portal/AuthShell";

export const metadata: Metadata = { title: "Coach sign in", robots: { index: false } };

export default function CoachLoginPage() {
  return (
    <AuthShell
      eyebrow="Coach portal"
      title="Make greatness inevitable."
      description="Sign in to see your clients, deliver their work and keep them accountable."
    >
      <CoachLoginForm />
    </AuthShell>
  );
}
