"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Download, RefreshCw, Search } from "lucide-react";
import { csvFileName, downloadCsv, formatCsvDate } from "../../lib/csv";
import { showError, showSuccess } from "../../lib/toast";

type PaymentStatus = "paid" | "pending" | "failed";
type StatusFilter = PaymentStatus | "";
type StatusCounts = Record<"all" | PaymentStatus, number>;

type TicketRow = {
  id?: string;
  eventName?: string;
  eventDate?: string;
  name?: string;
  email?: string;
  phoneNumber?: string;
  ticketId?: string;
  amountPaid?: number;
  currency?: string;
  paymentStatus?: PaymentStatus;
  paymentTimestamp?: string;
  createdAt?: string;
};

const EMPTY_COUNTS: StatusCounts = { all: 0, paid: 0, pending: 0, failed: 0 };

const STATUS_TABS: { value: StatusFilter; label: string; countKey: keyof StatusCounts }[] = [
  { value: "", label: "All registrants", countKey: "all" },
  { value: "paid", label: "Paid", countKey: "paid" },
  { value: "pending", label: "Pending payment", countKey: "pending" },
  { value: "failed", label: "Failed payment", countKey: "failed" },
];

const STATUS_BADGES: Record<PaymentStatus, { label: string; className: string }> = {
  paid: { label: "Paid", className: "bg-emerald-500/10 text-emerald-400" },
  pending: { label: "Pending", className: "bg-amber-500/10 text-amber-300" },
  failed: { label: "Failed", className: "bg-red-500/10 text-red-400" },
};

function formatAmount(amount?: number) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(amount ?? 0);
}

function formatDate(value?: string) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default function AdminEventTicketsPage() {
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [eventNames, setEventNames] = useState<string[]>([]);
  const [counts, setCounts] = useState<StatusCounts>(EMPTY_COUNTS);
  const [eventFilter, setEventFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("");
  const [searchInput, setSearchInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [recheckingTicketId, setRecheckingTicketId] = useState("");

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();
      if (eventFilter) params.set("event", eventFilter);
      if (statusFilter) params.set("status", statusFilter);
      if (activeSearch) params.set("search", activeSearch);

      const response = await fetch(
        `/api/admin/event-tickets?${params.toString()}`,
        { cache: "no-store" }
      );
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not load event tickets.");
      }

      setTickets(result.data?.tickets ?? []);
      setEventNames(result.data?.eventNames ?? []);
      setCounts(result.data?.counts ?? EMPTY_COUNTS);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Could not load event tickets."
      );
    } finally {
      setLoading(false);
    }
  }, [activeSearch, eventFilter, statusFilter]);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  async function recheckPayment(ticketId: string) {
    setRecheckingTicketId(ticketId);

    try {
      const response = await fetch("/api/admin/event-tickets/recheck", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticketId }),
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not re-check this payment.");
      }

      showSuccess(
        result.data?.emailSent
          ? "Payment confirmed. Ticket marked paid and email sent."
          : "Payment confirmed. Ticket marked paid."
      );
      await loadTickets();
    } catch (recheckError) {
      showError(
        recheckError instanceof Error
          ? recheckError.message
          : "Could not re-check this payment."
      );
    } finally {
      setRecheckingTicketId("");
    }
  }

  // Exports exactly what the table is showing, so pick an event and status
  // filter first to export one event's registrants.
  function exportCsv() {
    const parts = [eventFilter || "All events", statusFilter, "registrations"].filter(Boolean);
    downloadCsv(
      csvFileName(parts.join(" ")),
      [
        "Name",
        "Email",
        "Phone",
        "Ticket ID",
        "Event",
        "Event Date",
        "Payment Status",
        "Amount Paid",
        "Currency",
        "Paid At",
        "Registered",
      ],
      tickets.map((ticket) => [
        ticket.name,
        ticket.email,
        ticket.phoneNumber,
        ticket.ticketId,
        ticket.eventName,
        ticket.eventDate,
        ticket.paymentStatus,
        ticket.amountPaid,
        ticket.currency,
        formatCsvDate(ticket.paymentTimestamp),
        formatCsvDate(ticket.createdAt),
      ])
    );
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setActiveSearch(searchInput.trim());
  }

  return (
    <div>
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-ash">
            Events
          </p>
          <h1 className="mt-2 text-3xl font-bold text-bone sm:text-4xl">
            Event Ticket Management
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-ash">
            View everyone who registered for an event, see who has paid, and
            filter by event name or payment status.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={exportCsv}
            disabled={loading || !tickets.length}
            title="Exports the registrants currently shown, using the event and status filters"
            className="inline-flex w-fit items-center gap-2 rounded-[14px] bg-gold px-4 py-3 text-sm font-semibold text-on-gold disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            Export CSV ({tickets.length})
          </button>
          <button
            type="button"
            onClick={() => void loadTickets()}
            disabled={loading}
            className="inline-flex w-fit items-center gap-2 rounded-[14px] border border-white/20 bg-ink-900 px-4 py-3 text-sm font-semibold text-bone disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      <div className="mt-8 grid gap-4 rounded-[20px] border border-white/15 bg-ink-900 p-4 lg:grid-cols-[0.8fr_1.2fr]">
        <label className="block">
          <span className="mb-2 block text-xs font-bold uppercase tracking-[0.12em] text-ash">
            Event name
          </span>
          <select
            value={eventFilter}
            onChange={(event) => setEventFilter(event.target.value)}
            className="h-12 w-full rounded-[12px] border border-white/20 bg-ink-900 px-4 text-sm text-bone outline-none focus:border-white/20"
          >
            <option value="">All events</option>
            {eventNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>

        <form onSubmit={search}>
          <span className="mb-2 block text-xs font-bold uppercase tracking-[0.12em] text-ash">
            Search registrations
          </span>
          <div className="flex gap-2">
            <label className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-[12px] border border-white/20 px-4">
              <Search className="h-4 w-4 text-ash" />
              <input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Name, email, phone, ticket ID..."
                className="min-w-0 flex-1 bg-transparent text-sm outline-none"
              />
            </label>
            <button
              type="submit"
              className="rounded-[12px] bg-gold px-5 text-sm font-semibold text-on-gold"
            >
              Search
            </button>
          </div>
        </form>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {STATUS_TABS.map((tab) => {
          const active = statusFilter === tab.value;
          return (
            <button
              key={tab.countKey}
              type="button"
              onClick={() => setStatusFilter(tab.value)}
              aria-pressed={active}
              className={`rounded-[20px] border p-5 text-left transition ${
                active
                  ? "border-white/20 bg-ink-800 text-white"
                  : "border-white/15 bg-ink-900 text-bone hover:border-white/40"
              }`}
            >
              <p
                className={`text-xs font-bold uppercase tracking-[0.12em] ${
                  active ? "text-white/80" : "text-ash"
                }`}
              >
                {tab.label}
              </p>
              <p className="mt-1 text-2xl font-bold">{counts[tab.countKey]}</p>
            </button>
          );
        })}
      </div>

      {error ? (
        <div className="mt-6 rounded-[16px] border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-400">
          {error}
        </div>
      ) : null}

      <div className="mt-6 overflow-hidden rounded-[20px] border border-white/15 bg-ink-900">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1400px] border-collapse text-left text-sm">
            <thead className="bg-ink-850 text-xs uppercase tracking-[0.1em] text-ash">
              <tr>
                <th className="px-5 py-4">Name</th>
                <th className="px-5 py-4">Email</th>
                <th className="px-5 py-4">Phone</th>
                <th className="px-5 py-4">Ticket ID</th>
                <th className="px-5 py-4">Event</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Amount paid</th>
                <th className="px-5 py-4">Registered</th>
                <th className="px-5 py-4">Payment time</th>
                <th className="px-5 py-4">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-5 py-12 text-center text-ash"
                  >
                    Loading registrations...
                  </td>
                </tr>
              ) : tickets.length ? (
                tickets.map((ticket) => (
                  <tr
                    key={ticket.id ?? ticket.ticketId}
                    className="border-t border-white/10 align-top"
                  >
                    <td className="px-5 py-4 font-semibold text-bone">
                      {ticket.name ?? "—"}
                    </td>
                    <td className="px-5 py-4">{ticket.email ?? "—"}</td>
                    <td className="px-5 py-4">{ticket.phoneNumber ?? "—"}</td>
                    <td className="px-5 py-4 font-mono text-xs font-semibold">
                      {ticket.ticketId ?? "—"}
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-semibold text-bone">
                        {ticket.eventName ?? "—"}
                      </div>
                      <div className="mt-1 text-xs text-ash">
                        {ticket.eventDate ?? ""}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      {ticket.paymentStatus ? (
                        <span
                          className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${
                            STATUS_BADGES[ticket.paymentStatus].className
                          }`}
                        >
                          {STATUS_BADGES[ticket.paymentStatus].label}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-5 py-4 font-semibold">
                      {formatAmount(ticket.amountPaid)}
                    </td>
                    <td className="px-5 py-4">{formatDate(ticket.createdAt)}</td>
                    <td className="px-5 py-4">
                      {formatDate(ticket.paymentTimestamp)}
                    </td>
                    <td className="px-5 py-4">
                      {ticket.paymentStatus !== "paid" && ticket.ticketId ? (
                        <button
                          type="button"
                          onClick={() => void recheckPayment(ticket.ticketId!)}
                          disabled={Boolean(recheckingTicketId)}
                          className="whitespace-nowrap rounded-[10px] border border-white/20 px-3 py-2 text-xs font-semibold text-bone hover:border-white/20 disabled:opacity-50"
                        >
                          {recheckingTicketId === ticket.ticketId
                            ? "Checking..."
                            : "Re-check payment"}
                        </button>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={10}
                    className="px-5 py-12 text-center text-ash"
                  >
                    No registrations match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
