"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TextField, Button, CircularProgress } from "@mui/material";
import AuthShell from "../components/portal/AuthShell";
import PasswordField from "../components/forms/PasswordField";
import { softInputStyles } from "../components/forms/formStyles";
import { showError, showSuccess } from "../lib/toast";

function isClientAreaPath(path: string) {
  return ["/dashboard", "/checkout", "/my-programme"].some((prefix) => path.startsWith(prefix)) && !path.startsWith("//");
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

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
      eyebrow="Student Login"
      title="Log back in and continue your growth journey."
      description="Access your Ourtalento dashboard, lessons, and account settings with your email and password."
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
          sx={{
            backgroundColor: "#1f1f1f",
            paddingY: "14px",
            borderRadius: "10px",
            textTransform: "none",
            fontWeight: 600,
            "&:hover": { backgroundColor: "#000" },
          }}
        >
          {loading ? <CircularProgress size={22} color="inherit" /> : "Login"}
        </Button>

        <div className="flex flex-col gap-2 text-sm text-[rgba(37,37,37,0.72)]">
          <Link href="/forgot-password" className="font-semibold text-primary underline">
            Forgot password?
          </Link>
          <Link href="/register" className="font-semibold text-primary underline">
            Create a new account
          </Link>
        </div>
      </form>
    </AuthShell>
  );
}
