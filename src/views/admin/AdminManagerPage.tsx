"use client";

import { useEffect, useState } from "react";
import { Button, CircularProgress, TextField } from "@mui/material";
import PasswordField from "../../components/forms/PasswordField";
import { softInputStyles } from "../../components/forms/formStyles";
import {
  PortalFormSkeleton,
  PortalHeroSkeleton,
  PortalMiniCardListSkeleton,
} from "../../components/portal/PortalSkeletons";
import { showError, showSuccess } from "../../lib/toast";

type AdminRecord = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  createdAt: string | null;
};

const newAdminInitial = {
  firstName: "",
  lastName: "",
  email: "",
  password: "",
};

export default function AdminManagerPage() {
  const [loading, setLoading] = useState(true);
  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [newAdmin, setNewAdmin] = useState(newAdminInitial);
  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  async function loadAdmins() {
    try {
      const response = await fetch("/api/admin/admins");
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not load admins.");
      }

      setAdmins(result.data.admins);
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : "Could not load admins.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAdmins();
  }, []);

  async function createAdmin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreatingAdmin(true);

    try {
      const response = await fetch("/api/admin/admins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newAdmin),
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not create admin.");
      }

      showSuccess("Admin account created.");
      setNewAdmin(newAdminInitial);
      setLoading(true);
      await loadAdmins();
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : "Could not create admin.");
    } finally {
      setCreatingAdmin(false);
    }
  }

  async function updatePassword(event: React.FormEvent<HTMLFormElement>) {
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
      showSuccess("Password updated.");
    } catch (error) {
      console.error(error);
      showError(
        error instanceof Error ? error.message : "Could not change password."
      );
    } finally {
      setChangingPassword(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <PortalHeroSkeleton />
        <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
          <PortalFormSkeleton fieldCount={4} />
          <PortalFormSkeleton fieldCount={3} columnsClassName="grid-cols-1" />
        </div>
        <PortalMiniCardListSkeleton count={4} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="border-2 border-primary bg-white-soft p-6 shadow-[8px_8px_0_0_rgba(37,37,37,0.12)] sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-neutral">
          Admin Manager
        </p>
        <h1 className="mt-3 text-4xl text-primary">
          Manage admin access and security
        </h1>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-[rgba(37,37,37,0.68)]">
          Create new admin accounts for your team and keep your own password
          updated from the same page.
        </p>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <form
          onSubmit={createAdmin}
          className="border-2 border-primary bg-white-soft p-6 shadow-[8px_8px_0_0_rgba(37,37,37,0.12)] sm:p-8"
        >
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-neutral">
            Create Admin
          </p>
          <h2 className="mt-3 text-3xl text-primary">Add a new admin account</h2>

          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <TextField
              label="First Name"
              value={newAdmin.firstName}
              onChange={(event) =>
                setNewAdmin((current) => ({
                  ...current,
                  firstName: event.target.value,
                }))
              }
              fullWidth
              sx={{ ...softInputStyles, mt: 1 }}
            />
            <TextField
              label="Last Name"
              value={newAdmin.lastName}
              onChange={(event) =>
                setNewAdmin((current) => ({
                  ...current,
                  lastName: event.target.value,
                }))
              }
              fullWidth
              sx={{ ...softInputStyles, mt: 1 }}
            />
            <TextField
              label="Email"
              type="email"
              value={newAdmin.email}
              onChange={(event) =>
                setNewAdmin((current) => ({
                  ...current,
                  email: event.target.value,
                }))
              }
              fullWidth
              sx={{ ...softInputStyles, mt: 1 }}
            />
            <PasswordField
              label="Password"
              value={newAdmin.password}
              onChange={(event) =>
                setNewAdmin((current) => ({
                  ...current,
                  password: event.target.value,
                }))
              }
              fullWidth
              sx={{ ...softInputStyles, mt: 1 }}
              autoComplete="new-password"
            />
          </div>

          <Button
            type="submit"
            variant="contained"
            disabled={creatingAdmin}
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
            {creatingAdmin ? (
              <CircularProgress size={22} color="inherit" />
            ) : (
              "Create Admin"
            )}
          </Button>
        </form>

        <form
          onSubmit={updatePassword}
          className="border-2 border-primary bg-white-soft p-6 shadow-[8px_8px_0_0_rgba(37,37,37,0.12)] sm:p-8"
        >
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-neutral">
            Security
          </p>
          <h2 className="mt-3 text-3xl text-primary">Change your password</h2>

          <div className="mt-5 grid gap-5">
            <PasswordField
              label="Current Password"
              value={passwords.currentPassword}
              onChange={(event) =>
                setPasswords((current) => ({
                  ...current,
                  currentPassword: event.target.value,
                }))
              }
              fullWidth
              sx={{ ...softInputStyles, mt: 1 }}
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
              fullWidth
              sx={{ ...softInputStyles, mt: 1 }}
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
              fullWidth
              sx={{ ...softInputStyles, mt: 1 }}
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

      <section className="border-2 border-primary bg-white-soft p-6 shadow-[8px_8px_0_0_rgba(37,37,37,0.12)] sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-neutral">
          Current Admins
        </p>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {admins.map((admin) => (
            <div
              key={admin.id}
              className="border border-primary/20 bg-[#FFF7F0] p-5"
            >
              <p className="text-2xl text-primary">
                {admin.firstName} {admin.lastName}
              </p>
              <p className="mt-2 text-sm text-[rgba(37,37,37,0.72)]">
                {admin.email}
              </p>
              <p className="mt-2 text-xs font-semibold uppercase tracking-[0.18em] text-neutral">
                Added{" "}
                {admin.createdAt
                  ? new Date(admin.createdAt).toLocaleDateString("en-NG")
                  : "recently"}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
