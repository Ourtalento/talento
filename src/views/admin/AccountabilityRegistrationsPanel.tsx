"use client";

import { useEffect, useState } from "react";
import { csvFileName, downloadCsv, formatCsvDate } from "../../lib/csv";

type Registration = {
  _id: string;
  name: string;
  phone: string;
  email: string;
  occupation: string;
  createdAt: string;
  confirmationEmailSentAt: string | null;
};

export default function AccountabilityRegistrationsPanel() {
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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

  useEffect(() => { void load(); }, []);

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
          <button type="button" onClick={exportCsv} disabled={loading || !registrations.length} className="rounded-full bg-primary px-5 py-2 font-semibold text-white disabled:opacity-60">Export CSV</button>
          <button type="button" onClick={() => void load()} disabled={loading} className="rounded-full border border-primary px-5 py-2 font-semibold disabled:opacity-60">Refresh workshop registrations</button>
        </div>
      </div>
      {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[800px] text-left text-sm">
          <thead><tr>{["Name", "WhatsApp Number", "Email", "Occupation", "Registered", "Confirmation Email"].map(label => <th scope="col" key={label} className="border-b border-primary/20 px-3 py-3">{label}</th>)}</tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={6} className="p-4">Loading registrations…</td></tr> :
              registrations.map(item => (
                <tr key={item._id}>
                  <td className="px-3 py-3">{item.name}</td>
                  <td className="px-3 py-3">{item.phone}</td>
                  <td className="px-3 py-3">{item.email}</td>
                  <td className="px-3 py-3">{item.occupation}</td>
                  <td className="px-3 py-3">{new Date(item.createdAt).toLocaleString("en-NG")}</td>
                  <td className="px-3 py-3">{item.confirmationEmailSentAt ? "Sent" : "Pending / retry needed"}</td>
                </tr>
              ))}
            {!loading && !error && !registrations.length && <tr><td colSpan={6} className="p-4">No workshop registrations yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}
