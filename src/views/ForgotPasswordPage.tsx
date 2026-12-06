"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TextField, Button, CircularProgress } from "@mui/material";
import { goldButtonStyles, softInputStyles } from "../components/forms/formStyles";
import AuthShell from "../components/portal/AuthShell";
import { showError, showSuccess } from "../lib/toast";

const inputStyles = softInputStyles;

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not send reset code.");
      }

      showSuccess("If your account exists, a reset code has been sent.");
      router.push(`/reset-password?email=${encodeURIComponent(email)}`);
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : "Could not send reset code.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      eyebrow="Reset password"
      title="Locked out? Let's fix that."
      description="Enter your email and we'll send you a one-time code to set a new password."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <TextField
          label="Email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          fullWidth
          sx={inputStyles}
        />

        <Button
          type="submit"
          variant="contained"
          disabled={loading}
          sx={goldButtonStyles}
        >
          {loading ? (
            <CircularProgress size={22} color="inherit" />
          ) : (
            "Send Reset Code"
          )}
        </Button>

        <Link href="/login" className="text-sm font-medium text-gold hover:underline">
          Back to login
        </Link>
      </form>
    </AuthShell>
  );
}
