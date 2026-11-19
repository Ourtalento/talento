"use client";

import { useEffect, useState } from "react";
import { csvFileName, downloadCsv, formatCsvDate } from "../../lib/csv";
import { showError, showSuccess } from "../../lib/toast";
import AccountabilityReminderDialog from "./AccountabilityReminderDialog";

type Registration = {
  _id: string;
  name: string;
  phone: string;
  email: string;
  occupation: string;
  createdAt: string;
  confirmationEmailSentAt: string | null;
  confirmationIncludedWhatsappLink?: boolean;
  dateChangeEmailSentAt?: string | null;
  whatsappGroupEmailSentAt?: string | null;
};

type CampaignKey = "whatsappGroup" | "dateChange";

const DATE_CHANGED_AT = new Date("2026-11-17T16:00:00+01:00");

// One-off emails to registrants. Each is sent once per person, in batches.
const CAMPAIGNS: Record<
  CampaignKey,
  {
    endpoint: string;
    label: string;
    sendingLabel: string;
    doneLabel: string;
    confirm: (count: number) => string;
    title: string;
    className: string;
  }
> = {
  whatsappGroup: {
    endpoint: "/api/admin/accountability-registrations/whatsapp-group",
    label: "Send WhatsApp Group Email",
    sendingLabel: "Sending WhatsApp group emails...",
    doneLabel: "WhatsApp group email sent to everyone",
    confirm: (count) =>
      `Send Ifeanyi's WhatsApp group email to ${count} registrant${count === 1 ? "" : "s"} whose confirmation didn't include the group link? Each person is only emailed once.`,
    title:
      "Sends the WhatsApp group link to people whose confirmation email didn't include it",
    className: "border-block-green bg-block-green",
  },
  dateChange: {
    endpoint: "/api/admin/accountability-registrations/date-change",
    label: "Send Date Change Email",
    sendingLabel: "Sending date change emails...",
    doneLabel: "Date change email sent to everyone",
    confirm: (count) =>
      `Email ${count} registrant${count === 1 ? "" : "s"} that the workshop has moved to Friday, 27 November 2026? Each person is only emailed once.`,
    title:
      "Tells people who registered before the date moved that the workshop is now on 27 November",
    className: "border-block-orange bg-block-orange",
  },
};

const CAMPAIGN_KEYS = Object.keys(CAMPAIGNS) as CampaignKey[];

function whatsappStatus(item: Registration) {
  if (item.whatsappGroupEmailSentAt) return "Sent";
  if (!item.confirmationEmailSentAt) return "Pending";
  return item.confirmationIncludedWhatsappLink ? "In confirmation" : "Not sent";
}

function dateChangeStatus(item: Registration) {
  if (item.dateChangeEmailSentAt) return "Sent";
  return item.confirmationEmailSentAt &&
    new Date(item.confirmationEmailSentAt) < DATE_CHANGED_AT
    ? "Not sent"
    : "Not needed";
}

export default function AccountabilityRegistrationsPanel() {
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<Partial<Record<CampaignKey, number>>>({});
  const [sending, setSending] = useState<CampaignKey | null>(null);
  const [reminderOpen, setReminderOpen] = useState(false);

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

  async function loadCampaignStatus(key: CampaignKey) {
    try {
      const response = await fetch(CAMPAIGNS[key].endpoint, { cache: "no-store" });
      const result = await response.json();
      if (response.ok && result.success) {
        setPending((current) => ({ ...current, [key]: result.data.pending }));
      }
    } catch {
      // Leave the count unknown; the button stays disabled.
    }
  }

  useEffect(() => {
    void load();
    CAMPAIGN_KEYS.forEach((key) => void loadCampaignStatus(key));
  }, []);

  async function sendCampaign(key: CampaignKey) {
    const campaign = CAMPAIGNS[key];
    const count = pending[key] ?? 0;
    if (!count || !window.confirm(campaign.confirm(count))) return;

    setSending(key);
    let totalSent = 0;
    let totalFailed = 0;
    try {
      // The server sends in batches; keep going until everyone is done or a
      // batch makes no progress (e.g. the mail server is rejecting emails).
      for (;;) {
        const response = await fetch(campaign.endpoint, { method: "POST" });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message ?? "Could not send the emails.");
        totalSent += result.data.sent;
        totalFailed += result.data.failed;
        setPending((current) => ({ ...current, [key]: result.data.remaining }));
        if (!result.data.remaining || result.data.sent === 0) break;
      }
      if (totalFailed) {
        showError(`Sent ${totalSent}. ${totalFailed} could not be sent; click the button again to retry them.`);
      } else {
        showSuccess(`Email sent to ${totalSent} registrant${totalSent === 1 ? "" : "s"}.`);
      }
      await load();
    } catch (sendError) {
      showError(sendError instanceof Error ? sendError.message : "Could not send the emails.");
    } finally {
      setSending(null);
      void loadCampaignStatus(key);
    }
  }

  function exportCsv() {
    downloadCsv(
      csvFileName("Accountability Workshop registrations"),
      ["Name", "WhatsApp Number", "Email", "Occupation", "Registered", "Confirmation Email", "WhatsApp Group Email", "Date Change Email"],
      registrations.map((item) => [
        item.name,
        item.phone,
        item.email,
        item.occupation,
        formatCsvDate(item.createdAt),
        item.confirmationEmailSentAt ? "Sent" : "Pending",
        whatsappStatus(item),
        dateChangeStatus(item),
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
            onClick={() => setReminderOpen(true)}
            disabled={loading || !registrations.length}
            className="rounded-full border-2 border-primary bg-primary px-5 py-2 font-semibold text-white disabled:opacity-60"
          >
            Send Reminder
          </button>
          {CAMPAIGN_KEYS.map((key) => {
            const campaign = CAMPAIGNS[key];
            const count = pending[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => void sendCampaign(key)}
                disabled={sending !== null || !count}
                title={campaign.title}
                className={`rounded-full border-2 px-5 py-2 font-semibold text-white disabled:opacity-60 ${campaign.className}`}
              >
                {sending === key
                  ? campaign.sendingLabel
                  : count
                    ? `${campaign.label} (${count})`
                    : count === 0
                      ? campaign.doneLabel
                      : campaign.label}
              </button>
            );
          })}
          <button type="button" onClick={exportCsv} disabled={loading || !registrations.length} className="rounded-full bg-primary px-5 py-2 font-semibold text-white disabled:opacity-60">Export CSV</button>
          <button type="button" onClick={() => void load()} disabled={loading} className="rounded-full border border-primary px-5 py-2 font-semibold disabled:opacity-60">Refresh workshop registrations</button>
        </div>
      </div>
      {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead><tr>{["Name", "WhatsApp Number", "Email", "Occupation", "Registered", "Confirmation Email", "WhatsApp Group Email", "Date Change Email"].map(label => <th scope="col" key={label} className="border-b border-primary/20 px-3 py-3">{label}</th>)}</tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={8} className="p-4">Loading registrations…</td></tr> :
              registrations.map(item => (
                <tr key={item._id}>
                  <td className="px-3 py-3">{item.name}</td>
                  <td className="px-3 py-3">{item.phone}</td>
                  <td className="px-3 py-3">{item.email}</td>
                  <td className="px-3 py-3">{item.occupation}</td>
                  <td className="px-3 py-3">{new Date(item.createdAt).toLocaleString("en-NG")}</td>
                  <td className="px-3 py-3">{item.confirmationEmailSentAt ? "Sent" : "Pending / retry needed"}</td>
                  <td className="px-3 py-3">{whatsappStatus(item)}</td>
                  <td className="px-3 py-3">{dateChangeStatus(item)}</td>
                </tr>
              ))}
            {!loading && !error && !registrations.length && <tr><td colSpan={8} className="p-4">No workshop registrations yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <AccountabilityReminderDialog open={reminderOpen} onClose={() => setReminderOpen(false)} />
    </section>
  );
}
