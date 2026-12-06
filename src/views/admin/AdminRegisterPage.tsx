"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, CircularProgress, TextField } from "@mui/material";
import PasswordField from "../../components/forms/PasswordField";
import { softInputStyles } from "../../components/forms/formStyles";
import AuthShell from "../../components/portal/AuthShell";
import { showError, showSuccess } from "../../lib/toast";

const initialForm = {
  firstName: "",
  lastName: "",
  email: "",
  password: "",
  bootstrapKey: "",
};

export default function AdminRegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(false);

  function updateField(name: keyof typeof initialForm, value: string) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);

    try {
      const response = await fetch("/api/admin/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Admin registration failed.");
      }

      showSuccess("Admin account created. Log in to continue.");
      router.push("/silencekeepsitgoingtalentoprecious/login");
    } catch (error) {
      console.error(error);
      showError(
        error instanceof Error ? error.message : "Admin registration failed."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      eyebrow="Admin Setup"
      title="Create a secured Ourtalento admin account."
      description="Use the admin bootstrap key to create an internal account for managing users, lessons, and payment confirmations."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            label="First Name"
            value={form.firstName}
            onChange={(event) => updateField("firstName", event.target.value)}
            fullWidth
            sx={softInputStyles}
          />
          <TextField
            label="Last Name"
            value={form.lastName}
            onChange={(event) => updateField("lastName", event.target.value)}
            fullWidth
            sx={softInputStyles}
          />
        </div>

        <TextField
          label="Admin Email"
          type="email"
          value={form.email}
          onChange={(event) => updateField("email", event.target.value)}
          fullWidth
          sx={softInputStyles}
        />
        <PasswordField
          label="Password"
          value={form.password}
          onChange={(event) => updateField("password", event.target.value)}
          fullWidth
          sx={softInputStyles}
          autoComplete="new-password"
        />
        <PasswordField
          label="Admin Bootstrap Key"
          value={form.bootstrapKey}
          onChange={(event) => updateField("bootstrapKey", event.target.value)}
          fullWidth
          sx={softInputStyles}
          toggleLabel="admin bootstrap key"
          helperText="This must match ADMIN_BOOTSTRAP_KEY on the server."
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
          {loading ? (
            <CircularProgress size={22} color="inherit" />
          ) : (
            "Create Admin Account"
          )}
        </Button>

        <p className="text-sm text-[rgba(245,243,238,0.72)]">
          Already set up?{" "}
          <Link href="/silencekeepsitgoingtalentoprecious/login" className="font-semibold text-bone underline">
            Log in here
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
