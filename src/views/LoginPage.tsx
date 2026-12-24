"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TextField, Button, CircularProgress } from "@mui/material";
import AuthShell from "../components/portal/AuthShell";
import PasswordField from "../components/forms/PasswordField";
import { goldButtonStyles, softInputStyles } from "../components/forms/formStyles";
import { showError, showSuccess } from "../lib/toast";

function isClientAreaPath(path: string) {
  return ["/dashboard", "/checkout", "/my-programme"].some((prefix) => path.startsWith(prefix)) && !path.startsWith("//");
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [setupEmail, setSetupEmail] = useState("");
  const [setupSent, setSetupSent] = useState(false);

  async function resendSetupLink() {
    await fetch("/api/auth/setup-account/resend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: setupEmail }),
    }).catch(() => null);
    setSetupSent(true);
    showSuccess("Check your inbox for your setup link.");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        if (result.details?.setupRequired) {
          setSetupEmail(result.details.email);
          setSetupSent(false);
          return;
        }

        if (result.details?.verificationRequired) {
          router.push(`/verify-email?email=${encodeURIComponent(result.details.email)}`);
          showError("Verify your email before logging in.");
          return;
        }

        throw new Error(result.message ?? "Login failed.");
      }

      showSuccess("Login successful.");
      const next = new URLSearchParams(window.location.search).get("next");
      // Only follow internal client-area links (e.g. /dashboard?renew=1, /checkout?offer=audit).
      router.push(next && isClientAreaPath(next) ? next : "/dashboard");
      router.refresh();
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : "Login failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      showBackButton
      backFallbackHref="/"
      eyebrow="Welcome back"
      title="Pick up where greatness left off."
      description="Log in to see your programme, sessions and everything you've built so far."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <TextField
          label="Email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          fullWidth
          sx={softInputStyles}
        />
        <PasswordField
          label="Password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          fullWidth
          sx={softInputStyles}
          autoComplete="current-password"
        />

        <Button
          type="submit"
          variant="contained"
          disabled={loading}
          sx={goldButtonStyles}
        >
          {loading ? <CircularProgress size={22} color="inherit" /> : "Login"}
        </Button>

        {setupEmail ? (
          <div role="status" className="rounded-2xl bg-gold/10 p-4 text-sm text-bone ring-1 ring-gold/30">
            <p>
              You paid without creating an account, so your dashboard isn&apos;t set up yet. Use the
              &quot;Set up your dashboard&quot; link in your payment email to choose a password.
            </p>
            <button
              type="button"
              onClick={resendSetupLink}
              disabled={setupSent}
              className="mt-3 font-medium text-gold hover:underline disabled:text-ash disabled:no-underline"
            >
              {setupSent ? "Link sent. Check your inbox." : "Email me a new setup link"}
            </button>
          </div>
        ) : null}

        <div className="flex flex-col gap-2 text-sm text-ash">
          <Link href="/forgot-password" className="font-medium text-gold hover:underline">
            Forgot password?
          </Link>
          <Link href="/start?offer=audit" className="font-medium text-gold hover:underline">
            New here? Join the next Brand Sprint
          </Link>
        </div>
      </form>
    </AuthShell>
  );
}
