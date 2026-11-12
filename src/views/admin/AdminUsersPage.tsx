"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
} from "@mui/material";
import {
  PortalHeroSkeleton,
  PortalStatGridSkeleton,
  PortalTableSkeleton,
} from "../../components/portal/PortalSkeletons";
import {
  OCCUPATIONS,
  PROGRAMS,
  REFERRALS,
} from "../../lib/programs";
import { showError, showSuccess } from "../../lib/toast";

type StudentRecord = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  country: string;
  state: string;
  occupation: string;
  referral: string;
  about: string;
  emailVerified: boolean;
  paymentStatus: boolean;
  paymentConfirmationEmailSent?: boolean;
  accessStatus: string;
  selectedPriceFormatted: string;
  monthlySubscriptionFormatted: string | null;
  accessEndDate: string | null;
  program: {
    code: string;
    name: string;
    label: string;
    price: number;
  } | null;
  createdAt: string | null;
};

type UserFormState = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phone: string;
  country: string;
  state: string;
  program: string;
  occupation: string;
  referral: string;
  about: string;
  emailVerified: string;
  paymentStatus: string;
};

const inputStyles = {
  mt: 1,
  "& .MuiOutlinedInput-root": {
    backgroundColor: "#FFF7F0",
    borderRadius: "10px",
    "& fieldset": { border: "none" },
    "&:hover fieldset": { border: "none" },
    "&.Mui-focused fieldset": { border: "none" },
  },
};

const emptyForm: UserFormState = {
  firstName: "",
  lastName: "",
  email: "",
  password: "",
  phone: "",
  country: "",
  state: "",
  program: "monthly",
  occupation: OCCUPATIONS[0],
  referral: REFERRALS[0],
  about: "",
  emailVerified: "false",
  paymentStatus: "false",
};

function formatDate(value: string | null) {
  if (!value) return "N/A";
  return new Date(value).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function AdminUsersPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [clearingUsers, setClearingUsers] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [emailingId, setEmailingId] = useState<string | null>(null);
  const [users, setUsers] = useState<StudentRecord[]>([]);
  const [open, setOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<StudentRecord | null>(null);
  const [form, setForm] = useState<UserFormState>(emptyForm);

  const totalPendingPayments = useMemo(
    () => users.filter((user) => !(user.paymentStatus && user.accessStatus === "active")).length,
    [users]
  );

  async function loadUsers() {
    try {
      const response = await fetch("/api/admin/users");
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not load users.");
      }

      setUsers(result.data.users);
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : "Could not load users.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  function closeDialog() {
    setOpen(false);
    setEditingUser(null);
    setForm(emptyForm);
  }

  function openCreateDialog() {
    setEditingUser(null);
    setForm(emptyForm);
    setOpen(true);
  }

  function openEditDialog(user: StudentRecord) {
    setEditingUser(user);
    setForm({
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      password: "",
      phone: user.phone,
      country: user.country,
      state: user.state,
      program: user.program?.code ?? "monthly",
      occupation: user.occupation || OCCUPATIONS[0],
      referral: user.referral || REFERRALS[0],
      about: user.about,
      emailVerified: String(user.emailVerified),
      paymentStatus: String(user.paymentStatus),
    });
    setOpen(true);
  }

  function updateField(name: keyof UserFormState, value: string) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function submitForm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);

    try {
      const payload = {
        ...form,
        emailVerified: form.emailVerified === "true",
        paymentStatus: form.paymentStatus === "true",
      };

      const response = await fetch(
        editingUser ? `/api/admin/users/${editingUser.id}` : "/api/admin/users",
        {
          method: editingUser ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not save user.");
      }

      showSuccess(editingUser ? "Student updated." : "Student created.");
      if (result.data?.paymentConfirmationEmailFailed) {
        showError("Payment was approved, but the confirmation email could not be sent.");
      }
      closeDialog();
      setLoading(true);
      await loadUsers();
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : "Could not save user.");
    } finally {
      setSaving(false);
    }
  }

  async function resendPaymentEmail(user: StudentRecord) {
    setEmailingId(user.id);

    try {
      const response = await fetch(
        `/api/admin/users/${user.id}/resend-payment-email`,
        { method: "POST" }
      );
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not send the payment email.");
      }

      showSuccess(`Payment email sent to ${user.email}.`);
      setUsers((current) =>
        current.map((item) =>
          item.id === user.id
            ? { ...item, paymentConfirmationEmailSent: true }
            : item
        )
      );
    } catch (error) {
      console.error(error);
      showError(
        error instanceof Error ? error.message : "Could not send the payment email."
      );
    } finally {
      setEmailingId(null);
    }
  }

  async function deleteUser(user: StudentRecord) {
    const confirmed = window.confirm(
      `Delete ${user.firstName} ${user.lastName}'s account?`
    );
    if (!confirmed) return;

    setDeletingId(user.id);

    try {
      const response = await fetch(`/api/admin/users/${user.id}`, {
        method: "DELETE",
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not delete user.");
      }

      showSuccess("Student deleted.");
      setUsers((current) => current.filter((item) => item.id !== user.id));
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : "Could not delete user.");
    } finally {
      setDeletingId(null);
    }
  }

  async function clearAllUsers() {
    if (!users.length) {
      showError("There are no student accounts to clear.");
      return;
    }

    const confirmed = window.confirm(
      `Delete all ${users.length} student account${users.length === 1 ? "" : "s"}? This cannot be undone. Admin accounts will not be deleted.`
    );
    if (!confirmed) return;

    const finalConfirmed = window.confirm(
      "Please confirm again. This will permanently remove all student accounts from the database."
    );
    if (!finalConfirmed) return;

    setClearingUsers(true);

    try {
      const response = await fetch("/api/admin/users", {
        method: "DELETE",
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not clear users.");
      }

      showSuccess(`Deleted ${result.data.deleted} student account${result.data.deleted === 1 ? "" : "s"}.`);
      setUsers([]);
    } catch (error) {
      console.error(error);
      showError(error instanceof Error ? error.message : "Could not clear users.");
    } finally {
      setClearingUsers(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <PortalHeroSkeleton />
        <PortalStatGridSkeleton count={3} />
        <PortalTableSkeleton columns={7} rows={5} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 border-2 border-primary bg-white-soft p-6 shadow-[8px_8px_0_0_rgba(37,37,37,0.12)] sm:flex-row sm:items-end sm:justify-between sm:p-8">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-neutral">
            Students
          </p>
          <h1 className="mt-3 text-4xl text-primary">Manage student accounts</h1>
          <p className="mt-4 max-w-3xl text-lg leading-relaxed text-[rgba(37,37,37,0.68)]">
            Review registration details, confirm payment status, mark email
            verification, and update student records from a central table.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button
            variant="outlined"
            color="error"
            disabled={clearingUsers || !users.length}
            onClick={clearAllUsers}
            sx={{
              borderRadius: "12px",
              textTransform: "none",
              fontWeight: 700,
              px: 3,
              py: 1.5,
            }}
          >
            {clearingUsers ? "Clearing..." : "Clear All Students"}
          </Button>

          <Button
            variant="contained"
            onClick={openCreateDialog}
            sx={{
              backgroundColor: "#252525",
              textTransform: "none",
              fontWeight: 600,
              px: 3,
              py: 1.5,
              "&:hover": { backgroundColor: "#111" },
            }}
          >
            Create Student
          </Button>
        </div>
      </section>

      <section className="grid gap-5 md:grid-cols-3">
        <div className="border-2 border-primary bg-white-soft p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral">
            Total Students
          </p>
          <p className="mt-3 text-3xl text-primary">{users.length}</p>
        </div>
        <div className="border-2 border-primary bg-white-soft p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral">
            Pending Payments
          </p>
          <p className="mt-3 text-3xl text-primary">{totalPendingPayments}</p>
        </div>
        <div className="border-2 border-primary bg-white-soft p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral">
            Verified Accounts
          </p>
          <p className="mt-3 text-3xl text-primary">
            {users.filter((user) => user.emailVerified).length}
          </p>
        </div>
      </section>

      <section className="overflow-hidden border-2 border-primary bg-white-soft shadow-[8px_8px_0_0_rgba(37,37,37,0.12)]">
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Email</TableCell>
                <TableCell>Program</TableCell>
                <TableCell>Verified</TableCell>
                <TableCell>Paid</TableCell>
                <TableCell>Joined</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {users.map((user) => (
                <TableRow key={user.id} hover>
                  <TableCell>
                    <div>
                      <p className="font-semibold text-primary">
                        {user.firstName} {user.lastName}
                      </p>
                      <p className="text-xs text-[rgba(37,37,37,0.62)]">
                        {user.phone || "No phone"}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>{user.program?.name ?? "Not selected"}</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={user.emailVerified ? "Verified" : "Pending"}
                      color={user.emailVerified ? "success" : "warning"}
                    />
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={
                        user.paymentStatus && user.accessStatus === "active"
                            ? "Paid"
                            : user.accessStatus === "expired"
                              ? "Expired"
                              : "Unpaid"
                      }
                      color={
                        user.paymentStatus && user.accessStatus === "active"
                            ? "success"
                            : user.accessStatus === "expired"
                              ? "warning"
                              : "default"
                      }
                    />
                    {user.selectedPriceFormatted ? (
                      <p className="mt-1 text-xs text-neutral">
                        {user.selectedPriceFormatted}
                        {user.monthlySubscriptionFormatted &&
                        user.monthlySubscriptionFormatted !== user.selectedPriceFormatted
                          ? `, then ${user.monthlySubscriptionFormatted}/${user.program?.code === "yearly" ? "year" : "month"}`
                          : ""}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell>{formatDate(user.createdAt)}</TableCell>
                  <TableCell align="right">
                    <div className="flex justify-end gap-2">
                      <Button size="small" onClick={() => openEditDialog(user)}>
                        Edit
                      </Button>
                      <Button
                        size="small"
                        color="success"
                        disabled={
                          emailingId === user.id ||
                          !(user.paymentStatus && user.accessStatus === "active")
                        }
                        title={
                          user.paymentStatus && user.accessStatus === "active"
                            ? user.paymentConfirmationEmailSent
                              ? "Payment email already sent. Click to send again."
                              : "Payment email not sent yet."
                            : "Mark the student as paid first."
                        }
                        onClick={() => resendPaymentEmail(user)}
                      >
                        {emailingId === user.id
                          ? "Sending..."
                          : user.paymentStatus &&
                              user.accessStatus === "active" &&
                              !user.paymentConfirmationEmailSent
                            ? "Send Email"
                            : "Resend Email"}
                      </Button>
                      <Button
                        size="small"
                        color="error"
                        disabled={deletingId === user.id}
                        onClick={() => deleteUser(user)}
                      >
                        Delete
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </section>

      <Dialog open={open} onClose={closeDialog} fullWidth maxWidth="md">
        <DialogTitle>
          {editingUser ? "Edit Student Account" : "Create Student Account"}
        </DialogTitle>
        <form onSubmit={submitForm}>
          <DialogContent dividers>
            <div className="grid gap-4 md:grid-cols-2">
              <TextField
                label="First Name"
                value={form.firstName}
                onChange={(event) => updateField("firstName", event.target.value)}
                fullWidth
                sx={inputStyles}
              />
              <TextField
                label="Last Name"
                value={form.lastName}
                onChange={(event) => updateField("lastName", event.target.value)}
                fullWidth
                sx={inputStyles}
              />
              <TextField
                label="Email"
                value={form.email}
                onChange={(event) => updateField("email", event.target.value)}
                fullWidth
                disabled={Boolean(editingUser)}
                sx={inputStyles}
              />
              <TextField
                label={editingUser ? "Reset Password (Optional)" : "Password"}
                type="password"
                value={form.password}
                onChange={(event) => updateField("password", event.target.value)}
                fullWidth
                sx={inputStyles}
                helperText={
                  editingUser
                    ? "Leave blank to keep the current password."
                    : "Leave blank to use the default generated password."
                }
              />
              <TextField
                label="Phone"
                value={form.phone}
                onChange={(event) => updateField("phone", event.target.value)}
                fullWidth
                sx={inputStyles}
              />
              <TextField
                label="Country"
                value={form.country}
                onChange={(event) => updateField("country", event.target.value)}
                fullWidth
                sx={inputStyles}
              />
              <TextField
                label="State"
                value={form.state}
                onChange={(event) => updateField("state", event.target.value)}
                fullWidth
                sx={inputStyles}
              />
              <TextField
                select
                label="Program"
                value={form.program}
                onChange={(event) => updateField("program", event.target.value)}
                fullWidth
                sx={inputStyles}
              >
                {PROGRAMS.map((program) => (
                  <MenuItem key={program.code} value={program.code}>
                    {program.name}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                select
                label="Occupation"
                value={form.occupation}
                onChange={(event) => updateField("occupation", event.target.value)}
                fullWidth
                sx={inputStyles}
              >
                {OCCUPATIONS.map((occupation) => (
                  <MenuItem key={occupation} value={occupation}>
                    {occupation}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                select
                label="Referral"
                value={form.referral}
                onChange={(event) => updateField("referral", event.target.value)}
                fullWidth
                sx={inputStyles}
              >
                {REFERRALS.map((referral) => (
                  <MenuItem key={referral} value={referral}>
                    {referral}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                select
                label="Email Verified"
                value={form.emailVerified}
                onChange={(event) =>
                  updateField("emailVerified", event.target.value)
                }
                fullWidth
                sx={inputStyles}
              >
                <MenuItem value="true">Yes</MenuItem>
                <MenuItem value="false">No</MenuItem>
              </TextField>
              <TextField
                select
                label="Payment Confirmed"
                value={form.paymentStatus}
                onChange={(event) =>
                  updateField("paymentStatus", event.target.value)
                }
                fullWidth
                sx={inputStyles}
              >
                <MenuItem value="true">Yes</MenuItem>
                <MenuItem value="false">No</MenuItem>
              </TextField>
            </div>

            <TextField
              label="About"
              value={form.about}
              onChange={(event) => updateField("about", event.target.value)}
              fullWidth
              multiline
              minRows={4}
              sx={inputStyles}
            />
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button onClick={closeDialog}>Cancel</Button>
            <Button
              type="submit"
              variant="contained"
              disabled={saving}
              sx={{
                backgroundColor: "#252525",
                textTransform: "none",
                fontWeight: 600,
                "&:hover": { backgroundColor: "#111" },
              }}
            >
              {saving ? (
                <CircularProgress size={20} color="inherit" />
              ) : editingUser ? (
                "Save Changes"
              ) : (
                "Create Student"
              )}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </div>
  );
}
