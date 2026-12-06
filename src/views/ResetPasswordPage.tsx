"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { TextField, Button, CircularProgress } from "@mui/material";
import { goldButtonStyles, softInputStyles } from "../components/forms/formStyles";
import AuthShell from "../components/portal/AuthShell";
import { showError, showSuccess } from "../lib/toast";

const inputStyles = softInputStyles;

export default function ResetPasswordPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (password !== confirmPassword) {
      showError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp, password }),
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not reset password.");
      }

      showSuccess("Password reset successful. You can now log in.");
      router.push("/login");
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : "Could not reset password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      eyebrow="Reset password"
      title="Choose a new password."
      description="Enter the code from your email, then set a new password for your Ourtalento account."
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
        <TextField
          label="OTP"
          value={otp}
          onChange={(event) => setOtp(event.target.value)}
          fullWidth
          sx={inputStyles}
        />
        <TextField
          label="New Password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          fullWidth
          sx={inputStyles}
        />
        <TextField
          label="Confirm New Password"
          type="password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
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
            "Reset Password"
          )}
        </Button>

        <Link href="/login" className="text-sm font-medium text-gold hover:underline">
          Back to login
        </Link>
      </form>
    </AuthShell>
  );
}
