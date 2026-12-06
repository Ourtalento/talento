"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, CircularProgress, TextField } from "@mui/material";
import PasswordField from "../../components/forms/PasswordField";
import { softInputStyles } from "../../components/forms/formStyles";
import AuthShell from "../../components/portal/AuthShell";
import { showError, showSuccess } from "../../lib/toast";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);

    try {
      const response = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Admin login failed.");
      }

      showSuccess("Admin login successful.");
      router.push("/silencekeepsitgoingtalentoprecious/dashboard");
      router.refresh();
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : "Admin login failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      eyebrow="Admin Login"
      title="Access the Ourtalento admin workspace."
      description="Manage students, upload lessons, confirm payments, and maintain the learning platform from one dashboard."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <TextField
          label="Admin Email"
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
            backgroundColor: "#F5B83D",
            paddingY: "14px",
            borderRadius: "10px",
            textTransform: "none",
            fontWeight: 600,
            "&:hover": { backgroundColor: "#FFCB5C" },
          }}
        >
          {loading ? <CircularProgress size={22} color="inherit" /> : "Login"}
        </Button>

        <div className="flex flex-col gap-2 text-sm text-[rgba(245,243,238,0.72)]">
          <Link
            href="/silencekeepsitgoingtalentoprecious/register"
            className="font-semibold text-bone underline"
          >
            Create an admin account
          </Link>
        </div>
      </form>
    </AuthShell>
  );
}
