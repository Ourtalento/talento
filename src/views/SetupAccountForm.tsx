"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, CircularProgress, TextField } from "@mui/material";
import PasswordField from "../components/forms/PasswordField";
import { goldButtonStyles, softInputStyles } from "../components/forms/formStyles";
import { showError, showSuccess } from "../lib/toast";

export default function SetupAccountForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [expired, setExpired] = useState(!token);

  async function setUp(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < 8) return showError("Use at least 8 characters for your password.");
    if (password !== confirm) return showError("Passwords do not match.");

    setLoading(true);
    try {
      const response = await fetch("/api/auth/setup-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        if (result?.details?.expired) setExpired(true);
        throw new Error(result?.message ?? "Couldn't set up your dashboard. Try again.");
      }
      showSuccess("You're all set.");
      router.push(result.data.redirectTo ?? "/dashboard");
      router.refresh();
    } catch (error) {
      showError(error instanceof Error ? error.message : "Couldn't set up your dashboard. Try again.");
      setLoading(false);
    }
  }

  async function resend(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    await fetch("/api/auth/setup-account/resend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    }).catch(() => null);
    setLoading(false);
    setSent(true);
  }

  if (expired) {
    return sent ? (
      <p role="status" className="rounded-2xl bg-gold/10 p-5 text-bone ring-1 ring-gold/30">
        If that email paid for an Ourtalento service and hasn&apos;t set up a dashboard yet, a new
        link is on its way. Check your inbox.
      </p>
    ) : (
      <form onSubmit={resend} className="flex flex-col gap-5">
        <TextField
          label="Email"
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          fullWidth
          sx={softInputStyles}
        />
        <Button type="submit" variant="contained" disabled={loading} sx={goldButtonStyles}>
          {loading ? <CircularProgress size={22} color="inherit" /> : "Send me a new link"}
        </Button>
        <Link href="/login" className="text-sm font-medium text-gold hover:underline">
          Already set up? Log in
        </Link>
      </form>
    );
  }

  return (
    <form onSubmit={setUp} className="flex flex-col gap-5">
      <PasswordField
        label="Password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        fullWidth
        sx={softInputStyles}
        autoComplete="new-password"
        helperText="At least 8 characters."
      />
      <PasswordField
        label="Confirm password"
        value={confirm}
        onChange={(event) => setConfirm(event.target.value)}
        fullWidth
        sx={softInputStyles}
        autoComplete="new-password"
      />
      <Button type="submit" variant="contained" disabled={loading} sx={goldButtonStyles}>
        {loading ? <CircularProgress size={22} color="inherit" /> : "Open my dashboard"}
      </Button>
    </form>
  );
}
