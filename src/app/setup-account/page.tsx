import type { Metadata } from "next";
import AuthShell from "../../components/portal/AuthShell";
import SetupAccountForm from "../../views/SetupAccountForm";
import { connectToDatabase } from "../../lib/db";
import { findUserBySetupToken } from "../../lib/guest-checkout";

export const metadata: Metadata = {
  title: "Set up your dashboard",
  robots: { index: false },
};

export const dynamic = "force-dynamic";

export default async function SetupAccountPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token = "" } = await searchParams;
  await connectToDatabase();
  const user = token ? await findUserBySetupToken(token) : null;

  return (
    <AuthShell
      eyebrow="Set up your dashboard"
      title={user ? `Welcome, ${user.firstName}.` : "This link has expired."}
      description={
        user
          ? `Choose a password for ${user.email}. You'll use it to log in to your dashboard.`
          : "Setup links work for 30 days and only once. Enter your email and we'll send you a fresh one."
      }
    >
      <SetupAccountForm token={user ? token : ""} />
    </AuthShell>
  );
}
