"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { CalendarCheck, RefreshCw, Search, TicketCheck } from "lucide-react";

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
  paymentTimestamp?: string;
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
  const [eventFilter, setEventFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();
      if (eventFilter) params.set("event", eventFilter);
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
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Could not load event tickets."
      );
    } finally {
      setLoading(false);
    }
  }, [activeSearch, eventFilter]);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setActiveSearch(searchInput.trim());
  }

  return (
    <div>
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-neutral">
            Events
          </p>
          <h1 className="mt-2 text-3xl font-bold text-primary sm:text-4xl">
            Event Ticket Management
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-neutral">
            View paid event attendees, search registrations, and filter by event
            name.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadTickets()}
          disabled={loading}
          className="inline-flex w-fit items-center gap-2 rounded-[14px] border border-primary/20 bg-white px-4 py-3 text-sm font-semibold text-primary disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      <div className="mt-8 grid gap-4 rounded-[20px] border border-primary/15 bg-white p-4 lg:grid-cols-[0.8fr_1.2fr]">
        <label className="block">
          <span className="mb-2 block text-xs font-bold uppercase tracking-[0.12em] text-neutral">
            Event name
          </span>
          <select
            value={eventFilter}
            onChange={(event) => setEventFilter(event.target.value)}
            className="h-12 w-full rounded-[12px] border border-primary/20 bg-white px-4 text-sm text-primary outline-none focus:border-primary"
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
          <span className="mb-2 block text-xs font-bold uppercase tracking-[0.12em] text-neutral">
            Search paid registrations
          </span>
          <div className="flex gap-2">
            <label className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-[12px] border border-primary/20 px-4">
              <Search className="h-4 w-4 text-neutral" />
              <input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Name, email, phone, ticket ID..."
                className="min-w-0 flex-1 bg-transparent text-sm outline-none"
              />
            </label>
            <button
              type="submit"
              className="rounded-[12px] bg-primary px-5 text-sm font-semibold text-white"
            >
              Search
            </button>
          </div>
        </form>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-[20px] border border-primary/15 bg-white p-5">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#f7f1eb]">
              <TicketCheck className="h-5 w-5 text-primary" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-neutral">
                Paid tickets shown
              </p>
              <p className="mt-1 text-2xl font-bold text-primary">
                {tickets.length}
              </p>
            </div>
          </div>
        </div>
        <div className="rounded-[20px] border border-primary/15 bg-white p-5">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#f7f1eb]">
              <CalendarCheck className="h-5 w-5 text-primary" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-neutral">
                Event filter
              </p>
              <p className="mt-1 truncate text-base font-bold text-primary">
                {eventFilter || "All events"}
              </p>
            </div>
          </div>
        </div>
      </div>

      {error ? (
        <div className="mt-6 rounded-[16px] border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
          {error}
        </div>
      ) : null}

      <div className="mt-6 overflow-hidden rounded-[20px] border border-primary/15 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] border-collapse text-left text-sm">
            <thead className="bg-[#f7f1eb] text-xs uppercase tracking-[0.1em] text-neutral">
              <tr>
                <th className="px-5 py-4">Name</th>
                <th className="px-5 py-4">Email</th>
                <th className="px-5 py-4">Phone</th>
                <th className="px-5 py-4">Ticket ID</th>
                <th className="px-5 py-4">Event</th>
                <th className="px-5 py-4">Amount paid</th>
                <th className="px-5 py-4">Payment time</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-12 text-center text-neutral"
                  >
                    Loading paid registrations...
                  </td>
                </tr>
              ) : tickets.length ? (
                tickets.map((ticket) => (
                  <tr
                    key={ticket.id ?? ticket.ticketId}
                    className="border-t border-primary/10 align-top"
                  >
                    <td className="px-5 py-4 font-semibold text-primary">
                      {ticket.name ?? "—"}
                    </td>
                    <td className="px-5 py-4">{ticket.email ?? "—"}</td>
                    <td className="px-5 py-4">{ticket.phoneNumber ?? "—"}</td>
                    <td className="px-5 py-4 font-mono text-xs font-semibold">
                      {ticket.ticketId ?? "—"}
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-semibold text-primary">
                        {ticket.eventName ?? "—"}
                      </div>
                      <div className="mt-1 text-xs text-neutral">
                        {ticket.eventDate ?? ""}
                      </div>
                    </td>
                    <td className="px-5 py-4 font-semibold">
                      {formatAmount(ticket.amountPaid)}
                    </td>
                    <td className="px-5 py-4">
                      {formatDate(ticket.paymentTimestamp)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-12 text-center text-neutral"
                  >
                    No paid registrations match the current filters.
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
