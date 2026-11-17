"use client";

import { useEffect, useState } from "react";
import { csvFileName, downloadCsv, formatCsvDate } from "../../lib/csv";
import { showError, showSuccess } from "../../lib/toast";

type Registration = {
  _id: string;
  name: string;
  phone: string;
  email: string;
  occupation: string;
  createdAt: string;
  confirmationEmailSentAt: string | null;
  dateChangeEmailSentAt?: string | null;
};

export default function AccountabilityRegistrationsPanel() {
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dateChangePending, setDateChangePending] = useState<number | null>(null);
  const [sendingDateChange, setSendingDateChange] = useState(false);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/accountability-registrations", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message ?? "Could not load registrations.");
      setRegistrations(result.data.registrations);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not load registrations.");
    } finally {
      setLoading(false);
    }
  }

  async function loadDateChangeStatus() {
    try {
      const response = await fetch("/api/admin/accountability-registrations/date-change", { cache: "no-store" });
      const result = await response.json();
      if (response.ok && result.success) setDateChangePending(result.data.pending);
    } catch {
      setDateChangePending(null);
    }
  }

  useEffect(() => { void load(); void loadDateChangeStatus(); }, []);

  async function sendDateChangeEmails() {
    if (!dateChangePending) return;
    const confirmed = window.confirm(
      `Email ${dateChangePending} registrant${dateChangePending === 1 ? "" : "s"} that the workshop has moved to Friday, 27 November 2026? Each person is only emailed once.`
    );
    if (!confirmed) return;

    setSendingDateChange(true);
    let totalSent = 0;
    let totalFailed = 0;
    try {
      // The server sends in batches; keep going until everyone is done or a
      // batch makes no progress (e.g. the mail server is rejecting emails).
      for (;;) {
        const response = await fetch("/api/admin/accountability-registrations/date-change", { method: "POST" });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message ?? "Could not send the date change emails.");
        totalSent += result.data.sent;
        totalFailed += result.data.failed;
        setDateChangePending(result.data.remaining);
        if (!result.data.remaining || result.data.sent === 0) break;
      }
      if (totalFailed) {
        showError(`Sent ${totalSent}. ${totalFailed} could not be sent; click the button again to retry them.`);
      } else {
        showSuccess(`Date change email sent to ${totalSent} registrant${totalSent === 1 ? "" : "s"}.`);
      }
      await load();
    } catch (sendError) {
      showError(sendError instanceof Error ? sendError.message : "Could not send the date change emails.");
    } finally {
      setSendingDateChange(false);
      void loadDateChangeStatus();
    }
  }

  function exportCsv() {
    downloadCsv(
      csvFileName("Accountability Workshop registrations"),
      ["Name", "WhatsApp Number", "Email", "Occupation", "Registered", "Confirmation Email"],
      registrations.map((item) => [
        item.name,
        item.phone,
        item.email,
        item.occupation,
        formatCsvDate(item.createdAt),
        item.confirmationEmailSentAt ? "Sent" : "Pending",
      ])
    );
  }

  return (
    <section className="rounded-2xl border-2 border-primary bg-white-soft p-5 text-primary sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Accountability Workshop registrations</h2>
          <p className="mt-2 text-sm">27 November 2026 · {registrations.length} registered</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void sendDateChangeEmails()}
            disabled={sendingDateChange || !dateChangePending}
            title="Tells people who registered before the date moved that the workshop is now on 27 November"
            className="rounded-full border-2 border-block-orange bg-block-orange px-5 py-2 font-semibold text-white disabled:opacity-60"
          >
            {sendingDateChange
              ? "Sending date change emails..."
              : dateChangePending
                ? `Send Date Change Email (${dateChangePending})`
                : "Date change email sent to everyone"}
          </button>
          <button type="button" onClick={exportCsv} disabled={loading || !registrations.length} className="rounded-full bg-primary px-5 py-2 font-semibold text-white disabled:opacity-60">Export CSV</button>
          <button type="button" onClick={() => void load()} disabled={loading} className="rounded-full border border-primary px-5 py-2 font-semibold disabled:opacity-60">Refresh workshop registrations</button>
        </div>
      </div>
      {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[800px] text-left text-sm">
          <thead><tr>{["Name", "WhatsApp Number", "Email", "Occupation", "Registered", "Confirmation Email", "Date Change Email"].map(label => <th scope="col" key={label} className="border-b border-primary/20 px-3 py-3">{label}</th>)}</tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={7} className="p-4">Loading registrations…</td></tr> :
              registrations.map(item => (
                <tr key={item._id}>
                  <td className="px-3 py-3">{item.name}</td>
                  <td className="px-3 py-3">{item.phone}</td>
                  <td className="px-3 py-3">{item.email}</td>
                  <td className="px-3 py-3">{item.occupation}</td>
                  <td className="px-3 py-3">{new Date(item.createdAt).toLocaleString("en-NG")}</td>
                  <td className="px-3 py-3">{item.confirmationEmailSentAt ? "Sent" : "Pending / retry needed"}</td>
                  <td className="px-3 py-3">{item.dateChangeEmailSentAt ? "Sent" : item.confirmationEmailSentAt && new Date(item.confirmationEmailSentAt) < new Date("2026-11-17T16:00:00+01:00") ? "Not sent" : "Not needed"}</td>
                </tr>
              ))}
            {!loading && !error && !registrations.length && <tr><td colSpan={7} className="p-4">No workshop registrations yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}
