"use client";

import { useEffect, useMemo, useState } from "react";
import { Button, CircularProgress, TextField } from "@mui/material";
import { Download, Mail, RefreshCw } from "lucide-react";
import AccountabilityRegistrationsPanel from "./AccountabilityRegistrationsPanel";
import { csvFileName, downloadCsv, formatCsvDate } from "../../lib/csv";
import { showError, showSuccess } from "../../lib/toast";

type PaymentStatus = "pending" | "paid" | "failed";
type RecipientScope = "paid" | "unpaid";

type Registration = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  amount: number;
  currency: string;
  paymentReference: string;
  paymentStatus: PaymentStatus;
  paidAt: string | null;
  createdAt: string;
  lastEmailSentAt: string | null;
};

const inputStyles = {
  mt: 1,
  "& .MuiOutlinedInput-root": {
    backgroundColor: "#151515",
    borderRadius: "10px",
    "& fieldset": { border: "none" },
    "&:hover fieldset": { border: "none" },
    "&.Mui-focused fieldset": { border: "none" },
  },
};

function formatDate(value: string | null) {
  if (!value) return "Not yet";
  return new Date(value).toLocaleString("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function AdminEventRegistrationsPage() {
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [loading, setLoading] = useState(true);
  const [sendingScope, setSendingScope] = useState<RecipientScope | null>(null);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");

  async function loadRegistrations() {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/event-registrations", {
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not load registrations.");
      }
      setRegistrations(result.data.registrations);
    } catch (error) {
      showError(
        error instanceof Error ? error.message : "Could not load registrations."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadRegistrations();
  }, []);

  const counts = useMemo(
    () => ({
      all: registrations.length,
      paid: registrations.filter((item) => item.paymentStatus === "paid")
        .length,
      unpaid: registrations.filter((item) => item.paymentStatus !== "paid")
        .length,
    }),
    [registrations]
  );

  function exportCsv() {
    downloadCsv(
      csvFileName("Command the Room registrations"),
      [
        "First Name",
        "Last Name",
        "Email",
        "Phone",
        "Payment Status",
        "Amount",
        "Currency",
        "Payment Reference",
        "Registered",
        "Paid",
        "Last Email",
      ],
      registrations.map((item) => [
        item.firstName,
        item.lastName,
        item.email,
        item.phone,
        item.paymentStatus,
        item.amount,
        item.currency,
        item.paymentReference,
        formatCsvDate(item.createdAt),
        formatCsvDate(item.paidAt),
        formatCsvDate(item.lastEmailSentAt),
      ])
    );
  }

  async function sendEmail(recipientScope: RecipientScope) {
    if (!subject.trim() || !message.trim()) {
      showError("Subject and message are required.");
      return;
    }

    setSendingScope(recipientScope);
    try {
      const response = await fetch("/api/admin/event-registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, message, recipientScope }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not send event email.");
      }

      showSuccess(
        `Email sent to ${result.data.sent} of ${result.data.attempted} registrants.`
      );
      setSubject("");
      setMessage("");
      await loadRegistrations();
    } catch (error) {
      showError(error instanceof Error ? error.message : "Could not send email.");
    } finally {
      setSendingScope(null);
    }
  }

  return (
    <div className="space-y-6">
      <AccountabilityRegistrationsPanel />
      <section className="border-2 border-white/20 bg-ink-950 p-6 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)] sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-ash">
          Command the Room
        </p>
        <div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-4xl text-bone">Event registrations</h1>
            <p className="mt-4 max-w-3xl text-lg leading-relaxed text-[rgba(245,243,238,0.68)]">
              Track paid and unpaid registrations, then email each audience
              using the existing growth email template.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={exportCsv}
              disabled={loading || !registrations.length}
              className="inline-flex w-fit items-center gap-2 rounded-full border-2 border-white/20 bg-gold px-5 py-3 font-semibold text-on-gold transition hover:bg-gold-bright disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => void loadRegistrations()}
              disabled={loading}
              className="inline-flex w-fit items-center gap-2 rounded-full border-2 border-white/20 px-5 py-3 font-semibold text-bone transition hover:bg-gold hover:text-on-gold disabled:opacity-60"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </button>
          </div>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        {[
          ["Total", counts.all],
          ["Paid", counts.paid],
          ["Unpaid", counts.unpaid],
        ].map(([label, value]) => (
          <div
            key={label}
            className="border-2 border-white/20 bg-ink-950 p-5 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)]"
          >
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-ash">
              {label}
            </p>
            <p className="mt-3 text-4xl font-bold text-bone">{value}</p>
          </div>
        ))}
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void sendEmail("paid");
        }}
        className="space-y-5 border-2 border-white/20 bg-ink-950 p-6 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)] sm:p-8"
      >
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-ash">
            Send event email
          </p>
          <h2 className="mt-2 text-3xl text-bone">Message registrants</h2>
        </div>

        <TextField
          label="Subject"
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          fullWidth
          required
          sx={inputStyles}
        />

        <TextField
          label="Message"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          fullWidth
          required
          multiline
          minRows={8}
          sx={inputStyles}
        />

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            type="submit"
            variant="contained"
            startIcon={
              sendingScope === "paid" ? undefined : <Mail className="h-4 w-4" />
            }
            disabled={sendingScope !== null}
            sx={{
              backgroundColor: "#F5B83D",
              textTransform: "none",
              fontWeight: 700,
              px: 3,
              py: 1.5,
              "&:hover": { backgroundColor: "#FFCB5C" },
            }}
          >
            {sendingScope === "paid" ? (
              <CircularProgress size={20} color="inherit" />
            ) : (
              "Send to Paid Registrants"
            )}
          </Button>

          <Button
            type="button"
            variant="outlined"
            startIcon={
              sendingScope === "unpaid" ? undefined : (
                <Mail className="h-4 w-4" />
              )
            }
            disabled={sendingScope !== null}
            onClick={() => void sendEmail("unpaid")}
            sx={{
              borderColor: "rgba(245, 243, 238, 0.3)",
              color: "#F5F3EE",
              textTransform: "none",
              fontWeight: 700,
              px: 3,
              py: 1.5,
              "&:hover": {
                borderColor: "rgba(245, 243, 238, 0.3)",
                backgroundColor: "rgba(245,243,238,0.06)",
              },
            }}
          >
            {sendingScope === "unpaid" ? (
              <CircularProgress size={20} color="inherit" />
            ) : (
              "Send to Unpaid Registrants"
            )}
          </Button>
        </div>
      </form>

      <section className="overflow-hidden border-2 border-white/20 bg-ink-950 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)]">
        <div className="overflow-x-auto">
          <table className="min-w-[920px] w-full text-left text-sm">
            <thead className="bg-ink-800 text-white">
              <tr>
                {[
                  "Name",
                  "Email",
                  "Phone",
                  "Status",
                  "Reference",
                  "Registered",
                  "Paid",
                  "Last Email",
                ].map((heading) => (
                  <th key={heading} className="px-5 py-4 font-semibold">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td className="px-5 py-8 text-ash" colSpan={8}>
                    Loading registrations...
                  </td>
                </tr>
              ) : registrations.length ? (
                registrations.map((registration) => (
                  <tr
                    key={registration.id}
                    className="border-b border-white/10 last:border-b-0"
                  >
                    <td className="px-5 py-4 font-semibold text-bone">
                      {registration.firstName} {registration.lastName}
                    </td>
                    <td className="px-5 py-4 text-ash">
                      {registration.email}
                    </td>
                    <td className="px-5 py-4 text-ash">
                      {registration.phone}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={[
                          "inline-flex rounded-full px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] text-white",
                          registration.paymentStatus === "paid"
                            ? "bg-block-green"
                            : registration.paymentStatus === "failed"
                              ? "bg-block-orange"
                              : "bg-ink-700",
                        ].join(" ")}
                      >
                        {registration.paymentStatus}
                      </span>
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-ash">
                      {registration.paymentReference}
                    </td>
                    <td className="px-5 py-4 text-ash">
                      {formatDate(registration.createdAt)}
                    </td>
                    <td className="px-5 py-4 text-ash">
                      {formatDate(registration.paidAt)}
                    </td>
                    <td className="px-5 py-4 text-ash">
                      {formatDate(registration.lastEmailSentAt)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className="px-5 py-8 text-ash" colSpan={8}>
                    No registrations yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
