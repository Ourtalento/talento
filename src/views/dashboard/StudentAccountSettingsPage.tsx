"use client";

import { useEffect, useRef, useState } from "react";
import { Button, CircularProgress, TextField } from "@mui/material";
import PasswordField from "../../components/forms/PasswordField";
import { softInputStyles } from "../../components/forms/formStyles";
import {
  PortalFormSkeleton,
  PortalHeroSkeleton,
} from "../../components/portal/PortalSkeletons";
import { showError, showSuccess } from "../../lib/toast";

type UserProfile = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  country: string;
  state: string;
  occupation: string;
  referral: string;
  about: string;
  profileImageUrl: string;
  program: { name: string; label: string } | null;
};

export default function StudentAccountSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [form, setForm] = useState<UserProfile>({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    country: "",
    state: "",
    occupation: "",
    referral: "",
    about: "",
    profileImageUrl: "",
    program: null,
  });
  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  useEffect(() => {
    async function loadProfile() {
      try {
        const response = await fetch("/api/account/profile");
        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message ?? "Could not load profile.");
        }

        setForm(result.data.user);
      } catch (error) {
        console.error(error);
        showError(error instanceof Error ? error.message : "Could not load profile.");
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, []);

  function updateField(name: keyof UserProfile, value: string) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);

    try {
      const response = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not save profile.");
      }

      setForm(result.data.user);
      showSuccess("Profile updated.");
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : "Could not save profile.");
    } finally {
      setSaving(false);
    }
  }

  async function changePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (passwords.newPassword !== passwords.confirmPassword) {
      showError("Passwords do not match.");
      return;
    }

    setChangingPassword(true);

    try {
      const response = await fetch("/api/account/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: passwords.currentPassword,
          newPassword: passwords.newPassword,
        }),
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not change password.");
      }

      setPasswords({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      showSuccess("Password changed successfully.");
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : "Could not change password.");
    } finally {
      setChangingPassword(false);
    }
  }

  async function uploadPicture(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);

    try {
      const payload = new FormData();
      payload.append("file", file);

      const response = await fetch("/api/account/profile-picture", {
        method: "POST",
        body: payload,
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not upload picture.");
      }

      setForm(result.data.user);
      showSuccess("Profile picture updated.");
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : "Could not upload picture.");
    } finally {
      setUploading(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <PortalHeroSkeleton descriptionWidthClassName="max-w-sm" />
        <PortalFormSkeleton fieldCount={8} includeTextarea />
        <PortalFormSkeleton fieldCount={3} columnsClassName="md:grid-cols-3" />
      </div>
    );
  }

  return (
    <div className="grid gap-6">
      <section className="border-2 border-primary bg-white-soft p-6 shadow-[8px_8px_0_0_rgba(37,37,37,0.12)] sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-neutral">
              Account Settings
            </p>
            <h1 className="mt-3 text-4xl text-primary">Manage your profile</h1>
            <p className="mt-3 text-[rgba(37,37,37,0.68)]">{form.email}</p>
          </div>

          <div className="flex items-center gap-4">
            <img
              src={form.profileImageUrl || "/logo.svg"}
              alt="Profile"
              className="h-20 w-20 rounded-full border-2 border-primary object-cover"
            />
            <div>
              <Button
                variant="outlined"
                onClick={() => fileInputRef.current?.click()}
                sx={{
                  borderColor: "#252525",
                  color: "#252525",
                  textTransform: "none",
                  fontWeight: 600,
                }}
              >
                {uploading ? "Uploading..." : "Upload Picture"}
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={uploadPicture}
              />
            </div>
          </div>
        </div>
      </section>

      <form
        onSubmit={saveProfile}
        className="border-2 border-primary bg-white-soft p-6 shadow-[8px_8px_0_0_rgba(37,37,37,0.12)] sm:p-8"
      >
        <div className="grid gap-5 md:grid-cols-2">
          <TextField
            label="First Name"
            value={form.firstName}
            onChange={(event) => updateField("firstName", event.target.value)}
            sx={softInputStyles}
            fullWidth
          />
          <TextField
            label="Last Name"
            value={form.lastName}
            onChange={(event) => updateField("lastName", event.target.value)}
            sx={softInputStyles}
            fullWidth
          />
          <TextField
            label="Phone"
            value={form.phone}
            onChange={(event) => updateField("phone", event.target.value)}
            sx={softInputStyles}
            fullWidth
          />
          <TextField
            label="Program"
            value={form.program?.name ?? ""}
            sx={softInputStyles}
            fullWidth
            disabled
          />
          <TextField
            label="Country"
            value={form.country}
            onChange={(event) => updateField("country", event.target.value)}
            sx={softInputStyles}
            fullWidth
          />
          <TextField
            label="State"
            value={form.state}
            onChange={(event) => updateField("state", event.target.value)}
            sx={softInputStyles}
            fullWidth
          />
          <TextField
            label="Occupation"
            value={form.occupation}
            onChange={(event) => updateField("occupation", event.target.value)}
            sx={softInputStyles}
            fullWidth
          />
          <TextField
            label="Referral"
            value={form.referral}
            onChange={(event) => updateField("referral", event.target.value)}
            sx={softInputStyles}
            fullWidth
          />
        </div>

        <TextField
          label="About"
          value={form.about}
          onChange={(event) => updateField("about", event.target.value)}
          sx={{ ...softInputStyles, mt: 3 }}
          fullWidth
          multiline
          minRows={4}
        />

        <Button
          type="submit"
          variant="contained"
          disabled={saving}
          sx={{
            mt: 4,
            backgroundColor: "#252525",
            textTransform: "none",
            fontWeight: 600,
            px: 4,
            py: 1.75,
            "&:hover": { backgroundColor: "#111" },
          }}
        >
          {saving ? <CircularProgress size={22} color="inherit" /> : "Save Profile"}
        </Button>
      </form>

      <form
        onSubmit={changePassword}
        className="border-2 border-primary bg-white-soft p-6 shadow-[8px_8px_0_0_rgba(37,37,37,0.12)] sm:p-8"
      >
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-neutral">
          Security
        </p>
        <h2 className="mt-3 text-3xl text-primary">Change password</h2>

        <div className="mt-5 grid gap-5 md:grid-cols-3">
          <PasswordField
            label="Current Password"
            value={passwords.currentPassword}
            onChange={(event) =>
              setPasswords((current) => ({
                ...current,
                currentPassword: event.target.value,
              }))
            }
            sx={softInputStyles}
            fullWidth
            autoComplete="current-password"
          />
          <PasswordField
            label="New Password"
            value={passwords.newPassword}
            onChange={(event) =>
              setPasswords((current) => ({
                ...current,
                newPassword: event.target.value,
              }))
            }
            sx={softInputStyles}
            fullWidth
            autoComplete="new-password"
          />
          <PasswordField
            label="Confirm New Password"
            value={passwords.confirmPassword}
            onChange={(event) =>
              setPasswords((current) => ({
                ...current,
                confirmPassword: event.target.value,
              }))
            }
            sx={softInputStyles}
            fullWidth
            autoComplete="new-password"
          />
        </div>

        <Button
          type="submit"
          variant="contained"
          disabled={changingPassword}
          sx={{
            mt: 4,
            backgroundColor: "#252525",
            textTransform: "none",
            fontWeight: 600,
            px: 4,
            py: 1.75,
            "&:hover": { backgroundColor: "#111" },
          }}
        >
          {changingPassword ? (
            <CircularProgress size={22} color="inherit" />
          ) : (
            "Update Password"
          )}
        </Button>
      </form>
    </div>
  );
}
