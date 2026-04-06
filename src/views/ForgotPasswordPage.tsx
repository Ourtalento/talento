"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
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
      eyebrow="Forgot Password"
      title="Request a password reset code."
      description="Enter your email address and we will send you a one-time code to reset your password."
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
          sx={{
            backgroundColor: "#1f1f1f",
            paddingY: "14px",
            borderRadius: "10px",
            textTransform: "none",
            fontWeight: 600,
            "&:hover": { backgroundColor: "#000" },
          }}
        >
          {loading ? (
            <CircularProgress size={22} color="inherit" />
          ) : (
            "Send Reset Code"
          )}
        </Button>

        <Link href="/login" className="text-sm font-semibold text-primary underline">
          Back to login
        </Link>
      </form>
    </AuthShell>
  );
}
