"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { TextField, Button, CircularProgress } from "@mui/material";
import { goldButtonStyles, softInputStyles } from "../components/forms/formStyles";
import AuthShell from "../components/portal/AuthShell";
import { showError, showSuccess } from "../lib/toast";

const inputStyles = softInputStyles;

export default function VerifyEmailPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  async function handleVerify(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);

    try {
      const response = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp }),
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Verification failed.");
      }

      showSuccess("Email verified successfully.");
      const redirectTo = result.data?.redirectTo;
      router.replace(typeof redirectTo === "string" && redirectTo.startsWith("/") && !redirectTo.startsWith("//") ? redirectTo : "/dashboard");
      router.refresh();
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : "Verification failed.");
    } finally {
      setLoading(false);
    }
  }

  async function resendOtp() {
    setResending(true);

    try {
      const response = await fetch("/api/auth/verify-email/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not resend OTP.");
      }

      showSuccess("A fresh OTP has been sent.");
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : "Could not resend OTP.");
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthShell
      eyebrow="One last step"
      title="Check your inbox."
      description="We've sent a 6-digit code to your email. Enter it below to continue. It can take a minute to arrive."
    >
      <form onSubmit={handleVerify} className="flex flex-col gap-5">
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

        <Button
          type="submit"
          variant="contained"
          disabled={loading}
          sx={goldButtonStyles}
        >
          {loading ? <CircularProgress size={22} color="inherit" /> : "Verify Email"}
        </Button>

        <Button
          type="button"
          variant="outlined"
          onClick={resendOtp}
          disabled={resending}
          sx={{
            borderColor: "rgba(245, 243, 238, 0.25)",
            color: "#F5F3EE",
            paddingY: "14px",
            borderRadius: "999px",
            textTransform: "none",
            fontWeight: 600,
            "&:hover": { borderColor: "#F5B83D", backgroundColor: "rgba(245, 184, 61, 0.06)" },
          }}
        >
          {resending ? <CircularProgress size={22} color="inherit" /> : "Resend OTP"}
        </Button>

        <Link href="/login" className="text-sm font-medium text-gold hover:underline">
          Back to login
        </Link>
      </form>
    </AuthShell>
  );
}
