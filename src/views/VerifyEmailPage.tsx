"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { TextField, Button, CircularProgress } from "@mui/material";
import AuthShell from "../components/portal/AuthShell";
import { showError, showSuccess } from "../lib/toast";

const inputStyles = {
  "& .MuiOutlinedInput-root": {
    backgroundColor: "#FFF7F0",
    borderRadius: "10px",
    "& fieldset": { border: "none" },
    "&:hover fieldset": { border: "none" },
    "&.Mui-focused fieldset": { border: "none" },
  },
};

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
      eyebrow="Email Verification"
      title="Verify your email before logging in."
      description="Enter the OTP sent to your email address. If you did not receive it, request a new code."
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
          sx={{
            backgroundColor: "#1f1f1f",
            paddingY: "14px",
            borderRadius: "10px",
            textTransform: "none",
            fontWeight: 600,
            "&:hover": { backgroundColor: "#000" },
          }}
        >
          {loading ? <CircularProgress size={22} color="inherit" /> : "Verify Email"}
        </Button>

        <Button
          type="button"
          variant="outlined"
          onClick={resendOtp}
          disabled={resending}
          sx={{
            borderColor: "#252525",
            color: "#252525",
            paddingY: "14px",
            borderRadius: "10px",
            textTransform: "none",
            fontWeight: 600,
          }}
        >
          {resending ? <CircularProgress size={22} color="inherit" /> : "Resend OTP"}
        </Button>

        <Link href="/login" className="text-sm font-semibold text-primary underline">
          Back to login
        </Link>
      </form>
    </AuthShell>
  );
}
